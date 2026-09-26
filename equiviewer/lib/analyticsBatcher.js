/**
 * Client-Side Analytics Tracker (portfolio demo build)
 *
 * The full EquiViewer batches friction-point events and uploads them. The
 * demo has no server and collects nothing, so events are only logged to the
 * console for anyone inspecting the engine.
 */

export const logAnalyticsEvent = (videoId, segmentId, eventType, layer = null) => {
  if (typeof window === "undefined") return;
  console.log(
    `[Patent 3.4] Friction-Point Analytics (demo, not uploaded): '${eventType}' segment=${segmentId}, layer=${layer}.`,
  );
};

export const flushAnalytics = async () => {};
