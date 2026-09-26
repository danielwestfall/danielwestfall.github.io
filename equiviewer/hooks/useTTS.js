/**
 * Copyright (c) 2026 Daniel Westfall. All rights reserved.
 * EquiViewer Engine v1.0 — Patent Pending.
 * No part of this software may be used, modified, or distributed
 * without explicit written permission from the author.
 *
 * Voice Synthesis Engine — useTTS.js
 */
import { useState, useEffect, useRef, useCallback } from "react";
import {
  explainVoiceChain,
  inferVoiceGender,
  shortVoiceName,
} from "../lib/voiceResolution";

/**
 * Appearing in getVoices() is not a promise that a voice can speak.
 *
 * Firefox 154 on Windows enumerates five SAPI voices and then refuses four of
 * them: speak() fires onerror in ~22ms with error === undefined, while the one
 * that works starts in ~50ms. Chrome on the same machine speaks all of them.
 * The split is not a browser property — it is a property of one voice bridge on
 * one machine, and a Firefox point release or a voice-pack install can change
 * it — so it is measured per voice and re-measured when the browser changes,
 * never inferred from the user agent.
 *
 * Verdicts are cached against navigator.userAgent. A different UA discards the
 * whole cache rather than trusting a verdict from a build that no longer exists.
 */
const VOICE_PROBE_KEY = "equiviewer_voice_probe_v1";

const readVoiceProbeCache = () => {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(VOICE_PROBE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.ua !== navigator.userAgent) return {};
    return parsed.voices && typeof parsed.voices === "object" ? parsed.voices : {};
  } catch {
    return {};
  }
};

const writeVoiceProbeCache = (voiceStatus) => {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      VOICE_PROBE_KEY,
      JSON.stringify({ ua: navigator.userAgent, voices: voiceStatus }),
    );
  } catch {
    // localStorage unavailable (incognito / privacy mode). The probe still
    // works, it just re-runs next session.
  }
};

/**
 * Hook managing Text-to-Speech voices, speech rate, pitch,
 * and the speechSynthesis ref.
 */
