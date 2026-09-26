import React from "react";
import Wordmark from "./Wordmark";
import {
  Box,
  Typography,
  TextField,
  Button,
  ToggleButton,
  ToggleButtonGroup,
  Paper,
  Chip,
} from "@mui/material";
import LinkIcon from "@mui/icons-material/Link";

/**
 * Top toolbar: logo, mode selector, video URL input and deep-link button.
 */
const VideoToolbar = ({
  appMode,
  onChangeMode,
  videoInput,
  onChangeVideoInput,
  onLoadVideo,
  onCopyDeepLink,
}) => {
  return (
    <>
      {/* Header — logo + auth */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 2,
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <Wordmark fontSize={{ xs: "1.35rem", sm: "1.75rem" }} />
          <Typography
            variant="h5"
            component="h1"
            sx={{
              fontWeight: "bold",
              color: "text.primary",
              fontSize: { xs: "1.1rem", sm: "1.5rem" },
            }}
          >
            {appMode === "ad_editor"
              ? "AD Editor"
              : appMode === "diy_editor"
              ? "DIY Mode Map"
              : appMode === "ad_player"
              ? "AD Player"
              : "DIY Player"}
          </Typography>
          <Chip
            label="EquiViewer Engine v1.0 | Patent Pending"
            size="small"
            sx={{
              fontSize: "0.7rem",
              fontStyle: "italic",
              letterSpacing: "0.03em",
              bgcolor: "transparent",
              border: "1px solid",
              borderColor: "divider",
              color: "text.secondary",
            }}
          />
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <ToggleButtonGroup
            color="primary"
            value={appMode}
            exclusive
            onChange={(e, newMode) => {
              if (newMode !== null) onChangeMode(newMode);
            }}
            aria-label="Application Mode Selection"
            size="small"
            sx={{ bgcolor: "background.paper" }}
          >
            <ToggleButton value="ad_editor">AD Editor</ToggleButton>
            <ToggleButton value="diy_editor">DIY Mode Map</ToggleButton>
            <ToggleButton value="ad_player">AD Player</ToggleButton>
            <ToggleButton value="diy_player">DIY Player</ToggleButton>
          </ToggleButtonGroup>

        </Box>
      </Box>

      {/* Mode selector + video URL input */}
      <Paper
        style={{
          padding: "15px",
          marginBottom: "25px",
          display: "flex",
          flexDirection: "column",
          gap: "15px",
        }}
      >


        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            alignItems: { xs: "stretch", sm: "center" },
            gap: 1,
          }}
        >
          <Typography
            variant="h6"
            sx={{ color: "text.primary", whiteSpace: "nowrap", flexShrink: 0 }}
          >
            Load Video:
          </Typography>
          <TextField
            placeholder="Paste YouTube URL or Video ID..."
            variant="outlined"
            size="small"
            fullWidth
            value={videoInput}
            onChange={(e) => onChangeVideoInput(e.target.value)}
            inputProps={{ "aria-label": "Paste YouTube URL or Video ID" }}
          />
          <Box
            sx={{
              display: "flex",
              gap: 1,
              width: { xs: "100%", sm: "auto" },
            }}
          >
            <Button
              variant="contained"
              color="primary"
              onClick={onLoadVideo}
              sx={{ flex: { xs: 1, sm: "none" } }}
            >
              Load
            </Button>
            <Button
              variant="outlined"
              color="primary"
              startIcon={<LinkIcon />}
              onClick={onCopyDeepLink}
              sx={{ flex: { xs: 1, sm: "none" }, whiteSpace: "nowrap" }}
            >
              Deep-Link
            </Button>
          </Box>
        </Box>
      </Paper>
    </>
  );
};

export default React.memo(VideoToolbar);
