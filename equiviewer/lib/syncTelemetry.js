/**
 * Sync Telemetry - lib/syncTelemetry.js
 *
 * Measures the quantities that actually constitute audio-description lag.
 * Everything here derives from events the engine already receives; nothing new
 * is scheduled and nothing blocks playback.
 *
 *   onset      - media clock at utterance start, minus the authored cue time.
 *                What a listener perceives as "the description was late".
 *   ttsStart   - wall time from speak() to onstart. Strongly voice-dependent.
 *                This is what the cue pre-roll should be derived from.
 *   rateModel  - observed speech duration vs. the duration we predicted.
 *   cueOverrun - observed duration minus the gap to the next cue. Positive
 *                means the next description is queueing and drift compounds.
 *   resumeDrift- Branch B only: media-clock slip across a pause/resume cycle.
 *
 * Read it from the console at any time with:  evSync()
 */

const KEY = "__equiviewer_sync__";
const MAX = 400;

const EMPTY_TICK_HEALTH = () => ({
  ticks: 0,
  lateTicks: 0,
  hiddenTicks: 0,
  sumMs: 0,
  maxMs: 0,
  lastStallMs: 0,
  lastStallAt: 0,
  lastHiddenAt: 0,
  hidden: false,
});

const EMPTY = () => ({
  onset: [],
  dropped: [],
  mediaClock: [],
  ttsStart: [],
  rateModel: [],
  cueOverrun: [],
  resumeDrift: [],
  stalls: [],
  visibility: [],
  tickHealth: EMPTY_TICK_HEALTH(),
  listeners: new Set(),
});

function store() {
  if (typeof window === "undefined") return null;
  if (!window[KEY]) window[KEY] = EMPTY();
  const s = window[KEY];
  for (const k of ["onset", "dropped", "mediaClock", "ttsStart", "rateModel", "cueOverrun", "resumeDrift", "stalls", "visibility"]) {
    if (!Array.isArray(s[k])) s[k] = [];
  }
  if (!s.tickHealth) s.tickHealth = EMPTY_TICK_HEALTH();
  if (!s.listeners) s.listeners = new Set();
  return s;
}

function push(bucket, entry) {
  const s = store();
  if (!s) return;
  s[bucket].push({ ...entry, t: Date.now() });
  if (s[bucket].length > MAX) s[bucket].shift();
  s.listeners.forEach((fn) => {
    try { fn(bucket, entry); } catch (e) { void e; }
  });
}

export function subscribeSync(fn) {
  const s = store();
  if (!s) return () => {};
  s.listeners.add(fn);
  return () => s.listeners.delete(fn);
}

export function resetSync() {
  if (typeof window === "undefined") return;
  window[KEY] = EMPTY();
}

/** Mirrors isDebugSync() in playbackEngineHelpers without importing it. */
function debugSync() {
  if (typeof window === "undefined") return false;
  if (window.__EV_DEBUG === true) return true;
  try {
    return localStorage.getItem("evDebug") === "true";
  } catch (e) {
    void e;
    return false;
  }
}

// --- Per-voice speech-onset latency ----------------------------------------
// How long the synthesizer takes to produce its first audible sample. Network
// voices are far slower and more variable than local ones, so this is tracked
// per voice and persisted across sessions. The cue pre-roll reads from here.

const LATENCY_STORE = "evTtsStartLatency";
const LATENCY_ALPHA = 0.3;
const LATENCY_DEFAULT_MS = 200;
const LATENCY_MIN_MS = 20;
const LATENCY_MAX_MS = 1500;

