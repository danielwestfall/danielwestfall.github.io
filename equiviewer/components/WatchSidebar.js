import React from "react";
import {
  Box,
  FormControlLabel,
  Grid,
  Paper,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import ChronologicalTranscript from "./ChronologicalTranscript";

export default function WatchSidebar({
  appMode,
  setAppMode,
  ads,
  diySteps,
  showCC,
  setShowCC,
  helpLevel,
  setHelpLevel,
  player,
  isListening,
}) {
  return (
    <Grid item xs={12} md={4}>
      <Paper style={{ padding: "20px" }}>
        <Typography variant="h6" gutterBottom>
          Accessibility Features
        </Typography>
        <Typography variant="body2" color="textSecondary" paragraph>
          Choose how to experience this video. Tracks come from this
          browser, or from the demo&apos;s sample track if you have none.
        </Typography>

        <Box display="flex" flexDirection="column" gap={2} mt={2}>
          <ToggleButtonGroup
            color="primary"
            value={appMode}
            exclusive
            fullWidth
            onChange={(event, newMode) => {
              if (newMode !== null) setAppMode(newMode);
            }}
            aria-label="Application Mode Selection"
          >
            <ToggleButton value="ad_player">AD Mode ({ads.length})</ToggleButton>
            <ToggleButton value="diy_player">
              DIY Mode ({diySteps.length} Steps)
            </ToggleButton>
          </ToggleButtonGroup>

          <Box display="flex" justifyContent="center">
            <FormControlLabel
              control={
                <Switch
                  checked={showCC}
                  onChange={(event) => setShowCC(event.target.checked)}
                  color="primary"
                />
              }
              label="Show Closed Captions (CC)"
            />
          </Box>

          {appMode === "diy_player" && (
            <Typography variant="body2" color="primary" mt={2} align="center">
              {isListening
                ? "Voice Control Active: Say \"Next Step\", \"Pause\", or \"Play\" to control the tutorial."
                : "DIY voice control requires a supported browser and microphone access."}
            </Typography>
          )}

          {appMode === "ad_player" && (
            <Typography variant="body2" color="textSecondary" mt={2} align="center">
              Voice control is disabled in AD Mode.
            </Typography>
          )}
        </Box>

        <Box mt={3}>
          <Typography variant="subtitle2" gutterBottom>
            Scaffolding Level
          </Typography>
          <ToggleButtonGroup
            color="secondary"
            value={helpLevel}
            exclusive
            fullWidth
            size="small"
            onChange={(event, value) => {
              if (value !== null) setHelpLevel(value);
            }}
          >
            <ToggleButton value="beginner">Beginner (Full UI)</ToggleButton>
            <ToggleButton value="expert">Expert (Faster, No Visual Masks)</ToggleButton>
          </ToggleButtonGroup>
        </Box>
      </Paper>

      <ChronologicalTranscript ads={ads} diySteps={diySteps} player={player} />
    </Grid>
  );
}