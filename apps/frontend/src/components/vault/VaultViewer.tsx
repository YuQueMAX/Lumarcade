import type { VaultItem } from "@librephotos/api-client";
import { ActionIcon, Box, Button, Group, Modal, Text } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import {
  IconX as Close,
  IconLogout as MoveOut,
  IconChevronRight as Next,
  IconPhoto as Photo,
  IconPlayerPlayFilled as Play,
  IconChevronLeft as Previous,
  IconRestore as Restore,
  IconTrash as Trash,
} from "@tabler/icons-react";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ICON_SIZE } from "../../uiConstants";
import classes from "./VaultViewer.module.css";

const SWIPE_THRESHOLD_PX = 55;
const DISMISS_THRESHOLD_PX = 100;
const DESKTOP_STRIP_COUNT = 7;
const MOBILE_STRIP_COUNT = 5;

type Props = Readonly<{
  items: VaultItem[];
  index: number;
  inTrash?: boolean;
  onClose: () => void;
  onIndex: (index: number) => void;
  onDelete: (item: VaultItem) => void;
  onMoveOut?: (item: VaultItem) => void;
  onRestore?: (item: VaultItem) => void;
  deleting: boolean;
}>;

function visibleStripIndices(total: number, current: number, maxCount: number): number[] {
  if (total <= 1) return [];
  const count = Math.min(total, maxCount);
  const half = Math.floor(count / 2);
  let start = current - half;
  if (start < 0) start = 0;
  if (start + count > total) start = total - count;
  return Array.from({ length: count }, (_, offset) => start + offset);
}

/**
 * Full-screen native-style lightbox for the private space: streams from signed URLs, supports
 * keyboard & swipe navigation, pull-down-to-close, a 7/5-item bottom thumbnail strip, and
 * confirmed deletion.
 */
