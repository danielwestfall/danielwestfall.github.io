/**
 * Shared utility functions for EquiViewer.
 */

import { predictDurationSec } from "./syncTelemetry";

/**
 * Generate a UUID v4 string.
 * Uses crypto.randomUUID() when available (HTTPS + modern browser),
 * falls back to Math.random()-based generation for HTTP / older browsers.
 * @returns {string}
 */
export const generateId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // RFC 4122 v4 fallback
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
};

/**
 * Copy text to clipboard with fallback for HTTP / older browsers.
 * @param {string} text
 * @returns {Promise<boolean>} true if copy succeeded
 */
export const copyToClipboard = async (text) => {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Clipboard API failed (e.g. HTTP context) — fall through to fallback
  }
  // Fallback: temporary textarea + execCommand
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
    return true;
  } catch {
    return false;
  }
};

/**
 * Format seconds into MM:SS or H:MM:SS string.
 * @param {number} totalSeconds
 * @returns {string}
 */
export const formatTime = (totalSeconds) => {
  const s = Math.floor(totalSeconds % 60)
    .toString()
    .padStart(2, "0");
  const m = Math.floor((totalSeconds / 60) % 60)
    .toString()
    .padStart(2, "0");
  const h = Math.floor(totalSeconds / 3600);
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
};

// Default initial latency in seconds
const DEFAULT_LATENCY = 0.2;

/**
 * Calibrate the system latency by taking multiple round-trip samples
 * between player.pauseVideo() commands and YouTube onStateChange events,
 * then using the median for sub-frame accuracy.
 *
 * @param {Object} player - YouTube IFrame player instance
 * @param {number} sampleCount - Number of samples to collect (default 3)
 * @returns {Promise<number>} measured latency offset in seconds
 */
/**
 * DEPRECATED - retained so existing callers keep working.
 *
 * This used to pause and replay the video three times on player-ready to time
 * the pauseVideo() -> onStateChange round trip, then subtract that from every
 * cue. Three problems, all confirmed by instrumentation:
 *
 *   1. It measured the wrong subsystem. Branch A never pauses the video, so a
 *      pause round trip has nothing to do with when narration should start.
 *      The quantity that matters is speech-onset latency, which is now
 *      measured per voice in lib/syncTelemetry.js.
 *   2. It could not sample more than once. onStateChange only fires on a
 *      TRANSITION into paused, so samples 2 and 3 always timed out and
 *      resolved to the fallback constant - which the median then adopted,
 *      discarding the one real reading.
 *   3. It started playback the viewer had not asked for.
 *
 * It is now a no-op that returns the same default without touching the player.
 */
export const calibrateSystemLatency = (player, sampleCount = 3) => {
  void player;
  void sampleCount;
  return Promise.resolve(DEFAULT_LATENCY);
};

/**
 * Estimate TTS duration for a given text string at a given speech rate.
 *
 * Speech duration is affine in character count, not proportional to it: every
 * utterance pays a fixed cost before any per-character time accrues. The old
 * chars/CPS model was -64% wrong on an 8-character cue and +25% wrong on a
 * 199-character one. This uses the measured affine model instead, preferring a
 * fit learned from this browser's own voice where one exists.
 *
 * @param {string} text
 * @param {number} rate - requested speech rate
 * @param {number} [baseCps] - DEPRECATED. Superseded by the affine model; kept
 *   so existing call sites keep working. Ignored.
 * @param {string} [voice] - voice name, so the learned per-voice fit is used
 * @returns {number} estimated seconds
 */
export const estimateDuration = (text, rate = 1, baseCps = 14, voice = null) => {
  void baseCps;
  if (!text) return 0;
  const seconds = predictDurationSec(text.length, voice, rate);
  return Math.max(0.2, parseFloat(seconds.toFixed(2)));
};

/**
 * Extract a YouTube video ID from a URL or return null.
 * @param {string} url
 * @returns {string|null}
 */
export const extractVideoId = (url) => {
  const regExp =
    /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : null;
};

/**
 * Export AD metadata as SSML (Speech Synthesis Markup Language).
 * @param {Array} ads - Array of AD objects with text, rate, pitch, voice, time
 * @param {string} videoTitle - Title of the source video
 * @returns {string} SSML document string
 */
