import { logAnalyticsEvent } from "./analyticsBatcher";
import { logHandshakeMetrics } from "./diagnostics";
import { resolveVoiceChain } from "./voiceResolution";

export const ENGINE_PHASE = Object.freeze({
  STREAMING: "STREAMING",
  INTERRUPTED: "INTERRUPTED",
  NARRATING: "NARRATING",
  RESUMING: "RESUMING",
  IDLE: "IDLE",
});

export const DUCKED_VOLUME = 30;

// Transition Guard Matrix — the deterministic state machine's single source
// of truth. Key invariants: NARRATING is only reachable from INTERRUPTED, and
// RESUMING may only follow NARRATING. Illegal transitions are REJECTED (state
// is left untouched) to prevent double-triggers from racing event handlers.
const VALID_TRANSITIONS = Object.freeze({
  [ENGINE_PHASE.IDLE]: new Set([ENGINE_PHASE.STREAMING, ENGINE_PHASE.INTERRUPTED]),
  [ENGINE_PHASE.STREAMING]: new Set([ENGINE_PHASE.INTERRUPTED, ENGINE_PHASE.IDLE]),
  [ENGINE_PHASE.INTERRUPTED]: new Set([
    ENGINE_PHASE.NARRATING,
    ENGINE_PHASE.STREAMING,
    ENGINE_PHASE.IDLE,
  ]),
  [ENGINE_PHASE.NARRATING]: new Set([
    ENGINE_PHASE.RESUMING,
    ENGINE_PHASE.INTERRUPTED, // chained AD triggers while narration is active
    ENGINE_PHASE.STREAMING,   // watchdog recovery path
    ENGINE_PHASE.IDLE,
  ]),
  [ENGINE_PHASE.RESUMING]: new Set([ENGINE_PHASE.STREAMING, ENGINE_PHASE.IDLE]),
});

export function transitionEnginePhase({
  enginePhaseRef,
  setEnginePhase,
  newPhase,
  context = "",
}) {
  const previousPhase = enginePhaseRef.current;

  // Same-phase repeats (e.g. STREAMING on every play event) are silent no-ops.
  if (previousPhase === newPhase) return false;

  const allowedTransitions = VALID_TRANSITIONS[previousPhase];
  if (allowedTransitions && !allowedTransitions.has(newPhase)) {
    console.warn(
      `[Patent 1.3] Transition REJECTED: ${previousPhase} -> ${newPhase} violates the guard matrix. State unchanged. Context: ${context}`,
    );
    return false;
  }

  enginePhaseRef.current = newPhase;
  setEnginePhase(newPhase);
  console.log(
    `[Patent 1.3] Deterministic State Machine: ${previousPhase} -> ${newPhase}${context ? ` | ${context}` : ""}`,
  );
  return true;
}

export function resolveAdSpeechConfig({
  ad,
  player,
  selectedVoice,
  speechRate,
  speechPitch,
  helpLevel,
  voices,
  voiceStatus = {},
}) {
  const isExtended =
    ad.isExtended !== undefined ? Boolean(ad.isExtended) : ad.mode === "pause";
  const adVoiceName = ad.voice || selectedVoice;
  const adRate = ad.rate || speechRate;

  // What the cue asked for, in terms that survive leaving the authoring
  // machine. `voiceProfile` is stamped at authoring time; older cues and
  // imported fixtures carry only a name, which still resolves — just with less
  // to go on when the name does not exist here.
  const request = {
    ...(ad.voiceProfile || {}),
    name: adVoiceName || (ad.voiceProfile && ad.voiceProfile.name) || "",
  };
  const voiceChain = resolveVoiceChain({
    request,
    voices,
    voiceStatus,
    online: typeof navigator === "undefined" || navigator.onLine !== false,
  });

  let userPlaybackRate = 1;
  if (player && typeof player.getPlaybackRate === "function") {
    userPlaybackRate = player.getPlaybackRate();
  }

  let finalRate = helpLevel === "expert" ? Math.min(4, adRate * 1.5) : adRate;
  finalRate = Math.min(4, finalRate * userPlaybackRate);

  return {
    isExtended,
    adVoiceName,
    finalRate,
    pitch: ad.pitch || speechPitch,
    // The best candidate present on this machine, which is not necessarily the
    // one the cue named. voiceChain holds the rest, in order.
    voiceObj: voiceChain[0] || null,
    voiceChain,
    userPlaybackRate,
    adRate,
  };
}