function readLatencyMap() {
  try {
    const raw = localStorage.getItem(LATENCY_STORE);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (e) {
    void e;
    return {};
  }
}

function writeLatencyMap(map) {
  try {
    localStorage.setItem(LATENCY_STORE, JSON.stringify(map));
  } catch (e) {
    void e;
  }
}

export function updateVoiceStartLatency(voice, latencyMs) {
  if (typeof window === "undefined" || !Number.isFinite(latencyMs)) return;
  // Reject implausible samples: a stalled or cancelled utterance must not
  // poison the estimate.
  if (latencyMs < LATENCY_MIN_MS || latencyMs > LATENCY_MAX_MS) return;
  const map = readLatencyMap();
  const prev = Number.isFinite(map[voice]) ? map[voice] : latencyMs;
  map[voice] = +(prev * (1 - LATENCY_ALPHA) + latencyMs * LATENCY_ALPHA).toFixed(1);
  writeLatencyMap(map);
}

// --- Cue pre-roll: a closed loop on onset error -----------------------------
//
// Deriving the pre-roll from measured speech-onset latency alone is open-loop,
// and it does not converge: onset error is latency PLUS the poll quantisation
// bias PLUS whatever else sits between the trigger decision and the first
// audible sample. Measuring one term and ignoring the rest leaves a residual,
// and the residual is one-sided, so cues land systematically late.
//
// Instead, drive the pre-roll directly from the error it is supposed to null.
// After each cue whose onset we can actually observe (Branch A - the video is
// still rolling, so the media clock is meaningful), nudge that voice's pre-roll
// by a fraction of the observed error. This is a plain integral controller: it
// converges on whatever pre-roll makes onset error zero, without needing to
// know which components contributed.

// Versioned key. Values learned before the queued-sample gate existed are not
// trustworthy - an ungated controller could walk pre-roll up past 0.7s - so
// bumping the key retires them instead of asking anyone to clear storage.
const PREROLL_STORE = "evCuePreroll.v2";
const PREROLL_STORE_LEGACY = ["evCuePreroll"];
const PREROLL_GAIN = 0.4;      // fraction of the observed error applied per cue
const PREROLL_MIN_SEC = 0.02;
const PREROLL_MAX_SEC = 1.2;
const PREROLL_MAX_STEP_SEC = 0.15; // reject wild single-cue corrections
// An onset error larger than this is not a synchronisation error, it is an
// artefact: the utterance sat in the speechSynthesis queue behind an earlier
// description, or the media clock jumped. Such samples must never steer the
// controller - the per-step clamp alone does not stop them, because a run of
// same-signed artefacts walks the pre-roll up one clamped step at a time.
const ONSET_SANE_MAX_MS = 1000;

function readPrerollMap() {
  try {
    const raw = localStorage.getItem(PREROLL_STORE);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (e) {
    void e;
    return {};
  }
}

function writePrerollMap(map) {
  try {
    localStorage.setItem(PREROLL_STORE, JSON.stringify(map));
  } catch (e) {
    void e;
  }
}

/**
 * Pre-roll for this voice, in SECONDS.
 * Bootstraps from measured onset latency the first time a voice is seen, then
 * the controller below takes over.
 */
export function getCuePrerollSec(voice) {
  if (typeof window === "undefined") return LATENCY_DEFAULT_MS / 1000;
  const map = readPrerollMap();
  if (Number.isFinite(map[voice])) return map[voice];
  return getVoiceStartLatencySec(voice);
}

/** Apply one correction step from an observed onset error (ms, + = late). */
export function updateCuePreroll(voice, onsetErrorMs) {
  if (typeof window === "undefined" || !Number.isFinite(onsetErrorMs)) return;
  const map = readPrerollMap();
  const current = Number.isFinite(map[voice]) ? map[voice] : getVoiceStartLatencySec(voice);

  // Late (positive error) means we did not pre-roll enough, so pre-roll grows.
  let step = (onsetErrorMs / 1000) * PREROLL_GAIN;
  step = Math.max(-PREROLL_MAX_STEP_SEC, Math.min(PREROLL_MAX_STEP_SEC, step));

  const next = Math.max(PREROLL_MIN_SEC, Math.min(PREROLL_MAX_SEC, current + step));
  map[voice] = +next.toFixed(4);
  writePrerollMap(map);
}

export function getCuePrerollMap() {
  return readPrerollMap();
}

export function resetCuePreroll() {
  try {
    localStorage.removeItem(PREROLL_STORE);
    for (const k of PREROLL_STORE_LEGACY) localStorage.removeItem(k);
  } catch (e) { void e; }
}

export function getVoiceStartLatencyMap() {
  return readLatencyMap();
}

/**
 * Measured speech-onset latency for this voice, in SECONDS.
 * Used to seed the pre-roll controller the first time a voice is seen.
 */
export function getVoiceStartLatencySec(voice) {
  if (typeof window === "undefined") return LATENCY_DEFAULT_MS / 1000;
  const map = readLatencyMap();
  const ms = Number.isFinite(map[voice]) ? map[voice] : LATENCY_DEFAULT_MS;
  return ms / 1000;
}

// --- Loggers ---------------------------------------------------------------

export function logOnsetError({
  adId,
  voice,
  scheduledSec,
  actualSec,
  branch,
  appliedOffsetSec = 0,
  queued = false,
  startLatencyMs = null,
  pollLatenessMs = null,
  dispatchMs = null,
}) {
  if (typeof actualSec !== "number" || Number.isNaN(actualSec)) return;
  const errorMs = (actualSec - scheduledSec) * 1000;

  // A sample only measures synchronisation if this utterance went straight to
  // the synthesiser. Three ways it can fail to:
  //   queued          - another description was still speaking or pending at
  //                     speak() time, so most of the "error" is queue wait.
  //   startLatency    - onset took longer than any real voice ever does.
  //   magnitude       - the error is too large to be a sync error at all.
  // Only Branch A is observable in the first place: on Branch B the video is
  // paused by design, so the media clock says nothing about onset.
  const latencyOutlier =
    Number.isFinite(startLatencyMs) && startLatencyMs > LATENCY_MAX_MS;
  const magnitudeOutlier = Math.abs(errorMs) > ONSET_SANE_MAX_MS;

  let rejected = null;
  if (branch !== "A") rejected = "branchB";
  else if (!voice) rejected = "noVoice";
  else if (queued) rejected = "queued";
  else if (wasRecentlyDisrupted()) rejected = "throttled";
  else if (latencyOutlier) rejected = "startLatency";
  else if (magnitudeOutlier) rejected = "magnitude";

  push("onset", {
    adId,
    branch,
    voice: voice || "unknown",
    scheduledSec: +scheduledSec.toFixed(3),
    actualSec: +actualSec.toFixed(3),
    appliedOffsetMs: +(appliedOffsetSec * 1000).toFixed(1),
    errorMs: +errorMs.toFixed(1),
    usable: rejected === null,
    rejected,
    // Component breakdown. residualMs is the part of the error that none of the
    // measured terms explain - if it is near zero the model is complete, and if
    // it is not, there is a lag source the engine does not know about.
    prerollMs: +(appliedOffsetSec * 1000).toFixed(1),
    pollLatenessMs: Number.isFinite(pollLatenessMs) ? +pollLatenessMs.toFixed(1) : null,
    dispatchMs: Number.isFinite(dispatchMs) ? +dispatchMs.toFixed(1) : null,
    startLatencyMs: Number.isFinite(startLatencyMs) ? +startLatencyMs.toFixed(1) : null,
    residualMs:
      Number.isFinite(pollLatenessMs) &&
      Number.isFinite(dispatchMs) &&
      Number.isFinite(startLatencyMs)
        ? +(
            errorMs -
            (-appliedOffsetSec * 1000 + pollLatenessMs + dispatchMs + startLatencyMs)
          ).toFixed(1)
        : null,
  });

  if (rejected === null) {
    updateCuePreroll(voice, errorMs);
  } else if (rejected !== "branchB" && debugSync()) {
    console.warn(
      `[Sync] onset sample for ${adId} rejected (${rejected}): ` +
        `${errorMs.toFixed(1)}ms. Pre-roll left unchanged.`,
    );
  }
}

/**
 * A cue the engine chose not to speak. Dropping is a real synchronisation
 * outcome, not an error, so it is measured rather than only warned about.
 */
export function logCueDropped({ adId, voice, scheduledSec, projectedDelayMs, reason }) {
  push("dropped", {
    adId,
    voice: voice || "unknown",
    scheduledSec: Number.isFinite(scheduledSec) ? +scheduledSec.toFixed(3) : null,
    projectedDelayMs: Number.isFinite(projectedDelayMs)
      ? +projectedDelayMs.toFixed(1)
      : null,
    reason,
  });
}

export function logTtsStartLatency({ adId, voice, latencyMs }) {
  if (!Number.isFinite(latencyMs)) return;
  const name = voice || "unknown";
  push("ttsStart", { adId, voice: name, latencyMs: +latencyMs.toFixed(1) });
  updateVoiceStartLatency(name, latencyMs);
}

// --- Environment stamp ------------------------------------------------------
//
// Every number this module produces is platform-specific. Speech onset latency,
// the affine duration coefficients, the media-clock quantum and the throttling
// thresholds are all properties of one browser on one OS with one speech
// engine. A results table pasted without knowing which of those produced it is
// not comparable to any other. localService matters most: a network-backed
// voice pays a round trip before it makes a sound, which no local voice does.
export function getEnvironment() {
  if (typeof window === "undefined") return null;
  const nav = typeof navigator !== "undefined" ? navigator : {};
  let voices = [];
  try {
    if (window.speechSynthesis && window.speechSynthesis.getVoices) {
      voices = window.speechSynthesis.getVoices().map((v) => ({
        name: v.name,
        lang: v.lang,
        local: v.localService,
        default: v.default,
      }));
    }
  } catch (e) {
    void e;
  }
  return {
    userAgent: nav.userAgent || "unknown",
    platform: (nav.userAgentData && nav.userAgentData.platform) || nav.platform || "unknown",
    hardwareConcurrency: nav.hardwareConcurrency || null,
    devicePixelRatio: typeof window.devicePixelRatio === "number" ? window.devicePixelRatio : null,
    voiceCount: voices.length,
    localVoices: voices.filter((v) => v.local).length,
    networkVoices: voices.filter((v) => v.local === false).length,
    voices,
  };
}

// --- Timer throttling -------------------------------------------------------
//
// Every cue in this engine is delivered by a timer, and browsers deliberately
// starve timers in backgrounded tabs: Chrome clamps them to >=1s in a hidden
// page and can cut that to once per minute after a few minutes. There are
// exemptions - an audible tab is normally spared - but the exact rules differ
// by browser and version and are not worth taking on trust. So the engine
// measures its own heartbeat instead of assuming: if a tick that should have
// arrived in 50ms arrives in 1000ms, that is throttling, whatever the rule was.
//
// This matters beyond the numbers. A stalled tick makes a cue look late when
// nothing was actually slow, which would let the drop policy discard perfectly
// good descriptions and let the pre-roll controller learn from lies.

/** A tick this much later than scheduled is a stall, not jitter. */
const STALL_FACTOR = 3;
const STALL_FLOOR_MS = 120;
/** How long after a stall or a hidden period samples stay untrustworthy. */
const DISRUPTION_WINDOW_MS = 2000;

export function logTick({ intervalMs, expectedMs, hidden = false }) {
  const s = store();
  if (!s || !Number.isFinite(intervalMs) || intervalMs < 0) return false;
  const h = s.tickHealth;
  h.ticks += 1;
  h.sumMs += intervalMs;
  if (intervalMs > h.maxMs) h.maxMs = intervalMs;
  if (hidden) {
    h.hiddenTicks += 1;
    h.lastHiddenAt = Date.now();
  }

  const threshold = Math.max(STALL_FLOOR_MS, expectedMs * STALL_FACTOR);
  if (intervalMs <= threshold) return false;

  h.lateTicks += 1;
  h.lastStallMs = +intervalMs.toFixed(1);
  h.lastStallAt = Date.now();
  push("stalls", {
    intervalMs: +intervalMs.toFixed(1),
    expectedMs,
    overrunMs: +(intervalMs - expectedMs).toFixed(1),
    hidden,
  });
  return true;
}

export function logVisibility(hidden) {
  const s = store();
  if (!s) return;
  s.tickHealth.hidden = !!hidden;
  if (hidden) s.tickHealth.lastHiddenAt = Date.now();
  push("visibility", { hidden: !!hidden });
}

/**
 * True when the timer base cannot currently be trusted - the page is hidden,
 * or a stall or a return-to-visible happened recently enough that in-flight
 * timing is still suspect. Both the drop policy and the pre-roll controller
 * must stand down while this holds.
 */
export function wasRecentlyDisrupted(windowMs = DISRUPTION_WINDOW_MS) {
  const s = store();
  if (!s) return false;
  const h = s.tickHealth;
  if (h.hidden) return true;
  const now = Date.now();
  if (h.lastStallAt && now - h.lastStallAt < windowMs) return true;
  if (h.lastHiddenAt && now - h.lastHiddenAt < windowMs) return true;
  return false;
}

export function getTickHealth() {
  const s = store();
  if (!s) return null;
  const h = s.tickHealth;
  return {
    ticks: h.ticks,
    lateTicks: h.lateTicks,
    hiddenTicks: h.hiddenTicks,
    meanIntervalMs: h.ticks ? +(h.sumMs / h.ticks).toFixed(1) : null,
    maxIntervalMs: +h.maxMs.toFixed(1),
    lastStallMs: h.lastStallMs,
    hidden: h.hidden,
    stallRatePct: h.ticks ? +((h.lateTicks / h.ticks) * 100).toFixed(2) : null,
  };
}

// --- Media-clock resolution -------------------------------------------------
//
// Every onset measurement is a reading of player.getCurrentTime(). If that
// clock only advances in discrete steps, then onset error cannot be measured
// more finely than one step, and the pre-roll controller would be chasing
// quantisation noise rather than real drift. That floor has to be measured
// before any onset number can be interpreted - so measure it.
export function probeMediaClock(getTime, { durationMs = 900, intervalMs = 8 } = {}) {
  return new Promise((resolve) => {
    if (typeof getTime !== "function") {
      resolve(null);
      return;
    }
    const samples = [];
    const started = performance.now();

    const tick = () => {
      let v;
      try {
        v = getTime();
      } catch (e) {
        void e;
        resolve(null);
        return;
      }
      if (Number.isFinite(v)) samples.push({ t: performance.now(), v });
      if (performance.now() - started < durationMs) {
        setTimeout(tick, intervalMs);
      } else {
        resolve(summariseMediaClock(samples));
      }
    };
    tick();
  });
}

function summariseMediaClock(samples) {
  if (samples.length < 8) return null;
  const changeTimes = [];
  const jumps = [];
  for (let i = 1; i < samples.length; i += 1) {
    const dv = samples[i].v - samples[i - 1].v;
    if (dv > 1e-6) {
      changeTimes.push(samples[i].t);
      jumps.push(dv * 1000);
    }
  }
  // A clock that never advanced tells us the video was not playing, not that
  // the clock is infinitely coarse. Report nothing rather than something wrong.
  if (changeTimes.length < 3) return null;

  const gaps = [];
  for (let i = 1; i < changeTimes.length; i += 1) {
    gaps.push(changeTimes[i] - changeTimes[i - 1]);
  }
  const med = (arr) => {
    const a = [...arr].sort((x, y) => x - y);
    const mid = Math.floor(a.length / 2);
    return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
  };
  const result = {
    samples: samples.length,
    changes: changeTimes.length,
    // How often the clock ticks, in wall-clock ms.
    updatePeriodMs: +med(gaps).toFixed(1),
    // How much it jumps when it ticks, in media ms.
    quantumMs: +med(jumps).toFixed(1),
    // Worst-case one-sided error this imposes on any onset measurement.
    measurementFloorMs: +(med(jumps) / 2).toFixed(1),
  };
  push("mediaClock", result);
  return result;
}

/** Most recent media-clock probe, or null if none has run. */
export function getMediaClock() {
  const s = store();
  if (!s || !s.mediaClock.length) return null;
  return s.mediaClock[s.mediaClock.length - 1];
}

// --- Duration model: affine, per voice, per rate -----------------------------
//
// Speech duration is NOT proportional to character count. Every utterance pays
// a fixed cost - engine spin-up, the leading pause, the trailing pause - before
// any per-character time accrues. Measured on this app (fixture 02, 8 to 199
// characters, Microsoft David at rate 1):
//
//   duration = 1.191s + 0.0512s/char      (19.5 chars/sec marginal)
//
// The old chars/14 model is wrong at both ends of that range: -64% at 8
// characters, +25% at 199. The affine fit is within 2% across the whole sweep.
//
// Requested rate does not scale speech linearly either - synthesisers saturate
// well below what you ask for - so the fit is kept PER RATE BUCKET rather than
// divided by rate. That way saturation is measured instead of assumed.
const DURATION_STORE = "evDurationModel.v1";
const DURATION_MIN_SAMPLES = 4;
// Fitted defaults, used until a voice/rate bucket has enough of its own data.
const DURATION_DEFAULT_A_MS = 1191;
const DURATION_DEFAULT_B_MS = 51.2;
// Sanity bounds. A fit outside these is an artefact, not a voice.
const DURATION_A_MIN_MS = 0;
const DURATION_A_MAX_MS = 5000;
const DURATION_B_MIN_MS = 5;
const DURATION_B_MAX_MS = 500;

function durationKey(voice, rate) {
  const r = Number.isFinite(Number(rate)) ? Number(rate) : 1;
  return `${voice || "default"}|${r.toFixed(1)}`;
}

function readDurationStore() {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(DURATION_STORE);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (e) {
    void e;
    return {};
  }
}

function writeDurationStore(map) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(DURATION_STORE, JSON.stringify(map));
  } catch (e) {
    void e;
  }
}

