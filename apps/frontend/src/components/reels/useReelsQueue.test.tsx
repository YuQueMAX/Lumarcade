import type { PigPhoto } from "@librephotos/api-client";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { type ReelsBatchFetcher, useReelsQueue } from "./useReelsQueue";

function makeVideo(id: string): PigPhoto {
  return {
    id,
    image_hash: `hash-${id}`,
    type: "video",
    aspectRatio: 0.5625,
    dominant_color: "#000000",
    rating: 0,
    date: "2026-01-01T00:00:00Z",
    birthTime: "2026-01-01T00:00:00Z",
    owner: null,
    shared_to: [],
    isTemp: false,
    isVideo: true,
    video_length: "00:10",
  } as unknown as PigPhoto;
}

type HarnessProps = {
  orientation: "all" | "portrait" | "landscape";
  activeIndex: number;
  fetcher: ReelsBatchFetcher;
};

let latestState: ReturnType<typeof useReelsQueue>;
let root: Root | undefined;
let container: HTMLDivElement;

function Harness({ orientation, activeIndex, fetcher }: HarnessProps) {
  latestState = useReelsQueue(orientation, activeIndex, fetcher);
  return null;
}

beforeAll(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(async () => {
  if (root) {
    await act(async () => {
      root?.unmount();
    });
    root = undefined;
  }
  container?.remove();
});

async function mount(props: HarnessProps) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(<Harness {...props} />);
  });
  return {
    rerender: async (next: HarnessProps) => {
      await act(async () => {
        root?.render(<Harness {...next} />);
      });
    },
  };
}

describe("useReelsQueue", () => {
  it("fetches an initial batch of 8 videos for the chosen orientation", async () => {
    const fetcher = vi
      .fn<ReelsBatchFetcher>()
      .mockResolvedValue([makeVideo("v1"), makeVideo("v2"), makeVideo("v3"), makeVideo("v4")]);

    await mount({ orientation: "portrait", activeIndex: 0, fetcher });

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith({ count: 8, orientation: "portrait", exclude: [] });
    expect(latestState.items.map(item => item.id)).toEqual(["v1", "v2", "v3", "v4"]);
    expect(latestState.isInitialLoading).toBe(false);
  });

  it("prefetches when remaining videos drop to 2 or fewer and deduplicates ids", async () => {
    const batch1 = ["v1", "v2", "v3", "v4"].map(makeVideo);
    const batch2 = ["v4", "v5", "v6"].map(makeVideo);
    const fetcher = vi.fn<ReelsBatchFetcher>().mockResolvedValueOnce(batch1).mockResolvedValueOnce(batch2);

    const view = await mount({ orientation: "all", activeIndex: 0, fetcher });
    expect(fetcher).toHaveBeenCalledTimes(1);

    await view.rerender({ orientation: "all", activeIndex: 1, fetcher });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenLastCalledWith({
      count: 8,
      orientation: "all",
      exclude: ["v1", "v2", "v3", "v4"],
    });
    expect(latestState.items.map(item => item.id)).toEqual(["v1", "v2", "v3", "v4", "v5", "v6"]);
  });

  it("wraps around by clearing exclude when a prefetch exhausts the library", async () => {
    const batch1 = ["v1", "v2", "v3"].map(makeVideo);
    const round2 = ["v1", "v2"].map(makeVideo);
    const fetcher = vi
      .fn<ReelsBatchFetcher>()
      .mockResolvedValueOnce(batch1)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(round2);

    await mount({ orientation: "portrait", activeIndex: 0, fetcher });

    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(fetcher).toHaveBeenNthCalledWith(2, {
      count: 8,
      orientation: "portrait",
      exclude: ["v1", "v2", "v3"],
    });
    expect(fetcher).toHaveBeenNthCalledWith(3, {
      count: 8,
      orientation: "portrait",
      exclude: [],
    });
    // Round 2 videos are appended for infinite continuation.
    expect(latestState.items.map(item => item.id)).toEqual(["v1", "v2", "v3", "v1", "v2"]);
  });

  it("stops without looping when the initial batch is truly empty", async () => {
    const fetcher = vi.fn<ReelsBatchFetcher>().mockResolvedValue([]);

    await mount({ orientation: "landscape", activeIndex: 0, fetcher });

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(latestState.items).toEqual([]);
    expect(latestState.isInitialLoading).toBe(false);
  });

  it("resets the queue and discards stale in-flight responses when orientation changes", async () => {
    let resolveStale!: (items: PigPhoto[]) => void;
    const stalePromise = new Promise<PigPhoto[]>(resolve => {
      resolveStale = resolve;
    });
    const fetcher = vi
      .fn<ReelsBatchFetcher>()
      .mockReturnValueOnce(stalePromise)
      .mockResolvedValueOnce([makeVideo("p1"), makeVideo("p2"), makeVideo("p3"), makeVideo("p4")]);

    const view = await mount({ orientation: "all", activeIndex: 0, fetcher });
    await view.rerender({ orientation: "portrait", activeIndex: 0, fetcher });

    await act(async () => {
      resolveStale([makeVideo("stale-1"), makeVideo("stale-2")]);
      await stalePromise;
    });

    expect(latestState.items.map(item => item.id)).toEqual(["p1", "p2", "p3", "p4"]);
  });
});
