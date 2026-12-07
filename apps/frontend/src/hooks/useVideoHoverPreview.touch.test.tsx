import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { useHoverPreview } from "./useVideoHoverPreview";

const roots: Root[] = [];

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
  while (roots.length > 0) {
    const r = roots.pop();
    void act(() => r?.unmount());
  }
  document.body.innerHTML = "";
});

function pointer(type: string, x = 0, y = 0): Event {
  const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
  Object.defineProperty(event, "pointerType", { value: "touch" });
  return event;
}

function tap(button: HTMLButtonElement, x = 10, y = 10) {
  void act(() => button.dispatchEvent(pointer("pointerdown", x, y)));
  void act(() => button.dispatchEvent(pointer("pointerup", x, y)));
  void act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));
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

  const root = createRoot(container);
  roots.push(root);
  void act(() => root.render(<Host />));
  const button = container.querySelector("button");
  if (button === null) throw new Error("no button");
  return button;
}

describe("the touch tap-to-preview flow", () => {
  it("starts inline preview on first tap and keeps playing after lifting finger", () => {
    const onClick = vi.fn<() => void>();
    const button = mount(onClick);

    tap(button);

    expect(button.dataset.previewing).toBe("yes");
    expect(onClick).not.toHaveBeenCalled();
  });

  it("opens the lightbox on the second tap while previewing", () => {
    const onClick = vi.fn<() => void>();
    const button = mount(onClick);

    tap(button);
    expect(button.dataset.previewing).toBe("yes");
    expect(onClick).not.toHaveBeenCalled();

    tap(button);
    expect(button.dataset.previewing).toBe("no");
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("stops the preview when scrolling or tapping another tile", () => {
    const first = mount(() => {});
    const second = mount(() => {});

    tap(first);
    expect(first.dataset.previewing).toBe("yes");

    tap(second);
    expect(first.dataset.previewing).toBe("no");
    expect(second.dataset.previewing).toBe("yes");

    // Synthetic mouse pointerleave after touch must not cancel the locked preview.
    void act(() => second.dispatchEvent(new Event("pointerleave", { bubbles: true })));
    expect(second.dataset.previewing).toBe("yes");

    Object.defineProperty(window, "scrollY", { value: 60, configurable: true });
    void act(() => window.dispatchEvent(new Event("scroll")));
    expect(second.dataset.previewing).toBe("no");
  });

  it("does not start preview when the finger drags to scroll", () => {
    const button = mount(() => {});

    void act(() => button.dispatchEvent(pointer("pointerdown", 10, 10)));
    void act(() => button.dispatchEvent(pointer("pointermove", 35, 10)));
    void act(() => button.dispatchEvent(pointer("pointerup", 35, 10)));

    expect(button.dataset.previewing).toBe("no");
  });
});