/**
 * Branch A, at trigger time: duck the video and nothing else. No lock is taken
 * on this path, so it is safe to run before speech has actually started.
 */
export function applyStandardDuck({ player }) {
  if (!player) return;
  player.setVolume(DUCKED_VOLUME);
  console.log(
    `[Patent 1.1] Branch A (Standard): Video continues playing. GainNode ducked to ${DUCKED_VOLUME}%. No pause, no lock.`,
  );
}

/**
 * Branch B: pause the video and take the hardware-interrupt lock.
 *
 * This MUST be called from utterance.onstart, not at trigger time. speak() only
 * queues an utterance; if an earlier description is still speaking, the new one
 * can wait seconds before it starts. Locking at trigger time left the video
 * paused and unresumable during that wait - onend never came, so nothing
 * released the lock, and every play() attempt was refused by onStateChange.
 * Binding the lock to onstart means it is held only while speech is real.
 */
export function engageExtendedLock({ player, isPlaybackLockedRef }) {
  if (!player) return;
  isPlaybackLockedRef.current = true;
  player.pauseVideo();
  console.log(
    "[Patent 1.1] Branch B (Extended): player.pauseVideo() called at speech onset. isPlaybackLockedRef=true. Video is hardware-locked until onend.",
  );
}

/** @deprecated Use applyStandardDuck / engageExtendedLock so the lock binds to onset. */
export function applyAdBranchStart({ player, isExtended, isPlaybackLockedRef }) {
  if (!player) return;
  if (isExtended) engageExtendedLock({ player, isPlaybackLockedRef });
  else applyStandardDuck({ player });
}

export function completeAdPlaybackBranch({
  player,
  isExtended,
  isPlaybackLockedRef,
  transitionPhase,
  ad,
  remaining,
  tOnEnd,
  setActiveCaption,
  activeAdRef,
}) {
  if (!player) return;

  // The hardware lock belongs to the extended description that took it, so
  // releasing it must NOT wait for unrelated descriptions to finish. Gating the
  // whole function on remaining === 0 leaked the lock permanently whenever a
  // Branch A duck cue overlapped a Branch B pause cue: the pause cue ended
  // first, returned early without releasing, and the duck cue then took the
  // Branch A path, which by design never calls playVideo(). The video stayed
  // paused and every play() attempt was refused. Branch A never paused
  // anything, so resuming while one is still speaking is exactly correct.
  if (isExtended) {
    if (isPlaybackLockedRef.current) {
      if (remaining === 0) {
        transitionPhase(
          ENGINE_PHASE.RESUMING,
          "Branch B: All Extended ADs complete. Releasing hardware lock.",
        );
      }
      isPlaybackLockedRef.current = false;
      // Another description is still narrating over the video, so hand back a
      // ducked volume rather than full.
      player.setVolume(remaining === 0 ? 100 : DUCKED_VOLUME);
      player.playVideo();
      const resumedAt = performance.now();
      logHandshakeMetrics(tOnEnd, resumedAt, { branch: "B", adId: ad.id });
      console.log(
        `[Patent 1.1] Branch B (Extended): Hardware lock released. player.playVideo() authorized exclusively by onend handshake.${
          remaining === 0 ? "" : ` ${remaining} description(s) still narrating; volume held at ${DUCKED_VOLUME}%.`
        }`,
      );
      if (remaining === 0) {
        transitionPhase(
          ENGINE_PHASE.STREAMING,
          "player.playVideo() executed. Lock verified before authorization.",
        );
      }
    } else {
      console.warn(
        `[Patent 1.1] Branch B (Extended): onend fired but isPlaybackLockedRef was already false. Suppressing ghost-play. No playVideo() called.`,
      );
      if (remaining === 0) {
        player.setVolume(100);
        const resumedAt = performance.now();
        logHandshakeMetrics(tOnEnd, resumedAt, {
          branch: "B-ghostguard",
          adId: ad.id,
        });
        transitionPhase(
          ENGINE_PHASE.STREAMING,
          "Ghost-play suppressed. Volume restored only.",
        );
      }
    }
  } else if (remaining === 0) {
    player.setVolume(100);
    const resumedAt = performance.now();
    logHandshakeMetrics(tOnEnd, resumedAt, { branch: "A", adId: ad.id });
    console.log(
      "[Patent 1.1] Branch A (Standard): Volume restored to 100%. No playVideo() — video was never paused.",
    );
    transitionPhase(
      ENGINE_PHASE.STREAMING,
      "Branch A: Audio ducking ended. Playback was continuous.",
    );
  }

  if (remaining === 0) {
    setActiveCaption("");
    activeAdRef.current = null;
  }
}

