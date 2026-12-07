import { ActionIcon } from "@mantine/core";
import { IconArrowLeft } from "@tabler/icons-react";
import React from "react";
import { useTranslation } from "react-i18next";
import classes from "./ReelsFeed.module.css";
import type { ReelsOrientation } from "./useReelsQueue";

const ORIENTATIONS: readonly ReelsOrientation[] = ["all", "portrait", "landscape"];

type ReelsTopBarProps = {
  visible: boolean;
  orientation: ReelsOrientation;
  onBack: () => void;
  onOrientationChange: (next: ReelsOrientation) => void;
  onHoverChange: (hovered: boolean) => void;
};

export function ReelsTopBar({ visible, orientation, onBack, onOrientationChange, onHoverChange }: ReelsTopBarProps) {
  const { t } = useTranslation();

  return (
    <div
      data-testid="reels-topbar"
      data-visible={visible ? "true" : "false"}
      className={visible ? classes.topBar : `${classes.topBar} ${classes.topBarHidden}`}
      onPointerEnter={() => onHoverChange(true)}
      onPointerLeave={() => onHoverChange(false)}
      onFocusCapture={() => onHoverChange(true)}
      onBlurCapture={() => onHoverChange(false)}
    >
      <ActionIcon
        variant="subtle"
        size="lg"
        radius="xl"
        aria-label={t("reels.back")}
        className={classes.backButton}
        onClick={onBack}
      >
        <IconArrowLeft size={20} />
      </ActionIcon>

      <div className={classes.filterGroup} role="group" aria-label={t("reels.title")}>
        {ORIENTATIONS.map(value => {
          const active = orientation === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              className={active ? `${classes.filterChip} ${classes.filterChipActive}` : classes.filterChip}
              onClick={() => onOrientationChange(value)}
            >
              {t(`reels.orientation.${value}`)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
