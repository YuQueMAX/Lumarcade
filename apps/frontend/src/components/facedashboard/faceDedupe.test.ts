import { describe, expect, it } from "vitest";
import { dedupeAdjacentFrames } from "./faceDedupe";

const face = (id: number, hash: string, videoTime: number | null) => ({
  id,
  photo_image_hash: hash,
  video_time: videoTime,
});

describe("dedupeAdjacentFrames", () => {
  it("keeps one face from frames within three seconds of the same video", () => {
    const faces = [face(1, "v1", 10), face(2, "v1", 11.5), face(3, "v1", 13), face(4, "v1", 20)];

    expect(dedupeAdjacentFrames(faces).map(item => item.id)).toEqual([1, 3, 4]);
  });

  it("keeps faces of different videos and still photos", () => {
    const faces = [face(1, "v1", 10), face(2, "v2", 10), face(3, "p1", null), face(4, "p1", null)];

    expect(dedupeAdjacentFrames(faces).map(item => item.id)).toEqual([1, 2, 3, 4]);
  });

  it("keeps a later frame once it is past the window", () => {
    const faces = [face(1, "v1", 10), face(2, "v1", 30)];

    expect(dedupeAdjacentFrames(faces).map(item => item.id)).toEqual([1, 2]);
  });
});
