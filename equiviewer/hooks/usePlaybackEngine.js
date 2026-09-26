/**
 * Copyright (c) 2026 Daniel Westfall. All rights reserved.
 * EquiViewer Engine v1.0 — Patent Pending.
 * No part of this software may be used, modified, or distributed
 * without explicit written permission from the author.
 *
 * Core Synchronization Engine — usePlaybackEngine.js
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { estimateDuration } from "../lib/utils";
import { logConvergence, logWatchdogRecovery } from "../lib/diagnostics";
import {
  installSyncConsoleHook,
  logCueDropped,
  logCueOverrun,
  logOnsetError,
  logRateModel,
  logTick,
  logVisibility,
  probeMediaClock,
  wasRecentlyDisrupted,
  logResumeDrift,
  logTtsStartLatency,
  getCuePrerollSec,
} from "../lib/syncTelemetry";
import {
  DUCKED_VOLUME,
  ENGINE_PHASE,
  applyStandardDuck,
  engageExtendedLock,
  completeAdPlaybackBranch,
  findUpcomingCue,
  maybeTriggerAd,
  CUE_CATCHUP_SEC,
  resolveAdSpeechConfig,
  runDiyLoopIteration,
  transitionEnginePhase,
} from "../lib/playbackEngineHelpers";
import useAudioDucking from "./useAudioDucking";

// Poll period for the cue scanner. The trigger error is one-sided - a cue can
// only be noticed at or after its target - so the systematic lateness is
// bounded by this value. 50ms halves it relative to the previous 100ms at
// negligible cost, now that the per-tick logging is gated.
const POLL_INTERVAL_MS = 50;

// Ceiling on how long an utterance may sit in the speechSynthesis queue before
// the engine gives up on it. speak() is fire-and-forget: if Chrome drops the
// utterance, no event ever arrives, and a stale entry in the active queue stops
// a later Branch B cue from ever resuming the video.
const NO_START_TIMEOUT_MS = 15000;

// How late a Standard (duck) description may start before the engine drops it
// instead of speaking it. The video keeps playing on this branch, so a
// description that starts seconds after its cue is describing a picture that is
// no longer on screen - worse than silence. Extended (pause) cues are never
// dropped: the video waits for them, so lateness costs nothing but a delay.
const LATE_DUCK_DROP_MS = 1000;

/**
 * Hook that powers the AD playback sync engine.
 * Polls the YouTube player every 100ms and triggers TTS for matching ADs.
 *
 * @param {Object} opts
 * @param {Object|null} opts.player - YouTube player instance
 * @param {Object|null} opts.synth - SpeechSynthesis instance
 * @param {Array} opts.ads - All audio descriptions
 * @param {Array} opts.voices - Available TTS voices
 * @param {string} opts.selectedVoice - Global fallback voice name
 * @param {number} opts.speechRate - Global fallback speech rate
 * @param {number} opts.speechPitch - Global fallback speech pitch
 * @param {string} opts.videoId - Current video ID
 * @param {string} opts.appMode - Current app mode
 * @param {Array} opts.diySteps - DIY loop steps
 * @param {boolean} opts.isEmbedded - Whether in embed mode
 * @param {boolean} opts.embedAdEnabled - Whether AD is enabled in embed mode
 */
