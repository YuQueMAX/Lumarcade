import React, { useState } from "react";
import type { ImageItem, LaidOutTile, ScrollSpeed, TileUrl } from "../../types";
import getImageHeight from "../../utils/getImageHeight";
import { thumbhashDataUrl, withThumbhashVersion } from "../../utils/thumbhashDataUrl";
import { GridClip, PreviewClip } from "./TileClips";
import { TileImages } from "./TileImages";

/**
 * What a tile shows: nothing yet (a placeholder), a picture, a video's still (its own square, or the
 * poster beside its clip, #2026) with the video previewed on hover, or, for a video whose square is
 * the clip itself, that clip.
 */
type MediaKind = "none" | "images" | "still" | "poster" | "clip";

function tileMediaKind(item: ImageItem, clipFailed: boolean): MediaKind {
  if (item.isTemp) return "none";
  const isVideo = item.type !== undefined && item.type.includes("video");
  if (!isVideo) return "images";
  if (item.video_poster === true) return "poster";
  // A square that is a still picture rather than a clip: scanned with the animated previews off
  // (#649). It previews from the video's stream, like a poster tile does.
  if (item.animated_preview === false) return "still";
  // A clip that fails to load shows the square as a still: one the list did not know about yet (a
  // rescan replaced the clip), or else the tile's colour shows through the broken image as before.
  return clipFailed ? "images" : "clip";
}

type Props = Readonly<{
  item: LaidOutTile<ImageItem>;
  getUrl: TileUrl;
  containerWidth: number;
  scrollSpeed: ScrollSpeed;
  /** Whether the pointer rests on the tile or it has keyboard focus: plays a video's first seconds. */
  previewing: boolean;
}>;

/** The pictures or clips inside a tile's button. */
export function TileMedia({ item, getUrl: unversionedUrl, containerWidth, scrollSpeed, previewing }: Props) {
  const [clipFailed, setClipFailed] = useState(false);
  const kind = tileMediaKind(item, clipFailed);
  if (kind === "none") return null;
  const getUrl: TileUrl = (hash, size, poster, stream) =>
    withThumbhashVersion(unversionedUrl(hash, size, poster, stream), item.thumbhash, item.thumbnail_version);
  // A placeholder has no image yet; a loaded tile always has one.
  const imageHash = item.image_hash ?? "";
  const gridHeight = getImageHeight(containerWidth);
  const showFull = scrollSpeed === "slow";
  const onClipError = () => setClipFailed(true);

  if (kind === "clip") {
    return showFull && <GridClip src={getUrl(imageHash, gridHeight)} onFailed={onClipError} playing={previewing} />;
  }

  const poster = kind === "poster";
  // Both kinds of still preview: the video plays over the picture, which stays until it has a frame.
  const previewable = kind === "poster" || kind === "still";
  return (
    <>
      <TileImages
        urlFor={size => getUrl(imageHash, size, poster)}
        // A photo also has the 250px square; a video's poster does not (its still is the big one).
        smallUrl={poster ? undefined : getUrl(imageHash, 250)}
        placeholderSrc={thumbhashDataUrl(item.thumbhash)}
        showFull={showFull}
        gridHeight={gridHeight}
        width={item.style.width}
        height={item.style.height}
      />
      {previewable && previewing && showFull && !clipFailed && (
        // The video itself: its square is a still, and playing a still shows nothing.
        <PreviewClip
          src={getUrl(imageHash, gridHeight, false, true)}
          onFailed={onClipError}
          startSeconds={item.video_cover_seconds ?? 0}
        />
      )}
    </>
  );
}
