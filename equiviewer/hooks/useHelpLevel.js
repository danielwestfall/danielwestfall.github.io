import { useState, useEffect, useCallback } from "react";
import { logAnalyticsEvent } from "../lib/analyticsBatcher";

/**
 * Adaptive Learning Scaffolding Hook
 * Manages the user's preferred detail level ("beginner" vs "expert")
 * and persists it locally.
 */
export default function useHelpLevel() {
  const [helpLevel, setHelpLevel] = useState("beginner");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("equipHelpLevel");
      if (saved === "expert" || saved === "beginner") {
        setHelpLevel(saved);
      }
    } catch (e) {
      console.warn("Failed to load helpLevel", e);
    }
  }, []);

  const updateHelpLevel = useCallback((level) => {
    setHelpLevel(level);
    console.log(`[Patent 3.2] Bimodal Metadata Scaffolding: Help layer switched to '${level}'. AD rate multiplier will ${level === 'expert' ? 'apply 1.5x acceleration' : 'use base rate'}.`);
    try {
      localStorage.setItem("equipHelpLevel", level);
      logAnalyticsEvent("global", "layer_toggle", "help_layer_switch", level);
    } catch (e) {
      console.warn("Failed to save helpLevel", e);
    }
  }, []);

  return { helpLevel, setHelpLevel: updateHelpLevel };
}
