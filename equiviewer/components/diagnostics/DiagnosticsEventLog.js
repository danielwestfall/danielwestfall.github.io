import React from "react";
import { Box, Typography } from "@mui/material";

export default function DiagnosticsEventLog({ historyRef, handshakeHistory }) {
  return (
    <>
      <Typography
        variant="caption"
        sx={{ color: "text.secondary", fontSize: "0.6rem", mb: 0.5, display: "block" }}
      >
        HANDSHAKE EVENT LOG (newest at bottom)
      </Typography>
      <Box
        ref={historyRef}
        sx={{
          maxHeight: 160,
          overflowY: "auto",
          bgcolor: "background.default",
          borderRadius: 1,
          border: "1px solid",
          borderColor: "divider",
          p: 1,
          fontFamily: "monospace",
          fontSize: "0.65rem",
          mb: 2,
          "&::-webkit-scrollbar": { width: 4 },
          "&::-webkit-scrollbar-thumb": { bgcolor: "rgba(255,255,255,0.22)", borderRadius: 2 },
        }}
      >
        {handshakeHistory.length === 0 ? (
          <Typography variant="caption" sx={{ color: "text.secondary", fontStyle: "italic" }}>
            No handshake events recorded yet. Play a video with Audio Descriptions to begin.
          </Typography>
        ) : (
          handshakeHistory.map((historyItem, index) => (
            <Box
              key={index}
              sx={{ display: "flex", gap: 1, py: 0.2, borderBottom: "1px solid", borderColor: "divider" }}
            >
              <span style={{ color: "rgba(255,255,255,0.6)" }}>#{index + 1}</span>
              <span
                style={{
                  color: historyItem.latencyMs > 150 ? "var(--md-sys-color-error)" : "var(--md-sys-color-secondary)",
                  minWidth: 70,
                }}
              >
                {historyItem.latencyMs.toFixed(2)}ms
              </span>
              <span style={{ color: "rgba(255,255,255,0.72)" }}>
                {historyItem.branch === "B" ? "Extended" : "Standard"}
              </span>
              <span style={{ color: "rgba(255,255,255,0.56)" }}>AD:{historyItem.adId}</span>
              <span
                style={{
                  color: historyItem.cpuLoad === "Normal" ? "rgba(255,255,255,0.6)" : "#ff9800",
                }}
              >
                [{historyItem.cpuLoad}]
              </span>
            </Box>
          ))
        )}
      </Box>
    </>
  );
}