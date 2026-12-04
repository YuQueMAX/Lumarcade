import { Button, Group, Modal, PasswordInput, Select, Stack, Text } from "@mantine/core";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  useCreateVaultAlbumMutation,
  useImportToVaultMutation,
  useUnlockVaultMutation,
  useVaultAlbumsQuery,
} from "../../api_client/vault/hooks";
import { STORAGE_KEYS, useStoredState } from "../../util/storage";
import { DIALOG_SIZE } from "../modals/dialogSize";
import { modalTitleStyles } from "../modals/modalTitleStyles";

/** How long a grant stays usable without being used, matching the server's 3 minutes. */
const GRACE_MS = 3 * 60 * 1000;

const SavedGrant = z.object({ token: z.string(), at: z.number() });

type Props = Readonly<{
  opened: boolean;
  onClose: () => void;
  /** The photos to move in, by image hash. */
  imageHashes: string[];
  /** Called once they are in, to refresh the lists they left. */
  onImported: () => void;
}>;

/**
 * "Move to the private space" for a selection made anywhere in the library (2026-12-04).
 *
 * The space wants a grant, and the selection is usually made outside it, so the dialog asks for the
 * passphrase once and keeps the grant for the same three minutes the page does. Nothing is copied:
 * the photos leave the library's lists and the space shows their files where they already are.
 */
export function MoveToVaultModal({ opened, onClose, imageHashes, onImported }: Props) {
  const { t } = useTranslation();
  const [saved, setSaved] = useStoredState(STORAGE_KEYS.vaultGrant, SavedGrant, { token: "", at: 0 });
  const [passphrase, setPassphrase] = useState("");
  const [albumId, setAlbumId] = useState<string | null>(null);
  const grant = useMemo(() => (Date.now() - saved.at < GRACE_MS ? saved.token : ""), [saved.at, saved.token]);
  const albums = useVaultAlbumsQuery(grant);
  const unlock = useUnlockVaultMutation();
  const move = useImportToVaultMutation();
  const create = useCreateVaultAlbumMutation(grant);
  const busy = unlock.isPending || move.isPending || create.isPending;

  const options = (albums.data ?? []).map(album => ({ value: String(album.id), label: album.title }));

  useEffect(() => {
    if (albumId === null && options.length > 0) setAlbumId(options[0]?.value ?? null);
  }, [albumId, options]);

  const close = () => {
    setPassphrase("");
    setAlbumId(null);
    onClose();
  };

  const moveTo = (id: number) =>
    move.mutate(
      { albumId: id, imageHashes, grant },
      {
        onSuccess: () => {
          onImported();
          close();
        },
      }
    );

  const submit = () => {
    if (!grant) {
      unlock.mutate(passphrase, {
        onSuccess: data => {
          setSaved(() => ({ token: data.token, at: Date.now() }));
          setPassphrase("");
        },
      });
      return;
    }
    if (albumId !== null) {
      moveTo(Number(albumId));
      return;
    }
    if (options.length > 0) {
      moveTo(Number(options[0]?.value));
      return;
    }
    create.mutate(t("vault.defaultAlbum"), { onSuccess: album => moveTo(album.id) });
  };

  const count = imageHashes.length;

  return (
    <Modal
      opened={opened}
      onClose={close}
      size={DIALOG_SIZE.sm}
      title={t("vault.moveTitle", { count })}
      styles={modalTitleStyles}
    >
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          {t("vault.moveExplanation", { count })}
        </Text>
        {grant ? (
          <>
            <Select
              label={t("vault.albumOptional")}
              placeholder={t("vault.defaultAlbum")}
              data={options}
              value={albumId}
              onChange={setAlbumId}
              clearable
              searchable
            />
            <Text size="xs" c="dimmed">
              {t("vault.defaultAlbumHint")}
            </Text>
          </>
        ) : (
          <PasswordInput
            label={t("vault.passphrase")}
            value={passphrase}
            onChange={event => setPassphrase(event.currentTarget.value)}
            data-autofocus
          />
        )}
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={close}>
            {t("cancel")}
          </Button>
          <Button onClick={submit} loading={busy} aria-disabled={!grant && passphrase.length === 0}>
            {grant ? t("vault.moveConfirm", { count }) : t("vault.unlock")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
