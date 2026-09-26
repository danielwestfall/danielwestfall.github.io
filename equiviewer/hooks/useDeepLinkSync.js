import { useEffect } from "react";

/**
 * Patent Claim III: Deep-Linked State Hydration Hook
 * Parses Smart Bookmark query params safely on load to restore the accessibility environment.
 */
export default function useDeepLinkSync({
  setHelpLevel,
  setAppMode,
  setScheduledSeek,
  setIsEmbedded,
  validAppModes,
}) {
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      const layer = params.get("layer");
      const mode = params.get("mode");
      const t = params.get("t");
      const embed = params.get("embed");
      const haptic = params.get("haptic");

      if (layer && typeof setHelpLevel === "function") {
        setHelpLevel(layer);
      }

      if (mode && typeof setAppMode === "function") {
        if (!validAppModes || validAppModes.includes(mode)) {
          setAppMode(mode);
        }
      }

      if (t && typeof setScheduledSeek === "function") {
        setScheduledSeek(Number(t));
      }

      if (embed === "true" && typeof setIsEmbedded === "function") {
        setIsEmbedded(true);
      }

      if (haptic !== null) {
        try {
          localStorage.setItem("hapticEnabled", haptic);
        } catch (e) {}
      }

      console.log(
        `[Patent III] Deep-Link State Hydrated: layer=${layer}, mode=${mode}, t=${t}, haptic=${haptic}. Full accessibility environment restored from Smart Bookmark.`
      );

      // Clean the URL visually to avoid persisting queries across local routing
      const vid = params.get("videoId");
      if (embed !== "true") {
        window.history.replaceState(
          {},
          "",
          window.location.pathname + (vid ? `?videoId=${vid}` : "")
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
