import type { VaultItem } from "@librephotos/api-client";
import { IconCheck as Check, IconPhoto as Photo, IconPlayerPlayFilled as Play } from "@tabler/icons-react";
import React, { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import classes from "./VaultItemTile.module.css";

const HOVER_DELAY_MS = 220;

type Props = Readonly<{
  item: VaultItem;
  selected: boolean;
  selectionMode: boolean;
  previewing: boolean;
  onPreviewStart?: (id: number) => void;
  onPreviewStop?: (id: number) => void;
  onToggleSelect?: (id: number) => void;
  onOpen: () => void;
}>;

/**
 * Native-style 1:1 square tile for the private space: edge-to-edge still, hover/two-step-tap
 * video preview, and top-left circular selection control. Without the interaction callbacks it is
 * a tile for looking at only, which is what the roam shows.
 */
export function VaultItemTile({
  item,
  selected,
  selectionMode,
  previewing,
  onPreviewStart,
  onPreviewStop,
  onToggleSelect,
  onOpen,
}: Props) {
  const { t } = useTranslation();
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPointerTypeRef = useRef<string>("mouse");
  const isVideo = item.media_type === "video";
  const label = `${item.name}${isVideo ? `, ${t("vault.video")}` : ""}`;

  useEffect(
    () => () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    },
    []
  );

  const handleMouseEnter = () => {
    if (!isVideo || selectionMode || !onPreviewStart) return;
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => onPreviewStart(item.id), HOVER_DELAY_MS);
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (previewing) onPreviewStop?.(item.id);
  };

  const handlePointerDown = (event: React.PointerEvent) => {
    lastPointerTypeRef.current = event.pointerType;
  };

  const handleClick = () => {
    if (selectionMode) {
      onToggleSelect?.(item.id);
      return;
    }
    // Touch two-step tap: first tap previews inline, second tap opens lightbox.
    if (isVideo && lastPointerTypeRef.current !== "mouse" && !previewing && onPreviewStart) {
      onPreviewStart(item.id);
      return;
    }
    onOpen();
  };

  return (
    <div
      className={`${classes.tile} ${selected ? classes.tileSelected : ""}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        className={classes.button}
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        aria-label={label}
        title={item.name}
      >
        {item.thumb_url ? (
          <img src={item.thumb_url} alt="" className={classes.still} loading="lazy" />
        ) : (
          <span className={classes.placeholder} aria-hidden>
            {isVideo ? <Play size={28} /> : <Photo size={28} />}
          </span>
        )}
        {isVideo && previewing ? (
          <video src={item.file_url} className={classes.previewVideo} autoPlay muted loop playsInline preload="auto" />
        ) : null}
        {isVideo && !previewing ? (
          <span className={classes.play} aria-hidden>
            <Play size={14} />
          </span>
        ) : null}
      </button>
      {onToggleSelect ? (
        <button
          type="button"
          className={`${classes.selectBtn} ${selectionMode ? classes.selectBtnVisible : ""} ${
            selected ? classes.selectBtnChecked : ""
          }`}
          aria-label={selected ? t("vault.deselect") : t("vault.select")}
          aria-pressed={selected}
          onClick={event => {
            event.stopPropagation();
            onToggleSelect(item.id);
          }}
        >
          {selected ? <Check size={14} stroke={2.5} /> : null}
        </button>
      ) : null}
    </div>
  );
}