/** Accumulate one (chars, observedMs) observation into its bucket. */
function accumulateDuration(voice, rate, chars, observedMs) {
  if (!Number.isFinite(chars) || chars <= 0) return;
  if (!Number.isFinite(observedMs) || observedMs <= 0) return;
  const map = readDurationStore();
  const key = durationKey(voice, rate);
  const acc = map[key] || { n: 0, sx: 0, sxx: 0, sy: 0, sxy: 0 };
  acc.n += 1;
  acc.sx += chars;
  acc.sxx += chars * chars;
  acc.sy += observedMs;
  acc.sxy += chars * observedMs;
  map[key] = acc;
  writeDurationStore(map);
}

/**
 * Least-squares affine fit for this voice at this rate.
 * Returns { aMs, bMs, n, source }. source is "fit" once the bucket has enough
 * samples AND enough spread in text length to determine a slope; a sweep of
 * identical-length cues can never fit one, so it correctly stays "default".
 */
export function getDurationModel(voice, rate) {
  const fallback = {
    aMs: DURATION_DEFAULT_A_MS,
    bMs: DURATION_DEFAULT_B_MS,
    n: 0,
    source: "default",
  };
  const acc = readDurationStore()[durationKey(voice, rate)];
  if (!acc || acc.n < DURATION_MIN_SAMPLES) return fallback;
  const denom = acc.n * acc.sxx - acc.sx * acc.sx;
  if (!(denom > 0)) return fallback;
  const bMs = (acc.n * acc.sxy - acc.sx * acc.sy) / denom;
  const aMs = (acc.sy - bMs * acc.sx) / acc.n;
  if (bMs < DURATION_B_MIN_MS || bMs > DURATION_B_MAX_MS) return fallback;
  if (aMs < DURATION_A_MIN_MS || aMs > DURATION_A_MAX_MS) return fallback;
  return { aMs: +aMs.toFixed(1), bMs: +bMs.toFixed(3), n: acc.n, source: "fit" };
}

