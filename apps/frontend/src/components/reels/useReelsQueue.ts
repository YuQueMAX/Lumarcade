import type { PigPhoto } from "@librephotos/api-client";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchReelsBatch, type ReelsOrientation } from "../../api_client/photos/hooks/useRoamPhotosQuery";

export type { ReelsOrientation };

export type ReelsPhoto = Pick<PigPhoto, "id" | "image_hash">;

export type ReelsEntry = {
  /** Stable React key unique even when the same video returns in a later round. */
  key: string;
  photo: ReelsPhoto;
};

export type ReelsBatchRequest = {
  count: number;
  orientation: ReelsOrientation;
  exclude: readonly string[];
};

export type ReelsBatchFetcher = (request: ReelsBatchRequest) => Promise<ReelsPhoto[]>;

const BATCH_SIZE = 8;
const MAX_EXCLUDE = 200;
const PREFETCH_THRESHOLD = 2;

export type ReelsQueueState = {
  items: ReelsEntry[];
  isInitialLoading: boolean;
  isFetchingMore: boolean;
  error: unknown;
  retry: () => void;
};

/**
 * Infinite random video queue for the Reels page:
 * - draws 8 videos per batch, skipping up to the last 200 shown ids;
 * - prefetches when remaining unseen items drop to 2 or fewer;
 * - wraps around cleanly once the current orientation has been exhausted;
 * - discards stale in-flight responses whenever orientation changes.
 */
export function useReelsQueue(
  orientation: ReelsOrientation,
  activeIndex: number,
  fetcher: ReelsBatchFetcher = fetchReelsBatch
): ReelsQueueState {
  const [items, setItems] = useState<ReelsEntry[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const generationRef = useRef(0);
  const entrySeqRef = useRef(0);
  const inFlightRef = useRef(false);
  const exhaustedRef = useRef(false);
  const seenIdsRef = useRef<string[]>([]);
  const itemsLengthRef = useRef(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const loadBatch = useCallback(
    async (isInitial: boolean) => {
      if (inFlightRef.current || exhaustedRef.current) return;
      inFlightRef.current = true;
      const gen = generationRef.current;

      if (isInitial) {
        setIsInitialLoading(true);
      } else {
        setIsFetchingMore(true);
      }
      setError(null);

      try {
        let batch = await fetcherRef.current({
          count: BATCH_SIZE,
          orientation,
          exclude: seenIdsRef.current,
        });
        if (gen !== generationRef.current) return;

        let wrapped = false;
        if (batch.length === 0) {
          if (itemsLengthRef.current === 0 || seenIdsRef.current.length === 0) {
            exhaustedRef.current = true;
            return;
          }
          // Every video for this orientation has been shown once: start a fresh round.
          seenIdsRef.current = [];
          wrapped = true;
          batch = await fetcherRef.current({
            count: BATCH_SIZE,
            orientation,
            exclude: [],
          });
          if (gen !== generationRef.current) return;
          if (batch.length === 0) {
            exhaustedRef.current = true;
            return;
          }
        }

        const seenSet = new Set(seenIdsRef.current);
        const fresh = wrapped ? batch : batch.filter(video => !seenSet.has(video.id));
        const nextSeen = [...seenIdsRef.current, ...fresh.map(video => video.id)];
        seenIdsRef.current = nextSeen.slice(-MAX_EXCLUDE);

        if (fresh.length > 0) {
          const entries: ReelsEntry[] = fresh.map(photo => {
            entrySeqRef.current += 1;
            return { key: `${photo.id}#${entrySeqRef.current}`, photo };
          });
          itemsLengthRef.current += entries.length;
          setItems(previous => [...previous, ...entries]);
        }
      } catch (caught) {
        if (gen === generationRef.current) {
          setError(caught);
        }
      } finally {
        if (gen === generationRef.current) {
          inFlightRef.current = false;
          setIsInitialLoading(false);
          setIsFetchingMore(false);
        }
      }
    },
    [orientation]
  );

  // Reset and draw the first batch whenever orientation changes.
  useEffect(() => {
    generationRef.current += 1;
    inFlightRef.current = false;
    exhaustedRef.current = false;
    seenIdsRef.current = [];
    itemsLengthRef.current = 0;
    setItems([]);
    setError(null);
    setIsFetchingMore(false);
    setIsInitialLoading(true);
    void loadBatch(true);
  }, [orientation, loadBatch]);

  // Prefetch the next batch once the user is within PREFETCH_THRESHOLD of the end.
  useEffect(() => {
    if (isInitialLoading || error || items.length === 0) return;
    const remaining = items.length - 1 - activeIndex;
    if (remaining <= PREFETCH_THRESHOLD) {
      void loadBatch(false);
    }
  }, [activeIndex, items.length, isInitialLoading, error, loadBatch]);

  const retry = useCallback(() => {
    exhaustedRef.current = false;
    void loadBatch(itemsLengthRef.current === 0);
  }, [loadBatch]);

  return {
    items,
    isInitialLoading,
    isFetchingMore,
    error,
    retry,
  };
}
