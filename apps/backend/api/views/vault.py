"""The private space's HTTP surface.

Every handler after the status and passphrase ones requires an unlock grant
(``X-Vault-Token``) whose owner, passphrase and expiry are checked on the
request itself; nothing here accepts a photo id, an album id of the ordinary
library, or a client-supplied path. The error for a locked space is the same
403 whether or not a passphrase exists, so the endpoint does not confirm one.
"""

from __future__ import annotations

import os
from typing import Any

from django.db.models import Count
from django.http import FileResponse, HttpResponseBase
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from api.accounts.throttling import VaultUnlockThrottle
from api.drf.pagination import PAGE_PARAMETERS, PaginatedViewMixin
from api.drf.params import parse_body, parse_query
from api.drf.request_user import request_user
from api.mime import VIDEO_EXTENSIONS, extension
from api.models.photo import Photo
from api.models.user import User
from api.serializers.vault import (
    VaultAlbumPageResponse,
    VaultAlbumRequest,
    VaultAlbumResponse,
    VaultItemPageResponse,
    VaultItemResponse,
    VaultMediaQuery,
    VaultSetPassphraseRequest,
    VaultStatusResponse,
    VaultUnlockRequest,
    VaultUnlockResponse,
    VaultUploadResponse,
)
from api.vault import importing, media, storage, unlock
from api.vault import thumbnails as vault_thumbnails
from api.vault.models import VaultAlbum, VaultItem

VAULT_TOKEN = OpenApiParameter(
    "X-Vault-Token",
    OpenApiTypes.STR,
    OpenApiParameter.HEADER,
    required=False,
    description="The grant from /api/vault/unlock/.",
)
MAX_UPLOAD_BYTES = 4 * 1024 * 1024 * 1024


def token_of(request: Request) -> str | None:
    return request.headers.get("X-Vault-Token")


def require_media(request: Request, item_id: int, kind: str) -> tuple[User, VaultItem]:
    """The item, for a request that carries its media signature or the caller's grant.

    ``<img>`` and ``<video>`` cannot send ``X-Vault-Token``, so a signed address
    (``api.vault.media``) is accepted instead: it names this item and this owner
    and expires, and cannot be moved to another item, another account or the
    other kind of file. Deleting still needs the grant, never a signature.

    The grant is checked before any item is looked up, so another account
    holding someone's grant gets the locked-space 403, not a hint about ids.
    """
    signature = parse_query(request, VaultMediaQuery).get("sig") or None
    if signature is None:
        user = request_user(request)
        unlock.require_unlocked(user, token_of(request))
        return user, item_of(user, item_id)
    # A signed address is the whole authorisation: the request itself may carry
    # no session at all, which is what an <img> or a <video> tag looks like
    # (1.6.0.30). The signature names the item and its owner, so the item is
    # looked up by its id alone and the owner is checked against the signature
    # here (an inline owner= filter would name the wrong owner: this owner comes
    # from the signature, not from the request).
    signed = media.verify(signature, kind)
    if signed is None or signed[0] != item_id:
        raise PermissionDenied(
            "This media link is not valid.", code="vault_bad_signature"
        )
    # A request that names another account may not use this item's address,
    # even with the signature: the address is the owner's, not a shared link.
    signed_in = request.user
    if isinstance(signed_in, User) and signed_in.pk != signed[1]:
        raise PermissionDenied(
            "This media link belongs to another account.", code="vault_bad_signature"
        )
    item = VaultItem.objects.filter(pk=item_id).first()
    if item is None or item.owner_id != signed[1]:
        raise NotFound("item not found")
    return item.owner, item


def album_of(user: User, album_id: int) -> VaultAlbum:
    album = VaultAlbum.objects.owned_by(user).filter(pk=album_id).first()
    if album is None:
        raise NotFound("album not found")
    return album


def item_of(user: User, item_id: int) -> VaultItem:
    item = VaultItem.objects.owned_by(user).filter(pk=item_id).first()
    if item is None:
        raise NotFound("item not found")
    return item


def album_payload(album: VaultAlbum, item_count: int) -> dict[str, Any]:
    return {
        "id": album.pk,
        "title": album.title,
        "item_count": item_count,
        "created_at": album.created_at,
    }


