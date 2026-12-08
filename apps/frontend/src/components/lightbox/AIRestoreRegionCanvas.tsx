import type { AIRestoreRegion } from "@librephotos/api-client";
import { Button, Group, Stack, Text } from "@mantine/core";
import { IconClock, IconMaximize } from "@tabler/icons-react";
import React, { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { mediaUrl } from "../../api_client/media/mediaUrl";
import { convertedUrl, needsConversion } from "../../util/videoPlayback";
import classes from "./AIRestoreRegionCanvas.module.css";

type Props = Readonly<{
  imageHash: string;
  isVideo: boolean;
  videoPlaybackType?: string | null;
  region: AIRestoreRegion;
  onChangeRegion: (next: AIRestoreRegion) => void;
  startTime: number;
  onChangeStartTime: (seconds: number) => void;
}>;

type Point = { x: number; y: number };

const FULL_FRAME: AIRestoreRegion = { left: 0, top: 0, right: 1, bottom: 1 };
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function rectFromPoints(a: Point, b: Point): AIRestoreRegion {
  return {
    left: clamp01(Math.min(a.x, b.x)),
    top: clamp01(Math.min(a.y, b.y)),
    right: clamp01(Math.max(a.x, b.x)),
    bottom: clamp01(Math.max(a.y, b.y)),
  };
}

export function AIRestoreRegionCanvas({
  imageHash,
  isVideo,
  videoPlaybackType,
  region,
  onChangeRegion,
  startTime,
  onChangeStartTime,
}: Props) {
  const { t } = useTranslation();
  const overlayRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [dragStart, setDragStart] = useState<Point | null>(null);
  const [dragCurrent, setDragCurrent] = useState<Point | null>(null);

  const pointOf = useCallback((event: React.PointerEvent): Point | null => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return {
      x: clamp01((event.clientX - rect.left) / rect.width),
      y: clamp01((event.clientY - rect.top) / rect.height),
    };
  }, []);

  const handlePointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.preventDefault();
    const p = pointOf(event);
    if (!p) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setDragStart(p);
    setDragCurrent(p);
  };

  const handlePointerMove = (event: React.PointerEvent) => {
    if (!dragStart) return;
    event.preventDefault();
    const p = pointOf(event);
    if (p) setDragCurrent(p);
  };

  const handlePointerUp = (event: React.PointerEvent) => {
    if (!dragStart) return;
    event.preventDefault();
    const end = pointOf(event) ?? dragCurrent;
    setDragStart(null);
    setDragCurrent(null);
    if (!end) return;
    const next = rectFromPoints(dragStart, end);
    if (next.right - next.left >= 0.03 && next.bottom - next.top >= 0.03) {
      onChangeRegion(next);
    }
  };

  const activeBox = dragStart && dragCurrent ? rectFromPoints(dragStart, dragCurrent) : region;
  const isFullFrame =
    activeBox.left <= 0.005 && activeBox.top <= 0.005 && activeBox.right >= 0.995 && activeBox.bottom >= 0.995;
  const pctW = Math.round((activeBox.right - activeBox.left) * 100);
  const pctH = Math.round((activeBox.bottom - activeBox.top) * 100);

  const videoSrc = needsConversion(videoPlaybackType) ? convertedUrl(imageHash) : mediaUrl.video(imageHash);
  const photoSrc = mediaUrl.bigThumbnail(imageHash);

  return (
    <Stack gap="xs" align="center">
      <div className={classes.container}>
        {isVideo ? (
          <video
            ref={videoRef}
            src={videoSrc}
            controls
            muted
            playsInline
            className={classes.media}
            onSeeked={() => {
              if (videoRef.current) onChangeStartTime(Number(videoRef.current.currentTime.toFixed(2)));
            }}
          />
        ) : (
          <img src={photoSrc} alt="" draggable={false} className={classes.media} />
        )}
        <div
          ref={overlayRef}
          className={classes.overlay}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {!isFullFrame && (
            <div
              className={classes.selectionBox}
              style={{
                left: `${activeBox.left * 100}%`,
                top: `${activeBox.top * 100}%`,
                width: `${(activeBox.right - activeBox.left) * 100}%`,
                height: `${(activeBox.bottom - activeBox.top) * 100}%`,
              }}
            />
          )}
        </div>
      </div>

      <Group justify="space-between" w="100%" wrap="wrap" gap="xs">
        <Text size="xs" c="dimmed">
          {isFullFrame ? t("airestore.regionFullHint") : t("airestore.regionSelected", { width: pctW, height: pctH })}
        </Text>
        <Group gap="xs">
          {isVideo && (
            <Button
              size="compact-xs"
              variant="light"
              leftSection={<IconClock size={13} />}
              onClick={() => {
                if (videoRef.current) {
                  onChangeStartTime(Number(videoRef.current.currentTime.toFixed(2)));
                }
              }}
            >
              {t("airestore.useCurrentFrame", { seconds: startTime.toFixed(1) })}
            </Button>
          )}
          <Button
            size="compact-xs"
            variant="default"
            leftSection={<IconMaximize size={13} />}
            onClick={() => onChangeRegion(FULL_FRAME)}
          >
            {t("airestore.resetFullFrame")}
          </Button>
        </Group>
      </Group>
    </Stack>
  );
}
