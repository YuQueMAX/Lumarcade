import { MantineProvider } from "@mantine/core";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "../../i18n";
import { BackToTopButton } from "./BackToTopButton";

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
  Object.defineProperty(window, "scrollY", { value: 0, writable: true, configurable: true });
});

describe("BackToTopButton", () => {
  it("stays hidden near the top, appears past 900px, and scrolls smoothly to top when clicked", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    Object.defineProperty(window, "scrollY", { value: 0, writable: true, configurable: true });

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root?.render(
        <MantineProvider env="test">
          <BackToTopButton />
        </MantineProvider>
      );
    });
    expect(container.querySelector('[data-testid="back-to-top"]')).toBeNull();

    await act(async () => {
      Object.defineProperty(window, "scrollY", { value: 1200, writable: true, configurable: true });
      window.dispatchEvent(new Event("scroll"));
    });
    const btn = container.querySelector<HTMLButtonElement>('[data-testid="back-to-top"]');
    expect(btn).not.toBeNull();

    await act(async () => {
      btn?.click();
    });
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
  });
});