export const exportAsSSML = (ads, videoTitle = "Untitled") => {
  console.log(`[Patent 4.2] Cross-Platform Schema Transformer: Generating SSML (W3C Speech Synthesis Markup Language) for ${(ads || []).length} descriptions. Source: "${videoTitle}".`);
  let ssml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  ssml += `<speak version="1.1" xmlns="http://www.w3.org/2001/10/synthesis"\n`;
  ssml += `       xml:lang="en-US">\n`;
  ssml += `  <!-- Generated by EquiViewer for: ${videoTitle} -->\n\n`;

  (ads || []).forEach((ad) => {
    const rate = ad.rate ? `${Math.round(ad.rate * 100)}%` : "100%";
    const pitch = ad.pitch ? `${Math.round((ad.pitch - 1) * 50)}%` : "0%";
    ssml += `  <!-- Timestamp: ${formatTime(ad.time)} | Mode: ${ad.mode || "pause"} -->\n`;
    ssml += `  <prosody rate="${rate}" pitch="${pitch}">\n`;
    ssml += `    ${ad.text}\n`;
    ssml += `  </prosody>\n`;
    ssml += `  <break time="500ms"/>\n\n`;
  });

  ssml += `</speak>\n`;
  return ssml;
};

/**
 * Export AD metadata as DAPT (Description Authoring and Perfomance Transcript) JSON-LD.
 * @param {Array} ads - Array of AD objects
 * @param {Array} diySteps - Array of DIY step objects
 * @param {string} videoId - YouTube video ID
 * @param {string} videoTitle - Title of the source video
 * @returns {string} JSON-LD string
 */
export const exportAsDAPT = (ads, diySteps, videoId, videoTitle = "Untitled") => {
  console.log(`[Patent 4.2] Cross-Platform Schema Transformer: Generating DAPT JSON-LD (W3C Description Authoring) for ${(ads || []).length} descriptions + ${(diySteps || []).length} DIY steps. Video: ${videoId}.`);
  const dapt = {
    "@context": "https://www.w3.org/ns/ttml",
    "@type": "DescriptionAuthoring",
    generator: "EquiViewer",
    sourceMedia: {
      type: "YouTube",
      id: videoId,
      title: videoTitle,
    },
    descriptions: (ads || []).map((ad) => ({
      id: ad.id,
      timestamp: ad.time,
      formattedTime: formatTime(ad.time),
      text: ad.text,
      mode: ad.mode || "pause",
      voice: ad.voice || null,
      rate: ad.rate || 1,
      pitch: ad.pitch || 1,
      hotspot: ad.hotspot || null,
    })),
    instructionalSteps: (diySteps || []).map((step) => ({
      id: step.id,
      startTime: step.startTime,
      endTime: step.endTime,
      name: step.name || "",
      description: step.description || step.ad || "",
    })),
  };
  return JSON.stringify(dapt, null, 2);
};

/**
 * Patent Claim III — State-Persistent Deep-Linking
 * Encodes the full accessibility environment into a URL query string for Smart Bookmark restoration.
 * @param {string} videoId
 * @param {number} currentTime
 * @param {string} helpLevel
 * @param {string} mode
 * @returns {string} Deep Link URL
 */
export const generateDeepLink = (videoId, currentTime, helpLevel, mode) => {
  if (typeof window === "undefined") return "";
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const url = new URL(window.location.origin + base + "/video");
  if (videoId)     url.searchParams.set("videoId", videoId);
  if (currentTime) url.searchParams.set("t", Math.floor(currentTime));
  if (helpLevel)   url.searchParams.set("layer", helpLevel);
  if (mode)        url.searchParams.set("mode", mode);

  // Encode hapticToggle state for full multi-sensory session restoration
  try {
    const haptic = localStorage.getItem("hapticEnabled") || "false";
    url.searchParams.set("haptic", haptic);
  } catch (e) {
    // localStorage unavailable — omit haptic param
  }

  const deepLink = url.toString();
  console.log(`[Patent III] Deep-Link Serialized: videoId=${videoId}, t=${Math.floor(currentTime || 0)}, layer=${helpLevel}, mode=${mode}, haptic=${url.searchParams.get("haptic")}. URL=${deepLink}`);
  return deepLink;
};
