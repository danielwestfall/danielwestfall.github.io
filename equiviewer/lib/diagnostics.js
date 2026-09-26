/**
 * Copyright (c) 2026 Daniel Westfall. All rights reserved.
 * EquiViewer Engine v1.0 — Patent Pending.
 *
 * Diagnostics & Benchmarking Utility — diagnostics.js
 *
 * Provides high-resolution performance instrumentation for the
 * Asynchronous Handshake Protocol. Designed to generate quantitative
 * evidence suitable for NSF Phase I grant proposals.
 */

// ─── Global Metrics Store ────────────────────────────────────────────────────
// Persists across component re-renders via window. The DiagnosticsDashboard
// component subscribes to changes via a custom event.

const METRICS_KEY = "__equiviewer_diagnostics__";
const MAX_HISTORY = 500;

function getStore() {
  if (typeof window === "undefined") return null;
  if (!window[METRICS_KEY]) {
    window[METRICS_KEY] = {
      handshakeHistory: [],    // { latencyMs, timestamp, branch, adId, cpuLoad }
      recalcHistory: [],       // { durationMs, timestamp }
      corsFallbackHistory: [], // { latencyMs, timestamp }
      convergenceLog: [],      // { offsetMs, timestamp }
      watchdogRecoveryLog: [], // { adId, waitedMs, branch, timestamp }
      stressTestActive: false,
      stochasticResizeActive: false,
      calibrationLatencyMs: null,
      listeners: new Set(),
    };
  }
  return window[METRICS_KEY];
}

function notifyListeners() {
  const store = getStore();
  if (!store) return;
  store.listeners.forEach((fn) => {
    try { fn(); } catch (e) { /* swallow */ }
  });
}

/**
 * Subscribe to diagnostics updates. Returns an unsubscribe function.
 * @param {Function} callback
 * @returns {Function} unsubscribe
 */
export function subscribeDiagnostics(callback) {
  const store = getStore();
  if (!store) return () => {};
  store.listeners.add(callback);
  return () => store.listeners.delete(callback);
}

/**
 * Get the current snapshot of all diagnostics metrics.
 */
export function getDiagnosticsSnapshot() {
  const store = getStore();
  if (!store) {
    return {
      handshakeHistory: [],
      recalcHistory: [],
      corsFallbackHistory: [],
      convergenceLog: [],
      watchdogRecoveryLog: [],
      stressTestActive: false,
      stochasticResizeActive: false,
      calibrationLatencyMs: null,
      stats: { count: 0, meanMs: 0, minMs: 0, maxMs: 0, jitterMs: 0, p95Ms: 0 },
    };
  }
  return {
    handshakeHistory: [...store.handshakeHistory],
    recalcHistory: [...store.recalcHistory],
    corsFallbackHistory: [...store.corsFallbackHistory],
    convergenceLog: [...store.convergenceLog],
    watchdogRecoveryLog: [...store.watchdogRecoveryLog],
    stressTestActive: store.stressTestActive,
    stochasticResizeActive: store.stochasticResizeActive,
    calibrationLatencyMs: store.calibrationLatencyMs,
    stats: calculateStats(store.handshakeHistory),
  };
}

// ─── Logging Helpers ─────────────────────────────────────────────────────────

export function logHandshakeMetrics(tOnEnd, tResumed, context = {}) {
  const store = getStore();
  if (!store) return;

  const latencyMs = tResumed - tOnEnd;
  const entry = {
    latencyMs: parseFloat(latencyMs.toFixed(4)),
    timestamp: Date.now(),
    branch: context.branch || "unknown",
    adId: context.adId || "unknown",
    cpuLoad: store.stressTestActive ? "HIGH (Stress Test)" : "Normal",
  };

  store.handshakeHistory.push(entry);
  if (store.handshakeHistory.length > MAX_HISTORY) store.handshakeHistory.shift();

  console.log(
    `%c[Diagnostics] Handshake Latency Recorded: ${entry.latencyMs.toFixed(4)}ms (${entry.branch === "B" ? "Extended" : "Standard"})`,
    "color: #00e676; font-weight: bold;"
  );

  notifyListeners();
}

