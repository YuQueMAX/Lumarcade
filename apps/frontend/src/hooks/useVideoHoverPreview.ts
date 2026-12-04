import { useReducedMotion } from "@mantine/hooks";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";

export const PREVIEW_INTENT_MS = 250;

export const PREVIEW_SECONDS = 20;

export const TOUCH_MOVE_TOLERANCE_PX = 12;

let playing: HTMLVideoElement | null = null;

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
  previewing: boolean;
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
  const timer = useRef<number | undefined>(undefined);
  const touch = useRef<TouchStart | null>(null);
  const suppressClick = useRef(false);

  const start = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPreviewing(true), PREVIEW_INTENT_MS);
  }, []);
  const stop = useCallback(() => {
    window.clearTimeout(timer.current);
    setPreviewing(false);
  }, []);

  const endTouch = useCallback((event: React.PointerEvent<HTMLElement>, suppress: boolean) => {
    if (event.pointerType !== "touch") return;
    const started = touch.current?.previewing ?? false;
    window.clearTimeout(timer.current);
    touch.current = null;
    if (!started) return;
    setPreviewing(false);
    if (suppress) {
      suppressClick.current = true;
    }
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!active) stop();
  }, [active, stop]);

  const handlers: PreviewHandlers = {
    onPointerEnter: event => {
      if (active && event.pointerType !== "touch") start();
    },
    onPointerLeave: stop,
    onFocus: event => {
      if (active && isKeyboardFocus(event.target)) start();
    },
    onBlur: event => {
      if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) stop();
    },
    onPointerDown: event => {
      if (!active || event.pointerType !== "touch") return;
      suppressClick.current = false;
      touch.current = { x: event.clientX, y: event.clientY, previewing: false };
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        if (touch.current === null) return;
        touch.current.previewing = true;
        setPreviewing(true);
      }, PREVIEW_INTENT_MS);
    },
    onPointerMove: event => {
      const touchStart = touch.current;
      if (!touchStart || event.pointerType !== "touch") return;
      if (Math.hypot(event.clientX - touchStart.x, event.clientY - touchStart.y) <= TOUCH_MOVE_TOLERANCE_PX) {
        return;
      }
      window.clearTimeout(timer.current);
      touch.current = null;
      setPreviewing(false);
    },
    onPointerUp: event => {
      endTouch(event, true);
    },
    onPointerCancel: event => {
      endTouch(event, false);
    },
    onContextMenu: event => {
      if (touch.current?.previewing) {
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
