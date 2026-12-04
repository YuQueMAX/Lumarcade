type FrameFace = Readonly<{ photo_image_hash?: string | null; video_time?: number | null }>;

export const ADJACENT_FRAME_SECONDS = 3;

export function dedupeAdjacentFrames<T extends FrameFace>(faces: readonly T[]): T[] {
  const keptTimes = new Map<string, number[]>();
  return faces.filter(face => {
    const hash = face.photo_image_hash;
    const time = face.video_time;
    if (!hash || typeof time !== "number") return true;
    const times = keptTimes.get(hash) ?? [];
    if (times.some(kept => Math.abs(kept - time) < ADJACENT_FRAME_SECONDS)) return false;
    times.push(time);
    keptTimes.set(hash, times);
    return true;
  });
}
