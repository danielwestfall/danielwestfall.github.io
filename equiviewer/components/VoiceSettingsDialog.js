import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
  TextField,
  Typography,
  Box,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  FormControlLabel,
  Switch,
} from "@mui/material";

export default function VoiceSettingsDialog({ open, onClose, setToastMessage }) {
  const [nextCmds, setNextCmds] = useState("next step, continue, skip");
  const [pauseCmds, setPauseCmds] = useState("pause, stop");
  const [playCmds, setPlayCmds] = useState("play, start");
  const [recogLang, setRecogLang] = useState("en-US");
  const [hapticEnabled, setHapticEnabled] = useState(false);

  useEffect(() => {
    if (open) {
      try {
        const saved = localStorage.getItem("customVoiceCommands");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.next) setNextCmds(parsed.next.join(", "));
          if (parsed.pause) setPauseCmds(parsed.pause.join(", "));
          if (parsed.play) setPlayCmds(parsed.play.join(", "));
          if (parsed.lang) setRecogLang(parsed.lang);
        }
        const haptic = localStorage.getItem("hapticEnabled");
        if (haptic) setHapticEnabled(haptic === "true");
      } catch (e) {
        // Safe fail
      }
    }
  }, [open]);

  const handleExport = () => {
    const customVoiceCommands = {
      next: nextCmds.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
      pause: pauseCmds.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
      play: playCmds.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
      lang: recogLang,
    };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(customVoiceCommands, null, 2));
    const downloadAnchorNode = document.createElement("a");
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "equiviewer_voice_commands.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = JSON.parse(evt.target.result);
        if (parsed.next) setNextCmds(parsed.next.join(", "));
        if (parsed.pause) setPauseCmds(parsed.pause.join(", "));
        if (parsed.play) setPlayCmds(parsed.play.join(", "));
        if (parsed.lang) setRecogLang(parsed.lang);
        if (setToastMessage) setToastMessage("Imported successfully. Click Save to apply.");
      } catch (err) {
        if (setToastMessage) setToastMessage("Failed to parse JSON file.");
      }
    };
    reader.readAsText(file);
    e.target.value = null; // allow re-selecting same file
  };

  const handleSave = () => {
    const customVoiceCommands = {
      next: nextCmds.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
      pause: pauseCmds.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
      play: playCmds.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
      lang: recogLang,
    };

    try {
      localStorage.setItem("customVoiceCommands", JSON.stringify(customVoiceCommands));
      localStorage.setItem("hapticEnabled", hapticEnabled.toString());
      window.dispatchEvent(new Event("voiceCommandsUpdated"));
      if (setToastMessage) {
        setToastMessage("Settings saved!");
      }
      onClose();
    } catch (e) {
      if (setToastMessage) setToastMessage("Failed to save (Storage restricted).");
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Customize Voice Commands</DialogTitle>
      <DialogContent>
        <DialogContentText mb={2}>
          Define the phrases you want to use for voice control during DIY playback. Separate multiple phrases with commas (e.g., <strong>&quot;next step, advance, go&quot;</strong>).
        </DialogContentText>
        <Box display="flex" flexDirection="column" gap={2}>
          <TextField
            label="Break Loop (Next Step)"
            variant="outlined"
            fullWidth
            value={nextCmds}
            onChange={(e) => setNextCmds(e.target.value)}
          />
          <TextField
            label="Pause Video"
            variant="outlined"
            fullWidth
            value={pauseCmds}
            onChange={(e) => setPauseCmds(e.target.value)}
          />
          <TextField
            label="Play Video"
            variant="outlined"
            fullWidth
            value={playCmds}
            onChange={(e) => setPlayCmds(e.target.value)}
          />
          <FormControl fullWidth variant="outlined">
            <InputLabel id="lang-select-label">Language (Dialect)</InputLabel>
            <Select
              labelId="lang-select-label"
              value={recogLang}
              onChange={(e) => setRecogLang(e.target.value)}
              label="Language (Dialect)"
            >
              <MenuItem value="en-US">English (US)</MenuItem>
              <MenuItem value="en-GB">English (UK)</MenuItem>
              <MenuItem value="es-ES">Spanish (Spain)</MenuItem>
              <MenuItem value="es-MX">Spanish (Mexico)</MenuItem>
              <MenuItem value="fr-FR">French (France)</MenuItem>
              <MenuItem value="de-DE">German (Germany)</MenuItem>
              <MenuItem value="it-IT">Italian (Italy)</MenuItem>
              <MenuItem value="ja-JP">Japanese (Japan)</MenuItem>
              <MenuItem value="ko-KR">Korean (South Korea)</MenuItem>
              <MenuItem value="zh-CN">Chinese (Simplified)</MenuItem>
            </Select>
          </FormControl>

          <FormControlLabel
            control={
              <Switch
                checked={hapticEnabled}
                onChange={(e) => setHapticEnabled(e.target.checked)}
                color="primary"
              />
            }
            label={
              <Typography variant="body1">
                Enable Haptic Feedback (Vibration cues)
              </Typography>
            }
          />
        </Box>
        <Typography variant="caption" color="textSecondary" display="block" mt={2}>
          * Requires Chromium browser (Chrome, Edge, Brave) to function.
        </Typography>
      </DialogContent>
      <DialogActions sx={{ justifyContent: "space-between" }}>
        <Box>
          <Button component="label" color="primary">
            Import Config
            <input type="file" accept=".json" hidden onChange={handleImport} />
          </Button>
          <Button onClick={handleExport} color="primary">
            Export Config
          </Button>
        </Box>
        <Box>
          <Button onClick={onClose} color="inherit">
            Cancel
          </Button>
          <Button onClick={handleSave} color="primary" variant="contained">
            Save Settings
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
}