export function logAnchorPrecision(durationMs) {
  const store = getStore();
  if (!store) return;
  store.recalcHistory.push({
    durationMs: parseFloat(durationMs.toFixed(4)),
    timestamp: Date.now(),
  });
  if (store.recalcHistory.length > MAX_HISTORY) store.recalcHistory.shift();
  notifyListeners();
}

export function logCORSFallback(durationMs) {
  const store = getStore();
  if (!store) return;
  store.corsFallbackHistory.push({
    latencyMs: parseFloat(durationMs.toFixed(4)),
    timestamp: Date.now(),
  });
  if (store.corsFallbackHistory.length > MAX_HISTORY) store.corsFallbackHistory.shift();
  notifyListeners();
}

/**
 * Record a Handshake Watchdog recovery — i.e. SpeechSynthesisUtterance.onend
 * was dropped by the browser and the engine force-released the playback lock.
 *
 * @param {string} adId - The AD whose handshake timed out
 * @param {number} waitedMs - How long the watchdog waited before recovering
 * @param {string} branch - "A" (Standard) or "B" (Extended)
 */
export function logWatchdogRecovery(adId, waitedMs, branch = "B") {
  const store = getStore();
  if (!store) return;
  store.watchdogRecoveryLog.push({
    adId,
    waitedMs: parseFloat(waitedMs.toFixed(1)),
    branch,
    timestamp: Date.now(),
  });
  if (store.watchdogRecoveryLog.length > MAX_HISTORY) store.watchdogRecoveryLog.shift();

  console.warn(
    `%c[Diagnostics] Watchdog Recovery Logged: onend dropped for AD (${adId}) after ${waitedMs.toFixed(0)}ms (Branch ${branch}).`,
    "color: #ff9800; font-weight: bold;"
  );

  notifyListeners();
}

export function logConvergence(offsetMs) {
  const store = getStore();
  if (!store) return;
  
  const formattedMs = parseFloat(offsetMs.toFixed(2));
  store.calibrationLatencyMs = formattedMs;
  
  store.convergenceLog.push({
    offsetMs: formattedMs,
    timestamp: Date.now(),
  });
  
  // Keep last 10
  if (store.convergenceLog.length > 10) {
    store.convergenceLog.shift();
  }
  
  notifyListeners();
}

// ─── Statistical Analysis ────────────────────────────────────────────────────

/**
 * Calculate descriptive statistics over the handshake history.
 * Returns: count, mean, min, max, jitter (std dev), and P95.
 *
 * @param {Array} history - Array of { latencyMs }
 * @returns {Object}
 */
export function calculateStats(history) {
  if (!history || history.length === 0) {
    return { count: 0, meanMs: 0, minMs: 0, maxMs: 0, jitterMs: 0, p95Ms: 0 };
  }

  const vals = history.map((h) => h.latencyMs);
  const count = vals.length;
  const sum = vals.reduce((a, b) => a + b, 0);
  const meanMs = sum / count;
  const minMs = Math.min(...vals);
  const maxMs = Math.max(...vals);

  // Standard Deviation (Jitter)
  const squaredDiffs = vals.map((v) => Math.pow(v - meanMs, 2));
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / count;
  const jitterMs = Math.sqrt(variance);

  // P95 — 95th percentile
  const sorted = [...vals].sort((a, b) => a - b);
  const p95Index = Math.ceil(count * 0.95) - 1;
  const p95Ms = sorted[Math.min(p95Index, count - 1)];

  // Jitter warning
  if (jitterMs > 50) {
    console.warn(
      `%c[Diagnostics] ⚠ SYNCHRONIZATION RISK: Jitter (σ) = ${jitterMs.toFixed(2)}ms exceeds 50ms threshold. ` +
      `Consider reducing background CPU load or throttling AD frequency.`,
      "color: #ff9800; font-weight: bold;"
    );
  }

  return {
    count,
    meanMs: parseFloat(meanMs.toFixed(2)),
    minMs: parseFloat(minMs.toFixed(4)),
    maxMs: parseFloat(maxMs.toFixed(4)),
    jitterMs: parseFloat(jitterMs.toFixed(2)),
    p95Ms: parseFloat(p95Ms.toFixed(4)),
  };
}

// ─── CPU Stress Test ─────────────────────────────────────────────────────────

