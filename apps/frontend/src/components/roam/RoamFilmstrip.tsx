import type { PigPhoto } from "@librephotos/api-client";
import { Media } from "@librephotos/api-client";
import { ActionIcon, Box, UnstyledButton } from "@mantine/core";
import { IconChevronLeft, IconChevronRight, IconPlayerPlay } from "@tabler/icons-react";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { MediaThumbnail } from "../common/MediaThumbnail";
import classes from "./RoamFilmstrip.module.css";

type Props = Readonly<{
  photos: readonly PigPhoto[];
  /** Controlled active item id; falls back to internal state if omitted. */
  activeId?: string | null;
  onActiveChange?: (id: string) => void;
  /** Disable keyboard arrows while the lightbox is open above the strip. */
  keyboardEnabled?: boolean;
  /** The large photo was picked: open it, which is where a video plays. */
  onOpen: (photo: PigPhoto) => void;
}>;

/**
 * The batch as one large photo over a centered 5-up strip.
 * Supports keyboard Left/Right stepping and arrow buttons in addition to clicking the strip.
 */
export function RoamFilmstrip({ photos, activeId, onActiveChange, keyboardEnabled = true, onOpen }: Props) {
  const { t } = useTranslation();
  const [internalId, setInternalId] = useState<string | null>(null);
  const currentId = activeId !== undefined ? activeId : internalId;
  const activeIndex = Math.max(
    0,
    photos.findIndex(photo => photo.id === currentId)
  );
  const active = photos[activeIndex] ?? photos[0];

  const selectByIndex = (nextIndex: number) => {
    const target = photos[nextIndex];
    if (!target) return;
    if (activeId === undefined) setInternalId(target.id);
    onActiveChange?.(target.id);
  };

  useEffect(() => {
    if (!keyboardEnabled || photos.length <= 1) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      if (event.key === "ArrowLeft" && activeIndex > 0) {
        event.preventDefault();
        selectByIndex(activeIndex - 1);
      } else if (event.key === "ArrowRight" && activeIndex < photos.length - 1) {
        event.preventDefault();
        selectByIndex(activeIndex + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (active === undefined) {
    return null;
  }

  return (
    <Box className={classes.frame}>
      <Box className={classes.stage}>
        <UnstyledButton
          className={classes.main}
          onClick={() => onOpen(active)}
          aria-label={active.type === Media.VIDEO ? t("roam.playvideo") : t("roam.viewphoto")}
        >
          <MediaThumbnail
            imageHash={active.image_hash}
            size={960}
            fill
            radius={0}
            video={active.type === Media.VIDEO}
            className={classes.image}
          />
          {active.type === Media.VIDEO && (
            <Box component="span" className={classes.play}>
              <IconPlayerPlay size={30} />
            </Box>
          )}
        </UnstyledButton>

        {photos.length > 1 && (
          <Box component="span" className={classes.counter}>
            {activeIndex + 1} / {photos.length}
          </Box>
        )}

        {activeIndex > 0 && (
          <ActionIcon
            variant="subtle"
            size={40}
            radius="xl"
            aria-label={t("lightbox.controls.previous")}
            className={`${classes.navBtn} ${classes.navPrev}`}
            onClick={() => selectByIndex(activeIndex - 1)}
          >
            <IconChevronLeft size={22} />
          </ActionIcon>
        )}

        {activeIndex < photos.length - 1 && (
          <ActionIcon
            variant="subtle"
            size={40}
            radius="xl"
            aria-label={t("lightbox.controls.next")}
            className={`${classes.navBtn} ${classes.navNext}`}
            onClick={() => selectByIndex(activeIndex + 1)}
          >
            <IconChevronRight size={22} />
          </ActionIcon>
        )}
      </Box>

      <Box className={classes.strip}>
        {photos.map((photo, index) => (
          <UnstyledButton
            key={photo.id}
            className={photo.id === active.id ? classes.chipActive : classes.chip}
            onClick={() => selectByIndex(index)}
            aria-label={t("roam.pickphoto")}
            aria-current={photo.id === active.id}
          >
            <MediaThumbnail
              imageHash={photo.image_hash}
              size={160}
              fill
              radius={0}
              video={photo.type === Media.VIDEO}
              className={classes.image}
            />
            {photo.type === Media.VIDEO && (
              <Box component="span" className={classes.chipPlay}>
                <IconPlayerPlay size={12} />
              </Box>
            )}
          </UnstyledButton>
        ))}
      </Box>
    </Box>
  );
}