export default function useTTS() {
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoiceState] = useState("");
  const [speechRate, setSpeechRate] = useState(1);
  const [speechPitch, setSpeechPitch] = useState(1);
  const [mounted, setMounted] = useState(false);
  const [calculatedCPS, setCalculatedCPS] = useState(14);
  // voice name -> "ok" | "failed", as measured on this browser build.
  const [voiceStatus, setVoiceStatus] = useState({});
  // False while the voice list may still be filling in. Distinguishes "not
  // loaded yet" from "this browser genuinely has no voices", which are the same
  // empty array but very different states for the UI to be in.
  const [voicesReady, setVoicesReady] = useState(false);

  const synthRef = useRef(null);
  const voiceStatusRef = useRef({});
  // Voices already probed this session, so a re-render does not re-speak them.
  const probedRef = useRef(new Set());

  const recordVoiceStatus = useCallback((voiceName, status) => {
    if (!voiceName) return;
    if (voiceStatusRef.current[voiceName] === status) return;
    const next = { ...voiceStatusRef.current, [voiceName]: status };
    voiceStatusRef.current = next;
    setVoiceStatus(next);
    writeVoiceProbeCache(next);
  }, []);

  /**
   * Called by the playback engine when a voice refused a real cue. A runtime
   * failure is stronger evidence than a pre-flight, so it always overwrites.
   */
  const markVoiceUnusable = useCallback(
    (voiceName) => recordVoiceStatus(voiceName, "failed"),
    [recordVoiceStatus],
  );

  /**
   * The one place the global fallback voice changes. Unstamped cues resolve
   * through it (ad.voice || selectedVoice), so it has to persist — otherwise
   * every reload silently reverts playback to voices[0], which is exactly the
   * voice Firefox cannot speak with on this machine.
   */
  const setSelectedVoice = useCallback((voiceName) => {
    setSelectedVoiceState(voiceName);
    try {
      if (voiceName) localStorage.setItem("selectedVoice", voiceName);
    } catch {
      // localStorage unavailable (incognito / privacy mode)
    }
  }, []);

  // Initialise synth ref (safe for SSR)
  useEffect(() => {
    if (typeof window !== "undefined") {
      synthRef.current = window.speechSynthesis || null;
      setMounted(true);
    }
  }, []);

  const synth = synthRef.current;

  // Load saved preferences & voices
  useEffect(() => {
    if (typeof window === "undefined") return;

    const cached = readVoiceProbeCache();
    voiceStatusRef.current = cached;
    setVoiceStatus(cached);

    try {
      const savedRate = localStorage.getItem("speechRate");
      if (savedRate) setSpeechRate(parseFloat(savedRate));

      const savedPitch = localStorage.getItem("speechPitch");
      if (savedPitch) setSpeechPitch(parseFloat(savedPitch));

      const savedVoice = localStorage.getItem("selectedVoice");
      if (savedVoice) setSelectedVoiceState(savedVoice);
    } catch (e) {
      console.warn("Failed to load TTS preferences", e);
    }

    const loadVoices = () => {
      if (!synthRef.current) return;
      const availableVoices = synthRef.current.getVoices();
      setVoices(availableVoices);
      if (availableVoices.length > 0) {
        setVoicesReady(true);
        try {
          const savedVoice = localStorage.getItem("selectedVoice");
          if (!savedVoice) {
            // Prefer a voice this browser is not already known to refuse.
            // Without this the default is voices[0], which on Firefox/Windows
            // is Microsoft David — a voice that enumerates and cannot speak.
            const usable = (v) => voiceStatusRef.current[v.name] !== "failed";
            const defaultVoice =
              availableVoices.find((v) => v.lang.startsWith("en") && usable(v)) ||
              availableVoices.find(usable) ||
              availableVoices.find((v) => v.lang.startsWith("en")) ||
              availableVoices[0];
            setSelectedVoiceState(defaultVoice.name);
          }
        } catch {
          // localStorage unavailable (incognito / privacy mode)
        }
      }
    };

    if (!synthRef.current) {
      setVoicesReady(true);
      return undefined;
    }

    loadVoices();
    if (synthRef.current.onvoiceschanged !== undefined) {
      synthRef.current.onvoiceschanged = loadVoices;
    }

    // getVoices() is allowed to return an empty list on the first call and fill
    // in later, and every platform is late in a different way: Chrome usually
    // fires voiceschanged within a frame, Safari populates only after the first
    // interaction, Android can take a second or more, and Firefox on Linux
    // without speech-dispatcher returns an empty list forever. One 250ms retry
    // covered the first case and none of the others, so retry on a backoff and
    // then stop claiming to be still loading.
    const RETRY_DELAYS_MS = [100, 250, 500, 1000, 2000, 4000];
    const timers = RETRY_DELAYS_MS.map((delay, index) =>
      setTimeout(() => {
        if (!synthRef.current) return;
        if (synthRef.current.getVoices().length > 0) {
          loadVoices();
          setVoicesReady(true);
        } else if (index === RETRY_DELAYS_MS.length - 1) {
          // A real user state, not an error: Firefox on Linux without
          // speech-dispatcher reports zero voices permanently. Say so rather
          // than spinning.
          setVoicesReady(true);
          console.warn(
            "[TTS] This browser reports no speech voices at all. Audio description " +
              "cannot be spoken here.",
          );
        }
      }, delay),
    );

    // Safari in particular tends to populate the list only once the user has
    // interacted with the page.
    const onFirstGesture = () => {
      if (synthRef.current && synthRef.current.getVoices().length > 0) loadVoices();
    };
    window.addEventListener("pointerdown", onFirstGesture, { once: true });
    window.addEventListener("keydown", onFirstGesture, { once: true });

    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
      if (synthRef.current && synthRef.current.onvoiceschanged === loadVoices) {
        synthRef.current.onvoiceschanged = null;
      }
    };
  }, []);

  /**
   * Patent Claim: Voice-Buffer Pre-Calculation (Silent Pre-Flight)
   * Measures the exact characters-per-second generation rate of the 
   * local OS voice synthesizer.
   */
  useEffect(() => {
    if (
      voices.length > 0 &&
      selectedVoice &&
      synthRef.current &&
      mounted &&
      !probedRef.current.has(selectedVoice)
    ) {
      probedRef.current.add(selectedVoice);
      const testString = "Silent pre-flight calibration test for buffer sync.";
      const utterance = new SpeechSynthesisUtterance(testString);
      utterance.volume = 0; // Silent execution
      
      const voiceObj = voices.find((v) => v.name === selectedVoice);
      if (voiceObj) utterance.voice = voiceObj;
      utterance.rate = 1; // Base rate measuring
      
      const probedVoice = selectedVoice;
      let startCalc = 0;
      utterance.onstart = () => {
        startCalc = performance.now();
        // The pre-flight doubles as the voice probe: reaching onstart is the
        // only evidence that speak() works for this voice on this browser.
        recordVoiceStatus(probedVoice, "ok");
      };
      utterance.onerror = (event) => {
        const reason = (event && event.error) || "unknown";
        recordVoiceStatus(probedVoice, "failed");
        console.warn(
          `[TTS] Voice "${probedVoice}" is listed by this browser but refused ` +
            `the silent pre-flight (${reason}). Marking it unusable.`,
        );
        // Move off a voice that cannot speak rather than leaving the viewer
        // with silence and a console warning nobody reads.
        const replacement =
          voices.find(
            (v) =>
              v.name !== probedVoice &&
              v.lang.startsWith("en") &&
              voiceStatusRef.current[v.name] !== "failed",
          ) ||
          voices.find(
            (v) => v.name !== probedVoice && voiceStatusRef.current[v.name] !== "failed",
          );
        if (replacement) {
          console.warn(`[TTS] Falling back to "${replacement.name}".`);
          setSelectedVoice(replacement.name);
        }
      };
      utterance.onend = () => {
        if (startCalc > 0) {
          const durationSec = (performance.now() - startCalc) / 1000;
          if (durationSec > 0.1) {
            const resolvedCPS = testString.length / durationSec;
            setCalculatedCPS(resolvedCPS);
            console.log(`[Patent 1.2] Silent Pre-Flight Complete. Voice Engine calibrated to ${resolvedCPS.toFixed(2)} CPS. This value drives Predictive Latency Buffer timing for AD-to-video handshake.`);
          }
        }
      };
      
      // Fire pre-flight invisible utterance
      synthRef.current.speak(utterance);
    }
  }, [voices, selectedVoice, mounted, recordVoiceStatus, setSelectedVoice]);

  /**
   * Speak the given text using the current per-AD or global TTS settings.
   * Useful for testing from the authoring panel.
   */
  const testSpeech = useCallback(
    (text, voiceName, rate, pitch) => {
      if (!synth) return;

      const currentVoiceName = voiceName || selectedVoice;
      const currentRate = rate || speechRate;
      const currentPitch = pitch || speechPitch;

      const textToRead =
        text ||
        `Testing ${currentVoiceName} at rate ${currentRate} and pitch ${currentPitch}.`;
      const utterance = new SpeechSynthesisUtterance(textToRead);

      const voiceObj = voices.find((v) => v.name === currentVoiceName);
      if (voiceObj) utterance.voice = voiceObj;
      utterance.rate = currentRate;
      utterance.pitch = currentPitch;

      // Pressing Test TTS and hearing nothing is the author's first encounter
      // with an unusable voice. Record the verdict from it like any other probe.
      utterance.onstart = () => recordVoiceStatus(currentVoiceName, "ok");
      utterance.onerror = (event) => {
        recordVoiceStatus(currentVoiceName, "failed");
        console.warn(
          `[TTS] Test failed: this browser refused to speak with ` +
            `"${currentVoiceName}" (${(event && event.error) || "unknown"}).`,
        );
      };

      // Chrome GC bug workaround
      window.speechUtteranceBugWorkaround = utterance;
      synth.speak(utterance);
    },
    [synth, voices, selectedVoice, speechRate, speechPitch, recordVoiceStatus],
  );

  /**
   * Console diagnostics, in the same ev* idiom as the sync telemetry.
   *
   *   evVoices()                 - the inventory, with probe status and hints
   *   evResolveVoice("Zira")     - the chain a cue asking for that would get,
   *                                with the score and reasoning for each rank
   *
   * §8 of docs/SYNC-TESTING.md asks for the voice inventory in a platform
   * report; this is the one call that produces it.
   */
  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    window.evVoices = () => {
      const rows = voices.map((v) => ({
        name: v.name,
        lang: v.lang,
        local: v.localService !== false,
        gender: inferVoiceGender(v.name) || "-",
        persona: shortVoiceName(v.name),
        probe: voiceStatusRef.current[v.name] || "unprobed",
        selected: v.name === selectedVoice ? "*" : "",
      }));
      if (rows.length === 0) {
        return voicesReady
          ? "No speech voices on this browser. Descriptions cannot be spoken here."
          : "Voice list still loading.";
      }
      console.table(rows);
      return `${rows.length} voices, ${rows.filter((r) => r.local).length} local. Selected: ${selectedVoice || "(none)"}.`;
    };

    window.evResolveVoice = (name, lang, gender) => {
      const chain = explainVoiceChain({
        request: { name: name || selectedVoice, lang, gender },
        voices,
        voiceStatus: voiceStatusRef.current,
        online: typeof navigator === "undefined" || navigator.onLine !== false,
      });
      console.table(chain.map(({ why, ...rest }) => rest));
      chain.slice(0, 3).forEach((c) => console.log(`  ${c.rank}. ${c.name} — ${c.why}`));
      // Returned rather than only printed, so the reasoning can be read back
      // from an automated run and not just from a human's console.
      return chain;
    };

    return () => {
      delete window.evVoices;
      delete window.evResolveVoice;
    };
  }, [voices, selectedVoice, voicesReady]);

  return {
    voices,
    voicesReady,
    selectedVoice,
    setSelectedVoice,
    voiceStatus,
    markVoiceUnusable,
    speechRate,
    setSpeechRate,
    speechPitch,
    setSpeechPitch,
    synth,
    mounted,
    testSpeech,
    calculatedCPS,
  };
}
