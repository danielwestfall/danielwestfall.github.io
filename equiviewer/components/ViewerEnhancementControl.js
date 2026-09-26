/**
 * Copyright (c) 2026 Daniel Westfall. All rights reserved.
 * EquiViewer Engine v1.0 — Patent Pending.
 * No part of this software may be used, modified, or distributed
 * without explicit written permission from the author.
 *
 * Viewer Enhancement Control — components/ViewerEnhancementControl.js
 */
import React from "react";
import {
  Box,
  Typography,
  Switch,
  FormControlLabel,
  Slider,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import useViewerEnhancement from "../hooks/useViewerEnhancement";
import VideoFilterDefs from "./VideoFilterDefs";

/**
 * The viewer's own contrast control, sitting with the player rather than in the
 * authoring panel, because it belongs to the person watching.
 *
 * Deliberately plain and always visible rather than tucked into a settings
 * menu: someone who needs it needs it before they can comfortably read a
 * settings menu.
 */
export default function ViewerEnhancementControl({ compact = false }) {
  const {
    enabled,
    setEnabled,
    strength,
    setStrength,
    presetId,
    setPresetId,
    preset,
    presets,
    hydrated,
  } = useViewerEnhancement();

  // Rendering the stored state before it is read would flash the default and
  // then correct itself, which is exactly the sort of movement this audience
  // does not need.
  if (!hydrated) return null;

  return (
    <Box
      sx={{
        mb: compact ? 1 : 2,
        px: 1.5,
        py: 1,
        borderRadius: "6px",
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "rgba(151, 94, 194, 0.08)",
      }}
    >
      <FormControlLabel
        control={
          <Switch
            size="small"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            inputProps={{ "aria-describedby": "ev-viewer-enhance-help" }}
          />
        }
        label={
          <Typography variant="caption" sx={{ fontWeight: 700 }}>
            Adjust video for my vision
          </Typography>
        }
      />

      <Typography
        id="ev-viewer-enhance-help"
        variant="caption"
        sx={{ color: "text.secondary", display: "block", mb: enabled ? 1 : 0 }}
      >
        Adjusts the whole video to suit your eyes. Your setting, remembered on
        this device — it applies to every video, not just described moments.
      </Typography>

      {enabled && (
        <Box>
          <VideoFilterDefs presetId={presetId} strength={strength} />

          <ToggleButtonGroup
            size="small"
            exclusive
            value={presetId}
            onChange={(e, val) => val && setPresetId(val)}
            aria-label="Enhancement type"
            sx={{ mb: 1, flexWrap: "wrap" }}
          >
            {presets.map((f) => (
              <ToggleButton key={f.id} value={f.id} sx={{ fontSize: "0.62rem", py: 0.4 }}>
                {f.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>

          {/* What it does, and who it is for. The second half matters: an
              accessibility control that does not say who it helps invites
              people to pick by taste rather than by need. */}
          <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 1 }}>
            {preset?.blurb}
            {preset?.helps ? (
              <Box component="span" sx={{ display: "block", opacity: 0.85, mt: 0.25 }}>
                Helps with: {preset.helps}
              </Box>
            ) : null}
          </Typography>

          <Typography
            variant="caption"
            id="ev-viewer-enhance-strength"
            sx={{ color: "text.secondary", display: "block" }}
          >
            Strength ({strength}%)
          </Typography>
          <Slider
            value={strength}
            onChange={(e, val) => setStrength(val)}
            min={0}
            max={100}
            step={5}
            aria-labelledby="ev-viewer-enhance-strength"
            valueLabelDisplay="auto"
            sx={{ color: "info.main" }}
          />
        </Box>
      )}
    </Box>
  );
}
