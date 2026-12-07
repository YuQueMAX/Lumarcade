import type { VaultItem } from "@librephotos/api-client";
import { ActionIcon, Alert, Button, Group, Progress, Stack, Text, Tooltip } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconKey as Key, IconPlus as Plus, IconTrash as Trash, IconUpload as Upload } from "@tabler/icons-react";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  useCreateVaultAlbumMutation,
  useDeleteVaultAlbumMutation,
  useMoveOutVaultItemsMutation,
  usePurgeVaultItemsMutation,
  useTrashVaultItemsMutation,
  useVaultAlbumsQuery,
  useVaultItemsQuery,
  useVaultTrashedItemsQuery,
} from "../../api_client/vault/hooks";
import { ConfirmPopover } from "../sharing/ConfirmPopover";
import classes from "./VaultBrowser.module.css";
import { VaultItemTile } from "./VaultItemTile";
import { NewVaultAlbumModal, VaultPassphraseModal, VaultSelectionBar } from "./VaultSelectionBar";
import { VaultUploadModal } from "./VaultUploadModal";
import { VaultViewer } from "./VaultViewer";

type VaultView = "all" | "trash" | number;

/**
 * The unlocked private space: opens straight into a native-style 1:1 square photo grid with
 * optional sub-albums, its own protected trash tab, folder-aware uploads with progress, and
 * move-out back to the main library.
 */
