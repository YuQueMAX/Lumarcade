import { Button, FileButton, Group, Modal, Select, Stack, Text, TextInput } from "@mantine/core";
import { IconFolder, IconUpload as Upload } from "@tabler/icons-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLibraryFoldersQuery } from "../../api_client/user/hooks/useLibraryFolders";
import { DIALOG_SIZE } from "../modals/dialogSize";
import { modalTitleStyles } from "../modals/modalTitleStyles";
import { UPLOAD_ACCEPT } from "./uploadAccept";
import { useUpload } from "./UploadContext";

const DEFAULT_UPLOAD_OPTION = "__default_upload__";
const ACCEPT_STRING = Object.entries(UPLOAD_ACCEPT)
  .flatMap(([mime, exts]) => (exts.length > 0 ? exts : [mime]))
  .join(",");

type Props = Readonly<{
  opened: boolean;
  onClose: () => void;
}>;

export function LibraryUploadModal({ opened, onClose }: Props) {
  const { t } = useTranslation();
  const { start } = useUpload();
  const foldersQuery = useLibraryFoldersQuery("self", opened);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFolder, setSelectedFolder] = useState<string>(DEFAULT_UPLOAD_OPTION);
  const [subfolder, setSubfolder] = useState("");
  const [files, setFiles] = useState<File[]>([]);

  const availableFolders = useMemo(
    () => (foldersQuery.data?.folders ?? []).filter(folder => folder.available),
    [foldersQuery.data]
  );

  useEffect(() => {
    if (opened && selectedFolder === DEFAULT_UPLOAD_OPTION && availableFolders.length > 0) {
      const first = availableFolders[0];
      if (first) setSelectedFolder(first.path);
    }
  }, [opened, selectedFolder, availableFolders]);

  const folderOptions = useMemo(
    () => [
      ...availableFolders.map(folder => ({ value: folder.path, label: folder.path })),
      { value: DEFAULT_UPLOAD_OPTION, label: t("upload.targetFolderDefault") },
    ],
    [availableFolders, t]
  );

  const close = () => {
    setFiles([]);
    setSubfolder("");
    onClose();
  };

  const handleStart = () => {
    if (files.length === 0) return;
    const targetFolder = selectedFolder === DEFAULT_UPLOAD_OPTION ? undefined : selectedFolder;
    const cleanSub = subfolder.trim() || undefined;
    start(files, undefined, cleanSub, targetFolder);
    close();
  };

  return (
    <Modal
      opened={opened}
      onClose={close}
      size={DIALOG_SIZE.sm}
      title={t("upload.modalTitle")}
      styles={modalTitleStyles}
    >
      <Stack gap="sm">
        <Select
          label={t("upload.targetFolder")}
          data={folderOptions}
          value={selectedFolder}
          onChange={val => setSelectedFolder(val ?? DEFAULT_UPLOAD_OPTION)}
        />
        <TextInput
          label={t("upload.subfolder")}
          placeholder={t("upload.subfolderPlaceholder")}
          value={subfolder}
          onChange={event => setSubfolder(event.currentTarget.value)}
        />
        <Text size="xs" c="dimmed">
          {t("upload.targetFolderHint")}
        </Text>

        <Group gap="xs" align="center" wrap="wrap">
          <FileButton
            onChange={picked => setFiles((picked ?? []).filter(file => file !== null))}
            accept={ACCEPT_STRING}
            multiple
          >
            {props => (
              <Button {...props} variant="light" leftSection={<Upload size={16} />}>
                {t("upload.pickFiles")}
              </Button>
            )}
          </FileButton>
          <Button
            variant="default"
            leftSection={<IconFolder size={16} />}
            onClick={() => folderInputRef.current?.click()}
          >
            {t("upload.pickFolder")}
          </Button>
          <input
            ref={folderInputRef}
            type="file"
            hidden
            multiple
            {...({ webkitdirectory: "" } as Record<string, string>)}
            onChange={event => {
              const list = Array.from(event.currentTarget.files ?? []);
              if (list.length > 0) setFiles(list);
              event.currentTarget.value = "";
            }}
          />
          {files.length > 0 ? (
            <Text size="sm" c="dimmed">
              {t("upload.selectedCount", { count: files.length })}
            </Text>
          ) : null}
        </Group>

        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={close}>
            {t("cancel")}
          </Button>
          <Button onClick={handleStart} disabled={files.length === 0}>
            {t("upload.startUpload")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
