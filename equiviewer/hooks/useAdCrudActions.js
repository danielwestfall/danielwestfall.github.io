import { useCallback } from "react";
import { estimateDuration, generateId } from "../lib/utils";
import { useEditorState } from "../contexts/EditorContext";
import { describeVoice } from "../lib/voiceResolution";
import { DEFAULT_HOTSPOT } from "../lib/visualRemediation";

/**
 * Handles all AD (audio description) CRUD operations and time capture.
 */
export default function useAdCrudActions({
  player,
  ads,
  setAds,
  videoId,
  voices = [],
  selectedVoice,
  speechRate,
  speechPitch,
}) {
  const {
    newAdText, setNewAdText,
    newAdTime, setNewAdTime,
    newAdMode,
    newAdVideoRate,
    newAdVideoVolume,
    newAdVoice,
    newAdRate,
    newAdPitch,
    newAdHotspot, setNewAdHotspot,
    setHasUnsavedChanges,
    setToastMessage,
  } = useEditorState();
  // ── Time Capture ───────────────────────────────────────────────────

  const handleCaptureTime = useCallback(
    (setter) => {
      if (player) {
        let time = player.getCurrentTime();
        if (time < 0.5) time = 0.5;
        const formattedTime = parseFloat(time.toFixed(2));
        if (setter) setter(formattedTime);
        else setNewAdTime(formattedTime);
      }
    },
    [player, setNewAdTime],
  );

  // ── AD CRUD ────────────────────────────────────────────────────────

  const handleAddAd = useCallback(() => {
    if (!newAdText) return;

    const adDuration = estimateDuration(newAdText, newAdRate || speechRate);
    let adTime = parseFloat(newAdTime);
    if (adTime < 0.5) adTime = 0.5;

    const chosenVoiceName = newAdVoice || selectedVoice;

    const newAd = {
      id: generateId(),
      videoId: videoId,
      time: adTime,
      text: newAdText,
      mode: newAdMode,
      videoRate: newAdMode === "fluid" ? newAdVideoRate : 1,
      videoVolume: newAdMode === "fluid" ? newAdVideoVolume : 100,
      voice: chosenVoiceName,
      // A voice name alone does not survive leaving this machine: "Microsoft
      // Zira Desktop" exists on Windows and nowhere else. Recording the
      // language and the gender hint alongside it gives the resolver something
      // to match on when the name itself is absent on the viewer's device.
      voiceProfile: describeVoice(
        voices.find((v) => v.name === chosenVoiceName),
      ),
      rate: newAdRate || speechRate,
      pitch: newAdPitch || speechPitch,
      hotspot: newAdHotspot.enabled ? { ...newAdHotspot } : null,
      duration: adDuration,
      votes: 0,
    };

    const updatedAds = [...ads, newAd].sort((a, b) => a.time - b.time);
    setAds(updatedAds);
    setHasUnsavedChanges(true);
    setNewAdText("");
    setNewAdHotspot({ ...DEFAULT_HOTSPOT });
  }, [
    ads, videoId, newAdText, newAdTime, newAdMode, newAdVideoRate,
    newAdVideoVolume, newAdVoice, newAdRate, newAdPitch, newAdHotspot,
    voices, selectedVoice, speechRate, speechPitch,
    setAds, setHasUnsavedChanges, setNewAdText, setNewAdHotspot,
  ]);

  const handleDeleteAd = useCallback(
    (id) => {
      setAds(ads.filter((ad) => ad.id !== id));
      setHasUnsavedChanges(true);
    },
    [ads, setAds, setHasUnsavedChanges],
  );

  const handleUpdateAd = useCallback(
    (updatedAd) => {
      if (updatedAd.time < 0.5) updatedAd.time = 0.5;
      if (updatedAd.mode === "fluid") {
        if (!updatedAd.videoRate) updatedAd.videoRate = 1;
        if (updatedAd.videoVolume === undefined) updatedAd.videoVolume = 50;
      }
      setAds((prev) =>
        prev
          .map((ad) => (ad.id === updatedAd.id ? updatedAd : ad))
          .sort((a, b) => a.time - b.time),
      );
      setHasUnsavedChanges(true);
      setToastMessage("AD updated.");
    },
    [setAds, setHasUnsavedChanges, setToastMessage],
  );

  return {
    handleCaptureTime,
    handleAddAd,
    handleDeleteAd,
    handleUpdateAd,
  };
}
