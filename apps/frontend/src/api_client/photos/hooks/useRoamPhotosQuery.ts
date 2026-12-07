import { endpoints, photoGridKeys, type PigPhoto } from "@librephotos/api-client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { apiClient } from "../../api";

export type ReelsOrientation = "all" | "portrait" | "landscape";

/** The roam's batch of photos (1.6.0.77); the page keeps the ids it has shown. */
export const useRoamPhotosQuery = (exclude: readonly string[], videosOnly: boolean) =>
  useQuery({
    queryKey: photoGridKeys.roam([...exclude], videosOnly),
    queryFn: () => endpoints.fetchRoamPhotos(apiClient, { exclude, videosOnly }),
    placeholderData: keepPreviousData,
  });

/** Draws a random batch of videos for the vertical Reels feed. */
export const fetchReelsBatch = (options: {
  count: number;
  orientation: ReelsOrientation;
  exclude: readonly string[];
}): Promise<PigPhoto[]> =>
  endpoints.fetchRoamPhotos(apiClient, {
    count: options.count,
    videosOnly: true,
    orientation: options.orientation,
    exclude: options.exclude,
  });
