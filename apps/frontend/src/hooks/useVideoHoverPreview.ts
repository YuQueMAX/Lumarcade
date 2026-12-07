import { useReducedMotion } from "@mantine/hooks";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";

export const PREVIEW_INTENT_MS = 250;

export const PREVIEW_SECONDS = 20;

export const TOUCH_MOVE_TOLERANCE_PX = 12;

let playing: HTMLVideoElement | null = null;
let activeTouchStop: (() => void) | null = null;

export function previewPlay(element: HTMLVideoElement, startSeconds = 0): void {
  if (playing !== null && playing !== element) {
    previewStop(playing);
  }
  playing = element;
  element.muted = true;
  const start = Math.max(0, startSeconds);
  element.dataset.previewStart = String(start);
  if (Math.abs(element.currentTime - start) > 0.1) {
    element.currentTime = start;
  }
  void element.play().catch(() => {
    /* a play() the browser refuses is not a failed video */
  });
}

export function previewStop(element?: HTMLVideoElement | null): void {
  const target = element ?? playing;
  if (target === null) return;
  target.pause();
  const start = Number(target.dataset.previewStart ?? 0);
  if (target.currentTime !== start) {
    target.currentTime = start;
  }
  if (playing === target) {
    playing = null;
  }
}

export function previewTick(element: HTMLVideoElement): void {
  const start = Number(element.dataset.previewStart ?? 0);
  if (element.currentTime >= start + PREVIEW_SECONDS) {
    previewStop(element);
  }
}

export function previewTimeUpdate(event: React.SyntheticEvent<HTMLVideoElement>): void {
  previewTick(event.currentTarget);
}

type PreviewHandlers = Required<
  Pick<
    React.DOMAttributes<HTMLElement>,
    | "onPointerEnter"
    | "onPointerLeave"
    | "onFocus"
    | "onBlur"
    | "onPointerDown"
    | "onPointerUp"
    | "onPointerCancel"
    | "onPointerMove"
    | "onContextMenu"
    | "onClickCapture"
  >
>;

type TouchStart = {
  x: number;
  y: number;
  moved: boolean;
};

function isKeyboardFocus(target: EventTarget): boolean {
  try {
    return target instanceof Element && target.matches(":focus-visible");
  } catch {
    return false;
  }
}

export function useHoverPreview(enabled: boolean): {
  previewing: boolean;
  handlers: PreviewHandlers;
} {
  const reducedMotion = useReducedMotion();
  const active = enabled && !reducedMotion;
  const [previewing, setPreviewing] = useState(false);
  const previewingRef = useRef(false);
  previewingRef.current = previewing;

  const timer = useRef<number | undefined>(undefined);
  const touch = useRef<TouchStart | null>(null);
  const touchLocked = useRef(false);
  const hostRef = useRef<HTMLElement | null>(null);
  const suppressClick = useRef(false);

  const start = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPreviewing(true), PREVIEW_INTENT_MS);
  }, []);

  const stop = useCallback(() => {
    window.clearTimeout(timer.current);
    touchLocked.current = false;
    setPreviewing(false);
  }, []);

  const stopTouch = useCallback(() => {
    touchLocked.current = false;
    setPreviewing(false);
    if (activeTouchStop === stopTouch) {
      activeTouchStop = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      window.clearTimeout(timer.current);
      if (activeTouchStop === stopTouch) {
        activeTouchStop = null;
      }
    };
  }, [stopTouch]);

  useEffect(() => {
    if (!active) stopTouch();
  }, [active, stopTouch]);

  // While a touch tap is previewing inline, stop only on real page scroll (>24px) or a tap elsewhere.
  useEffect(() => {
    if (!previewing || !touchLocked.current) return undefined;
    const startScrollY = window.scrollY;
    const onScroll = () => {
      if (Math.abs(window.scrollY - startScrollY) > 24) stopTouch();
    };
    const onOutsideDown = (event: PointerEvent) => {
      const host = hostRef.current;
      if (host && event.target instanceof Node && host.contains(event.target)) return;
      stopTouch();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointerdown", onOutsideDown, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointerdown", onOutsideDown);
    };
  }, [previewing, stopTouch]);

  const handlers: PreviewHandlers = {
    onPointerEnter: event => {
      if (touchLocked.current) return;
      if (active && event.pointerType !== "touch") start();
    },
    onPointerLeave: event => {
      if (touchLocked.current) return;
      if (event.pointerType !== "touch") stop();
    },
    onFocus: event => {
      if (active && isKeyboardFocus(event.target)) start();
    },
    onBlur: event => {
      if (touchLocked.current) return;
      if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) stop();
    },
    onPointerDown: event => {
      if (!active || event.pointerType !== "touch") return;
      suppressClick.current = false;
      hostRef.current = event.currentTarget;
      touch.current = { x: event.clientX, y: event.clientY, moved: false };
    },
    onPointerMove: event => {
      const touchStart = touch.current;
      if (!touchStart || event.pointerType !== "touch") return;
      if (Math.hypot(event.clientX - touchStart.x, event.clientY - touchStart.y) <= TOUCH_MOVE_TOLERANCE_PX) {
        return;
      }
      touchStart.moved = true;
      if (touchLocked.current) stopTouch();
    },
    onPointerUp: event => {
      if (!active || event.pointerType !== "touch") return;
      const touchStart = touch.current;
      touch.current = null;
      if (!touchStart || touchStart.moved) return;

      if (!previewingRef.current) {
        // First tap on touch: start inline preview and keep playing after finger lifts.
        if (activeTouchStop && activeTouchStop !== stopTouch) {
          activeTouchStop();
        }
        activeTouchStop = stopTouch;
        touchLocked.current = true;
        suppressClick.current = true;
        setPreviewing(true);
      } else {
        // Second tap on the previewing tile: stop preview and let the click open the lightbox.
        stopTouch();
        suppressClick.current = false;
      }
    },
    onPointerCancel: event => {
      if (event.pointerType !== "touch") return;
      touch.current = null;
    },
    onContextMenu: event => {
      if (touch.current || touchLocked.current) {
        event.preventDefault();
      }
    },
    onClickCapture: event => {
      if (!suppressClick.current) return;
      suppressClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };

  return { previewing: active && previewing, handlers };
}
