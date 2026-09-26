/**
 * Demo data layer — lib/demoData.js
 *
 * The portfolio build of EquiViewer has no server and no database. Everything
 * a visitor writes lives in their own browser (localStorage), can be exported
 * and re-imported as a JSON file, and each video can ship with read-only
 * sample tracks from public/samples/<videoId>.json.
 *
 * Sample file shape:
 *   {
 *     "adSets":   [{ "id", "name", "author", "description", "ads": [cue, ...] }],
 *     "diySteps": [{ "id", "videoId", "title", "startTime", "endTime", ... }]
 *   }
 */

/** Set by next.config.js so fetches and plain links work under /equiviewer. */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** Prefix a site-absolute path with the deployment base path. */
export const withBase = (path) => `${BASE_PATH}${path}`;

const VIDEO_ID = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Read-only sample tracks bundled with the demo for one video.
 * Resolves to empty lists when the video has none (a 404 is the normal case).
 */
export async function fetchSampleTracks(videoId) {
  const empty = { adSets: [], diySteps: [] };
  if (!videoId || !VIDEO_ID.test(videoId)) return empty;
  try {
    const res = await fetch(withBase(`/samples/${videoId}.json`));
    if (!res.ok) return empty;
    const data = await res.json();
    const adSets = Array.isArray(data.adSets)
      ? data.adSets.map((set) => ({
          ...set,
          sample: true,
          ads: (set.ads || []).map((ad) => ({ ...ad, videoId, sample: true })),
        }))
      : [];
    const diySteps = Array.isArray(data.diySteps)
      ? data.diySteps.map((step) => ({ ...step, videoId, sample: true }))
      : [];
    return { adSets, diySteps };
  } catch (err) {
    void err;
    return empty;
  }
}

/** Descriptions and DIY steps the visitor has saved in this browser. */
export function loadLocalTracks() {
  const read = (key) => {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      void err;
      return [];
    }
  };
  return { ads: read("audioDescriptions"), diySteps: read("diySteps") };
}

/** Persist the visitor's descriptions and DIY steps. Returns false if storage is unavailable. */
export function saveLocalTracks(ads, diySteps) {
  try {
    localStorage.setItem("audioDescriptions", JSON.stringify(ads));
    localStorage.setItem("diySteps", JSON.stringify(diySteps));
    return true;
  } catch (err) {
    void err;
    return false;
  }
}