/**
 * Best model available for this voice and rate, degrading gracefully:
 * exact voice+rate bucket, then any voice at the same rate, then the largest
 * fitted bucket of any kind, then the defaults. This lets the authoring UI -
 * which has no voice context at the point of estimating - benefit from what
 * playback has already measured.
 */
function bestDurationModel(voice, rate) {
  const exact = getDurationModel(voice, rate);
  if (exact.source === "fit") return exact;
  const map = readDurationStore();
  const rateSuffix = `|${(Number.isFinite(Number(rate)) ? Number(rate) : 1).toFixed(1)}`;
  let best = null;
  for (const key of Object.keys(map)) {
    const [v, r] = key.split("|");
    const m = getDurationModel(v, r);
    if (m.source !== "fit") continue;
    const sameRate = key.endsWith(rateSuffix);
    const score = m.n + (sameRate ? 1000 : 0);
    if (!best || score > best.score) {
      best = { model: { ...m, fitRate: Number(r) }, score };
    }
  }
  return best ? best.model : exact;
}

// Borrowing a fit from a different rate is better than falling back to the
// generic defaults, but the borrowed numbers describe the wrong speed. Scale
// them by the rate ratio as a first approximation. This is deliberately crude -
// synthesisers saturate, so the true ratio is smaller than the requested one -
// and it stops being used the moment the real bucket has four samples of its
// own. The clamp keeps an extreme rate from producing a nonsense estimate.
const CROSS_RATE_SCALE_MIN = 0.25;
const CROSS_RATE_SCALE_MAX = 4;

