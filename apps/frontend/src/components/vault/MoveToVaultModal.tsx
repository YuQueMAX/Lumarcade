import { Button, Group, Modal, PasswordInput, Progress, Select, Stack, Text } from "@mantine/core";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PhotoSelection } from "../../api_client/photos/photoSelection";
import { useImportToVaultMutation, useUnlockVaultMutation, useVaultAlbumsQuery } from "../../api_client/vault/hooks";
import { STORAGE_KEYS, useStoredState } from "../../util/storage";
import { DIALOG_SIZE } from "../modals/dialogSize";
import { modalTitleStyles } from "../modals/modalTitleStyles";

/** How long a grant stays usable without being used, matching the server's 3 minutes. */
const GRACE_MS = 3 * 60 * 1000;
const CHUNK_SIZE = 20;

const SavedGrant = z.object({ token: z.string(), at: z.number() });

type Props = Readonly<{
  opened: boolean;
  onClose: () => void;
  /** The photos to move in (explicit hashes or select-all query). */
  selection: PhotoSelection;
  /** Number of selected items shown in the confirmation copy. */
  count: number;
  /** Called once they are in, to refresh the lists they left. */
  onImported: () => void;
}>;

/**
 * "Move to the private space" for a selection made anywhere in the library, with live progress.
 */
export function MoveToVaultModal({ opened, onClose, selection, count, onImported }: Props) {
  const { t } = useTranslation();
  const [saved, setSaved] = useStoredState(STORAGE_KEYS.vaultGrant, SavedGrant, { token: "", at: 0 });
  const [passphrase, setPassphrase] = useState("");
  const [albumId, setAlbumId] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; indeterminate: boolean } | null>(null);
  const grant = useMemo(() => (Date.now() - saved.at < GRACE_MS ? saved.token : ""), [saved.at, saved.token]);
  const albums = useVaultAlbumsQuery(grant);
  const unlock = useUnlockVaultMutation();
  const move = useImportToVaultMutation();
  const busy = unlock.isPending || move.isPending || progress !== null;

  const options = (albums.data ?? []).map(album => ({ value: String(album.id), label: album.title }));

  const close = () => {
    if (busy) return;
    setPassphrase("");
    setAlbumId(null);
    setProgress(null);
    onClose();
  };

  const runMove = async (targetAlbumId: number | null) => {
    try {
      if (selection.select_all) {
        setProgress({ done: 0, total: count, indeterminate: true });
        await move.mutateAsync({ albumId: targetAlbumId, selection, grant });
      } else {
        const hashes = selection.image_hashes;
        const total = hashes.length;
        setProgress({ done: 0, total, indeterminate: false });
        for (let i = 0; i < total; i += CHUNK_SIZE) {
          const chunk = hashes.slice(i, i + CHUNK_SIZE);
          await move.mutateAsync({
            albumId: targetAlbumId,
            selection: { image_hashes: chunk },
            grant,
          });
          setProgress({ done: Math.min(i + chunk.length, total), total, indeterminate: false });
        }
      }
      setProgress(null);
      onImported();
      setPassphrase("");
      setAlbumId(null);
      onClose();
    } catch {
      setProgress(null);
    }
  };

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
    void runMove(albumId !== null ? Number(albumId) : null);
  };

  const pct =
    progress && !progress.indeterminate && progress.total > 0
      ? Math.round((progress.done / progress.total) * 100)
      : 100;

  return (
    <Modal
      opened={opened}
      onClose={close}
      closeOnClickOutside={!busy}
      closeOnEscape={!busy}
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
              disabled={busy}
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
        {progress ? (
          <Stack gap={4}>
            <Text size="xs" c="dimmed">
              {progress.indeterminate
                ? t("vault.movingAllProgress", { count: progress.total })
                : t("vault.movingProgress", { done: progress.done, total: progress.total })}
            </Text>
            <Progress value={pct} animated striped={progress.indeterminate} />
          </Stack>
        ) : null}
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={close} disabled={busy}>
            {t("cancel")}
          </Button>
          <Button onClick={submit} loading={busy} disabled={!grant && passphrase.length === 0}>
            {grant ? t("vault.moveConfirm", { count }) : t("vault.unlock")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
