/**
 * The shared video preview (1.7.0.12): one clip at a time, three seconds, then the first frame.
 */
import { describe, expect, it, vi } from "vitest";
import { PREVIEW_SECONDS, previewPlay, previewStop, previewTick } from "./useVideoHoverPreview";

function clip(): HTMLVideoElement {
  const element = document.createElement("video");
  element.play = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  element.pause = vi.fn<() => void>();
  return element;
}

describe("the shared video preview", () => {
  it("starts muted from the first frame", () => {
    const element = clip();
    element.currentTime = 2;

    previewPlay(element);

    expect(element.muted).toBe(true);
    expect(element.currentTime).toBe(0);
    expect(element.play).toHaveBeenCalledTimes(1);
    previewStop();
  });

  it("stops the clip that was playing when another starts", () => {
    const first = clip();
    const second = clip();

    previewPlay(first);
    previewPlay(second);

    expect(first.pause).toHaveBeenCalledTimes(1);
    expect(first.currentTime).toBe(0);
    expect(second.pause).not.toHaveBeenCalled();
    previewStop();
  });

  it("plays its preview window and then returns to the first frame", () => {
    const element = clip();
    previewPlay(element);

    element.currentTime = PREVIEW_SECONDS - 0.5;
    previewTick(element);
    expect(element.pause).not.toHaveBeenCalled();

    element.currentTime = PREVIEW_SECONDS;
    previewTick(element);
    expect(element.pause).toHaveBeenCalledTimes(1);
    expect(element.currentTime).toBe(0);
  });

  it("returns to the first frame when the pointer leaves", () => {
    const element = clip();
    previewPlay(element);
    element.currentTime = 1.5;

    previewStop(element);

    expect(element.pause).toHaveBeenCalledTimes(1);
    expect(element.currentTime).toBe(0);
  });

  it("does nothing when there was no preview to stop", () => {
    const element = clip();

    previewStop(element);

    expect(element.pause).toHaveBeenCalledTimes(1);
  });
});