function crossRateScale(fitRate, requestedRate) {
  const f = Number(fitRate);
  const r = Number(requestedRate);
  if (!Number.isFinite(f) || !Number.isFinite(r) || f <= 0 || r <= 0) return 1;
  const scale = f / r;
  return Math.max(CROSS_RATE_SCALE_MIN, Math.min(CROSS_RATE_SCALE_MAX, scale));
}

/** Predicted speech duration in SECONDS for this text at this voice and rate. */
export function predictDurationSec(chars, voice, rate) {
  const n = Number.isFinite(chars) ? chars : 0;
  if (n <= 0) return 0;
  const model = bestDurationModel(voice, rate);
  const scale =
    model.source === "fit" && model.fitRate !== undefined
      ? crossRateScale(model.fitRate, rate)
      : // The defaults are quoted at rate 1, so they need the same treatment.
        crossRateScale(1, rate);
  return ((model.aMs + model.bMs * n) * scale) / 1000;
}

/** Every fitted bucket, for inspection. */
export function getDurationModelMap() {
  const map = readDurationStore();
  const out = {};
  for (const key of Object.keys(map)) {
    const [voice, rate] = key.split("|");
    const m = getDurationModel(voice, rate);
    out[key] = {
      ...m,
      marginalCharsPerSec: m.bMs > 0 ? +(1000 / m.bMs).toFixed(1) : null,
      fixedOverheadSec: +(m.aMs / 1000).toFixed(3),
    };
  }
  return out;
}