def item_payload(item: VaultItem) -> dict[str, Any]:
    # The addresses the grid and the viewer use: signed, so an <img>/<video> can
    # load them without a header, and short-lived, so a copied URL is not a key.
    has_thumb = storage.thumb_path(item.owner_id, item.stored_name).exists()
    return {
        "id": item.pk,
        "album_id": item.album_id,
        "name": item.name,
        "media_type": item.media_type,
        "size": item.size,
        "created_at": item.created_at,
        "has_thumb": has_thumb,
        "thumb_url": media.media_url(item, media.THUMB) if has_thumb else None,
        "file_url": media.media_url(item, media.FILE),
    }


class VaultStatusView(APIView):
    permission_classes = (IsAuthenticated,)

    @extend_schema(parameters=[VAULT_TOKEN], responses=VaultStatusResponse)
    def get(self, request: Request) -> Response:
        user = request_user(request)
        space = unlock.space_for(user)
        return Response(
            {
                "has_passphrase": space.has_passphrase,
                "unlocked": space.has_passphrase
                and unlock.grant_valid(space, token_of(request), touch=False),
                "expires_at": space.grant_expires_at if space.grant_active() else None,
            }
        )


class VaultPassphraseView(APIView):
    permission_classes = (IsAuthenticated,)

    @extend_schema(request=VaultSetPassphraseRequest, responses=VaultStatusResponse)
    def post(self, request: Request) -> Response:
        user = request_user(request)
        data = parse_body(request, VaultSetPassphraseRequest)
        space = unlock.space_for(user)
        if space.has_passphrase and not space.passphrase_matches(
            data.get("current_passphrase") or ""
        ):
            raise PermissionDenied(
                "The current passphrase is wrong.", code="vault_passphrase_wrong"
            )
        space.set_passphrase(data["passphrase"])
        space.clear_grant()
        return Response(
            {"has_passphrase": True, "unlocked": False, "expires_at": None},
            status=status.HTTP_200_OK,
        )


class VaultUnlockView(APIView):
    permission_classes = (IsAuthenticated,)
    throttle_classes = (VaultUnlockThrottle,)

    @extend_schema(request=VaultUnlockRequest, responses=VaultUnlockResponse)
    def post(self, request: Request) -> Response:
        user = request_user(request)
        data = parse_body(request, VaultUnlockRequest)
        space = unlock.space_for(user)
        if space.is_locked_out:
            raise PermissionDenied(
                "Too many wrong attempts; try again later.",
                code="vault_locked_out",
            )
        if not space.passphrase_matches(data["passphrase"]):
            unlock.record_failure(space)
            raise PermissionDenied(
                "The passphrase is wrong.", code="vault_passphrase_wrong"
            )
        token = unlock.issue_grant(space)
        return Response(
            {
                "token": token,
                "expires_at": space.grant_expires_at,
                "unlocked": True,
            }
        )


class VaultLockView(APIView):
    permission_classes = (IsAuthenticated,)

    @extend_schema(request=None, responses={204: None})
    def post(self, request: Request) -> Response:
        space = unlock.space_for(request_user(request))
        space.clear_grant()
        return Response(status=status.HTTP_204_NO_CONTENT)


class VaultAlbumView(PaginatedViewMixin, APIView):
    permission_classes = (IsAuthenticated,)

    @extend_schema(
        parameters=[VAULT_TOKEN, *PAGE_PARAMETERS], responses=VaultAlbumPageResponse
    )
    def get(self, request: Request) -> Response:
        user = request_user(request)
        unlock.require_unlocked(user, token_of(request))
        albums = list(VaultAlbum.objects.owned_by(user).all())
        counts = {
            row["album_id"]: row["total"]
            for row in VaultItem.objects.owned_by(user)
            .filter(album_id__isnull=False)
            .values("album_id")
            .annotate(total=Count("id"))
        }
        payloads = [album_payload(album, counts.get(album.pk, 0)) for album in albums]
        page = self.paginate_queryset(payloads)
        serialized = VaultAlbumResponse(page, many=True).data
        return self.get_paginated_response(serialized)

    @extend_schema(request=VaultAlbumRequest, responses={201: VaultAlbumResponse})
    def post(self, request: Request) -> Response:
        user = request_user(request)
        unlock.require_unlocked(user, token_of(request))
        data = parse_body(request, VaultAlbumRequest)
        album = VaultAlbum.objects.create(owner=user, title=data["title"])
        return Response(album_payload(album, 0), status=status.HTTP_201_CREATED)


