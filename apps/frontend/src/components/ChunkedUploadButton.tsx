import { ActionIcon, Indicator, Tooltip } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconUpload as Upload } from "@tabler/icons-react";
import React from "react";
import { useTranslation } from "react-i18next";
import { useUpload } from "./upload";
import { LibraryUploadModal } from "./upload/LibraryUploadModal";
import { useCanUpload } from "./upload/useCanUpload";

/**
 * The header's upload tile: opens the upload modal where the user picks files/folders and destination.
 * Dropped files are taken anywhere in the app by `UploadDropTarget`, which also keeps a drop from
 * opening the file in the tab.
 */
export function ChunkedUploadButton() {
  const { t } = useTranslation();
  const availability = useCanUpload();
  const { isUploading } = useUpload();
  const [opened, { open, close }] = useDisclosure(false);
  const ready = availability === "ready";

  if (availability === "off") {
    return null;
  }

  const uploadContent = (
    <div style={{ alignItems: "center", display: "flex" }}>
      {/* Same round 36px button and 20px glyph as the colour scheme toggle beside it.
          A block Indicator gave the button a line box that lifted it ~2px. */}
      <Indicator processing disabled={!isUploading} size={8} offset={3} style={{ display: "flex" }}>
        <ActionIcon
          color="gray"
          variant="subtle"
          size={36}
          radius="xl"
          onClick={ready ? open : undefined}
          disabled={!ready}
          style={!ready ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
          aria-label={t("upload.button")}
        >
          <Upload size={20} stroke={1.75} />
        </ActionIcon>
      </Indicator>
      {ready && <LibraryUploadModal opened={opened} onClose={close} />}
    </div>
  );

  if (!ready) {
    return <Tooltip label={t("toasts.scan_directory_required")}>{uploadContent}</Tooltip>;
  }

  return uploadContent;
}
