import { Image } from "@mantine/core";
import type { CSSProperties } from "react";
import React, { useEffect, useRef, useState } from "react";
import { mediaUrl } from "../api_client/media/mediaUrl";
import { previewPlay, previewStop, previewTimeUpdate, useHoverPreview } from "../hooks/useVideoHoverPreview";

type DefaultProps = {
  style: CSSProperties;
  video: boolean;
  className: string;
  /**
   * The text alternative. Empty (decorative) by default: most tiles sit next to their title.
   * A tile that is the only content of a link or button names it here.
   */
  alt: string;
};

type Props = {
  width: number;
  height: number;
  image_hash: string;
  videoCoverSeconds?: number;
} & Partial<DefaultProps>;

export function Tile({
  video = false,
  width,
  height,
  style,
  image_hash,
  className,
  alt = "",
  videoCoverSeconds = 0,
}: Props) {
  const [videoFailed, setVideoFailed] = useState(false);
  const [focused, setFocused] = useState(false);
  const still = mediaUrl.squareThumbnail(image_hash);
  // A video's square is a still in libraries that make one, so it cannot play; the cover plays the
  // stream and keeps the still as the picture until the stream has a frame (2026-12-04).
  const src = video ? mediaUrl.video(image_hash) : still;
  const node = useRef<HTMLVideoElement | null>(null);
  const showingVideo = video && !videoFailed;
  const { previewing, handlers } = useHoverPreview(showingVideo);
  const preview = previewing || focused;

  // Never cleared: React detaches refs before it runs effect cleanups, so a plain ref would already
  // be null by the time the cleanup below needs the element.
  const holdVideoNode = (element: HTMLVideoElement | null) => {
    if (element !== null) node.current = element;
  };

  // Unmounting a <video> does not free its media player or cancel the fetch still in flight; the
  // browser holds both until the element is collected.
  useEffect(
    () => () => {
      const element = node.current;
      if (!element) return;
      previewStop(element);
      element.removeAttribute("src");
      element.load();
    },
    []
  );

  // Covers usually sit inside a link (album, person, thing and place grids). The <video> itself is
  // not focusable, so a preview starts when that surrounding link or button (e.g. the cover picker)
  // receives keyboard focus, as hover does. Not generic [tabindex]: modal containers carry
  // tabindex="-1" and would start every cover in the dialog at once.
  useEffect(() => {
    const element = node.current;
    const target = showingVideo ? element?.closest<HTMLElement>("a[href], button") : null;
    if (!target) return undefined;
    const start = () => setFocused(true);
    const stop = () => setFocused(false);
    target.addEventListener("focusin", start);
    target.addEventListener("focusout", stop);
    return () => {
      target.removeEventListener("focusin", start);
      target.removeEventListener("focusout", stop);
    };
  }, [showingVideo]);

  useEffect(() => {
    const element = node.current;
    if (!element) return;
    if (preview) {
      previewPlay(element, videoCoverSeconds);
    } else {
      previewStop(element);
    }
  }, [preview, videoCoverSeconds]);

  if (showingVideo) {
    return (
      <video
        ref={holdVideoNode}
        width={width}
        height={height}
        style={style}
        className={className}
        // "#t=0.001" makes iOS Safari paint the first frame; the still is the poster until then.
        src={video ? src : `${src}#t=0.001`}
        poster={video ? still : undefined}
        muted
        loop
        playsInline
        // No autoPlay: a cover is a cover. Every album, person, thing and place page renders one of
        // these per tile, and letting them all run keeps that many decoders busy (#2027). With the
        // still as its poster nothing is fetched until the pointer rests on it.
        preload={video ? "none" : "metadata"}
        onTimeUpdate={previewTimeUpdate}
        onError={() => setVideoFailed(true)}
        // A <video> has no alt: the name comes from aria-label, and a decorative one is hidden
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        {...handlers}
      />
    );
  }
  return <Image className={className} style={style} width={width} height={height} src={still} alt={alt} />;
}