export function VaultBrowser({ grant, onLock }: Readonly<{ grant: string; onLock: () => void }>) {
  const { t } = useTranslation();
  const [view, setView] = useState<VaultView>("all");
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [previewId, setPreviewId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());
  const [uploadedCount, setUploadedCount] = useState<number | null>(null);
  const [newAlbumOpen, { open: openNewAlbum, close: closeNewAlbum }] = useDisclosure(false);
  const [newAlbumTitle, setNewAlbumTitle] = useState("");
  const [uploadOpen, { open: openUpload, close: closeUpload }] = useDisclosure(false);
  const [passphraseOpen, { open: openPassphrase, close: closePassphrase }] = useDisclosure(false);

  const selectedAlbumId = typeof view === "number" ? view : null;
  const inTrash = view === "trash";

  const albums = useVaultAlbumsQuery(grant);
  const allItems = useVaultItemsQuery(null, grant);
  const trashedItems = useVaultTrashedItemsQuery(grant);
  const albumItems = useVaultItemsQuery(selectedAlbumId, grant);
  const activeQuery = inTrash ? trashedItems : selectedAlbumId === null ? allItems : albumItems;

  const createAlbum = useCreateVaultAlbumMutation(grant, { reportsErrors: true });
  const trashItems = useTrashVaultItemsMutation(grant, { reportsErrors: true });
  const moveOutItems = useMoveOutVaultItemsMutation(grant, { reportsErrors: true });
  const purgeItems = usePurgeVaultItemsMutation(grant, { reportsErrors: true });
  const deleteAlbum = useDeleteVaultAlbumMutation(grant, { reportsErrors: true });

  const albumList = albums.data ?? [];
  const itemList = activeQuery.data ?? [];
  const totalCount = allItems.data?.length ?? 0;
  const trashCount = trashedItems.data?.length ?? 0;
  const selectedAlbum = albumList.find(album => album.id === selectedAlbumId);
  const selectionMode = selectedIds.size > 0;
  const batchBusy = trashItems.isPending || moveOutItems.isPending || purgeItems.isPending;

  useEffect(() => {
    if (previewId === null) return;
    const stop = () => setPreviewId(null);
    window.addEventListener("scroll", stop, { passive: true });
    return () => window.removeEventListener("scroll", stop);
  }, [previewId]);

  useEffect(() => {
    if (!selectionMode || viewerIndex !== null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedIds(new Set());
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selectionMode, viewerIndex]);

  const switchView = (next: VaultView) => {
    setView(next);
    setViewerIndex(null);
    setPreviewId(null);
    setSelectedIds(new Set());
    setUploadedCount(null);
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

  const clearSelection = () => setSelectedIds(new Set());
  const stepViewer = () => {
    const remaining = itemList.length - 1;
    setViewerIndex(remaining === 0 ? null : Math.min(viewerIndex ?? 0, remaining - 1));
  };

  const handleViewerDelete = (item: VaultItem) =>
    inTrash
      ? purgeItems.mutate([item.id], { onSuccess: stepViewer })
      : trashItems.mutate({ itemIds: [item.id], trashed: true }, { onSuccess: stepViewer });

  const submitNewAlbum = () => {
    const trimmed = newAlbumTitle.trim();
    if (!trimmed) return;
    createAlbum.mutate(trimmed, {
      onSuccess: album => {
        setNewAlbumTitle("");
        closeNewAlbum();
        switchView(album.id);
      },
    });
  };

  return (
    <Stack gap="sm">
      <div className={classes.toolbar}>
        <div className={classes.albums}>
          <Button variant={view === "all" ? "filled" : "light"} size="compact-sm" onClick={() => switchView("all")}>
            {t("vault.all")} ({totalCount})
          </Button>
          {albumList.map(album => (
            <Button
              key={album.id}
              variant={view === album.id ? "filled" : "light"}
              size="compact-sm"
              onClick={() => switchView(album.id)}
            >
              {album.title} ({album.item_count})
            </Button>
          ))}
          <Tooltip label={t("vault.newAlbum")}>
            <ActionIcon variant="light" size="md" aria-label={t("vault.newAlbum")} onClick={openNewAlbum}>
              <Plus size={16} />
            </ActionIcon>
          </Tooltip>
          <Button
            variant={inTrash ? "filled" : "subtle"}
            color={inTrash ? "red" : "gray"}
            size="compact-sm"
            leftSection={<Trash size={14} />}
            onClick={() => switchView("trash")}
          >
            {t("vault.trash")} ({trashCount})
          </Button>
        </div>

        <Group gap="xs" wrap="nowrap">
          {!inTrash ? (
            <Button size="compact-md" leftSection={<Upload size={16} />} onClick={openUpload}>
              {t("vault.uploadFiles")}
            </Button>
          ) : null}

          {selectedAlbumId !== null ? (
            <ConfirmPopover
              message={t("vault.deleteAlbumBody", { title: selectedAlbum?.title ?? "" })}
              confirmLabel={t("delete")}
              color="red"
              tooltip={t("vault.deleteAlbum")}
              onConfirm={() => deleteAlbum.mutate(selectedAlbumId, { onSuccess: () => switchView("all") })}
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

      {batchBusy ? (
        <Stack gap={4}>
          <Text size="xs" c="dimmed">
            {t("vault.processingBatch", { count: Math.max(1, selectedIds.size) })}
          </Text>
          <Progress value={100} animated striped />
        </Stack>
      ) : null}

      {uploadedCount !== null ? (
        <Alert color="green" variant="light" py="xs" withCloseButton onClose={() => setUploadedCount(null)}>
          {t("vault.uploadedCount", { count: uploadedCount })}
        </Alert>
      ) : null}

      {activeQuery.isPending ? (
        <Text size="sm" c="dimmed" className={classes.empty}>
          {t("vault.loading")}
        </Text>
      ) : itemList.length === 0 ? (
        <Text size="sm" c="dimmed" className={classes.empty}>
          {inTrash ? t("vault.emptyTrash") : view === "all" ? t("vault.emptySpace") : t("vault.emptyAlbum")}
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
          inTrash={inTrash}
          busy={batchBusy}
          onToggleAll={
            selectedIds.size === itemList.length
              ? clearSelection
              : () => setSelectedIds(new Set(itemList.map(i => i.id)))
          }
          onMoveOut={() => moveOutItems.mutate([...selectedIds], { onSuccess: clearSelection })}
          onTrash={() => trashItems.mutate({ itemIds: [...selectedIds], trashed: true }, { onSuccess: clearSelection })}
          onRestore={() =>
            trashItems.mutate({ itemIds: [...selectedIds], trashed: false }, { onSuccess: clearSelection })
          }
          onPurge={() => purgeItems.mutate([...selectedIds], { onSuccess: clearSelection })}
          onClear={clearSelection}
        />
      ) : null}

      {viewerIndex !== null && itemList[viewerIndex] ? (
        <VaultViewer
          items={itemList}
          index={viewerIndex}
          inTrash={inTrash}
          onClose={() => setViewerIndex(null)}
          onIndex={setViewerIndex}
          onDelete={handleViewerDelete}
          onMoveOut={inTrash ? undefined : item => moveOutItems.mutate([item.id], { onSuccess: stepViewer })}
          onRestore={
            inTrash
              ? item => trashItems.mutate({ itemIds: [item.id], trashed: false }, { onSuccess: stepViewer })
              : undefined
          }
          deleting={batchBusy}
        />
      ) : null}

      <VaultUploadModal
        opened={uploadOpen}
        onClose={closeUpload}
        albumId={selectedAlbumId}
        grant={grant}
        onUploaded={setUploadedCount}
      />

      <NewVaultAlbumModal
        opened={newAlbumOpen}
        onClose={closeNewAlbum}
        title={newAlbumTitle}
        onTitleChange={setNewAlbumTitle}
        loading={createAlbum.isPending}
        onSubmit={submitNewAlbum}
      />

      <VaultPassphraseModal
        opened={passphraseOpen}
        onClose={closePassphrase}
        onChanged={() => {
          closePassphrase();
          onLock();
        }}
      />
    </Stack>
  );
}
