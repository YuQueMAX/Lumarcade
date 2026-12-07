import { ActionIcon, Center, Menu, Text } from "@mantine/core";
import { IconGauge, IconPictureInPicture } from "@tabler/icons-react";
import React from "react";
import { useTranslation } from "react-i18next";
import { formatSeekDistance } from "./videoFailure";
import classes from "./VideoPlayer.module.css";

export function PlaybackMenu({ videoRef }: Readonly<{ videoRef: React.RefObject<HTMLVideoElement | null> }>) {
  const { t } = useTranslation();
  return (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <ActionIcon
          variant="light"
          color="gray"
          size="sm"
          aria-label={t("lightbox.video.speed")}
          className={classes.speed}
        >
          <IconGauge size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        {[0.5, 1, 1.5, 2].map(rate => (
          <Menu.Item
            key={rate}
            onClick={() => {
              if (videoRef.current) videoRef.current.playbackRate = rate;
            }}
          >
            {rate === 1 ? t("lightbox.video.speednormal") : `${rate}×`}
          </Menu.Item>
        ))}
        {document.pictureInPictureEnabled && (
          <Menu.Item
            leftSection={<IconPictureInPicture size={14} />}
            onClick={() => void videoRef.current?.requestPictureInPicture()}
          >
            {t("lightbox.video.pip")}
          </Menu.Item>
        )}
      </Menu.Dropdown>
    </Menu>
  );
}

export function SeekHintOverlay({ hint }: Readonly<{ hint: { seconds: number } | "unavailable" | null }>) {
  const { t } = useTranslation();
  if (hint === null) return null;
  return (
    <Center style={{ position: "absolute", inset: 0, zIndex: 2, pointerEvents: "none" }}>
      <Text
        size="xl"
        fw={600}
        c="white"
        style={{ background: "var(--app-scrim-black-65)", borderRadius: 8, padding: "8px 16px" }}
      >
        {hint === "unavailable" ? t("lightbox.video.seekunavailable") : formatSeekDistance(hint.seconds)}
      </Text>
    </Center>
  );
}
