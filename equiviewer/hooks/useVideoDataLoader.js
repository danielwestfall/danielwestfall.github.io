import { useCallback, useEffect } from "react";
import { fetchSampleTracks, loadLocalTracks } from "../lib/demoData";

const DEFAULT_VIDEO_ID = "AVx0oamyxLQ";

/**
 * Loads the visitor's saved AD and DIY data from this browser on mount, and
 * the demo's bundled sample tracks whenever videoId changes.
 *
 * Sample cues are merged into the timeline only when the visitor has nothing
 * of their own for that video, so a first visit plays something straight
 * away but a sample never lands on top of the visitor's own work.
 */
export default function useVideoDataLoader({
  videoId,
  setAds,
  setAdSets,
  setSelectedSetId,
  setDiySteps,
  setNewAdVoice,
}) {
  // ── Load data saved in this browser ────────────────────────────────

  useEffect(() => {
    const { ads, diySteps } = loadLocalTracks();
    if (ads.length) {
      setAds(
        ads.map((ad) => ({ ...ad, videoId: ad.videoId || DEFAULT_VIDEO_ID })),
      );
    }
    if (diySteps.length) setDiySteps(diySteps);

    try {
      const savedVoice = localStorage.getItem("selectedVoice");
      if (savedVoice) setNewAdVoice(savedVoice);
    } catch (err) {
      void err;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Sample tracks for the current video ────────────────────────────

  const fetchSamples = useCallback(async () => {
    if (!videoId) return;
    const { adSets, diySteps } = await fetchSampleTracks(videoId);
    setAdSets(adSets);

    if (adSets.length) {
      const first = adSets[0];
      // Decide from what is saved in this browser rather than from inside
      // the state updater, which React may run after this function returns.
      const saved = loadLocalTracks().ads.filter((ad) => ad.videoId === videoId);
      const sampleIds = new Set(first.ads.map((ad) => ad.id));
      const onlySample = saved.every((ad) => sampleIds.has(ad.id));
      setAds((prev) => {
        if (prev.some((ad) => ad.videoId === videoId)) return prev;
        return [...prev, ...first.ads].sort((a, b) => a.time - b.time);
      });
      if (setSelectedSetId) setSelectedSetId(onlySample ? first.id : null);
    }

    if (diySteps.length) {
      setDiySteps((prev) =>
        prev.some((step) => step.videoId === videoId)
          ? prev
          : [...prev, ...diySteps].sort((a, b) => a.startTime - b.startTime),
      );
    }
  }, [videoId, setAds, setAdSets, setSelectedSetId, setDiySteps]);

  useEffect(() => {
    fetchSamples();
  }, [fetchSamples]);

  return { fetchSamples };
}