def _store_upload(user: User, album: VaultAlbum | None, request: Request) -> VaultItem:
    upload = request.FILES.get("file")
    if upload is None:
        raise ValidationError({"file": "Attach a file."})
    if upload.size <= 0 or upload.size > MAX_UPLOAD_BYTES:
        raise ValidationError({"file": "The file is empty or too large."})
    name = os.path.basename(upload.name or "item")
    media_type = (
        VaultItem.VIDEO if extension(name) in VIDEO_EXTENSIONS else VaultItem.PHOTO
    )
    item = VaultItem.objects.create(
        album=album,
        owner=user,
        name=name[:255],
        media_type=media_type,
        size=upload.size,
    )
    try:
        written = storage.write_item(user.pk, item.stored_name, upload.chunks())
    except OSError as error:
        item.delete()
        raise ValidationError({"file": "The file could not be stored."}) from error
    item.size = written
    item.save(update_fields=["size"])
    # A still for the grid, made now so opening the vault stays one small
    # request per tile (1.6.0.27). A file nothing can read keeps none.
    vault_thumbnails.make(
        item, str(storage.item_path(item.owner_id, item.stored_name))
    )
    return item


class VaultAlbumItemsView(PaginatedViewMixin, APIView):
    permission_classes = (IsAuthenticated,)
    parser_classes = (MultiPartParser, FormParser)

    @extend_schema(
        parameters=[VAULT_TOKEN, *PAGE_PARAMETERS], responses=VaultItemPageResponse
    )
    def get(self, request: Request, album_id: int) -> Response:
        user = request_user(request)
        unlock.require_unlocked(user, token_of(request))
        album = album_of(user, album_id)
        items = (
            VaultItem.objects.owned_by(user)
            .filter(album=album)
            .order_by("-created_at", "-id")
        )
        page = self.paginate_queryset(items)
        serialized = VaultItemResponse(
            [item_payload(item) for item in page], many=True
        ).data
        return self.get_paginated_response(serialized)

    @extend_schema(
        request=inline_serializer(
            name="VaultUploadRequest",
            fields={"file": serializers.FileField()},
        ),
        responses={201: VaultUploadResponse},
    )
    def post(self, request: Request, album_id: int) -> Response:
        user = request_user(request)
        unlock.require_unlocked(user, token_of(request))
        album = album_of(user, album_id)
        item = _store_upload(user, album, request)
        return Response({"item": item_payload(item)}, status=status.HTTP_201_CREATED)


class VaultItemFileView(APIView):
    """The item's own bytes, at a signed address or with the grant header.

    ``<img>`` and ``<video>`` send no ``Authorization`` header, so a signed
    address has to be accepted from a request the authentication layer cannot
    identify; the signature names the item, its owner and its kind, and
    ``require_media`` refuses anything unsigned (1.6.0.30, found on a real
    browser: the view was ``IsAuthenticated`` and every still came back 401).
    The default authenticators stay, so a signed address fetched with a Bearer
    token or the session cookie still works, and so does the grant header.
    """

    permission_classes = (AllowAny,)

    @extend_schema(
        parameters=[VAULT_TOKEN, VaultMediaQuery],
        responses={(200, "application/octet-stream"): OpenApiTypes.BINARY},
    )
    def get(self, request: Request, item_id: int) -> HttpResponseBase:
        _, item = require_media(request, item_id, media.FILE)
        try:
            handle = storage.item_open(item)
        except OSError as error:
            raise NotFound("file not found") from error
        from api.serving.http_range import file_size, ranged_response

        response = ranged_response(
            handle,
            file_size(handle),
            request.headers.get("Range"),
            "video/mp4" if item.media_type == VaultItem.VIDEO else "image/jpeg",
        )
        response["Cache-Control"] = "no-store"
        return response


