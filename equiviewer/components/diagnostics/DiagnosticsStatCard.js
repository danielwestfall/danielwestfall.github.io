import React from "react";
import { Box, Typography } from "@mui/material";

export default function DiagnosticsStatCard({ label, value, unit, status }) {
  const colors = {
    good: "success.main",
    warn: "warning.main",
    bad: "error.main",
    neutral: "text.secondary",
  };
  const color = colors[status] || colors.neutral;

  return (
    <Box
      sx={{
        textAlign: "center",
        px: 1.5,
        py: 1,
        minWidth: 80,
        borderRadius: 1,
        bgcolor: "action.hover",
      }}
    >
      <Typography
        variant="caption"
        sx={{
          color: "text.secondary",
          fontSize: "0.65rem",
          textTransform: "uppercase",
          letterSpacing: "0.05em",
        }}
      >
        {label}
      </Typography>
      <Typography
        variant="h6"
        sx={{
          color,
          fontWeight: 700,
          fontFamily: "monospace",
          fontSize: "1.1rem",
          lineHeight: 1.2,
        }}
      >
        {value}
      </Typography>
      <Typography variant="caption" sx={{ color: "text.secondary", fontSize: "0.6rem" }}>
        {unit}
      </Typography>
    </Box>
  );
}