export function resetDurationModel() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(DURATION_STORE);
  } catch (e) {
    void e;
  }
}

export function logRateModel({ adId, voice, rate, chars, estimatedMs, observedMs }) {
  if (!Number.isFinite(observedMs) || observedMs <= 0) return;
  const errorMs = observedMs - estimatedMs;
  push("rateModel", {
    adId,
    voice: voice || "unknown",
    rate: +Number(rate).toFixed(2),
    chars,
    estimatedMs: +estimatedMs.toFixed(0),
    observedMs: +observedMs.toFixed(0),
    errorMs: +errorMs.toFixed(0),
    errorPct: estimatedMs > 0 ? +((errorMs / estimatedMs) * 100).toFixed(1) : null,
    // Characters per second the model would need to have predicted this.
    observedCps: +(chars / ((observedMs / 1000) * (rate || 1))).toFixed(2),
    // Characters per second actually delivered at the REQUESTED rate. Compare
    // across rates to see saturation directly: asking for 8x more rate buys
    // nowhere near 8x more speed.
    deliveredCps: +(chars / (observedMs / 1000)).toFixed(2),
  });
  accumulateDuration(voice, rate, chars, observedMs);
}

export function logCueOverrun({ adId, nextAdId, availableMs, observedMs }) {
  if (!Number.isFinite(availableMs) || !Number.isFinite(observedMs)) return;
  push("cueOverrun", {
    adId,
    nextAdId,
    availableMs: +availableMs.toFixed(0),
    observedMs: +observedMs.toFixed(0),
    overrunMs: +(observedMs - availableMs).toFixed(0),
  });
}

export function logResumeDrift({ adId, pausedAtSec, resumedAtSec, expectedAdvanceMs }) {
  if (typeof pausedAtSec !== "number" || typeof resumedAtSec !== "number") return;
  const actualAdvanceMs = (resumedAtSec - pausedAtSec) * 1000;
  push("resumeDrift", {
    adId,
    pausedAtSec: +pausedAtSec.toFixed(3),
    resumedAtSec: +resumedAtSec.toFixed(3),
    driftMs: +(actualAdvanceMs - expectedAdvanceMs).toFixed(1),
  });
}

// --- Statistics ------------------------------------------------------------

function stats(values) {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const n = v.length;
  const mean = v.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  const at = (p) => v[Math.min(n - 1, Math.max(0, Math.ceil(n * p) - 1))];
  return {
    n,
    mean: +mean.toFixed(1),
    median: +at(0.5).toFixed(1),
    p95: +at(0.95).toFixed(1),
    min: +v[0].toFixed(1),
    max: +v[n - 1].toFixed(1),
    sd: +sd.toFixed(1),
  };
}

