/** 漫游页（1.6.0.77，1.7.0.11 起为「大图 + 胶片条」）。 */
import { MantineProvider } from "@mantine/core";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { clearRoamState } from "../../components/roam/roamStorage";
import i18n from "../../i18n";

const stubs = vi.hoisted(() => ({
  exclude: [] as readonly string[],
  videosOnly: false,
  enabled: true,
  onActiveChange: undefined as ((id: string) => void) | undefined,
  onClose: undefined as (() => void) | undefined,
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options?: { component?: React.ComponentType }) => ({ options }),
}));

vi.mock("../../components/map/SpotLightbox", () => ({
  SpotLightbox: ({
    startId,
    onActiveChange,
    onClose,
  }: {
    startId: string;
    onActiveChange?: (id: string) => void;
    onClose: () => void;
  }) => {
    stubs.onActiveChange = onActiveChange;
    stubs.onClose = onClose;
    return <div data-lightbox={startId} />;
  },
}));

const TEST_IDS = {
  a: "00000000-0000-4000-8000-000000000001",
  b: "00000000-0000-4000-8000-000000000002",
  c: "00000000-0000-4000-8000-000000000003",
  d: "00000000-0000-4000-8000-000000000004",
  e: "00000000-0000-4000-8000-000000000005",
} as const;

vi.mock("../../api_client/photos/hooks/useRoamPhotosQuery", () => ({
  useRoamPhotosQuery: (exclude: readonly string[], videosOnly: boolean, enabled: boolean = true) => {
    stubs.exclude = exclude;
    stubs.videosOnly = videosOnly;
    stubs.enabled = enabled;
    const photos = (["a", "b", "c", "d", "e"] as const)
      .filter(letter => !exclude.includes(TEST_IDS[letter]))
      .map(letter => ({
        id: TEST_IDS[letter],
        image_hash: `hash-${letter}`,
        type: "video",
        aspectRatio: 1,
        is_hdr: false,
        rating: 0,
        shared_to: [],
        isTemp: false,
      }));
    return {
      data: enabled ? photos : undefined,
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn<() => Promise<void>>(),
    };
  },
}));

beforeEach(() => {
  clearRoamState();
  stubs.exclude = [];
  stubs.videosOnly = false;
  stubs.enabled = true;
  stubs.onActiveChange = undefined;
  stubs.onClose = undefined;
});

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
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  await i18n.changeLanguage("en");
});

async function render(): Promise<HTMLElement> {
  const { Route } = await import("./roam");
  const container = document.createElement("div");
  document.body.appendChild(container);
  const Component = Route.options.component;
  if (!Component) throw new Error("no component");
  await act(async () => {
    createRoot(container).render(
      <MantineProvider env="test">
        <Component />
      </MantineProvider>
    );
  });
  return container;
}

const thumbSources = (container: HTMLElement) =>
  Array.from(container.querySelectorAll("img")).map(node => node.getAttribute("src"));

const stripChips = (container: HTMLElement) =>
  Array.from(container.querySelectorAll("button")).filter(
    button => button.getAttribute("aria-current") !== null || button.className.includes("chip")
  );

describe("the roam page", () => {
  it("shows the batch and asks for the next one without what it showed", async () => {
    const container = await render();
    const nextButton = Array.from(container.querySelectorAll("button")).find(candidate =>
      candidate.textContent?.includes("Another batch")
    );
    if (!nextButton) throw new Error("no button");
    expect(stubs.exclude).toEqual([]);

    await act(async () => {
      nextButton.click();
    });

    expect(stubs.exclude).toEqual([TEST_IDS.a, TEST_IDS.b, TEST_IDS.c, TEST_IDS.d, TEST_IDS.e]);
  });

  it("asks for each thumbnail by its hash", async () => {
    const container = await render();
    const sources = thumbSources(container);

    // The large photo and the five strip chips.
    expect(sources).toHaveLength(6);
    for (const source of sources) {
      expect(source).toContain("/media/square_thumbnails/hash-");
      expect(source).not.toContain("uuid-");
    }
  });

  it("switches the large photo from the strip", async () => {
    const container = await render();
    expect(thumbSources(container)[0]).toContain("hash-a");

    await act(async () => {
      stripChips(container)[3]?.click();
    });

    expect(thumbSources(container)[0]).toContain("hash-d");
  });

  it("opens the large photo in the lightbox, where a video plays", async () => {
    const container = await render();
    const large = Array.from(container.querySelectorAll("button")).find(button => button.className.includes("main"));
    if (!large) throw new Error("no large photo");

    await act(async () => {
      large.click();
    });

    expect(container.querySelector("[data-lightbox]")?.getAttribute("data-lightbox")).toBe(TEST_IDS.a);
  });

  it("offers videos only", async () => {
    const container = await render();

    expect(container.textContent).toContain("Videos only");
    expect(stubs.videosOnly).toBe(false);
  });

  it("keeps the same five items after leaving and returning, and syncs the item watched in the lightbox", async () => {
    const first = await render();
    const large = Array.from(first.querySelectorAll("button")).find(button => button.className.includes("main"));
    if (!large) throw new Error("no large photo");

    await act(async () => {
      large.click();
    });
    await act(async () => {
      stubs.onActiveChange?.(TEST_IDS.c);
      stubs.onClose?.();
    });
    expect(thumbSources(first)[0]).toContain("hash-c");

    // Re-entering Roam restores the exact locked batch and active item without refetching.
    const second = await render();
    expect(stubs.enabled).toBe(false);
    expect(thumbSources(second)[0]).toContain("hash-c");
    expect(second.textContent).toContain("3 / 5");
  });
});
