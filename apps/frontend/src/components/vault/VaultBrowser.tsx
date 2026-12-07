import type { VaultItem } from "@librephotos/api-client";
import { ActionIcon, Alert, Button, FileButton, Group, Modal, Stack, Text, TextInput, Tooltip } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  IconCheck as Check,
  IconX as Close,
  IconKey as Key,
  IconPlus as Plus,
  IconChecks as SelectAll,
  IconTrash as Trash,
  IconUpload as Upload,
} from "@tabler/icons-react";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  useCreateVaultAlbumMutation,
  useDeleteVaultAlbumMutation,
  useDeleteVaultItemMutation,
  useDeleteVaultItemsMutation,
  useUploadVaultItemsMutation,
  useVaultAlbumsQuery,
  useVaultItemsQuery,
} from "../../api_client/vault/hooks";
import { DIALOG_SIZE } from "../modals/dialogSize";
import { modalTitleStyles } from "../modals/modalTitleStyles";
import { ConfirmPopover } from "../sharing/ConfirmPopover";
import classes from "./VaultBrowser.module.css";
import { VaultItemTile } from "./VaultItemTile";
import { VaultChangePassphrase } from "./VaultUnlockPanel";
import { VaultViewer } from "./VaultViewer";

function VaultSelectionBar({
  count,
  allSelected,
  deleting,
  onToggleAll,
  onDelete,
  onClear,
}: Readonly<{
  count: number;
  allSelected: boolean;
  deleting: boolean;
  onToggleAll: () => void;
  onDelete: () => void;
  onClear: () => void;
}>) {
  const { t } = useTranslation();
  return (
    <div className={classes.selectionBar} role="toolbar" aria-label={t("vault.select")}>
      <Group gap={6} wrap="nowrap">
        <Check size={16} />
        <Text size="sm" fw={600}>
          {count}
        </Text>
      </Group>
      <Button variant="subtle" size="compact-sm" leftSection={<SelectAll size={15} />} onClick={onToggleAll}>
        {allSelected ? t("vault.deselect") : t("vault.selectAll")}
      </Button>
      <ConfirmPopover
        message={t("vault.deleteItemBody")}
        confirmLabel={t("delete")}
        color="red"
        tooltip={t("delete")}
        onConfirm={onDelete}
      >
        <Button variant="filled" color="red" size="compact-sm" leftSection={<Trash size={15} />} loading={deleting}>
          {t("delete")}
        </Button>
      </ConfirmPopover>
      <ActionIcon variant="subtle" size="sm" aria-label={t("cancel")} onClick={onClear}>
        <Close size={16} />
      </ActionIcon>
    </div>
  );
}

/**
 * The unlocked private space: opens straight into a native-style 1:1 square photo grid where you
 * can upload immediately without creating an album first. Sub-albums and passphrase settings stay
 * tucked into lightweight toolbar controls.
 */