export function getSyncSummary() {
  const s = store();
  if (!s) return null;
  return {
    onsetErrorMs: stats(s.onset.filter((x) => x.usable !== false).map((x) => x.errorMs)),
    onsetErrorMsAll: stats(s.onset.map((x) => x.errorMs)),
    onsetRejected: s.onset.filter((x) => x.usable === false).length,
    pollLatenessMs: stats(s.onset.map((x) => x.pollLatenessMs).filter(Number.isFinite)),
    dispatchMs: stats(s.onset.map((x) => x.dispatchMs).filter(Number.isFinite)),
    onsetResidualMs: stats(s.onset.map((x) => x.residualMs).filter(Number.isFinite)),
    cuesDropped: s.dropped.length,
    cueDropDelayMs: stats(s.dropped.map((x) => x.projectedDelayMs)),
    ttsStartLatencyMs: stats(s.ttsStart.map((x) => x.latencyMs)),
    durationErrorMs: stats(s.rateModel.map((x) => x.errorMs)),
    durationErrorPct: stats(s.rateModel.map((x) => x.errorPct)),
    observedCps: stats(s.rateModel.map((x) => x.observedCps)),
    cueOverrunMs: stats(s.cueOverrun.map((x) => x.overrunMs)),
    resumeDriftMs: stats(s.resumeDrift.map((x) => x.driftMs)),
  };
}

export function getSyncRaw() {
  const s = store();
  if (!s) return null;
  const { listeners, ...rest } = s;
  void listeners;
  return rest;
}

/** Per-voice observed CPS, for seeding the rate model. */
export function getObservedCpsByVoice() {
  const s = store();
  if (!s) return {};
  const byVoice = {};
  for (const r of s.rateModel) {
    if (!byVoice[r.voice]) byVoice[r.voice] = [];
    byVoice[r.voice].push(r.observedCps);
  }
  const out = {};
  for (const [voice, list] of Object.entries(byVoice)) out[voice] = stats(list);
  return out;
}

/** Console-friendly dump. Installed as window.evSync(). */
export function printSyncSummary() {
  const summary = getSyncSummary();
  const raw = getSyncRaw();
  if (!summary || !raw) return null;

  const rows = [];
  const add = (label, st, unit = "ms") => {
    if (!st) {
      rows.push({ metric: `${label} (${unit})`, n: 0, mean: "-", median: "-", p95: "-", min: "-", max: "-", sd: "-" });
      return;
    }
    rows.push({
      metric: `${label} (${unit})`, n: st.n,
      mean: st.mean, median: st.median, p95: st.p95, min: st.min, max: st.max, sd: st.sd,
    });
  };
  add("onset error (usable)", summary.onsetErrorMs);
  add("onset error (all samples)", summary.onsetErrorMsAll);
  add("  ^ poll lateness", summary.pollLatenessMs);
  add("  ^ dispatch", summary.dispatchMs);
  add("  ^ TTS start latency", summary.ttsStartLatencyMs);
  add("  ^ UNEXPLAINED residual", summary.onsetResidualMs);
  add("duration error", summary.durationErrorMs);
  add("duration error", summary.durationErrorPct, "%");
  add("observed CPS", summary.observedCps, "cps");
  add("cue overrun", summary.cueOverrunMs);
  add("dropped-cue lateness", summary.cueDropDelayMs);
  add("resume drift", summary.resumeDriftMs);

  console.group("%c[Sync] Measured synchronization", "color:#1D4E89;font-weight:bold");
  console.table(rows);
  console.log(
    `onset samples rejected by the controller gate: ${summary.onsetRejected}`,
  );
  console.log(`cues dropped as unrecoverably late: ${summary.cuesDropped}`);
  const tick = getTickHealth();
  if (tick && tick.ticks) {
    console.log(
      `scanner heartbeat: ${tick.ticks} ticks, mean ${tick.meanIntervalMs}ms, ` +
        `worst ${tick.maxIntervalMs}ms, ${tick.lateTicks} stalls (${tick.stallRatePct}%), ` +
        `${tick.hiddenTicks} while hidden. Page is currently ${tick.hidden ? "HIDDEN" : "visible"}.`,
    );
  }
  const clock = getMediaClock();
  if (clock) {
    console.log(
      `media clock: ticks every ${clock.updatePeriodMs}ms in steps of ` +
        `${clock.quantumMs}ms -> onset error cannot be measured finer than ` +
        `+/-${clock.measurementFloorMs}ms.`,
    );
  } else {
    console.log("media clock: not probed yet (probe runs once per playback).");
  }
  const env = getEnvironment();
  if (env) {
    console.log(
      `environment: ${env.platform} | ${env.voiceCount} voices ` +
        `(${env.localVoices} local, ${env.networkVoices} network) | cores ${env.hardwareConcurrency}`,
    );
    console.log(`  ${env.userAgent}`);
  }
  console.log("per-voice observed CPS:", getObservedCpsByVoice());
  console.log("per-voice TTS start latency (ms, EMA):", getVoiceStartLatencyMap());
  console.log("per-voice cue pre-roll (s, closed loop):", getCuePrerollMap());
  console.log("duration model (affine, per voice|rate):", getDurationModelMap());
  console.log("raw:", raw);
  console.groupEnd();
  return summary;
}

