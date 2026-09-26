import React from "react";
import { Box, Typography, Button, Paper } from "@mui/material";

/**
 * Sample tracks bundled with the demo for the current video. Loading one
 * replaces this video's cues on the timeline; the visitor's other videos
 * are untouched. (The full EquiViewer shows community-voted sets here.)
 */
const SampleTracks = ({ adSets, selectedSetId, onLoadSet }) => {
  if (!adSets || adSets.length === 0) return null;

  return (
    <Paper sx={{ p: 2, mb: 2, bgcolor: "background.paper" }}>
      <Typography variant="subtitle1" component="h2" sx={{ fontWeight: "bold", mb: 1 }}>
        Sample tracks ({adSets.length})
      </Typography>
      <Box
        component="ul"
        sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexDirection: "column", gap: 1 }}
      >
        {adSets.map((set) => {
          const active = selectedSetId === set.id;
          return (
            <Paper
              component="li"
              key={set.id}
              variant="outlined"
              sx={{
                p: 1.5,
                display: "flex",
                gap: 2,
                justifyContent: "space-between",
                alignItems: "center",
                borderColor: active ? "primary.main" : "divider",
              }}
            >
              <Box sx={{ flexGrow: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: "bold" }}>
                  {set.name}
                </Typography>
                <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>
                  {set.author ? `By ${set.author} • ` : ""}
                  {set.ads?.length || 0} descriptions
                </Typography>
                {set.description && (
                  <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>
                    {set.description}
                  </Typography>
                )}
              </Box>
              <Button
                size="small"
                variant={active ? "contained" : "outlined"}
                onClick={() => onLoadSet(set)}
                aria-pressed={active}
              >
                {active ? "Loaded" : "Load"}
                <Box component="span" sx={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  {" "}{set.name}
                </Box>
              </Button>
            </Paper>
          );
        })}
      </Box>
    </Paper>
  );
};

export default React.memo(SampleTracks);
