import { useCallback } from "react";

/**
 * Encapsulates the YouTube player event callbacks (onReady, onError).
 * Wires player state and latency calibration on ready; handles embed errors.
 */
export default function useVideoPlayerCallbacks({
  setPlayer,
  setVideoMetadata,
  runLatencyCalibration,
  setToastMessage,
}) {
  const onReady = useCallback(
    (event) => {
      setPlayer(event.target);
      const data = event.target.getVideoData();
      if (data && data.video_id) {
        setVideoMetadata((prev) => {
          if (
            prev &&
            prev.videoId === data.video_id &&
            prev.author !== "Unknown Author"
          ) {
            return prev;
          }
          return {
            videoId: data.video_id,
            title: data.title || "Unknown Title",
            author: data.author ? data.author : "Unknown Author",
          };
        });
        // Patent Claim 1.2 — Trigger latency calibration as soon as player is ready
        runLatencyCalibration(event.target);
      }
    },
    [setPlayer, setVideoMetadata, runLatencyCalibration],
  );

  const onError = useCallback(
    (event) => {
      if (event.data === 100 || event.data === 150 || event.data === 101) {
        setToastMessage(
          "This video is private or its owner has turned off embedding. Try another video.",
        );
      }
    },
    [setToastMessage],
  );

  return { onReady, onError };
}
