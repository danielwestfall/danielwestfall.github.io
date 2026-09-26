import { useEffect } from "react";
import { fetchSampleTracks, loadLocalTracks } from "../lib/demoData";

/**
 * Data for the distraction-free /watch player: the visitor's own tracks for
 * this video if they have any, otherwise the demo's sample track.
 */
export default function useWatchDataLoader({
  videoId,
  setIsLoading,
  setVideoMetadata,
  setAds,
  setDiySteps,
}) {
  useEffect(() => {
    if (!videoId) return;

    const fetchAllData = async () => {
      setIsLoading(true);
      try {
        const safeId = encodeURIComponent(videoId);
        const metadataResponse = await fetch(
          `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${safeId}&format=json`,
        ).catch(() => null);

        if (metadataResponse && metadataResponse.ok) {
          setVideoMetadata(await metadataResponse.json());
        } else {
          setVideoMetadata({ title: "Custom Video" });
        }

        const local = loadLocalTracks();
        const samples = await fetchSampleTracks(videoId);

        const localAds = local.ads.filter((ad) => ad.videoId === videoId);
        const ads = localAds.length ? localAds : samples.adSets[0]?.ads || [];
        setAds([...ads].sort((a, b) => a.time - b.time));

        const localSteps = local.diySteps.filter((s) => s.videoId === videoId);
        setDiySteps(localSteps.length ? localSteps : samples.diySteps);
      } catch (error) {
        console.error("Error loading data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAllData();
  }, [videoId, setAds, setDiySteps, setIsLoading, setVideoMetadata]);
}