export function VaultBrowser({ grant, onLock }: Readonly<{ grant: string; onLock: () => void }>) {
  const { t } = useTranslation();
  // null is the "All" view: every item in the vault, including ones not placed in a sub-album.
  const [selectedAlbumId, setSelectedAlbumId] = useState<number | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [previewId, setPreviewId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());
  const [newAlbumOpen, { open: openNewAlbum, close: closeNewAlbum }] = useDisclosure(false);
  const [newAlbumTitle, setNewAlbumTitle] = useState("");
  const [passphraseOpen, { open: openPassphrase, close: closePassphrase }] = useDisclosure(false);

  const albums = useVaultAlbumsQuery(grant);
  const allItems = useVaultItemsQuery(null, grant);
  const albumItems = useVaultItemsQuery(selectedAlbumId, grant);
  const activeItems = selectedAlbumId === null ? allItems : albumItems;

  const createAlbum = useCreateVaultAlbumMutation(grant, { reportsErrors: true });
  const upload = useUploadVaultItemsMutation(selectedAlbumId, grant, { reportsErrors: true });
  const deleteItem = useDeleteVaultItemMutation(grant, { reportsErrors: true });
  const deleteItems = useDeleteVaultItemsMutation(grant, { reportsErrors: true });
  const deleteAlbum = useDeleteVaultAlbumMutation(grant, { reportsErrors: true });

  const albumList = albums.data ?? [];
  const itemList = activeItems.data ?? [];
  const totalCount = allItems.data?.length ?? 0;
  const selectedAlbum = albumList.find(album => album.id === selectedAlbumId);
  const selectionMode = selectedIds.size > 0;

  // Stop touch video preview when the user scrolls the gallery.
  useEffect(() => {
    if (previewId === null) return;
    const stop = () => setPreviewId(null);
    window.addEventListener("scroll", stop, { passive: true });
    return () => window.removeEventListener("scroll", stop);
  }, [previewId]);

  // Esc clears multi-selection (when the lightbox is closed).
  useEffect(() => {
    if (!selectionMode || viewerIndex !== null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedIds(new Set());
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selectionMode, viewerIndex]);

  const switchAlbum = (albumId: number | null) => {
    setSelectedAlbumId(albumId);
    setViewerIndex(null);
    setPreviewId(null);
    setSelectedIds(new Set());
  };

  const toggleSelect = (id: number) => {
    setPreviewId(null);
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(itemList.map(item => item.id)));
  const clearSelection = () => setSelectedIds(new Set());

  const deleteViewed = (item: VaultItem) => {
    deleteItem.mutate(item.id, {
      onSuccess: () => {
        const remaining = itemList.length - 1;
        setViewerIndex(remaining === 0 ? null : Math.min(viewerIndex ?? 0, remaining - 1));
      },
    });
  };

  const deleteSelected = () => {
    const ids = [...selectedIds];
    if (ids.length === 0) return;
    deleteItems.mutate(ids, { onSuccess: clearSelection });
  };

  const removeAlbum = () => {
    if (selectedAlbumId === null) return;
    deleteAlbum.mutate(selectedAlbumId, { onSuccess: () => switchAlbum(null) });
  };

  const submitNewAlbum = () => {
    const trimmed = newAlbumTitle.trim();
    if (!trimmed) return;
    createAlbum.mutate(trimmed, {
      onSuccess: album => {
        setNewAlbumTitle("");
        closeNewAlbum();
        switchAlbum(album.id);
      },
    });
  };

  return (
    <Stack gap="sm">
      <div className={classes.toolbar}>
        <div className={classes.albums}>
          <Button
            variant={selectedAlbumId === null ? "filled" : "light"}
            size="compact-sm"
            onClick={() => switchAlbum(null)}
          >
            {t("vault.all")} ({totalCount})
          </Button>
          {albumList.map(album => (
            <Button
              key={album.id}
              variant={selectedAlbumId === album.id ? "filled" : "light"}
              size="compact-sm"
              onClick={() => switchAlbum(album.id)}
            >
              {album.title} ({album.item_count})
            </Button>
          ))}
          <Tooltip label={t("vault.newAlbum")}>
            <ActionIcon variant="light" size="md" aria-label={t("vault.newAlbum")} onClick={openNewAlbum}>
              <Plus size={16} />
            </ActionIcon>
          </Tooltip>
        </div>

        <Group gap="xs" wrap="nowrap">
          <FileButton
            onChange={files => {
              const list = (files ?? []).filter(file => file !== null);
              if (list.length > 0) upload.mutate(list);
            }}
            accept="image/*,video/*"
            multiple
          >
            {props => (
              <Button {...props} size="compact-md" leftSection={<Upload size={16} />} loading={upload.isPending}>
                {t("vault.uploadFiles")}
              </Button>
            )}
          </FileButton>

          {selectedAlbumId !== null ? (
            <ConfirmPopover
              message={t("vault.deleteAlbumBody", { title: selectedAlbum?.title ?? "" })}
              confirmLabel={t("delete")}
              color="red"
              tooltip={t("vault.deleteAlbum")}
              onConfirm={removeAlbum}
            >
              <ActionIcon
                variant="default"
                color="red"
                size="md"
                loading={deleteAlbum.isPending}
                aria-label={t("vault.deleteAlbum")}
              >
                <Trash size={16} />
              </ActionIcon>
            </ConfirmPopover>
          ) : null}

          <Tooltip label={t("vault.changePassphrase")}>
            <ActionIcon variant="default" size="md" aria-label={t("vault.changePassphrase")} onClick={openPassphrase}>
              <Key size={16} />
            </ActionIcon>
          </Tooltip>
        </Group>
      </div>

      {upload.isSuccess ? (
        <Alert color="green" variant="light" py="xs">
          {t("vault.uploadedCount", { count: upload.data })}
        </Alert>
      ) : null}

      {activeItems.isPending ? (
        <Text size="sm" c="dimmed" className={classes.empty}>
          {t("vault.loading")}
        </Text>
      ) : itemList.length === 0 ? (
        <Text size="sm" c="dimmed" className={classes.empty}>
          {selectedAlbumId === null ? t("vault.emptySpace") : t("vault.emptyAlbum")}
        </Text>
      ) : (
        <div className={classes.grid}>
          {itemList.map((item, index) => (
            <VaultItemTile
              key={item.id}
              item={item}
              selected={selectedIds.has(item.id)}
              selectionMode={selectionMode}
              previewing={previewId === item.id}
              onPreviewStart={setPreviewId}
              onPreviewStop={id => setPreviewId(cur => (cur === id ? null : cur))}
              onToggleSelect={toggleSelect}
              onOpen={() => {
                setPreviewId(null);
                setViewerIndex(index);
              }}
            />
          ))}
        </div>
      )}

      {selectionMode ? (
        <VaultSelectionBar
          count={selectedIds.size}
          allSelected={selectedIds.size === itemList.length}
          deleting={deleteItems.isPending}
          onToggleAll={selectedIds.size === itemList.length ? clearSelection : selectAll}
          onDelete={deleteSelected}
          onClear={clearSelection}
        />
      ) : null}

      {viewerIndex !== null && itemList[viewerIndex] ? (
        <VaultViewer
          items={itemList}
          index={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onIndex={setViewerIndex}
          onDelete={deleteViewed}
          deleting={deleteItem.isPending}
        />
      ) : null}

      <Modal
        opened={newAlbumOpen}
        onClose={closeNewAlbum}
        size={DIALOG_SIZE.sm}
        title={t("vault.newAlbum")}
        styles={modalTitleStyles}
      >
        <Stack gap="sm">
          <TextInput
            label={t("vault.albumName")}
            value={newAlbumTitle}
            onChange={event => setNewAlbumTitle(event.currentTarget.value)}
            onKeyDown={event => {
              if (event.key === "Enter") submitNewAlbum();
            }}
            data-autofocus
          />
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={closeNewAlbum}>
              {t("cancel")}
            </Button>
            <Button loading={createAlbum.isPending} disabled={!newAlbumTitle.trim()} onClick={submitNewAlbum}>
              {t("vault.createAlbum")}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={passphraseOpen}
        onClose={closePassphrase}
        size={DIALOG_SIZE.sm}
        title={t("vault.changePassphrase")}
        styles={modalTitleStyles}
      >
        <VaultChangePassphrase
          onChanged={() => {
            closePassphrase();
            onLock();
          }}
        />
      </Modal>
    </Stack>
  );
}
