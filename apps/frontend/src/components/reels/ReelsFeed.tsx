import { ActionIcon, Button, Loader, Text } from "@mantine/core";
import { IconArrowLeft, IconVideo } from "@tabler/icons-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ErrorState } from "../common/ErrorState";
import classes from "./ReelsFeed.module.css";
import { ReelSlide, type ReelSlot } from "./ReelSlide";
import { useAutoAdvanceCountdown } from "./useAutoAdvanceCountdown";
import { useReelsQueue, type ReelsBatchFetcher, type ReelsOrientation } from "./useReelsQueue";

const ORIENTATIONS: readonly ReelsOrientation[] = ["all", "portrait", "landscape"];

type ReelsFeedProps = {
  onBack: () => void;
  fetcher?: ReelsBatchFetcher;
};

function slotFor(index: number, activeIndex: number): ReelSlot {
  const distance = Math.abs(index - activeIndex);
  if (distance === 0) return "active";
  if (distance === 1) return "adjacent";
  return "far";
}

export function ReelsFeed({ onBack, fetcher }: ReelsFeedProps) {
  const { t } = useTranslation();
  const [orientation, setOrientation] = useState<ReelsOrientation>("all");
  const [activeIndex, setActiveIndex] = useState(0);

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);
  const activeIndexRef = useRef(0);
  activeIndexRef.current = activeIndex;
  const itemsLengthRef = useRef(0);
  const pendingAdvanceRef = useRef(false);

  const queue = useReelsQueue(orientation, activeIndex, fetcher);
  itemsLengthRef.current = queue.items.length;

  const scrollToIndex = useCallback((nextIndex: number) => {
    const clamped = Math.max(0, Math.min(nextIndex, itemsLengthRef.current - 1));
    if (clamped < 0) return;
    setActiveIndex(clamped);
    slideRefs.current[clamped]?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const handleAdvanceComplete = useCallback(() => {
    const nextIndex = activeIndexRef.current + 1;
    if (nextIndex < itemsLengthRef.current) {
      pendingAdvanceRef.current = false;
      scrollToIndex(nextIndex);
    } else {
      // Next batch is still loading: advance automatically as soon as it lands.
      pendingAdvanceRef.current = true;
    }
  }, [scrollToIndex]);

  const countdown = useAutoAdvanceCountdown(handleAdvanceComplete, 5);

  // Fulfill a pending auto-advance once newly prefetched items arrive.
  useEffect(() => {
    if (!pendingAdvanceRef.current) return;
    const nextIndex = activeIndexRef.current + 1;
    if (nextIndex < queue.items.length) {
      pendingAdvanceRef.current = false;
      scrollToIndex(nextIndex);
    }
  }, [queue.items.length, scrollToIndex]);

  const cancelCountdown = useCallback(() => {
    pendingAdvanceRef.current = false;
    countdown.cancel();
  }, [countdown]);

  const handleOrientationChange = useCallback(
    (next: ReelsOrientation) => {
      if (next === orientation) return;
      cancelCountdown();
      setActiveIndex(0);
      setOrientation(next);
      if (scrollerRef.current) {
        scrollerRef.current.scrollTop = 0;
      }
    },
    [orientation, cancelCountdown]
  );

  const handlePlayNow = useCallback(() => {
    cancelCountdown();
    handleAdvanceComplete();
  }, [cancelCountdown, handleAdvanceComplete]);

  const handleVideoEnded = useCallback(() => {
    countdown.start();
  }, [countdown]);

  // Track which slide is snapped in view during manual touch/wheel scrolling.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || typeof IntersectionObserver === "undefined" || queue.items.length === 0) return undefined;

    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.6) continue;
          if (!(entry.target instanceof HTMLElement)) continue;
          const raw = entry.target.dataset.reelIndex;
          const idx = raw === undefined ? -1 : Number(raw);
          if (idx >= 0 && idx !== activeIndexRef.current) {
            cancelCountdown();
            setActiveIndex(idx);
          }
        }
      },
      { root: scroller, threshold: 0.6 }
    );

    for (const node of slideRefs.current) {
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, [queue.items.length, cancelCountdown]);

  // Keyboard navigation: ArrowDown / PageDown, ArrowUp / PageUp, Escape.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      if (event.key === "ArrowDown" || event.key === "PageDown") {
        event.preventDefault();
        cancelCountdown();
        if (activeIndexRef.current + 1 < itemsLengthRef.current) {
          scrollToIndex(activeIndexRef.current + 1);
        }
      } else if (event.key === "ArrowUp" || event.key === "PageUp") {
        event.preventDefault();
        cancelCountdown();
        if (activeIndexRef.current > 0) {
          scrollToIndex(activeIndexRef.current - 1);
        }
      } else if (event.key === "Escape") {
        event.preventDefault();
        cancelCountdown();
        onBack();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cancelCountdown, scrollToIndex, onBack]);

  return (
    <div className={classes.root}>
      <div className={classes.topBar}>
        <ActionIcon
          variant="subtle"
          size="lg"
          radius="xl"
          aria-label={t("reels.back")}
          className={classes.backButton}
          onClick={() => {
            cancelCountdown();
            onBack();
          }}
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
                onClick={() => handleOrientationChange(value)}
              >
                {t(`reels.orientation.${value}`)}
              </button>
            );
          })}
        </div>
      </div>

      {queue.isInitialLoading ? (
        <div className={classes.centerState}>
          <Loader color="white" size="lg" />
        </div>
      ) : queue.error && queue.items.length === 0 ? (
        <div className={classes.centerState}>
          <ErrorState failure={{ onRetry: queue.retry, retrying: queue.isInitialLoading }} />
        </div>
      ) : queue.items.length === 0 ? (
        <div className={classes.centerState}>
          <IconVideo size={40} opacity={0.65} />
          <Text size="sm" c="gray.3">
            {orientation === "all" ? t("reels.empty.all") : t("reels.empty.filtered")}
          </Text>
          {orientation !== "all" && (
            <Button variant="white" color="dark" size="xs" radius="xl" onClick={() => handleOrientationChange("all")}>
              {t("reels.empty.showAll")}
            </Button>
          )}
        </div>
      ) : (
        <div ref={scrollerRef} className={classes.scroller}>
          {queue.items.map((entry, index) => (
            <div
              key={entry.key}
              data-reel-index={index}
              ref={element => {
                slideRefs.current[index] = element;
              }}
              className={classes.slide}
            >
              <ReelSlide
                photo={entry.photo}
                slot={slotFor(index, activeIndex)}
                onEnded={handleVideoEnded}
                onPlay={cancelCountdown}
              />
            </div>
          ))}
        </div>
      )}

      {countdown.remaining !== null && (
        <div className={classes.countdownBar} role="status" aria-live="polite">
          <span className={classes.countdownText}>{t("reels.countdown", { seconds: countdown.remaining })}</span>
          <Button size="compact-xs" radius="xl" variant="white" color="dark" onClick={handlePlayNow}>
            {t("reels.playNow")}
          </Button>
          <Button size="compact-xs" radius="xl" variant="subtle" color="gray.2" onClick={cancelCountdown}>
            {t("reels.cancel")}
          </Button>
        </div>
      )}
    </div>
  );
}
