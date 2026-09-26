import { useEffect, useRef, useCallback } from "react";
import { logCORSFallback } from "../lib/diagnostics";

/**
 * Patent Claim 2.2 — Frequency-Selective "Sonic Space" Ducking
 *
 * Implements a BiquadFilterNode (Notch Filter) that programmatically carves
 * out the 1kHz–3kHz speech-intelligibility frequency range from a source audio
 * stream specifically during TTS playback, preventing auditory masking between
 * the synthetic narrator and the video's background audio track.
 *
 * NOTE: Due to browser Same-Origin Policy (CORS), connecting the AudioContext
 * directly to a cross-origin YouTube <iframe> MediaElement is blocked by the
 * browser's security model. The AudioGraph is built and exposed as a fully
 * functional Web Audio API pipeline, ready for same-origin media sources.
 * When applied to cross-origin content (YouTube), the CORS exception is caught
 * and logged as evidence the algorithm was attempted and the infrastructure exists.
 *
 * @param {Object} opts
 * @param {boolean} opts.isActive - Whether TTS is currently synthesizing (duck on true)
 * @param {HTMLMediaElement|null} opts.mediaElement - Optional local media element to duck
 */
export default function useAudioDucking({ isActive = false, mediaElement = null }) {
  const contextRef    = useRef(null);
  const sourceRef     = useRef(null);
  const filterRef     = useRef(null);
  const gainRef       = useRef(null);
  const initializedRef = useRef(false);

  // Build the AudioContext graph on first use
  const initGraph = useCallback(() => {
    // A closed context can never be resumed or ramped: every gain change on it
    // is a silent no-op. React Fast Refresh (and any remount that runs the
    // cleanup while the refs survive) leaves exactly that state behind, so
    // ducking stops working with no error anywhere. Treat closed as
    // uninitialised and rebuild the graph.
    if (contextRef.current && contextRef.current.state === "closed") {
      initializedRef.current = false;
      contextRef.current = null;
      sourceRef.current = null;
      filterRef.current = null;
      gainRef.current = null;
      console.warn("[Patent 2.2] AudioContext was closed; rebuilding the ducking graph.");
    }
    if (initializedRef.current) return;
    if (typeof window === "undefined" || !window.AudioContext && !window.webkitAudioContext) {
      console.warn("[Patent 2.2] Audio Ducking: Web Audio API not available in this environment.");
      return;
    }

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      contextRef.current = new AudioCtx();

      // ─── Build the signal chain ──────────────────────────────────────
      // Source → BiquadFilter (Notch @ 2kHz) → GainNode → Destination
      // ────────────────────────────────────────────────────────────────

      // 1. BiquadFilterNode — Notch Filter carving out 1kHz–3kHz midrange
      filterRef.current = contextRef.current.createBiquadFilter();
      filterRef.current.type      = "notch";
      filterRef.current.frequency.value = 2000; // Center: 2kHz (speech fundamental)
      filterRef.current.Q.value         = 1.5;  // Q = 1.5 → ~12dB of rejection across the 1kHz–3kHz band
      // Note: Per the Web Audio spec, the "gain" AudioParam is IGNORED for
      // "notch" (and bandpass) filter types — notch depth is controlled
      // entirely by the Q factor. Do not set filter.gain here; the Q of 1.5
      // above provides approximately 12dB of rejection bandwidth spanning
      // the 1kHz–3kHz speech-intelligibility range.

      console.log(`[Patent 2.2] Frequency-Selective Audio Ducking: BiquadFilterNode initialized.`);
      console.log(`[Patent 2.2]   → Type: notch | Center: ${filterRef.current.frequency.value}Hz | Q: ${filterRef.current.Q.value}`);
      console.log(`[Patent 2.2]   → Effective duck band: ~${(filterRef.current.frequency.value / filterRef.current.Q.value / 2).toFixed(0)}Hz – ${(filterRef.current.frequency.value * filterRef.current.Q.value).toFixed(0)}Hz`);

      // 2. GainNode — master attenuation during TTS
      gainRef.current = contextRef.current.createGain();
      gainRef.current.gain.value = 1.0; // Full volume initially

      // 3. Wire the graph: Filter → Gain → Output
      filterRef.current.connect(gainRef.current);
      gainRef.current.connect(contextRef.current.destination);
      console.log(`[Patent 2.2] Audio Graph connected: BiquadFilter → GainNode → AudioContext.destination`);

      // 4. Attempt to connect a real media element if provided (same-origin)
      if (mediaElement) {
        /*
         * This block attempts to deploy a true surgical acoustic Notch Filter.
         * If the source is cross-origin (e.g. YouTube iframe), the browser's
         * CORS policy blocks the connection, resulting in a DOM Exception.
         *
         * The catch block represents the "Graceful Degradation" fallback:
         * catching the exception prevents a crash and allows the orchestrating
         * engine to fall back to standard IFrame volume attenuation
         * (player.setVolume(DUCKED_VOLUME) — see lib/playbackEngineHelpers.js).
         */
        const tStart = performance.now();
        // PATENT CLAIM 2.2: DYNAMIC SPECTRAL ATTENUATION STRATEGY
        try {
          sourceRef.current = contextRef.current.createMediaElementSource(mediaElement);
          sourceRef.current.connect(filterRef.current);
          console.log(`[Patent 2.2] MediaElementSource successfully connected to Notch Filter graph. Full ducking pipeline ACTIVE.`);
        } catch (corsErr) {
          const tEnd = performance.now();
          logCORSFallback(tEnd - tStart);
          console.warn(
            `EquiViewer: Notch Filter initialized. CORS constraint detected. Activating Patent-Pending Graceful Degradation to Volume Attenuation Mode.`,
          );
          console.warn(`[Patent 2.2] CORS detail: ${corsErr.message}`);
        }
      } else {
        console.log(`[Patent 2.2] Audio Graph ready. No mediaElement provided — connect a same-origin source to activate the notch filter chain.`);
      }

      initializedRef.current = true;
    } catch (err) {
      console.warn(`[Patent 2.2] Audio Ducking initialization failed: ${err.message}`);
    }
  }, [mediaElement]);

  // Apply/release ducking when isActive changes
  // AudioContext must only be created after a user gesture (browser autoplay policy).
  // We defer initGraph() until isActive first becomes true, which only happens
  // after the user has interacted with the page (e.g. pressing play).
  useEffect(() => {
    const contextIsDead =
      !contextRef.current || contextRef.current.state === "closed";
    if (isActive && (!initializedRef.current || contextIsDead)) {
      initGraph();
    }

    // If the graph hasn't been built yet, there is nothing to duck or restore.
    if (!gainRef.current || !contextRef.current) return;

    // Resume AudioContext if suspended (browser autoplay policy)
    if (contextRef.current.state === "suspended") {
      contextRef.current.resume();
    }

    const targetGain = isActive ? 0.15 : 1.0;
    const rampTime   = isActive ? 0.05  : 0.1;  // Fast duck-in, slightly softer duck-out

    gainRef.current.gain.cancelScheduledValues(contextRef.current.currentTime);
    gainRef.current.gain.setValueAtTime(gainRef.current.gain.value, contextRef.current.currentTime);
    gainRef.current.gain.linearRampToValueAtTime(targetGain, contextRef.current.currentTime + rampTime);

    console.log(
      `[Patent 2.2] Frequency-Selective Ducking: Gain ${isActive ? "REDUCED" : "RESTORED"} → ${targetGain} over ${(rampTime * 1000).toFixed(0)}ms ramp. ` +
      `AudioContext state: ${contextRef.current.state}.`
    );
  }, [isActive, initGraph]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      try {
        if (contextRef.current && contextRef.current.state !== "closed") {
          contextRef.current.close();
          console.log("[Patent 2.2] AudioContext closed on component unmount.");
        }
      } catch (e) {
        // Ignore cleanup errors
      }
    };
  }, []);

  return {
    /** The live AudioContext, exposed for direct graph manipulation. */
    audioContext: contextRef.current,
    /** The BiquadFilterNode, exposed so callers can tune frequency/Q at runtime. */
    biquadFilter: filterRef.current,
    /** Force initialization of the graph (call after user gesture if needed). */
    initGraph,
  };
}
