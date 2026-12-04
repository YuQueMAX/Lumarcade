import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PREVIEW_INTENT_MS, useHoverPreview } from "./useVideoHoverPreview";

let root: Root | null = null;

beforeAll(() => {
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
});

afterEach(() => {
  void act(() => root?.unmount());
  root = null;
  vi.useRealTimers();
});

function pointer(type: string, x = 0, y = 0): Event {
  const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
  Object.defineProperty(event, "pointerType", { value: "touch" });
  return event;
}

function mount(onClick: () => void): HTMLButtonElement {
  const container = document.createElement("div");
  document.body.append(container);

  function Host() {
    const { previewing, handlers } = useHoverPreview(true);
    return (
      <div onClick={onClick}>
        <button {...handlers} data-previewing={previewing ? "yes" : "no"}>
          tile
        </button>
      </div>
    );
  }

  root = createRoot(container);
  void act(() => root?.render(<Host />));
  const button = container.querySelector("button");
  if (button === null) throw new Error("no button");
  return button;
}

describe("the touch preview", () => {
  it("plays after the finger rests and stops when it lifts", () => {
    vi.useFakeTimers();
    const button = mount(() => {});

    void act(() => button.dispatchEvent(pointer("pointerdown", 10, 10)));
    expect(button.dataset.previewing).toBe("no");

    void act(() => vi.advanceTimersByTime(PREVIEW_INTENT_MS));
    expect(button.dataset.previewing).toBe("yes");

    void act(() => button.dispatchEvent(pointer("pointerup", 10, 10)));
    expect(button.dataset.previewing).toBe("no");
  });

  it("opens the lightbox on a quick tap", () => {
    vi.useFakeTimers();
    const onClick = vi.fn<() => void>();
    const button = mount(onClick);

    void act(() => button.dispatchEvent(pointer("pointerdown", 10, 10)));
    void act(() => vi.advanceTimersByTime(PREVIEW_INTENT_MS - 50));
    void act(() => button.dispatchEvent(pointer("pointerup", 10, 10)));
    void act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("does not open the lightbox after a long press", () => {
    vi.useFakeTimers();
    const onClick = vi.fn<() => void>();
    const button = mount(onClick);

    void act(() => button.dispatchEvent(pointer("pointerdown", 10, 10)));
    void act(() => vi.advanceTimersByTime(PREVIEW_INTENT_MS));
    void act(() => button.dispatchEvent(pointer("pointerup", 10, 10)));
    void act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));

    expect(onClick).not.toHaveBeenCalled();
  });

  it("cancels the preview when the finger scrolls away", () => {
    vi.useFakeTimers();
    const button = mount(() => {});

    void act(() => button.dispatchEvent(pointer("pointerdown", 10, 10)));
    void act(() => button.dispatchEvent(pointer("pointermove", 30, 10)));
    void act(() => vi.advanceTimersByTime(PREVIEW_INTENT_MS));

    expect(button.dataset.previewing).toBe("no");
  });
});