/**
 * Simulate high CPU load by running a blocking computation on a Web Worker.
 * Falls back to main-thread blocking if Workers are unavailable.
 *
 * @param {number} durationMs - How long to stress the CPU (default 5000ms)
 * @param {number} targetLoad - Duty cycle 0–1 controlling main-thread burst ratio (default 0.9)
 * @returns {Promise<void>}
 */
export function simulateHighLoad(durationMs = 5000, targetLoad = 0.9) {
  const store = getStore();
  if (!store) return Promise.resolve();

  const clampedLoad = Math.max(0, Math.min(1, targetLoad));
  store.stressTestActive = true;
  notifyListeners();

  console.warn(
    `%c[Diagnostics] STRESS TEST STARTING: Simulating ${(clampedLoad * 100).toFixed(0)}% CPU load for ${durationMs}ms...`,
    "color: #ff5252; font-weight: bold; font-size: 14px;"
  );

  // Main-thread burst duration (ms) and idle gap derived from targetLoad
  const burstMs = Math.max(1, Math.round(20 * clampedLoad));
  const gapMs = Math.max(1, Math.round(20 * (1 - clampedLoad)));

  return new Promise((resolve) => {
    const cleanup = () => {
      store.stressTestActive = false;
      notifyListeners();
      console.log(
        `%c[Diagnostics] STRESS TEST COMPLETE after ${durationMs}ms (${(clampedLoad * 100).toFixed(0)}% load).`,
        "color: #00e676; font-weight: bold; font-size: 14px;"
      );
      resolve();
    };

    // Use a Worker to avoid freezing the UI entirely
    if (typeof Worker !== "undefined") {
      const blob = new Blob([
        `self.onmessage = function(e) {
          const start = Date.now();
          while (Date.now() - start < e.data) {
            Math.sqrt(Math.random() * 100000);
          }
          self.postMessage("done");
        };`
      ], { type: "application/javascript" });
      const url = URL.createObjectURL(blob);
      const worker = new Worker(url);

      // Graduated main-thread contention loop
      const mainStart = Date.now();
      const mainInterval = setInterval(() => {
        const now = Date.now();
        if (now - mainStart >= durationMs) {
          clearInterval(mainInterval);
          return;
        }
        const burst = Date.now();
        while (Date.now() - burst < burstMs) {
          Math.sqrt(Math.random() * 100000);
        }
      }, burstMs + gapMs);

      worker.onerror = (err) => {
        console.error(`[Diagnostics] Stress test worker error: ${err.message}`);
        clearInterval(mainInterval);
        worker.terminate();
        URL.revokeObjectURL(url);
        cleanup();
      };

      worker.onmessage = () => {
        clearInterval(mainInterval);
        worker.terminate();
        URL.revokeObjectURL(url);
        cleanup();
      };
      worker.postMessage(durationMs);
    } else {
      // Fallback: main-thread blocking
      const start = Date.now();
      while (Date.now() - start < durationMs) {
        Math.sqrt(Math.random() * 100000);
      }
      cleanup();
    }
  });
}

export function resetDiagnostics() {
  const store = getStore();
  if (!store) return;
  store.handshakeHistory = [];
  store.recalcHistory = [];
  store.corsFallbackHistory = [];
  store.convergenceLog = [];
  store.watchdogRecoveryLog = [];
  store.calibrationLatencyMs = null;
  store.stressTestActive = false;
  store.stochasticResizeActive = false;
  notifyListeners();
  console.log("[Diagnostics] All metrics cleared.");
}

export function triggerStochasticResize() {
  const store = getStore();
  if (!store) return;
  store.stochasticResizeActive = !store.stochasticResizeActive;
  notifyListeners();
  console.log(`[Diagnostics] Stochastic Resize chaos test ${store.stochasticResizeActive ? "ENABLED" : "DISABLED"}`);
}

export function exportDiagnosticsJSON() {
  const snapshot = getDiagnosticsSnapshot();
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const dlAnchorElem = document.createElement('a');
  dlAnchorElem.setAttribute("href", url);
  dlAnchorElem.setAttribute("download", `equiviewer-nsf-telemetry-${Date.now()}.json`);
  dlAnchorElem.click();
  URL.revokeObjectURL(url);
}
