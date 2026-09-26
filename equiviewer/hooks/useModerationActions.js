import { useCallback } from "react";
import { generateDeepLink, copyToClipboard } from "../lib/utils";

/**
 * Deep-link copying. The full EquiViewer also handles community voting,
 * flagging and improvement suggestions here; those need a shared database,
 * so the portfolio demo leaves them out.
 */
export default function useModerationActions({
  player,
  videoId,
  helpLevel,
  appMode,
  setToastMessage,
}) {
  const handleCopyDeepLink = useCallback(async () => {
    const t =
      player && typeof player.getCurrentTime === "function"
        ? player.getCurrentTime()
        : 0;
    const url = generateDeepLink(videoId, t, helpLevel, appMode);
    await copyToClipboard(url);
    setToastMessage("Deep-Link Smart Bookmark copied!");
  }, [player, videoId, helpLevel, appMode, setToastMessage]);

  return { handleCopyDeepLink };
}