export function VaultViewer({
  items,
  index,
  inTrash = false,
  onClose,
  onIndex,
  onDelete,
  onMoveOut,
  onRestore,
  deleting,
}: Props) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery("(max-width: 767px)");
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; axis: "x" | "y" | null } | null>(null);
  const item = items[index];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft" && index > 0) onIndex(index - 1);
      if (event.key === "ArrowRight" && index < items.length - 1) onIndex(index + 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [index, items.length, onIndex]);

  useEffect(() => {
    setConfirming(false);
    setFailed(false);
    setDrag(null);
  }, [index]);

  if (!item) return null;
  const hasPrevious = index > 0;
  const hasNext = index < items.length - 1;
  const stripIndices = visibleStripIndices(items.length, index, isPhone ? MOBILE_STRIP_COUNT : DESKTOP_STRIP_COUNT);

  const handleTouchStart = (event: React.TouchEvent) => {
    if (event.touches.length !== 1) return;
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, axis: null };
  };

  const handleTouchMove = (event: React.TouchEvent) => {
    const start = touchStartRef.current;
    const touch = event.touches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (start.axis === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      start.axis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
    }
    if (start.axis === "x") {
      setDrag({ x: dx, y: 0 });
    } else if (start.axis === "y" && dy > 0) {
      setDrag({ x: 0, y: dy });
    }
  };

  const handleTouchEnd = () => {
    const currentDrag = drag;
    touchStartRef.current = null;
    setDrag(null);
    if (!currentDrag) return;
    if (currentDrag.y > DISMISS_THRESHOLD_PX) {
      onClose();
      return;
    }
    if (currentDrag.x < -SWIPE_THRESHOLD_PX && hasNext) onIndex(index + 1);
    else if (currentDrag.x > SWIPE_THRESHOLD_PX && hasPrevious) onIndex(index - 1);
  };

  const dragStyle: React.CSSProperties | undefined = drag
    ? {
        transform: `translate3d(${drag.x}px, ${drag.y}px, 0) scale(${Math.max(0.85, 1 - drag.y / 800)})`,
        opacity: Math.max(0.4, 1 - drag.y / 400),
      }
    : undefined;

  return (
    <Modal
      opened
      onClose={onClose}
      fullScreen
      padding={0}
      withCloseButton={false}
      aria-label={t("vault.viewer")}
      styles={{ content: { background: "#000" } }}
    >
      <div className={classes.modalBody}>
        <Box className={classes.topBar}>
          <Text fw={500} size="sm" lineClamp={1} title={item.name} className={classes.name}>
            {item.name}
          </Text>
          <Group gap={6} wrap="nowrap">
            <Text size="xs" c="gray.4">
              {t("vault.position", { index: index + 1, total: items.length })}
            </Text>
            {inTrash && onRestore ? (
              <Button
                variant="subtle"
                color="gray"
                size="compact-sm"
                leftSection={<Restore size={ICON_SIZE.menu} />}
                loading={deleting}
                onClick={() => onRestore(item)}
              >
                {t("vault.restore")}
              </Button>
            ) : null}
            {!inTrash && onMoveOut ? (
              <Button
                variant="subtle"
                color="gray"
                size="compact-sm"
                leftSection={<MoveOut size={ICON_SIZE.menu} />}
                loading={deleting}
                onClick={() => onMoveOut(item)}
              >
                {t("vault.moveOut")}
              </Button>
            ) : null}
            <Button
              variant="subtle"
              color="red"
              size="compact-sm"
              leftSection={<Trash size={ICON_SIZE.menu} />}
              onClick={() => setConfirming(true)}
            >
              {inTrash ? t("vault.purge") : t("delete")}
            </Button>
            <ActionIcon variant="subtle" color="gray" aria-label={t("close")} onClick={onClose}>
              <Close size={ICON_SIZE.toolbar} />
            </ActionIcon>
          </Group>
        </Box>

        <Box
          className={classes.stage}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div className={classes.mediaWrap} style={dragStyle}>
            {failed ? (
              <Text c="white" size="sm">
                {t("vault.fileUnavailable")}
              </Text>
            ) : item.media_type === "video" ? (
              <video
                key={item.id}
                src={item.file_url}
                className={classes.video}
                controls
                autoPlay
                playsInline
                preload="metadata"
                onError={() => setFailed(true)}
              />
            ) : (
              <img
                key={item.id}
                src={item.file_url}
                alt={item.name}
                className={classes.image}
                onError={() => setFailed(true)}
              />
            )}
          </div>
          {hasPrevious ? (
            <ActionIcon
              className={classes.step}
              data-side="previous"
              variant="filled"
              color="dark"
              size="lg"
              aria-label={t("vault.previous")}
              onClick={() => onIndex(index - 1)}
            >
              <Previous size={ICON_SIZE.toolbar} />
            </ActionIcon>
          ) : null}
          {hasNext ? (
            <ActionIcon
              className={classes.step}
              data-side="next"
              variant="filled"
              color="dark"
              size="lg"
              aria-label={t("vault.next")}
              onClick={() => onIndex(index + 1)}
            >
              <Next size={ICON_SIZE.toolbar} />
            </ActionIcon>
          ) : null}
        </Box>

        <Box className={classes.bottomBar}>
          {confirming ? (
            <div className={classes.confirmBar}>
              <Text size="sm" c="white">
                {inTrash ? t("vault.purgeConfirm") : t("vault.moveToTrash")}
              </Text>
              <Group gap="xs" wrap="nowrap">
                <Button variant="default" size="compact-sm" onClick={() => setConfirming(false)}>
                  {t("cancel")}
                </Button>
                <Button color="red" size="compact-sm" loading={deleting} onClick={() => onDelete(item)}>
                  {inTrash ? t("vault.purge") : t("delete")}
                </Button>
              </Group>
            </div>
          ) : stripIndices.length > 0 ? (
            <div className={classes.strip} role="tablist" aria-label={t("vault.viewer")}>
              {stripIndices.map(targetIdx => {
                const thumbItem = items[targetIdx];
                if (!thumbItem) return null;
                const active = targetIdx === index;
                return (
                  <button
                    key={thumbItem.id}
                    type="button"
                    className={`${classes.thumbBtn} ${active ? classes.thumbBtnActive : ""}`}
                    onClick={() => onIndex(targetIdx)}
                    aria-label={thumbItem.name}
                    aria-current={active ? "true" : undefined}
                  >
                    {thumbItem.thumb_url ? (
                      <img src={thumbItem.thumb_url} alt="" className={classes.thumbImg} loading="lazy" />
                    ) : (
                      <Photo size={18} color="#999" />
                    )}
                    {thumbItem.media_type === "video" ? <Play size={12} className={classes.thumbPlay} /> : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </Box>
      </div>
    </Modal>
  );
}
