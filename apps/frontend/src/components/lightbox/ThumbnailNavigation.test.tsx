import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "../../i18n";
import type { LightboxItem } from "./lightbox.types";
import { stripWindow } from "./lightboxNavigation";
import { ThumbnailNavigation } from "./ThumbnailNavigation";

let matchesPhone = false;
let root: Root | undefined;
let container: HTMLDivElement;

function makeItems(count: number): LightboxItem[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `id-${idx}`,
    image_hash: `hash-${idx}`,
    type: idx % 2 === 0 ? "video" : "image",
  }));
}

beforeAll(async () => {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: query.includes("max-width: 599px") ? matchesPhone : false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  await i18n.changeLanguage("en");
});

afterEach(async () => {
  if (root) {
    await act(async () => {
      root?.unmount();
    });
    root = undefined;
  }
  container?.remove();
  matchesPhone = false;
});

async function renderStrip(props: React.ComponentProps<typeof ThumbnailNavigation>) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const queryClient = new QueryClient();
  await act(async () => {
    root?.render(
      <QueryClientProvider client={queryClient}>
        <MantineProvider env="test">
          <ThumbnailNavigation {...props} />
        </MantineProvider>
      </QueryClientProvider>
    );
  });
}

describe("stripWindow & ThumbnailNavigation", () => {
  it("computes a 7-item window centered on current and back-fills near ends", () => {
    const items = makeItems(12);
    const removed = new Set<string>();

    expect(stripWindow(items, 6, removed, 7).map(i => i.id)).toEqual([
      "id-3",
      "id-4",
      "id-5",
      "id-6",
      "id-7",
      "id-8",
      "id-9",
    ]);
    expect(stripWindow(items, 0, removed, 7).map(i => i.id)).toEqual([
      "id-0",
      "id-1",
      "id-2",
      "id-3",
      "id-4",
      "id-5",
      "id-6",
    ]);
    expect(stripWindow(items, 11, removed, 7).map(i => i.id)).toEqual([
      "id-5",
      "id-6",
      "id-7",
      "id-8",
      "id-9",
      "id-10",
      "id-11",
    ]);
  });

  it("renders 7 thumbnails on desktop and jumps directly when clicking any thumbnail", async () => {
    const items = makeItems(10);
    const stripItems = stripWindow(items, 5, new Set(), 7);
    const onSelectItem = vi.fn<(id: string) => void>();

    await renderStrip({
      mainSrc: "id-5",
      mainSrcHash: "hash-5",
      prevSrc: "id-4",
      prevSrcHash: "hash-4",
      nextSrc: "id-6",
      nextSrcHash: "hash-6",
      stripItems,
      onSelectItem,
      onMovePrevRequest: vi.fn<() => void>(),
      onMoveNextRequest: vi.fn<() => void>(),
    });

    const neighbours = container.querySelectorAll<HTMLButtonElement>('[data-testid="lightbox-thumb-item"]');
    const current = container.querySelectorAll('[data-testid="lightbox-thumb-current"]');
    expect(neighbours).toHaveLength(6);
    expect(current).toHaveLength(1);

    const farTarget = Array.from(neighbours).find(btn => btn.getAttribute("data-photo-id") === "id-8");
    expect(farTarget).toBeDefined();
    await act(async () => {
      farTarget?.click();
    });
    expect(onSelectItem).toHaveBeenCalledWith("id-8");
  });

  it("renders 5 thumbnails centered on current on phone screens", async () => {
    matchesPhone = true;
    const items = makeItems(10);
    const stripItems = stripWindow(items, 5, new Set(), 7);

    await renderStrip({
      mainSrc: "id-5",
      mainSrcHash: "hash-5",
      prevSrc: "id-4",
      prevSrcHash: "hash-4",
      nextSrc: "id-6",
      nextSrcHash: "hash-6",
      stripItems,
      onSelectItem: vi.fn<(id: string) => void>(),
      onMovePrevRequest: vi.fn<() => void>(),
      onMoveNextRequest: vi.fn<() => void>(),
    });

    const neighbours = container.querySelectorAll('[data-testid="lightbox-thumb-item"]');
    const current = container.querySelectorAll('[data-testid="lightbox-thumb-current"]');
    expect(neighbours).toHaveLength(4);
    expect(current).toHaveLength(1);
    expect(Array.from(neighbours).map(el => el.getAttribute("data-photo-id"))).toEqual([
      "id-3",
      "id-4",
      "id-6",
      "id-7",
    ]);
  });
});