export default function usePlaybackEngine({
  player,
  synth,
  ads,
  voices,
  selectedVoice,
  // name -> "ok" | "failed", as measured on this browser. Feeds voice
  // resolution so a voice already known to refuse is not offered again.
  voiceStatus = {},
  speechRate,
  speechPitch,
  videoId,
  appMode,
  diySteps,
  isEmbedded,
  embedAdEnabled,
  helpLevel,
  calculatedCPS = 14,
  // Called with a viewer-facing sentence when speech degrades in a way the
  // viewer would otherwise experience only as silence.
  onSpeechIssue,
  // Called with a voice name that refused a real cue, so the TTS layer can
  // remember it and stop offering it as a default.
  onVoiceFailure,
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [activeCaption, setActiveCaption] = useState("");

  const intervalRef = useRef(null);
  const activeAdRef = useRef(null);
  const activeAdsQueueRef = useRef(new Set());
  const diyLoopCountsRef = useRef({}); // Track iteration frequencies for analytics
  const playedAdsRef = useRef(new Set());
  const manualLoopBreakRef = useRef(null);
  const isPlaybackLockedRef = useRef(false);
  // One watchdog per in-flight description. A single shared timer was clobbered
  // whenever two cues overlapped, which left the second one with no recovery.
  const watchdogTimersRef = useRef(new Map());
  // Projected wall-clock time at which the speechSynthesis queue drains. This is
  // the only way to know how late a new cue would actually start: speak() gives
  // no queue-depth or ETA information at all.
  const queueFreeAtRef = useRef(0);
  const mediaClockProbedRef = useRef(false);
  // Voices already reported to the viewer, so a machine that refuses one voice
  // produces a single notice rather than one per cue.
  const reportedVoicesRef = useRef(new Set());
  const lastTickAtRef = useRef(0);
  // Cue id -> one-shot timer that will fire it at its exact target time.
  const armedCuesRef = useRef(new Map());
  const enginePhaseRef = useRef(ENGINE_PHASE.IDLE);
  const [enginePhase, setEnginePhase] = useState(ENGINE_PHASE.IDLE);

  // Expose evSync() / evSyncRaw() / evSyncReset() in the console for testing.
  useEffect(() => {
    installSyncConsoleHook();
  }, []);

  // Track page visibility. A hidden tab gets its timers starved by the browser,
  // which makes cues look late when nothing was actually slow. The engine has
  // to know so it can stop drawing conclusions from starved measurements.
  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const onVisibility = () => {
      const hidden = document.visibilityState === "hidden";
      logVisibility(hidden);
      if (hidden) {
        console.warn(
          "[Sync] Page hidden. Browser timer throttling may delay cues; " +
            "pre-roll learning and late-cue dropping are suspended until it returns.",
        );
      } else {
        // The scanner has not run for a while; do not treat the first tick
        // back as a stall of its own making.
        lastTickAtRef.current = 0;
      }
    };
    logVisibility(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Patent Claim 2.2 — Frequency-Selective Audio Ducking
  // Activates the BiquadFilter Notch graph whenever the engine enters NARRATING.
  const isSynthesizing = enginePhase === ENGINE_PHASE.NARRATING;
  useAudioDucking({ isActive: isSynthesizing });

  const transitionPhase = useCallback((newPhase, context = "") => {
    transitionEnginePhase({
      enginePhaseRef,
      setEnginePhase,
      newPhase,
      context,
    });
  }, []);

  // Refs to avoid stale closures in setInterval
  const appModeRef = useRef(appMode);
  const diyStepsRef = useRef(diySteps);
  const embedAdEnabledRef = useRef(embedAdEnabled);

  useEffect(() => {
    appModeRef.current = appMode;
  }, [appMode]);
  useEffect(() => {
    diyStepsRef.current = diySteps;
  }, [diySteps]);
  useEffect(() => {
    embedAdEnabledRef.current = embedAdEnabled;
  }, [embedAdEnabled]);

  /**
   * Patent Claims 1.1 / 1.3 — Dual-Branch AD Playback Engine
   *
   * Branch A (Standard AD — "Fluid Path"):
   *   Trigger:   ad.isExtended === false (default for ad.mode !== "pause")
   *   Behavior:  Video keeps playing. Engine only manipulates AudioContext (GainNode ducking).
   *   Handshake: onend restores volume only. player.playVideo() is NEVER called.
   *
   * Branch B (Extended AD — "Locked Path"):
   *   Trigger:   ad.isExtended === true (default for ad.mode === "pause")
   *   Behavior:  Video pauses. Hardware-interrupt lock engages via isPlaybackLockedRef.
   *   Handshake: onend is the SOLE authority to call player.playVideo().
   */
  const playAd = useCallback(
    (ad, trigger = null) => {
      if (!synth) return;

      // A paused speechSynthesis queue accepts speak() and never starts it: no
      // onstart, no onend, no onerror. The engine pauses the queue whenever the
      // video pauses, so a pause/navigate sequence can strand it and silently
      // swallow every subsequent description. Recover before each utterance.
      if (synth.paused) {
        console.warn("[Sync] speechSynthesis queue was paused; resuming before speak().");
        synth.resume();
        if (synth.paused) synth.cancel();
      }

      const {
        isExtended,
        finalRate,
        pitch,
        voiceObj,
        voiceChain,
        adVoiceName,
        userPlaybackRate,
      } = resolveAdSpeechConfig({
        ad,
        player,
        selectedVoice,
        speechRate,
        speechPitch,
        helpLevel,
        voices,
        voiceStatus,
      });

      const voiceName = (voiceObj && voiceObj.name) || selectedVoice || "default";

      // A description authored elsewhere reading in a substitute voice is worth
      // saying out loud in the log: it is correct behaviour, but it is also
      // completely invisible otherwise.
      if (adVoiceName && voiceObj && voiceObj.name !== adVoiceName) {
        console.log(
          `[Voice] AD (${ad.id}) asked for "${adVoiceName}", which this machine does ` +
            `not have. Resolved to "${voiceObj.name}".`,
        );
      }
      // The pre-roll this cue was actually scheduled with, captured before the
      // EMA is updated by this utterance's own onstart.
      const prerollSec = getCuePrerollSec(voiceName);
      const estimatedSec = estimateDuration(ad.text, finalRate, calculatedCPS, voiceName);

      // Next cue on this video - needed to measure whether this description
      // overruns into it.
      const nextAd =
        ads
          .filter((a) => (!a.videoId || a.videoId === videoId) && a.time > ad.time)
          .sort((a, b) => a.time - b.time)[0] || null;

      // --- Overlap policy -------------------------------------------------
      const nowMs = performance.now();
      const projectedDelayMs = Math.max(0, queueFreeAtRef.current - nowMs);
      // Never drop a description because a starved timer made it look late.
      // When the timer base is untrustworthy the cue is spoken regardless: a
      // slightly late description beats a silently discarded one.
      if (!isExtended && projectedDelayMs > LATE_DUCK_DROP_MS && !wasRecentlyDisrupted()) {
        console.warn(
          `[Sync] Cue ${ad.id} (t=${ad.time}s, Standard/duck) DROPPED: the ` +
            `synthesiser is busy for another ${(projectedDelayMs / 1000).toFixed(1)}s, ` +
            `so this description would land on the wrong picture.`,
        );
        logCueDropped({
          adId: ad.id,
          voice: voiceName,
          scheduledSec: ad.time,
          projectedDelayMs,
          reason: "lateDuck",
        });
        // Mark it played so the poll loop does not re-offer it every tick.
        playedAdsRef.current.add(ad.id);
        return;
      }

      activeAdRef.current = ad.id;
      playedAdsRef.current.add(ad.id);

      transitionPhase(ENGINE_PHASE.INTERRUPTED, `AD (${ad.id}) triggered at ${ad.time}s. Branch: ${isExtended ? "Extended" : "Standard"}.`);

      // --- Voice & Rate Configuration ---
      const utterance = new SpeechSynthesisUtterance(ad.text);
      if (voiceObj) utterance.voice = voiceObj;

      utterance.rate = finalRate;
      utterance.pitch = pitch;

      setActiveCaption(ad.text);

      // Branch A ducks now: it takes no lock, so acting before speech starts is
      // free, and pre-ducking keeps the first word from being stepped on.
      // Branch B does NOT pause here - see engageExtendedLock.
      if (!isExtended) applyStandardDuck({ player });

      let tSpeak = 0;
      let tStart = 0;
      // Media clock at the moment the video is actually paused, so Branch B can
      // measure how far the playhead slipped across the pause/resume cycle.
      let mediaAtPause = null;
      // Whether this utterance had to wait behind another at speak() time.
      let queuedBehind = false;
      // Position in the resolved candidate chain. voiceChain.length addresses
      // the platform default — speak() with no `voice` set at all, which is the
      // only request that works on every browser and is therefore the
      // terminator rather than a candidate.
      let attemptIndex = 0;
      const candidateAt = (i) => (i < voiceChain.length ? voiceChain[i] : null);
      // Measurements from any attempt after the first are discarded: the cue is
      // already late by an error round trip, and the pre-roll and duration
      // estimates belong to the voice that refused it.
      let recoveryAttempt = false;

      const clearWatchdog = () => {
        const t = watchdogTimersRef.current.get(ad.id);
        if (t) {
          clearTimeout(t);
          watchdogTimersRef.current.delete(ad.id);
        }
      };

      const releaseBranch = (reason, { resumeVideo }) => {
        activeAdsQueueRef.current.delete(ad.id);
        if (activeAdRef.current === ad.id) activeAdRef.current = null;
        const remaining = activeAdsQueueRef.current.size;
        if (remaining === 0) queueFreeAtRef.current = performance.now();
        // Release the lock first and unconditionally: it belongs to THIS
        // description, and holding it until every other cue drains is what left
        // the video unresumable.
        if (player && isExtended && isPlaybackLockedRef.current) {
          isPlaybackLockedRef.current = false;
          if (resumeVideo) player.playVideo();
        }
        // Another description is still in flight: clean up this cue's own state
        // and leave the engine in NARRATING for the one that is still speaking.
        if (remaining > 0) {
          if (player) player.setVolume(DUCKED_VOLUME);
          return;
        }
        setActiveCaption("");
        if (player) player.setVolume(100);
        transitionPhase(ENGINE_PHASE.STREAMING, reason);
      };

      // No-start watchdog. Replaced by the duration watchdog in onstart. This
      // one only exists for the case where the browser accepts speak() and then
      // never fires any event at all. Re-armed after a recovery attempt so the
      // retry cannot strand the cue either.
      const armNoStartWatchdog = () => {
        clearWatchdog();
        watchdogTimersRef.current.set(
          ad.id,
          setTimeout(() => {
            watchdogTimersRef.current.delete(ad.id);
            if (!activeAdsQueueRef.current.has(ad.id) || tStart > 0) return;
            console.warn(`[Sync] AD (${ad.id}) never started speaking within ${(NO_START_TIMEOUT_MS / 1000).toFixed(0)}s. Abandoning it.`);
            logWatchdogRecovery(ad.id, NO_START_TIMEOUT_MS, isExtended ? "B" : "A");
            try {
              synth.cancel();
            } catch (e) {
              void e;
            }
            releaseBranch(`No-start recovery for AD (${ad.id}).`, {
              resumeVideo: true,
            });
          }, NO_START_TIMEOUT_MS),
        );
      };

      // =====================================================================
      //  onstart - phase transition, plus the two onset measurements
      // =====================================================================
      const handleStart = () => {
        tStart = performance.now();
        activeAdRef.current = ad.id;
        setActiveCaption(ad.text);

        // Branch B takes the hardware lock at onset, never at trigger. See
        // engageExtendedLock for why.
        if (isExtended) {
          mediaAtPause =
            player && typeof player.getCurrentTime === "function"
              ? player.getCurrentTime()
              : null;
          engageExtendedLock({ player, isPlaybackLockedRef });
        }

        if (!recoveryAttempt) {
          logTtsStartLatency({
            adId: ad.id,
            voice: voiceName,
            latencyMs: tStart - tSpeak,
          });
        }

        // Branch A only: the video is still rolling, so the media clock is a
        // meaningful reading of when narration actually landed relative to the
        // authored cue. On Branch B the video is paused by design, so onset
        // error is not defined.
        if (
          !isExtended &&
          !recoveryAttempt &&
          player &&
          typeof player.getCurrentTime === "function"
        ) {
          // Onset error is a sum of four measurable terms. Recording them
          // alongside the total is what makes an outlier diagnosable instead of
          // merely visible:
          //   -preroll        what we deliberately applied
          //   +pollLateness   how late the 50ms scanner noticed the cue
          //   +dispatch       trigger -> speak()
          //   +startLatency   speak() -> onstart
          // Anything left over is a term we have not accounted for.
          const pollLatenessMs =
            trigger && Number.isFinite(trigger.atMediaSec)
              ? (trigger.atMediaSec - trigger.targetSec) * 1000
              : null;
          const dispatchMs =
            trigger && Number.isFinite(trigger.noticedAtMs)
              ? tSpeak - trigger.noticedAtMs
              : null;
          logOnsetError({
            adId: ad.id,
            voice: voiceName,
            scheduledSec: ad.time,
            actualSec: player.getCurrentTime(),
            branch: "A",
            appliedOffsetSec: prerollSec,
            queued: queuedBehind,
            startLatencyMs: tStart - tSpeak,
            pollLatenessMs,
            dispatchMs,
          });
        }

        transitionPhase(ENGINE_PHASE.NARRATING, `TTS utterance started for AD (${ad.id}). Branch: ${isExtended ? "B/Extended" : "A/Standard"}.`);

        // Now that speech is real, replace the no-start timer with the
        // duration watchdog. Timing it from onstart rather than from speak()
        // means queue wait no longer counts against the speech budget.
        clearWatchdog();
        const watchdogMs = estimatedSec * 1000 * 1.5 + 3000;
        watchdogTimersRef.current.set(
          ad.id,
          setTimeout(() => {
            watchdogTimersRef.current.delete(ad.id);
            if (!activeAdsQueueRef.current.has(ad.id)) return;
            console.warn(`[Patent 1.1] Watchdog Recovery: onend did not fire for AD (${ad.id}) within ${(watchdogMs / 1000).toFixed(1)}s. Force-recovering.`);
            logWatchdogRecovery(ad.id, watchdogMs, isExtended ? "B" : "A");
            releaseBranch(`Watchdog recovery for AD (${ad.id}).`, {
              resumeVideo: true,
            });
          }, watchdogMs),
        );
      };

      // =====================================================================
      //  onerror - speech never happened, or was cut short
      // =====================================================================
      // Without this, a refused utterance (Chrome's autoplay policy returns
      // "not-allowed") left its id in the active queue forever, and any lock it
      // held was never released.
      const handleError = (event) => {
        clearWatchdog();
        const reason = (event && event.error) || "unknown";
        // "interrupted"/"canceled" come from a deliberate synth.cancel(), which
        // usually accompanies a user-initiated pause or seek. Release the lock
        // but do not fight the user for control of the transport.
        const deliberate = reason === "interrupted" || reason === "canceled";

        // An utterance that errors without ever reaching onstart was refused,
        // not cut short. Appearing in getVoices() is no guarantee a voice can
        // speak: Firefox/Windows enumerates voices it then refuses in ~22ms
        // with error === undefined, which the viewer experiences as silence
        // and the log records as a warning nobody reads.
        //
        // Walk the resolved chain rather than collapsing straight to the
        // platform default: the second candidate is usually a much closer match
        // to what the author wanted than "whatever this browser does by
        // default", and on a machine where several voices are refused the
        // difference is a description in the right language and register versus
        // a description in any voice at all.
        if (!deliberate && tStart === 0 && attemptIndex < voiceChain.length) {
          const refused = candidateAt(attemptIndex);
          const refusedName = (refused && refused.name) || voiceName;
          attemptIndex += 1;
          recoveryAttempt = true;

          const next = candidateAt(attemptIndex);
          const nextLabel = next ? `"${next.name}"` : "the platform default voice";
          console.warn(
            `[Sync] Voice "${refusedName}" refused AD (${ad.id}) (${reason}) without ` +
              `starting. Falling back to ${nextLabel}; this cue's timing samples ` +
              `are discarded.`,
          );
          if (typeof onVoiceFailure === "function") onVoiceFailure(refusedName);
          // One notice per viewer per voice, not one per cue: a machine that
          // refuses a voice refuses it every time, and eight cues would mean
          // eight identical toasts.
          if (typeof onSpeechIssue === "function" && !reportedVoicesRef.current.has(refusedName)) {
            reportedVoicesRef.current.add(refusedName);
            onSpeechIssue(
              `This browser will not speak with "${refusedName}". Using ${
                next ? next.name : "the default voice"
              } instead.`,
            );
          }

          const retry = new SpeechSynthesisUtterance(ad.text);
          if (next) retry.voice = next;
          retry.rate = finalRate;
          retry.pitch = pitch;
          retry.onstart = handleStart;
          retry.onerror = handleError;
          retry.onend = handleEnd;
          window.speechUtteranceBugWorkaround = retry;
          tSpeak = performance.now();
          synth.speak(retry);
          armNoStartWatchdog();
          return;
        }

        console.warn(`[Sync] TTS error for AD (${ad.id}): ${reason}. Releasing branch state.`);
        if (!deliberate && tStart === 0 && typeof onSpeechIssue === "function") {
          onSpeechIssue(
            "This browser refused to speak a description, including with its own default voice. Audio description is unavailable here.",
          );
        }
        releaseBranch(`TTS error (${reason}) for AD (${ad.id}).`, {
          resumeVideo: !deliberate,
        });
      };

      // =====================================================================
      //  onend - branch-aware completion, plus duration and overrun
      // =====================================================================
      const handleEnd = () => {
        clearWatchdog();
        const tOnEnd = performance.now();

        if (tStart > 0 && !recoveryAttempt) {
          const observedMs = tOnEnd - tStart;

          logRateModel({
            adId: ad.id,
            voice: voiceName,
            rate: finalRate,
            chars: ad.text.length,
            estimatedMs: estimatedSec * 1000,
            observedMs,
          });

          if (nextAd) {
            // Media-time gap to the next cue, converted to wall time at the
            // viewer's current playback rate.
            const availableMs =
              ((nextAd.time - ad.time) / (userPlaybackRate || 1)) * 1000;
            logCueOverrun({
              adId: ad.id,
              nextAdId: nextAd.id,
              availableMs,
              observedMs,
            });
          }
        }

        activeAdsQueueRef.current.delete(ad.id);
        const remaining = activeAdsQueueRef.current.size;
        // Measured truth beats the estimate: once nothing is speaking, the
        // queue is free now, whatever the model predicted.
        if (remaining === 0) queueFreeAtRef.current = tOnEnd;

        completeAdPlaybackBranch({
          player,
          isExtended,
          isPlaybackLockedRef,
          transitionPhase,
          ad,
          remaining,
          tOnEnd,
          setActiveCaption,
          activeAdRef,
        });

        // Branch B: sample the media clock a beat after resume to catch
        // YouTube's seek-on-resume slop.
        if (
          isExtended &&
          remaining === 0 &&
          mediaAtPause !== null &&
          player &&
          typeof player.getCurrentTime === "function"
        ) {
          const probeMs = 400;
          setTimeout(() => {
            try {
              logResumeDrift({
                adId: ad.id,
                pausedAtSec: mediaAtPause,
                resumedAtSec: player.getCurrentTime(),
                expectedAdvanceMs: probeMs * (userPlaybackRate || 1),
              });
            } catch (e) { void e; }
          }, probeMs);
        }
      };

      utterance.onstart = handleStart;
      utterance.onerror = handleError;
      utterance.onend = handleEnd;

      // Chrome GC bug workaround - hold a strong reference to the utterance
      window.speechUtteranceBugWorkaround = utterance;

      // Patent Claim 2.3: Haptic Sync Engine
      try {
        if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
          const haptic = localStorage.getItem("hapticEnabled");
          if (haptic === "true") {
            navigator.vibrate(isExtended ? 200 : [50, 30, 50]);
          }
        }
      } catch (e) {
        void e;
      }

      // Anything already speaking or pending means this utterance will not start
      // immediately. The onset sample it produces would be mostly queue wait, so
      // the controller must ignore it.
      queuedBehind = !!(
        activeAdsQueueRef.current.size > 0 ||
        (synth && (synth.speaking || synth.pending))
      );

      activeAdsQueueRef.current.add(ad.id);
      tSpeak = performance.now();
      // Extend the projected drain time by this description's estimated length.
      queueFreeAtRef.current =
        Math.max(tSpeak, queueFreeAtRef.current) + estimatedSec * 1000;
      synth.speak(utterance);
      armNoStartWatchdog();
    },
    [synth, voices, selectedVoice, voiceStatus, speechRate, speechPitch, player, helpLevel, calculatedCPS, transitionPhase, ads, videoId, onSpeechIssue, onVoiceFailure],
  );

  /**
   * YouTube player state-change handler.
   * Manages play/pause/end transitions and TTS coordination.
   */
  const onStateChange = useCallback(
    (event) => {
      const isNowPlaying = event.data === 1;
      const isPaused = event.data === 2;
      setIsPlaying(isNowPlaying);

      if (isNowPlaying) {
        // Enforce Asynchronous Handshake Action Lock
        if (isPlaybackLockedRef.current && player) {
          player.pauseVideo();
          console.log(`[Patent 1.1] Hardware-Interrupt Resumption: play() attempt BLOCKED — playback locked until TTS onend completes.`);
          return;
        }
        transitionPhase(ENGINE_PHASE.STREAMING, `Video playback resumed.`);

        if (synth && synth.paused) synth.resume();
        if (player) {
          const time = player.getCurrentTime();
          playedAdsRef.current = new Set(
            [...playedAdsRef.current].filter((id) => {
              const ad = ads.find((a) => a.id === id);
              return ad && ad.time < time;
            }),
          );
        }
      } else if (isPaused) {
        const currentAd = ads.find((a) => a.id === activeAdRef.current);
        if (
          synth &&
          synth.speaking &&
          (!currentAd || currentAd.mode !== "pause")
        ) {
          synth.pause();
        }
      } else if (event.data !== 3) {
        // 3 = BUFFERING — exempt so TTS survives PAUSED → BUFFERING → PLAYING
        if (synth && synth.speaking) {
          synth.cancel();
          for (const t of watchdogTimersRef.current.values()) clearTimeout(t);
          watchdogTimersRef.current.clear();
          for (const t of armedCuesRef.current.values()) clearTimeout(t);
          armedCuesRef.current.clear();
          queueFreeAtRef.current = 0;
          activeAdRef.current = null;
          activeAdsQueueRef.current.clear();
          isPlaybackLockedRef.current = false;
          if (player) {
            player.setVolume(100);
            player.setPlaybackRate(1);
          }
          setActiveCaption("");
        }
      }
    },
    [synth, player, ads, transitionPhase],
  );

  /**
   * Patent Claim 1.2 — Dynamic Latency Calibration on player ready.
   * Call this from onPlayerReady to measure actual API round-trip time.
   */
  /**
   * Retained for API compatibility with onReady callers.
   *
   * The old implementation paused and replayed the video three times to time a
   * YouTube API round trip, then subtracted it from every cue. Instrumentation
   * showed it adopted its own fallback constant as the result, and that the
   * quantity it measured does not apply to Branch A cues at all. Cue pre-roll
   * is now derived from measured per-voice speech-onset latency instead
   * (lib/syncTelemetry.js), which needs no player manipulation.
   */
  const runLatencyCalibration = useCallback(async (playerInstance) => {
    void playerInstance;
    logConvergence(0);
  }, []);

  /**
   * Reset and play from the beginning with all ADs.
   */
  const playVideoWithAds = useCallback(() => {
    if (player) {
      if (synth) synth.cancel();
      playedAdsRef.current = new Set();
      player.seekTo(0);
      player.playVideo();
    }
  }, [player, synth]);

  // Playback sync engine interval
  useEffect(() => {
    if (isPlaying && player && synth) {
      intervalRef.current = setInterval(() => {
        // Measure our own heartbeat before doing anything else. This is how the
        // engine learns it is being throttled instead of assuming it is not.
        const tickNow = performance.now();
        if (lastTickAtRef.current) {
          const intervalMs = tickNow - lastTickAtRef.current;
          const stalled = logTick({
            intervalMs,
            expectedMs: POLL_INTERVAL_MS,
            hidden:
              typeof document !== "undefined" &&
              document.visibilityState === "hidden",
          });
          if (stalled) {
            console.warn(
              `[Sync] Scanner stalled: tick arrived ${intervalMs.toFixed(0)}ms after the ` +
                `last one instead of ${POLL_INTERVAL_MS}ms. Cue timing is unreliable across this gap.`,
            );
            // A stalled scanner also means the queue-drain projection is stale.
            queueFreeAtRef.current = 0;
          }
        }
        lastTickAtRef.current = tickNow;
        const time = player.getCurrentTime();
        setCurrentTime(time);

        const currentAppMode = appModeRef.current;
        const currentDiySteps = diyStepsRef.current;

        if (
          runDiyLoopIteration({
            currentAppMode,
            currentDiySteps,
            videoId,
            time,
            manualLoopBreakRef,
            player,
            diyLoopCountsRef,
            helpLevel,
            synth,
            voices,
            selectedVoice,
            speechRate,
            speechPitch,
            setActiveCaption,
          })
        ) {
          return;
        }

        if (currentAppMode === "ad_editor" || currentAppMode === "ad_player") {
          const trigger = maybeTriggerAd({
            ads,
            videoId,
            time,
            getLatencySec: (candidate) =>
              getCuePrerollSec(candidate.voice || selectedVoice || "default"),
            playedAdsRef,
          });

          if (trigger && (!isEmbedded || embedAdEnabledRef.current)) {
            const armed = armedCuesRef.current.get(trigger.ad.id);
            if (armed) {
              clearTimeout(armed);
              armedCuesRef.current.delete(trigger.ad.id);
            }
            playAd(trigger.ad, trigger);
          }

          // Arm the NEXT cue precisely, rather than waiting for a tick to
          // notice it late. The scanner above remains the backstop: if this
          // timer is starved or the cue is armed twice, playedAdsRef and the
          // catch-up window still make exactly one of them win.
          const upcoming = findUpcomingCue({
            ads,
            videoId,
            time,
            getLatencySec: (candidate) =>
              getCuePrerollSec(candidate.voice || selectedVoice || "default"),
            playedAdsRef,
          });

          if (
            upcoming &&
            !armedCuesRef.current.has(upcoming.ad.id) &&
            (!isEmbedded || embedAdEnabledRef.current)
          ) {
            const rate =
              player && typeof player.getPlaybackRate === "function"
                ? player.getPlaybackRate() || 1
                : 1;
            const delayMs = Math.max(0, (upcoming.leadSec / rate) * 1000);
            const timer = setTimeout(() => {
              armedCuesRef.current.delete(upcoming.ad.id);
              if (playedAdsRef.current.has(upcoming.ad.id)) return;
              if (!player || typeof player.getCurrentTime !== "function") return;
              const atMediaSec = player.getCurrentTime();
              // A seek between arming and firing would put the playhead
              // somewhere unrelated. Only fire if we are still where we
              // expected to be; otherwise let the scanner decide.
              if (Math.abs(atMediaSec - upcoming.targetSec) > CUE_CATCHUP_SEC) return;
              playAd(upcoming.ad, {
                ad: upcoming.ad,
                targetSec: upcoming.targetSec,
                atMediaSec,
                prerollSec: upcoming.prerollSec,
                noticedAtMs: performance.now(),
              });
            }, delayMs);
            armedCuesRef.current.set(upcoming.ad.id, timer);
          }
        }
      }, POLL_INTERVAL_MS);

      // Measure the resolution of the clock every onset number is derived from.
      // Runs once per mount, and only while the video is actually advancing.
      if (!mediaClockProbedRef.current && player && typeof player.getCurrentTime === "function") {
        mediaClockProbedRef.current = true;
        probeMediaClock(() => player.getCurrentTime())
          .then((result) => {
            if (!result) {
              mediaClockProbedRef.current = false; // not playing yet; try again
              return;
            }
            console.log(
              `[Sync] Media clock resolution: ticks every ${result.updatePeriodMs}ms ` +
                `in steps of ${result.quantumMs}ms. Onset error cannot be measured ` +
                `finer than +/-${result.measurementFloorMs}ms.`,
            );
          })
          .catch(() => {
            mediaClockProbedRef.current = false;
          });
      }
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
      for (const t of armedCuesRef.current.values()) clearTimeout(t);
      armedCuesRef.current.clear();
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, player, ads, synth, videoId, isEmbedded, playAd]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      for (const t of watchdogTimersRef.current.values()) clearTimeout(t);
      watchdogTimersRef.current.clear();
      for (const t of armedCuesRef.current.values()) clearTimeout(t);
      armedCuesRef.current.clear();
      if (synth) synth.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    isPlaying,
    currentTime,
    activeCaption,
    playAd,
    onStateChange,
    playVideoWithAds,
    manualLoopBreakRef,
    diyStepsRef,
    activeAdRef,
    setIsPlaying,
    enginePhase,
    runLatencyCalibration,
  };
}
