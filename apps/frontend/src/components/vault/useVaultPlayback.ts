import { useEffect, useRef } from "react";

type Args = {
  playing: boolean;
  isVideo: boolean;
  seconds: number;
  itemId: number;
  onAdvance: () => void;
};

/** Continuous play for the private space's viewer: a photo advances when its time is up. */
export function useVaultPlayback({ playing, isVideo, seconds, itemId, onAdvance }: Args) {
  const advance = useRef(onAdvance);

  useEffect(() => {
    advance.current = onAdvance;
  }, [onAdvance]);

  useEffect(() => {
    if (!playing || isVideo) return;
    const timer = setTimeout(() => advance.current(), Math.max(1, seconds) * 1000);
    return () => clearTimeout(timer);
  }, [playing, isVideo, seconds, itemId]);
}
