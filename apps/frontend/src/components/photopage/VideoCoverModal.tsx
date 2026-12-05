import { type Photo } from "@librephotos/api-client";
import { Button, Group, Modal, Stack, Text } from "@mantine/core";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { mediaUrl } from "../../api_client/media/mediaUrl";
import { useSetPhotoCoverMutation } from "../../api_client/photos/hooks";
import { formatVideoTime } from "../../util/dateUtils";
import classes from "./VideoCoverModal.module.css";

const FRACTIONS = [0.25, 0.4, 0.55, 0.7];

function candidateSeconds(duration: number): number[] {
  if (duration <= 0) return [0];
  return FRACTIONS.map(fraction => Math.min(Math.max(duration * fraction, 1), Math.max(duration - 0.5, 0)));
}

function initialSeconds(photo: Photo, duration: number): number {
  if (photo.video_cover_seconds != null) return photo.video_cover_seconds;
  if (duration <= 0) return 0;
  return Math.min(Math.max(duration * 0.25, 3), 600);
}

type Props = Readonly<{
  photo: Photo;
  opened: boolean;
  onClose: () => void;
}>;

export function VideoCoverModal({ photo, opened, onClose }: Props) {
  const { t } = useTranslation();
  const duration = Number(photo.video_length ?? 0);
  const [seconds, setSeconds] = useState(() => initialSeconds(photo, duration));
  const video = useRef<HTMLVideoElement | null>(null);
  const save = useSetPhotoCoverMutation();
  const candidates = candidateSeconds(duration);

  useEffect(() => {
    if (opened) setSeconds(initialSeconds(photo, duration));
  }, [opened, photo, duration]);

  useEffect(() => {
    const element = video.current;
    if (element && opened && Math.abs(element.currentTime - seconds) > 0.1) {
      element.currentTime = seconds;
    }
  }, [seconds, opened]);

  return (
    <Modal opened={opened} onClose={onClose} title={t("photopage.cover.title")} size="lg">
      <Stack gap="sm">
        <video
          ref={video}
          src={mediaUrl.video(photo.image_hash)}
          preload="metadata"
          muted
          playsInline
          className={classes.video}
          onLoadedMetadata={() => {
            if (video.current) video.current.currentTime = seconds;
          }}
        />
        <Text size="xs" c="dimmed">
          {t("photopage.cover.hint")}
        </Text>
        <Group gap="xs">
          {candidates.map(candidate => (
            <Button
              key={candidate}
              size="xs"
              variant={Math.abs(candidate - seconds) < 0.5 ? "filled" : "default"}
              onClick={() => setSeconds(candidate)}
            >
              {formatVideoTime(candidate)}
            </Button>
          ))}
        </Group>
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button
            loading={save.isPending}
            onClick={() =>
              save.mutate(
                { photoId: photo.id, seconds },
                {
                  onSuccess: onClose,
                }
              )
            }
          >
            {t("photopage.cover.save")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