/**
 * The same measurements as evSync(), as plain aligned text.
 *
 * console.table renders as an unreadable run-together blob when copied out of
 * a console - and on a phone inspector it is worse. This returns something
 * that survives a copy/paste into a message or an issue, which is how these
 * numbers actually travel between machines.
 */
export function getSyncText() {
  const summary = getSyncSummary();
  if (!summary) return "[Sync] No measurements. Play some cues first.";

  const lines = [];
  const rule = (ch) => ch.repeat(78);

  lines.push(rule("="));
  lines.push("EquiViewer sync measurements");
  lines.push(rule("="));

  const env = getEnvironment();
  if (env) {
    lines.push(`platform      ${env.platform}   cores ${env.hardwareConcurrency}   dpr ${env.devicePixelRatio}`);
    lines.push(`voices        ${env.voiceCount} (${env.localVoices} local, ${env.networkVoices} network)`);
    lines.push(`userAgent     ${env.userAgent}`);
    lines.push("");
  }

  const clock = getMediaClock();
  lines.push(
    clock
      ? `media clock   ticks every ${clock.updatePeriodMs}ms in ${clock.quantumMs}ms steps ` +
          `-> floor +/-${clock.measurementFloorMs}ms`
      : "media clock   not probed yet",
  );

  const tick = getTickHealth();
  if (tick && tick.ticks) {
    lines.push(
      `heartbeat     ${tick.ticks} ticks, mean ${tick.meanIntervalMs}ms, worst ${tick.maxIntervalMs}ms, ` +
        `${tick.lateTicks} stalls (${tick.stallRatePct}%), ${tick.hiddenTicks} hidden` +
        `${tick.hidden ? "  [PAGE CURRENTLY HIDDEN]" : ""}`,
    );
  }
  lines.push(`gate          ${summary.onsetRejected} onset samples rejected, ${summary.cuesDropped} cues dropped`);
  lines.push("");

  const cols = [
    ["metric", 30],
    ["n", 4],
    ["mean", 10],
    ["median", 10],
    ["p95", 10],
    ["min", 10],
    ["max", 10],
    ["sd", 9],
  ];
  const row = (cells) =>
    cells
      .map((c, i) => {
        const [, w] = cols[i];
        const t = String(c);
        return i === 0 ? t.padEnd(w) : t.padStart(w);
      })
      .join("");

  lines.push(row(cols.map((c) => c[0])));
  lines.push(rule("-"));

  const add = (label, st, unit = "ms") => {
    if (!st || !st.n) {
      lines.push(row([`${label} (${unit})`, 0, "-", "-", "-", "-", "-", "-"]));
      return;
    }
    lines.push(row([`${label} (${unit})`, st.n, st.mean, st.median, st.p95, st.min, st.max, st.sd]));
  };

  add("onset error (usable)", summary.onsetErrorMs);
  add("onset error (all)", summary.onsetErrorMsAll);
  add("  | poll lateness", summary.pollLatenessMs);
  add("  | dispatch", summary.dispatchMs);
  add("  | TTS start latency", summary.ttsStartLatencyMs);
  add("  | UNEXPLAINED residual", summary.onsetResidualMs);
  add("duration error", summary.durationErrorMs);
  add("duration error", summary.durationErrorPct, "%");
  add("observed CPS", summary.observedCps, "cps");
  add("cue overrun", summary.cueOverrunMs);
  add("dropped-cue lateness", summary.cueDropDelayMs);
  add("resume drift", summary.resumeDriftMs);

  lines.push("");
  lines.push("per-voice cue pre-roll (s):     " + JSON.stringify(getCuePrerollMap()));
  lines.push("per-voice start latency (ms):   " + JSON.stringify(getVoiceStartLatencyMap()));
  lines.push("duration model (voice|rate):    " + JSON.stringify(getDurationModelMap()));
  lines.push(rule("="));

  return lines.join("\n");
}

/** Print the plain-text report. Returns it too, so `copy(evSyncText())` works. */
export function printSyncText() {
  const text = getSyncText();
  console.log(text);
  return text;
}

export function installSyncConsoleHook() {
  if (typeof window === "undefined") return;
  window.evSync = printSyncSummary;
  window.evSyncRaw = getSyncRaw;
  window.evSyncReset = resetSync;
  window.evSyncLatency = getVoiceStartLatencyMap;
  window.evSyncPreroll = getCuePrerollMap;
  window.evSyncPrerollReset = resetCuePreroll;
  window.evSyncClock = getMediaClock;
  window.evSyncTicks = getTickHealth;
  window.evSyncEnv = getEnvironment;
  window.evSyncText = printSyncText;
  window.evDurationModel = getDurationModelMap;
  window.evDurationModelReset = resetDurationModel;
}
