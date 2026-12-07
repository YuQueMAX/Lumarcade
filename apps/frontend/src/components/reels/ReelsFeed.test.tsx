import { MantineProvider } from "@mantine/core";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../../i18n";
import { ReelsFeed } from "./ReelsFeed";
import type { ReelsBatchFetcher, ReelsPhoto } from "./useReelsQueue";

const playerStubs = vi.hoisted(() => ({
  onEndedById: new Map<string, (() => void) | undefined>(),
}));

vi.mock("../lightbox/VideoPlayer", () => ({
  VideoPlayer: ({
    photoId,
    url,
    fallbackUrl,
    onEnded,
  }: {
    photoId?: string;
    url: string;
    fallbackUrl?: string;
    onEnded?: () => void;
  }) => {
    if (photoId) {
      playerStubs.onEndedById.set(photoId, onEnded);
    }
    return (
      <div
        data-testid="reels-video-player"
        data-photo-id={photoId}
        data-url={url}
        data-fallback-url={fallbackUrl ?? ""}
      />
    );
  },
}));

function makeVideo(id: string): ReelsPhoto {
  return {
    id,
    image_hash: `hash-${id}`,
  };
}

let root: Root | undefined;
let container: HTMLDivElement;

beforeAll(async () => {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
  Element.prototype.scrollIntoView = vi.fn<() => void>();
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  await i18n.changeLanguage("en");
});

beforeEach(() => {
  vi.useFakeTimers();
  playerStubs.onEndedById.clear();
  class StubIntersectionObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal("IntersectionObserver", StubIntersectionObserver);
});

afterEach(async () => {
  if (root) {
    await act(async () => {
      root?.unmount();
    });
    root = undefined;
  }
  container?.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function renderFeed(fetcher: ReelsBatchFetcher, onBack = vi.fn<() => void>()) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(
      <MantineProvider env="test">
        <ReelsFeed fetcher={fetcher} onBack={onBack} />
      </MantineProvider>
    );
  });
  return { onBack };
}

describe("ReelsFeed", () => {
  it("mounts VideoPlayer only for the active slide, renders a poster for the neighbor, and unmounts distant slides", async () => {
    const videos = ["v1", "v2", "v3", "v4"].map(makeVideo);
    const fetcher = vi.fn<ReelsBatchFetcher>().mockResolvedValue(videos);

    await renderFeed(fetcher);

    const players = container.querySelectorAll('[data-testid="reels-video-player"]');
    expect(players).toHaveLength(1);
    expect(players[0]?.getAttribute("data-photo-id")).toBe("v1");
    expect(players[0]?.getAttribute("data-fallback-url")).toContain("transcode=1");

    const posters = container.querySelectorAll('[data-testid="reels-poster"]');
    expect(posters).toHaveLength(1);
    expect(posters[0]?.getAttribute("src")).toContain("hash-v2");

    // No bottom-left metadata text like date or duration.
    expect(container.textContent).not.toContain("2026-01-01");
    expect(container.textContent).not.toContain("00:15");
  });

  it("shows a 5-second countdown on video end and auto-advances when it reaches 0", async () => {
    const videos = ["v1", "v2", "v3", "v4"].map(makeVideo);
    const fetcher = vi.fn<ReelsBatchFetcher>().mockResolvedValue(videos);

    await renderFeed(fetcher);

    await act(async () => {
      playerStubs.onEndedById.get("v1")?.();
    });

    expect(container.textContent).toContain("Next video in 5s");

    await act(async () => {
      vi.advanceTimersByTime(5000);
    });

    expect(container.textContent).not.toContain("Next video in");
    const activePlayer = container.querySelector('[data-testid="reels-video-player"]');
    expect(activePlayer?.getAttribute("data-photo-id")).toBe("v2");
  });

  it("cancels the countdown when clicking Cancel and advances immediately when clicking Next now", async () => {
    const videos = ["v1", "v2", "v3", "v4"].map(makeVideo);
    const fetcher = vi.fn<ReelsBatchFetcher>().mockResolvedValue(videos);

    await renderFeed(fetcher);

    await act(async () => {
      playerStubs.onEndedById.get("v1")?.();
    });
    const cancelBtn = Array.from(container.querySelectorAll("button")).find(btn => btn.textContent === "Cancel");
    expect(cancelBtn).toBeDefined();

    await act(async () => {
      cancelBtn?.click();
      vi.advanceTimersByTime(5000);
    });
    expect(container.querySelector('[data-testid="reels-video-player"]')?.getAttribute("data-photo-id")).toBe("v1");

    await act(async () => {
      playerStubs.onEndedById.get("v1")?.();
    });
    const nextNowBtn = Array.from(container.querySelectorAll("button")).find(btn => btn.textContent === "Next now");
    expect(nextNowBtn).toBeDefined();

    await act(async () => {
      nextNowBtn?.click();
    });
    expect(container.querySelector('[data-testid="reels-video-player"]')?.getAttribute("data-photo-id")).toBe("v2");
  });

  it("resets to index 0 and cancels countdown when switching orientation", async () => {
    const allVideos = ["a1", "a2", "a3", "a4"].map(makeVideo);
    const portraitVideos = ["p1", "p2", "p3", "p4"].map(makeVideo);
    const fetcher = vi.fn<ReelsBatchFetcher>().mockResolvedValueOnce(allVideos).mockResolvedValueOnce(portraitVideos);

    await renderFeed(fetcher);

    await act(async () => {
      playerStubs.onEndedById.get("a1")?.();
    });
    expect(container.textContent).toContain("Next video in 5s");

    const portraitBtn = Array.from(container.querySelectorAll("button")).find(btn => btn.textContent === "Portrait");
    expect(portraitBtn).toBeDefined();

    await act(async () => {
      portraitBtn?.click();
    });

    expect(container.textContent).not.toContain("Next video in");
    expect(container.querySelector('[data-testid="reels-video-player"]')?.getAttribute("data-photo-id")).toBe("p1");
  });

  it("supports ArrowDown, ArrowUp, and Escape keyboard navigation", async () => {
    const videos = ["v1", "v2", "v3", "v4"].map(makeVideo);
    const fetcher = vi.fn<ReelsBatchFetcher>().mockResolvedValue(videos);
    const { onBack } = await renderFeed(fetcher);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    });
    expect(container.querySelector('[data-testid="reels-video-player"]')?.getAttribute("data-photo-id")).toBe("v2");

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp" }));
    });
    expect(container.querySelector('[data-testid="reels-video-player"]')?.getAttribute("data-photo-id")).toBe("v1");

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("advances once the next batch arrives if countdown completes while waiting at the end", async () => {
    let resolveNext!: (items: ReelsPhoto[]) => void;
    const nextBatchPromise = new Promise<ReelsPhoto[]>(resolve => {
      resolveNext = resolve;
    });
    const fetcher = vi
      .fn<ReelsBatchFetcher>()
      .mockResolvedValueOnce([makeVideo("v1")])
      .mockReturnValueOnce(nextBatchPromise);

    await renderFeed(fetcher);

    await act(async () => {
      playerStubs.onEndedById.get("v1")?.();
      vi.advanceTimersByTime(5000);
    });
    // Still on v1 because v2 hasn't arrived yet.
    expect(container.querySelector('[data-testid="reels-video-player"]')?.getAttribute("data-photo-id")).toBe("v1");

    await act(async () => {
      resolveNext([makeVideo("v2"), makeVideo("v3"), makeVideo("v4")]);
      await nextBatchPromise;
    });

    expect(container.querySelector('[data-testid="reels-video-player"]')?.getAttribute("data-photo-id")).toBe("v2");
  });
});