export function isDebugSync() {
  if (typeof window === "undefined") return false;
  if (window.__EV_DEBUG === true) return true;
  try { return localStorage.getItem("evDebug") === "true"; } catch (e) { void e; return false; }
}

// How far past a cue the engine will still fire it. The old 0.25s window meant
// a poll that landed late - a background tab throttled to 1Hz, a GC pause, a
// slow frame - skipped the cue permanently. A 1.5s catch-up fires it late
// instead of dropping it, while still refusing to resurrect a cue the viewer
// deliberately seeked past.
export const CUE_CATCHUP_SEC = 1.5;

/**
 * Find the next cue to fire.
 *
 * The pre-roll is per-cue, derived from the measured speech-onset latency of
 * the voice that cue will use - NOT from a YouTube API round trip, which is a
 * different subsystem and does not apply to Branch A at all.
 *
 * @param {Function} getLatencySec - (ad) => pre-roll seconds for that cue
 */
/**
 * Pick the cue that is due at this media time, if any.
 *
 * Returns null, or { ad, targetSec, atMediaSec, prerollSec } - the extra fields
 * record WHEN the cue was actually noticed relative to when it was due, which
 * is the poll-quantisation term of the eventual onset error. Measuring it
 * separately is the only way to tell poll lateness apart from synthesiser
 * lateness after the fact.
 */
/** How far ahead of a cue the precise timer may be armed, in media seconds. */
export const CUE_ARM_HORIZON_SEC = 0.2;

/**
 * The next cue that is NOT yet due but falls inside the arming horizon.
 *
 * A fixed-period scanner can only ever notice a cue at or after its target, so
 * its lateness is one-sided and lands directly in onset error - measured at
 * 51ms mean, 121ms p95 on a 50ms period. Finding the cue slightly early lets
 * the engine arm a one-shot timer for the exact remaining time instead of
 * waiting for the next tick. The scanner stays as the backstop.
 */
export function findUpcomingCue({ ads, videoId, time, getLatencySec, playedAdsRef, horizonSec = CUE_ARM_HORIZON_SEC }) {
  let best = null;

  for (const ad of ads) {
    if (ad.videoId && ad.videoId !== videoId) continue;
    if (playedAdsRef.current.has(ad.id)) continue;

    let latency = 0;
    if (typeof getLatencySec === "function") {
      try {
        const v = getLatencySec(ad);
        if (Number.isFinite(v)) latency = v;
      } catch (e) {
        if (isDebugSync()) console.warn("[Sync] pre-roll lookup failed; using 0.", e);
      }
    }

    const targetSec = Math.max(0, ad.time - latency);
    const leadSec = targetSec - time;
    if (leadSec <= 0 || leadSec > horizonSec) continue;
    if (!best || leadSec < best.leadSec) {
      best = { ad, targetSec, leadSec, prerollSec: latency };
    }
  }

  return best;
}