class VaultItemThumbView(APIView):
    """The item's still: what the album grid draws, a few kilobytes per tile.

    AllowAny for the same reason as the file view: a signed address is what a
    grid of ``<img>`` tiles can present, and nothing unsigned passes
    ``require_media`` (1.6.0.30).
    """

    permission_classes = (AllowAny,)

    @extend_schema(
        parameters=[VAULT_TOKEN, VaultMediaQuery], responses={(200, "image/jpeg"): None}
    )
    def get(self, request: Request, item_id: int) -> HttpResponseBase:
        _, item = require_media(request, item_id, media.THUMB)
        path = storage.thumb_path(item.owner_id, item.stored_name)
        if not path.exists():
            raise NotFound("no thumbnail")
        response = FileResponse(open(path, "rb"), content_type="image/jpeg")
        # Signed, short-lived addresses: a browser may keep it for a few minutes.
        response["Cache-Control"] = "private, max-age=300"
        return response


class VaultImportRequest(serializers.Serializer[None]):
    """Which photos go into the private space, optionally into one album."""

    album_id = serializers.IntegerField(required=False, allow_null=True)
    image_hashes = serializers.ListField(
        child=serializers.CharField(), allow_empty=False
    )


class VaultImportResponse(serializers.Serializer[None]):
    """How many photos came in, and which were skipped (no file, or already there), by image hash."""

    imported = serializers.IntegerField()
    skipped = serializers.ListField(child=serializers.CharField())


class VaultImportView(APIView):
    """Move library photos into a private-space album, by reference (2026-12-04).

    Nothing is copied: each photo becomes an item that names its file and points back at the photo,
    and the photo leaves the library's lists. Only the owner's photos are taken, and only ones that
    still have a file on disk.
    """

    permission_classes = (IsAuthenticated,)

    @extend_schema(
        request=VaultImportRequest,
        responses={200: VaultImportResponse},
    )
    def post(self, request: Request) -> Response:
        user = request_user(request)
        unlock.require_unlocked(user, token_of(request))
        data = parse_body(request, VaultImportRequest)
        album_id = data.get("album_id")
        album = album_of(user, album_id) if album_id is not None else None
        photos = list(
            Photo.objects.owned_by(user)
            .filter(image_hash__in=data["image_hashes"])
            .select_related("main_file")
        )
        result = importing.import_photos(user, album, photos)
        return Response(result)


class VaultItemsView(PaginatedViewMixin, APIView):
    """Every item of the space, across albums: the "All" view (1.6.0.27), plus direct upload."""

    permission_classes = (IsAuthenticated,)
    parser_classes = (MultiPartParser, FormParser)

    @extend_schema(
        parameters=[VAULT_TOKEN, *PAGE_PARAMETERS], responses=VaultItemPageResponse
    )
    def get(self, request: Request) -> Response:
        user = request_user(request)
        unlock.require_unlocked(user, token_of(request))
        items = VaultItem.objects.owned_by(user).all()
        page = self.paginate_queryset(items)
        serialized = VaultItemResponse(
            [item_payload(item) for item in page], many=True
        ).data
        return self.get_paginated_response(serialized)

    @extend_schema(
        request=inline_serializer(
            name="VaultDirectUploadRequest",
            fields={"file": serializers.FileField()},
        ),
        responses={201: VaultUploadResponse},
    )
    def post(self, request: Request) -> Response:
        user = request_user(request)
        unlock.require_unlocked(user, token_of(request))
        item = _store_upload(user, None, request)
        return Response({"item": item_payload(item)}, status=status.HTTP_201_CREATED)


class VaultItemDeleteView(APIView):
    """Delete one item: its row, its file and its thumbnail."""

    permission_classes = (IsAuthenticated,)

    @extend_schema(parameters=[VAULT_TOKEN], responses={204: None})
    def delete(self, request: Request, item_id: int) -> Response:
        user = request_user(request)
        unlock.require_unlocked(user, token_of(request))
        item = item_of(user, item_id)
        storage.delete_item(item)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class VaultAlbumDeleteView(APIView):
    """Delete an album and everything in it (confirmed by the client)."""

    permission_classes = (IsAuthenticated,)

    @extend_schema(parameters=[VAULT_TOKEN], responses={204: None})
    def delete(self, request: Request, album_id: int) -> Response:
        user = request_user(request)
        unlock.require_unlocked(user, token_of(request))
        album = album_of(user, album_id)
        for item in VaultItem.objects.owned_by(user).filter(album=album):
            storage.delete_item(item)
        album.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
