from __future__ import annotations

from rest_framework import serializers


class PhotoCoverRequest(serializers.Serializer):
    seconds = serializers.FloatField(min_value=0)


class PhotoCoverResponse(serializers.Serializer):
    cover_seconds = serializers.FloatField()
