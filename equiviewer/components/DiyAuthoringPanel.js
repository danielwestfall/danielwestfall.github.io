import React, { useState } from "react";
import {
  Box,
  Typography,
  TextField,
  Button,
  Slider,
  Paper,
} from "@mui/material";
import KeyboardVoiceIcon from "@mui/icons-material/KeyboardVoice";
import VoiceSettingsDialog from "./VoiceSettingsDialog";

/**
 * DIY authoring form: start/end time, optional context text, speech settings.
 */
const DiyAuthoringPanel = ({
  newStepStart,
  onSetNewStepStart,
  newStepEnd,
  onSetNewStepEnd,
  newStepAd,
  onSetNewStepAd,
  speechRate,
  onSetSpeechRate,
  speechPitch,
  onSetSpeechPitch,
  onCaptureTime,
  onAddDiyStep,
  videoMetadata,
}) => {
  const [voiceSettingsOpen, setVoiceSettingsOpen] = useState(false);

  return (
    <Paper sx={{ p: 2.5 }}>
      <Typography variant="h6" gutterBottom sx={{ color: "text.primary" }}>
        Add DIY Step
      </Typography>
      <Typography
        variant="body2"
        color="textSecondary"
        sx={{ mb: 2, color: "text.secondary" }}
      >
        Define a section of the video to loop during hands-free DIY playback.
      </Typography>

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1,
          mb: 1.5,
        }}
      >
        <TextField
          label="Start Time (s)"
          type="number"
          step="0.1"
          value={newStepStart}
          onChange={(e) => onSetNewStepStart(parseFloat(e.target.value))}
          sx={{ flex: 1, minWidth: "100px" }}
        />
        <Button
          variant="outlined"
          size="small"
          onClick={() => onCaptureTime(onSetNewStepStart)}
        >
          Current
        </Button>
      </Box>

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
          label="End Time (s)"
          type="number"
          step="0.1"
          value={newStepEnd}
          onChange={(e) => onSetNewStepEnd(parseFloat(e.target.value))}
          sx={{ flex: 1, minWidth: "100px" }}
        />
        <Button
          variant="outlined"
          size="small"
          onClick={() => onCaptureTime(onSetNewStepEnd)}
        >
          Current
        </Button>
      </Box>

      <TextField
        label="Optional Step Description/Context"
        multiline
        rows={2}
        variant="outlined"
        fullWidth
        value={newStepAd}
        onChange={(e) => onSetNewStepAd(e.target.value)}
        style={{ marginBottom: "15px" }}
      />

      <div
        style={{
          backgroundColor: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.08)",
          padding: "10px",
          borderRadius: "5px",
          marginBottom: "15px",
        }}
      >
        <Typography
          variant="caption"
          sx={{ color: "text.secondary", fontWeight: 500 }}
        >
          Speech Rate: {speechRate}
        </Typography>
        <Slider
          value={speechRate}
          min={0.5}
          max={2}
          step={0.1}
          onChange={(e, val) => {
            onSetSpeechRate(val);
            try { localStorage.setItem("speechRate", val); } catch { /* private browsing */ }
          }}
          aria-label="Speech Rate"
        />

        <Typography
          variant="caption"
          sx={{ color: "text.secondary", fontWeight: 500, display: "block", mt: 1 }}
        >
          Speech Pitch: {speechPitch}
        </Typography>
        <Slider
          value={speechPitch}
          min={0.5}
          max={2}
          step={0.1}
          onChange={(e, val) => {
            onSetSpeechPitch(val);
            try { localStorage.setItem("speechPitch", val); } catch { /* private browsing */ }
          }}
          aria-label="Speech Pitch"
        />
      </div>

      <Button
        variant="outlined"
        color="info"
        startIcon={<KeyboardVoiceIcon />}
        onClick={() => setVoiceSettingsOpen(true)}
        fullWidth
        style={{ marginBottom: "15px" }}
      >
        Customize Voice Commands
      </Button>

      <Button
        variant="contained"
        color="primary"
        onClick={onAddDiyStep}
        disabled={!videoMetadata}
        fullWidth
      >
        Save DIY Step
      </Button>

      <VoiceSettingsDialog 
        open={voiceSettingsOpen} 
        onClose={() => setVoiceSettingsOpen(false)} 
      />
    </Paper>
  );
};

export default React.memo(DiyAuthoringPanel);
