import { z } from "zod";

/** Where a user is in a video (1.6.0.33): the position, the length, when it was seen. */
export const PhotoPlaybackPosition = z.object({
  position_seconds: z.number(),
  duration_seconds: z.number(),
  updated_at: z.string().datetime().nullable(),
});
export type PhotoPlaybackPosition = z.infer<typeof PhotoPlaybackPosition>;

/** What the player reports: where it is, and how long the video runs. */
export const PhotoPlaybackReport = z.object({
  position_seconds: z.number().min(0),
  duration_seconds: z.number().min(0),
});
export type PhotoPlaybackReport = z.infer<typeof PhotoPlaybackReport>;

/** The second of a video the user picked as its cover. */
export const PhotoCoverReport = z.object({
  seconds: z.number().min(0),
});
export type PhotoCoverReport = z.infer<typeof PhotoCoverReport>;

/** The cover a video now has. */
export const PhotoCoverPosition = z.object({
  cover_seconds: z.number(),
});
export type PhotoCoverPosition = z.infer<typeof PhotoCoverPosition>;

/** `GET /video/transcode-cache/`: what the cache of converted videos holds (1.6.0.39). */
export const TranscodeCacheStats = z.object({
  enabled: z.boolean(),
  path: z.string(),
  count: z.number(),
  bytes: z.number(),
  max_bytes: z.number(),
  min_free_bytes: z.number(),
  free_bytes: z.number(),
  max_concurrent: z.number(),
  in_flight: z.number(),
});
export type TranscodeCacheStats = z.infer<typeof TranscodeCacheStats>;

/** `DELETE /video/transcode-cache/`: how many cached conversions went and what they held. */
export const TranscodeCacheCleared = z.object({
  removed: z.number(),
  freed_bytes: z.number(),
});
export type TranscodeCacheCleared = z.infer<typeof TranscodeCacheCleared>;
