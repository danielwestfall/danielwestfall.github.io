import React from "react";
import {
  Box,
  Typography,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Paper,
  Slider,
  Switch,
  FormControlLabel,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import { estimateDuration } from "../lib/utils";
import { REMEDIATION_MODES, HOTSPOT_SHAPES } from "../lib/visualRemediation";

/**
 * AD authoring form: timestamp, action mode, description text, voice settings.
 */
const AdAuthoringPanel = ({
  newAdTime,
  onSetNewAdTime,
  newAdMode,
  onSetNewAdMode,
  newAdVideoRate,
  onSetNewAdVideoRate,
  newAdVideoVolume,
  onSetNewAdVideoVolume,
  newAdText,
  onSetNewAdText,
  newAdVoice,
  onSetNewAdVoice,
  newAdRate,
  onSetNewAdRate,
  newAdPitch,
  onSetNewAdPitch,
  newAdHotspot,
  onSetNewAdHotspot,
  selectedVoice,
  speechRate,
  speechPitch,
  voices,
  synth,
  mounted,
  onCaptureTime,
  onAddAd,
  onTestSpeech,
  videoMetadata,
}) => {
  return (
    <Paper sx={{ p: 2.5 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "15px",
        }}
      >
        <Typography variant="h6" gutterBottom sx={{ color: "text.primary" }}>
          Add Description
        </Typography>
      </div>

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1,
          mb: 2,
        }}
      >
        <TextField
          label="Timestamp (s)"
          type="number"
          step="0.1"
          value={newAdTime}
          onChange={(e) => onSetNewAdTime(parseFloat(e.target.value))}
          sx={{ width: "120px" }}
        />
        <Button
          variant="outlined"
          size="small"
          onClick={() => onCaptureTime(onSetNewAdTime)}
        >
          Capture Time
        </Button>
      </Box>

      <FormControl fullWidth sx={{ mb: 2 }}>
        <InputLabel id="action-mode-label">Action Mode</InputLabel>
        <Select
          labelId="action-mode-label"
          label="Action Mode"
          value={newAdMode}
          onChange={(e) => onSetNewAdMode(e.target.value)}
        >
          <MenuItem value="pause">Pause Video</MenuItem>
          <MenuItem value="duck">Duck Audio (50%)</MenuItem>
          <MenuItem value="fluid">Fluid AD (Variable Speed)</MenuItem>
        </Select>
      </FormControl>

      <div style={{ marginBottom: "15px", backgroundColor: "rgba(151, 94, 194, 0.12)", padding: "10px", borderRadius: "5px", border: "1px solid rgba(151, 94, 194, 0.28)" }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="subtitle2" sx={{ color: "info.main", fontWeight: 700 }}>
            Visual Remediation Spotlight
          </Typography>
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={newAdHotspot?.enabled || false}
                onChange={(e) => onSetNewAdHotspot({ ...newAdHotspot, enabled: e.target.checked })}
              />
            }
            label={<Typography variant="caption">Enable</Typography>}
          />
        </div>
        
        {newAdHotspot?.enabled && (
          <Box sx={{ mt: 1 }}>
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 0.5 }}>
              Treatment
            </Typography>
            <ToggleButtonGroup
              size="small"
              exclusive
              fullWidth
              value={newAdHotspot.mode || REMEDIATION_MODES.ENHANCE}
              onChange={(e, val) => val && onSetNewAdHotspot({ ...newAdHotspot, mode: val })}
              sx={{ mb: 1 }}
            >
              <ToggleButton value={REMEDIATION_MODES.ENHANCE} sx={{ fontSize: "0.65rem" }}>
                Enhance
              </ToggleButton>
              <ToggleButton value={REMEDIATION_MODES.SPOTLIGHT} sx={{ fontSize: "0.65rem" }}>
                Spotlight
              </ToggleButton>
              <ToggleButton value={REMEDIATION_MODES.OVERLAY} sx={{ fontSize: "0.65rem" }}>
                Image
              </ToggleButton>
            </ToggleButtonGroup>

            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 1 }}>
              {(newAdHotspot.mode || REMEDIATION_MODES.ENHANCE) === REMEDIATION_MODES.ENHANCE
                ? "Raises contrast inside the region. Use when the subject is hard to make out against its background."
                : (newAdHotspot.mode === REMEDIATION_MODES.SPOTLIGHT
                  ? "Dims everything outside the region. Directs attention, but takes light away — avoid when the subject is already low contrast."
                  : "Draws your own image over the region: an arrow, an outline, a plate behind unreadable text.")}
            </Typography>

            {(newAdHotspot.mode || REMEDIATION_MODES.ENHANCE) === REMEDIATION_MODES.ENHANCE && (
              <>
                <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>Enhancement Strength ({newAdHotspot.strength ?? 60}%)</Typography>
                <Slider
                  value={newAdHotspot.strength ?? 60}
                  onChange={(e, val) => onSetNewAdHotspot({ ...newAdHotspot, strength: val })}
                  min={0} max={100} step={5}
                  sx={{ color: "info.main" }}
                />
              </>
            )}

            {newAdHotspot.mode === REMEDIATION_MODES.OVERLAY && (
              <>
                <TextField
                  fullWidth
                  size="small"
                  label="Image URL (https or data:image)"
                  value={newAdHotspot.imageUrl || ""}
                  onChange={(e) => onSetNewAdHotspot({ ...newAdHotspot, imageUrl: e.target.value })}
                  sx={{ mb: 1 }}
                />
                <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>Image Opacity ({newAdHotspot.imageOpacity ?? 100}%)</Typography>
                <Slider
                  value={newAdHotspot.imageOpacity ?? 100}
                  onChange={(e, val) => onSetNewAdHotspot({ ...newAdHotspot, imageOpacity: val })}
                  min={10} max={100} step={5}
                  sx={{ color: "info.main" }}
                />
              </>
            )}

            <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>X Position ({newAdHotspot.x}%)</Typography>
            <Slider
              value={newAdHotspot.x}
              onChange={(e, val) => onSetNewAdHotspot({ ...newAdHotspot, x: val })}
              min={0} max={100} step={1}
              sx={{ color: "info.main" }}
            />
            
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>Y Position ({newAdHotspot.y}%)</Typography>
            <Slider
              value={newAdHotspot.y}
              onChange={(e, val) => onSetNewAdHotspot({ ...newAdHotspot, y: val })}
              min={0} max={100} step={1}
              sx={{ color: "info.main" }}
            />
            
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 1 }}>Shape</Typography>
            <ToggleButtonGroup
              size="small"
              exclusive
              fullWidth
              value={newAdHotspot.shape || HOTSPOT_SHAPES.ELLIPSE}
              onChange={(e, val) => val && onSetNewAdHotspot({ ...newAdHotspot, shape: val })}
              sx={{ mb: 1 }}
            >
              <ToggleButton value={HOTSPOT_SHAPES.ELLIPSE} sx={{ fontSize: "0.65rem" }}>Oval</ToggleButton>
              <ToggleButton value={HOTSPOT_SHAPES.ROUNDED} sx={{ fontSize: "0.65rem" }}>Rounded</ToggleButton>
              <ToggleButton value={HOTSPOT_SHAPES.RECT} sx={{ fontSize: "0.65rem" }}>Rectangle</ToggleButton>
            </ToggleButtonGroup>

            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={newAdHotspot.linkSize !== false}
                  onChange={(e) => {
                    const linked = e.target.checked;
                    onSetNewAdHotspot({
                      ...newAdHotspot,
                      linkSize: linked,
                      // Squaring up on link avoids a jump the author did not ask
                      // for: the region keeps the width it already had.
                      ...(linked ? { height: newAdHotspot.width } : {}),
                    });
                  }}
                />
              }
              label={<Typography variant="caption">Link width &amp; height</Typography>}
            />

            <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>
              {newAdHotspot.linkSize !== false ? `Size (${newAdHotspot.width}%)` : `Width (${newAdHotspot.width}%)`}
            </Typography>
            <Slider
              value={newAdHotspot.width}
              onChange={(e, val) => onSetNewAdHotspot({
                ...newAdHotspot,
                width: val,
                ...(newAdHotspot.linkSize !== false ? { height: val } : {}),
              })}
              min={2} max={100} step={1}
              sx={{ color: "info.main" }}
            />

            {newAdHotspot.linkSize === false && (
              <>
                <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>Height ({newAdHotspot.height}%)</Typography>
                <Slider
                  value={newAdHotspot.height}
                  onChange={(e, val) => onSetNewAdHotspot({ ...newAdHotspot, height: val })}
                  min={2} max={100} step={1}
                  sx={{ color: "info.main" }}
                />
              </>
            )}
          </Box>
        )}
      </div>

      {newAdMode === "fluid" && (
        <div style={{ marginBottom: "15px" }}>
          <Typography
            variant="caption"
            style={{
              color: "rgba(255,255,255,0.72)",
              fontWeight: 500,
              display: "block",
            }}
          >
            Video Playback Rate during AD: {newAdVideoRate}x
          </Typography>
          <Slider
            value={newAdVideoRate}
            min={0.25}
            max={2}
            step={0.05}
            onChange={(e, val) => onSetNewAdVideoRate(val)}
            valueLabelDisplay="auto"
            aria-label="Video Playback Rate during AD"
          />
          <Typography
            variant="caption"
            style={{
              color: "rgba(255,255,255,0.72)",
              fontWeight: 500,
              display: "block",
              marginTop: "10px",
            }}
          >
            Video Volume during AD: {newAdVideoVolume}%{" "}
            {newAdVideoVolume === 0 && "(Muted)"}
          </Typography>
          <Slider
            value={newAdVideoVolume}
            min={0}
            max={100}
            step={1}
            onChange={(e, val) => onSetNewAdVideoVolume(val)}
            valueLabelDisplay="auto"
            aria-label="Video Volume during AD"
          />
        </div>
      )}

      <TextField
        label="Description Text"
        multiline
        rows={3}
        variant="outlined"
        fullWidth
        value={newAdText}
        onChange={(e) => onSetNewAdText(e.target.value)}
        style={{ marginBottom: "5px" }}
      />
      <Typography
        variant="caption"
        sx={{ color: "text.secondary", display: "block", mb: 2 }}
      >
        Estimated Duration:{" "}
        {estimateDuration(newAdText, newAdRate || speechRate).toFixed(1)}s
      </Typography>

      <div style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
        <Button
          variant="contained"
          onClick={onAddAd}
          disabled={!newAdText || !videoMetadata}
          fullWidth
          sx={{
            color: "common.white",
            fontWeight: 700,
            bgcolor: "primary.main",
            '&:hover': {
              bgcolor: "primary.dark",
            },
            "&.Mui-disabled": {
              bgcolor: "action.disabledBackground",
              color: "action.disabled",
            },
          }}
        >
          Add AD to Timeline
        </Button>
      </div>

      {/* Per-AD TTS Controls */}
      <div
        style={{
          backgroundColor: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.08)",
          padding: "10px",
          borderRadius: "5px",
          marginBottom: "15px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "10px",
          }}
        >
          <Typography
            variant="subtitle2"
            sx={{ color: "text.primary", fontWeight: 700 }}
          >
            Description Voice Settings
          </Typography>
          <Button
            variant="outlined"
            color="secondary"
            size="small"
            onClick={() =>
              onTestSpeech(
                newAdText,
                newAdVoice || selectedVoice,
                newAdRate || speechRate,
                newAdPitch || speechPitch,
              )
            }
            disabled={!mounted || !synth}
            sx={{
              color: "secondary.main",
              borderColor: "secondary.main",
              fontWeight: 600,
              py: 0,
            }}
          >
            Test TTS
          </Button>
        </div>

        <FormControl fullWidth sx={{ mb: 2 }}>
          <InputLabel id="voice-select-label">Voice</InputLabel>
          <Select
            labelId="voice-select-label"
            label="Voice"
            value={newAdVoice || selectedVoice}
            onChange={(e) => {
              const val = e.target.value;
              onSetNewAdVoice(val);
            }}
          >
            {voices.map((voice, idx) => (
              <MenuItem key={idx} value={voice.name}>
                {voice.name} ({voice.lang})
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Typography
          variant="caption"
          sx={{ color: "text.secondary", fontWeight: 500 }}
        >
          Speech Rate: {newAdRate || speechRate}
        </Typography>
        <Slider
          value={newAdRate || speechRate}
          min={0.5}
          max={4}
          step={0.1}
          onChange={(e, val) => {
            onSetNewAdRate(val);
          }}
          aria-label="Speech Rate"
        />

        <Typography
          variant="caption"
          sx={{ color: "text.secondary", fontWeight: 500, display: "block", mt: 1 }}
        >
          Speech Pitch: {newAdPitch || speechPitch}
        </Typography>
        <Slider
          value={newAdPitch || speechPitch}
          min={0.5}
          max={2}
          step={0.1}
          onChange={(e, val) => {
            onSetNewAdPitch(val);
          }}
          aria-label="Speech Pitch"
        />
      </div>
    </Paper>
  );
};

export default React.memo(AdAuthoringPanel);
