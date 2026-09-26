import { useCallback, useState } from "react";
import { extractVideoId } from "../lib/utils";

/**
 * Handles video loading and the pendingNavigation guard. (YouTube search
 * needs a server-side proxy, so the portfolio demo loads videos by URL or ID.)
 */
export default function useVideoNavActions({
  videoInput,
  setVideoId,
  setVideoInput,
  setToastMessage,
  hasUnsavedChanges,
}) {
  const [pendingNavigation, setPendingNavigation] = useState(null);

  const confirmNavigation = useCallback(() => {
    if (pendingNavigation) {
      pendingNavigation.execute();
      setPendingNavigation(null);
    }
  }, [pendingNavigation]);

  const cancelNavigation = useCallback(() => {
    setPendingNavigation(null);
  }, []);

  // ── Video Loading ──────────────────────────────────────────────────

  const handleLoadVideo = useCallback(() => {
    const doLoad = () => {
      const extractedId = extractVideoId(videoInput);
      if (extractedId) {
        setVideoId(extractedId);
      } else if (/^[a-zA-Z0-9_-]{11}$/.test(videoInput)) {
        setVideoId(videoInput);
      } else {
        setToastMessage(
          "Invalid YouTube URL or ID. Please paste a valid link or 11-character video ID.",
        );
        return;
      }
      setVideoInput("");
    };

    if (hasUnsavedChanges) {
      setPendingNavigation({ execute: doLoad });
      return;
    }
    doLoad();
  }, [hasUnsavedChanges, videoInput, setVideoId, setVideoInput, setToastMessage]);

  return {
    handleLoadVideo,
    pendingNavigation,
    confirmNavigation,
    cancelNavigation,
  };
}
