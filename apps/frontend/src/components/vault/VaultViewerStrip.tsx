import type { VaultItem } from "@librephotos/api-client";
import { ActionIcon } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { IconPlayerPause as Pause, IconPhoto as Photo, IconPlayerPlayFilled as Play } from "@tabler/icons-react";
import React from "react";
import { useTranslation } from "react-i18next";
import { ICON_SIZE } from "../../uiConstants";
import classes from "./VaultViewer.module.css";

const DESKTOP_STRIP_COUNT = 7;
const MOBILE_STRIP_COUNT = 5;

type Props = Readonly<{
  items: VaultItem[];
  index: number;
  playing: boolean;
  onIndex: (index: number) => void;
  onPlayingChange: (playing: boolean) => void;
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

/** The viewer's bottom row: the play/pause control and the stills around the item on screen. */
export function VaultViewerStrip({ items, index, playing, onIndex, onPlayingChange }: Props) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery("(max-width: 767px)");
  const indices = visibleStripIndices(items.length, index, isPhone ? MOBILE_STRIP_COUNT : DESKTOP_STRIP_COUNT);
  if (indices.length === 0) return null;

  return (
    <div className={classes.stripRow}>
      <ActionIcon
        variant="light"
        color="gray"
        radius="xl"
        size="lg"
        aria-label={playing ? t("vault.pausePlayback") : t("vault.playAll")}
        onClick={() => onPlayingChange(!playing)}
      >
        {playing ? <Pause size={ICON_SIZE.toolbar} /> : <Play size={ICON_SIZE.toolbar} />}
      </ActionIcon>
      <div className={classes.strip} role="tablist" aria-label={t("vault.viewer")}>
        {indices.map(targetIdx => {
          const item = items[targetIdx];
          if (!item) return null;
          const shown = targetIdx === index;
          return (
            <button
              key={item.id}
              type="button"
              className={`${classes.thumbBtn} ${shown ? classes.thumbBtnActive : ""}`}
              onClick={() => onIndex(targetIdx)}
              aria-label={item.name}
              aria-current={shown ? "true" : undefined}
            >
              {item.thumb_url ? (
                <img src={item.thumb_url} alt="" className={classes.thumbImg} loading="lazy" />
              ) : (
                <Photo size={18} />
              )}
              {item.media_type === "video" ? <Play size={12} className={classes.thumbPlay} /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
