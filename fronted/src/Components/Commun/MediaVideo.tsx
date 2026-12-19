import { useEffect, useRef, useState } from "react";
import type Hls from "hls.js";

interface MediaVideoProps {
  src: string;
  type?: string | null;
  title: string;
  errorLabel: string;
  subtitles?: {
    src: string;
    label: string;
    language: string;
  }[];
  selectedSubtitleLanguage?: string;
}

function isHlsSource(src: string, type?: string | null) {
  return (
    type?.toLowerCase().includes("hls") === true ||
    type?.toLowerCase().includes("mpegurl") === true ||
    new URL(src, window.location.href).pathname.toLowerCase().endsWith(".m3u8")
  );
}

function MediaVideo({
  src,
  type,
  title,
  errorLabel,
  subtitles = [],
  selectedSubtitleLanguage = "",
}: MediaVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playbackIssue, setPlaybackIssue] = useState<{
    src: string;
    message: string;
  } | null>(null);
  const issue = playbackIssue?.src === src ? playbackIssue.message : null;

  useEffect(() => {
    const tracks = videoRef.current?.textTracks;
    if (!tracks) return;
    const selected = selectedSubtitleLanguage.toLowerCase();
    for (let index = 0; index < tracks.length; index += 1) {
      const track = tracks[index];
      track.mode =
        selected && track.language.toLowerCase() === selected
          ? "showing"
          : "disabled";
    }
  }, [selectedSubtitleLanguage, subtitles]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let active = true;
    let hls: Hls | null = null;
    const cleanup = () => {
      active = false;
      hls?.destroy();
      video.removeAttribute("src");
      video.load();
    };

    if (
      isHlsSource(src, type) &&
      !video.canPlayType("application/vnd.apple.mpegurl")
    ) {
      void import("hls.js")
        .then(({ default: HlsPlayer }) => {
          if (!active) return;
          if (!HlsPlayer.isSupported()) {
            setPlaybackIssue({ src, message: errorLabel });
            return;
          }
          hls = new HlsPlayer();
          hls.on(HlsPlayer.Events.ERROR, (_event, data) => {
            if (data.fatal) setPlaybackIssue({ src, message: errorLabel });
          });
          hls.loadSource(src);
          hls.attachMedia(video);
        })
        .catch(() => {
          if (active) setPlaybackIssue({ src, message: errorLabel });
        });
    } else {
      video.src = src;
    }

    return cleanup;
  }, [errorLabel, src, type]);

  return (
    <>
      <video
        ref={videoRef}
        controls
        playsInline
        preload="metadata"
        aria-label={title}
        onError={() => setPlaybackIssue({ src, message: errorLabel })}
      >
        {subtitles.map((subtitle) => (
          <track
            key={`${subtitle.language}:${subtitle.src}`}
            kind="subtitles"
            src={subtitle.src}
            srcLang={subtitle.language}
            label={subtitle.label}
          />
        ))}
      </video>
      {issue && <p role="alert">{issue}</p>}
    </>
  );
}

export default MediaVideo;