export function maybeTriggerAd({ ads, videoId, time, getLatencySec, playedAdsRef }) {
  let best = null;
  let bestTarget = -Infinity;
  let bestPreroll = 0;

  for (const ad of ads) {
    if (ad.videoId && ad.videoId !== videoId) continue;
    if (playedAdsRef.current.has(ad.id)) continue;

    // Telemetry must never be able to stop cues from firing.
    let latency = 0;
    if (typeof getLatencySec === "function") {
      try {
        const v = getLatencySec(ad);
        if (Number.isFinite(v)) latency = v;
      } catch (e) {
        if (isDebugSync()) console.warn("[Sync] pre-roll lookup failed; using 0.", e);
      }
    }

    const targetTime = Math.max(0, ad.time - latency);
    if (time >= targetTime && time < targetTime + CUE_CATCHUP_SEC) {
      if (targetTime > bestTarget) {
        best = ad;
        bestTarget = targetTime;
        bestPreroll = latency;
      }
    }
  }

  if (!best) return null;
  if (isDebugSync()) {
    console.log(
      `[Sync] Cue ${best.id} due. target=${bestTarget.toFixed(3)}s noticed at ${time.toFixed(3)}s ` +
        `(poll lateness ${((time - bestTarget) * 1000).toFixed(1)}ms).`,
    );
  }
  return {
    ad: best,
    targetSec: bestTarget,
    atMediaSec: time,
    prerollSec: bestPreroll,
    noticedAtMs: performance.now(),
  };
}

export function runDiyLoopIteration({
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
}) {
  if (currentAppMode !== "diy_editor" && currentAppMode !== "diy_player") {
    return false;
  }

  const activeStep = currentDiySteps.find(
    (step) =>
      step.videoId === videoId &&
      time >= step.endTime &&
      time < step.endTime + 0.5,
  );

  if (!activeStep) {
    if (manualLoopBreakRef.current) {
      manualLoopBreakRef.current = null;
    }
    return false;
  }

  if (manualLoopBreakRef.current === activeStep.id) {
    if (time > activeStep.endTime + 0.5) {
      manualLoopBreakRef.current = null;
    }
    return false;
  }

  player.seekTo(activeStep.startTime);
  console.log(
    `[Patent 3.1] Recursive Instructional Looping: Dimensional Reset executed. Seek to ${activeStep.startTime}s. Loop iteration #${(diyLoopCountsRef.current[activeStep.id] || 0) + 1}.`,
  );

  try {
    diyLoopCountsRef.current[activeStep.id] =
      (diyLoopCountsRef.current[activeStep.id] || 0) + 1;
    logAnalyticsEvent(videoId, activeStep.id, "loop_restart", helpLevel);

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.vibrate === "function"
    ) {
      const haptic = localStorage.getItem("hapticEnabled");
      if (haptic === "true") {
        navigator.vibrate([100, 50, 100]);
        console.log(
          "[Patent 2.3] Haptic Sync Engine: DIY loop-restart double-pulse (100/50/100ms) fired. Analytics event locally batched.",
        );
      }
    }
  } catch (error) {
    void error;
  }

  const stepText = activeStep.ad || activeStep.description;
  if (stepText && synth && !synth.speaking) {
    console.log(
      `[Patent 3.1] Head-of-Loop TTS: Speaking instructional context before loop replay. Text: "${stepText.substring(0, 50)}...".`,
    );
    const utterance = new SpeechSynthesisUtterance(stepText);
    const voiceObj = voices.find((voice) => voice.name === selectedVoice);
    if (voiceObj) utterance.voice = voiceObj;
    utterance.rate =
      helpLevel === "expert" ? Math.min(4, speechRate * 1.5) : speechRate;
    utterance.pitch = speechPitch;
    setActiveCaption(stepText);
    utterance.onend = () => setActiveCaption("");
    window.speechUtteranceBugWorkaround = utterance;
    synth.speak(utterance);
  }

  return true;
}