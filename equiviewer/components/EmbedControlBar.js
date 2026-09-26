import { withBase } from "../lib/demoData";
import { Box, Button, Switch, Typography } from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";

const MODE_TO_EDITOR = {
  ad_player: "ad_editor",
  diy_player: "diy_editor",
};

export default function EmbedControlBar({
  videoId,
  appMode,
  embedAdEnabled,
  setEmbedAdEnabled,
  showCC,
  setShowCC,
  synth,
  currentVideoAds,
}) {
  const editorMode = MODE_TO_EDITOR[appMode] || appMode;

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        px: 1.5,
        py: 0.5,
        bgcolor: "background.paper",
        color: "text.primary",
        borderTop: "1px solid",
        borderColor: "divider",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
        <Switch
          size="small"
          checked={embedAdEnabled}
          onChange={(e) => {
            setEmbedAdEnabled(e.target.checked);
            if (!e.target.checked && synth) synth.cancel();
          }}
          inputProps={{
            "aria-label": "Toggle Audio Description in embed",
          }}
          sx={{
            "& .MuiSwitch-switchBase.Mui-checked": {
              color: "primary.main",
            },
            "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
              backgroundColor: "primary.main",
            },
          }}
        />
        <Typography
          variant="caption"
          sx={{ fontWeight: 600, userSelect: "none" }}
        >
          Audio Description {embedAdEnabled ? "ON" : "OFF"}
          {embedAdEnabled &&
            currentVideoAds.length > 0 &&
            ` (${currentVideoAds.length})`}
        </Typography>
        <Box display="flex" alignItems="center" ml={2}>
          <Typography variant="caption" sx={{ mr: 1, color: "text.secondary" }}>
            CC
          </Typography>
          <Switch
            size="small"
            checked={showCC}
            onChange={(e) => setShowCC(e.target.checked)}
            inputProps={{ "aria-label": "Show description captions (CC)" }}
            sx={{
              "& .MuiSwitch-switchBase.Mui-checked": { color: "secondary.main" },
              "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
                backgroundColor: "secondary.main",
              },
            }}
          />
        </Box>
      </Box>
      <Button
        size="small"
        href={withBase(`/video?videoId=${videoId}&mode=${editorMode}`)}
        target="_blank"
        rel="noopener noreferrer"
        endIcon={<OpenInNewIcon sx={{ fontSize: 14 }} />}
        sx={{
          color: "secondary.main",
          textTransform: "none",
          fontSize: "0.75rem",
          minWidth: 0,
          px: 1,
          "&:hover": { color: "text.primary" },
        }}
      >
        Edit on EquiViewer
      </Button>
    </Box>
  );
}
