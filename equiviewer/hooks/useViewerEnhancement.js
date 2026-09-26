/**
 * Copyright (c) 2026 Daniel Westfall. All rights reserved.
 * EquiViewer Engine v1.0 — Patent Pending.
 * No part of this software may be used, modified, or distributed
 * without explicit written permission from the author.
 *
 * Viewer Enhancement — hooks/useViewerEnhancement.js
 */
import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_FILTER_ID,
  VIDEO_FILTERS,
  filterElementId,
  getFilterPreset,
} from "../lib/videoFilters";

/**
 * A whole-frame contrast boost the *viewer* controls, not the author.
 *
 * The per-cue hotspot answers "where should I look", which only the author
 * knows. This answers "how much help do my eyes need", which only the viewer
 * knows — and which is a property of their vision, not of the video. An author
 * guessing it per cue would get it wrong for most of their audience and would
 * have to guess again on every cue; a viewer sets it once and it applies to
 * everything they watch.
 *
 * That is why it persists across sessions and is deliberately independent of
 * whether a description is playing.
 *
 * Applied through a CSS custom property consumed by `.youtube-container` in
 * globals.css, so it reaches the player without restructuring it, and composes
 * with a cue's own lens: the frame is enhanced globally, and the hotspot region
 * is enhanced further on top.
 */
const STORAGE_KEY = "equiviewer_viewer_enhancement";
const CSS_VAR = "--ev-viewer-filter";

export default function useViewerEnhancement() {
  const [enabled, setEnabled] = useState(false);
  const [strength, setStrength] = useState(40);
  const [presetId, setPresetId] = useState(DEFAULT_FILTER_ID);
  const [hydrated, setHydrated] = useState(false);

  // Read once on mount. Not during render: localStorage does not exist on the
  // server and reading it there would desynchronise hydration.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (typeof saved.enabled === "boolean") setEnabled(saved.enabled);
        if (Number.isFinite(saved.strength)) {
          setStrength(Math.min(100, Math.max(0, saved.strength)));
        }
        if (VIDEO_FILTERS.some((f) => f.id === saved.presetId)) {
          setPresetId(saved.presetId);
        }
      }
    } catch {
      // localStorage unavailable (incognito / privacy mode). The control still
      // works for this session, it just will not be remembered.
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || typeof document === "undefined") return;

    // The SVG reference is the real implementation; both engines render it.
    // The CSS approximation is what the region lens has to use, and is kept
    // here as the fallback if the definition has not mounted yet.
    const filter =
      enabled && presetId !== "none" ? `url(#${filterElementId(presetId)})` : "none";
    document.documentElement.style.setProperty(CSS_VAR, filter);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ enabled, strength, presetId }));
    } catch {
      // See above.
    }
  }, [enabled, strength, presetId, hydrated]);

  // Leaving the variable set after unmount would keep filtering a player that
  // no longer belongs to this hook.
  useEffect(
    () => () => {
      if (typeof document !== "undefined") {
        document.documentElement.style.removeProperty(CSS_VAR);
      }
    },
    [],
  );

  const reset = useCallback(() => {
    setEnabled(false);
    setStrength(40);
    setPresetId(DEFAULT_FILTER_ID);
  }, []);

  return {
    enabled,
    setEnabled,
    strength,
    setStrength,
    presetId,
    setPresetId,
    preset: getFilterPreset(presetId),
    presets: VIDEO_FILTERS.filter((f) => f.id !== "none"),
    reset,
    hydrated,
  };
}
