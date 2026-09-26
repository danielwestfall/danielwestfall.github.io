/**
 * Copyright (c) 2026 Daniel Westfall. All rights reserved.
 * EquiViewer Engine v1.0 — Patent Pending.
 *
 * DiagnosticsDashboard.js — Real-Time Handshake Benchmarking Panel
 *
 * Displays live performance metrics for the Asynchronous Handshake Protocol.
 * Designed to produce visual evidence for patent filings and NSF Phase I reports.
 */
import { alpha } from "@mui/material/styles";
import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Box,
  Paper,
  Typography,
  Button,
  Chip,
  Divider,
  LinearProgress,
  Collapse,
  IconButton,
  Tooltip,
} from "@mui/material";
import BugReportIcon from "@mui/icons-material/BugReport";
import SpeedIcon from "@mui/icons-material/Speed";
import DeleteSweepIcon from "@mui/icons-material/DeleteSweep";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";

import {
  subscribeDiagnostics,
  getDiagnosticsSnapshot,
  simulateHighLoad,
  resetDiagnostics,
  triggerStochasticResize,
  exportDiagnosticsJSON,
} from "../lib/diagnostics";
import SaveAltIcon from "@mui/icons-material/SaveAlt";
import ShuffleIcon from "@mui/icons-material/Shuffle";
import DiagnosticsEventLog from "./diagnostics/DiagnosticsEventLog";
import DiagnosticsSparkline from "./diagnostics/DiagnosticsSparkline";
import DiagnosticsStatCard from "./diagnostics/DiagnosticsStatCard";

// ─── Main Dashboard ──────────────────────────────────────────────────────────

export default function DiagnosticsDashboard() {
  const [snapshot, setSnapshot] = useState(() => getDiagnosticsSnapshot());
  const [open, setOpen] = useState(false);
  const [stressing, setStressing] = useState(false);
  const historyRef = useRef(null);

  // Subscribe to diagnostics store updates
  useEffect(() => {
    const unsub = subscribeDiagnostics(() => {
      setSnapshot(getDiagnosticsSnapshot());
    });
    return unsub;
  }, []);

  // Auto-scroll the history list
  useEffect(() => {
    if (historyRef.current) {
      historyRef.current.scrollTop = historyRef.current.scrollHeight;
    }
  }, [snapshot.handshakeHistory.length]);

  const handleStressTest = useCallback(async () => {
    setStressing(true);
    await simulateHighLoad(5000);
    setStressing(false);
  }, []);

  const handleReset = useCallback(() => {
    resetDiagnostics();
  }, []);

  const { stats, handshakeHistory, recalcHistory, corsFallbackHistory, convergenceLog, stochasticResizeActive } = snapshot;
  const latencyValues = handshakeHistory.map((h) => h.latencyMs);
  const last20 = latencyValues.slice(-20);

  // Compute New KPIs
  const recalcVals = recalcHistory.map(r => r.durationMs);
  const meanRecalc = recalcVals.length ? (recalcVals.reduce((a,b)=>a+b,0) / recalcVals.length).toFixed(4) : "—";
  
  const corsVals = corsFallbackHistory.map(c => c.latencyMs);
  const meanCors = corsVals.length ? (corsVals.reduce((a,b)=>a+b,0) / corsVals.length).toFixed(2) : "—";

  const latestConvergence = convergenceLog.length > 0 
      ? convergenceLog[convergenceLog.length - 1].offsetMs.toFixed(2) 
      : snapshot.calibrationLatencyMs !== null ? snapshot.calibrationLatencyMs : "—";

  // Determine overall health
  const syncStatus = stats.meanMs === 0 ? "neutral" : stats.meanMs < 150 ? "good" : "bad";
  const anchorStatus = recalcVals.length === 0 ? "neutral" : meanRecalc < 5 ? "good" : "bad";
  const corsStatus = corsVals.length === 0 ? "neutral" : meanCors < 500 ? "good" : "bad";
  const passing = stats.count > 0 && stats.meanMs < 150;

  return (
    <Paper
      elevation={3}
      sx={{
        bgcolor: "background.paper",
        color: "text.primary",
        borderRadius: 2,
        overflow: "hidden",
        border: "1px solid",
        borderColor: "divider",
        mt: 2,
      }}
    >
      {/* Header */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          px: 2,
          py: 1,
          bgcolor: "background.default",
          cursor: "pointer",
        }}
        onClick={() => setOpen((o) => !o)}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <BugReportIcon sx={{ color: "secondary.main", fontSize: 20 }} />
          <Typography variant="subtitle2" sx={{ fontWeight: 700, letterSpacing: "0.03em" }}>
            Diagnostics Dashboard
          </Typography>
          {stats.count > 0 && (
            <Chip
              size="small"
              icon={passing ? <CheckCircleIcon /> : <WarningAmberIcon />}
              label={passing ? "HEALTHY" : "REVIEW"}
              sx={{
                height: 20,
                fontSize: "0.6rem",
                fontWeight: 700,
                bgcolor: passing ? (t) => alpha(t.palette.secondary.main, 0.15) : (t) => alpha(t.palette.error.main, 0.15),
                color: passing ? "secondary.main" : "error.main",
                "& .MuiChip-icon": { color: "inherit", fontSize: 14 },
              }}
            />
          )}
          {snapshot.stressTestActive && (
            <Chip
              size="small"
              label="STRESS TEST ACTIVE"
              sx={{
                height: 20,
                fontSize: "0.6rem",
                fontWeight: 700,
                bgcolor: (t) => alpha(t.palette.error.main, 0.2),
                color: "error.main",
                animation: "pulse 1s infinite",
                "@keyframes pulse": { "50%": { opacity: 0.5 } },
              }}
            />
          )}
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Chip
            size="small"
            label={`${stats.count} samples`}
            sx={{ height: 18, fontSize: "0.6rem", bgcolor: "action.hover", color: "text.secondary" }}
          />
          <IconButton
            size="small"
            sx={{ color: "text.secondary" }}
            aria-label="Diagnostics Dashboard"
            aria-expanded={open}
          >
            {open ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
          </IconButton>
        </Box>
      </Box>

      <Collapse in={open}>
        <Box sx={{ p: 2 }}>
          {/* Stats Row */}
          <Box sx={{ display: "flex", justifyContent: "space-around", flexWrap: "wrap", gap: 1, mb: 2 }}>
            <DiagnosticsStatCard label="Sync Latency" value={stats.meanMs || "—"} unit="ms" status={syncStatus} />
            <DiagnosticsStatCard label="Anchor Precision" value={meanRecalc} unit="ms" status={anchorStatus} />
            <DiagnosticsStatCard label="CORS Fallback" value={meanCors} unit="ms" status={corsStatus} />
            <DiagnosticsStatCard label="Convergence" value={latestConvergence} unit="ms" status="neutral" />
          </Box>

          {/* Sparkline */}
          {last20.length >= 2 && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" sx={{ color: "text.secondary", fontSize: "0.6rem", mb: 0.5, display: "block" }}>
                LAST {last20.length} HANDSHAKE LATENCIES (target line = 150ms)
              </Typography>
              <Box sx={{ bgcolor: "background.default", border: "1px solid", borderColor: "divider", borderRadius: 1, p: 1, display: "inline-block" }}>
                <DiagnosticsSparkline values={last20} />
              </Box>
            </Box>
          )}

          <Divider sx={{ borderColor: "divider", mb: 2 }} />

          <DiagnosticsEventLog historyRef={historyRef} handshakeHistory={handshakeHistory} />

          {/* Controls */}
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <Tooltip title="Clear all collected metrics">
              <Button
                variant="outlined"
                size="small"
                startIcon={<DeleteSweepIcon />}
                onClick={handleReset}
                sx={{
                  borderColor: "divider",
                  color: "text.secondary",
                  fontSize: "0.7rem",
                  textTransform: "none",
                  "&:hover": { bgcolor: "rgba(255,255,255,0.05)" },
                }}
              >
                Reset Data
              </Button>
            </Tooltip>
            <Tooltip title="Run a 5-second CPU stress test to validate handshake reliability under load">
              <span>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<SpeedIcon />}
                  onClick={handleStressTest}
                  disabled={stressing}
                  sx={{
                    borderColor: "primary.main",
                    color: "primary.main",
                    fontSize: "0.7rem",
                    textTransform: "none",
                    "&:hover": { bgcolor: (t) => alpha(t.palette.primary.main, 0.12) },
                  }}
                >
                  {stressing ? "Stressing CPU..." : "CPU Strain (90%)"}
                </Button>
              </span>
            </Tooltip>
            <Tooltip title="Trigger bounding container resize loop to test anchor math precision">
              <Button
                variant={stochasticResizeActive ? "contained" : "outlined"}
                size="small"
                startIcon={<ShuffleIcon />}
                onClick={triggerStochasticResize}
                sx={{
                  borderColor: "secondary.main",
                  color: stochasticResizeActive ? "background.default" : "secondary.main",
                  bgcolor: stochasticResizeActive ? "secondary.main" : "transparent",
                  fontSize: "0.7rem",
                  textTransform: "none",
                  "&:hover": { bgcolor: (t) => alpha(t.palette.secondary.main, 0.1), color: "secondary.main" },
                }}
              >
                 Test Spatial Integrity
              </Button>
            </Tooltip>
            <Tooltip title="Download Session Report as JSON">
              <Button
                variant="outlined"
                size="small"
                startIcon={<SaveAltIcon />}
                onClick={exportDiagnosticsJSON}
                sx={{
                  borderColor: "info.main",
                  color: "info.main",
                  fontSize: "0.7rem",
                  textTransform: "none",
                  "&:hover": { bgcolor: (t) => alpha(t.palette.info.main, 0.12) },
                }}
              >
                Export Report
              </Button>
            </Tooltip>
            {stats.count > 0 && (
              <Chip
                size="small"
                label={
                  stats.jitterMs < 50
                    ? `σ ${stats.jitterMs}ms — Grant-Ready ✓`
                    : `σ ${stats.jitterMs}ms — High Jitter ⚠`
                }
                sx={{
                  height: 24,
                  fontSize: "0.65rem",
                  fontWeight: 600,
                  bgcolor: stats.jitterMs < 50 ? (t) => alpha(t.palette.secondary.main, 0.12) : (t) => alpha(t.palette.warning.main, 0.12),
                  color: stats.jitterMs < 50 ? "secondary.main" : "warning.main",
                  alignSelf: "center",
                }}
              />
            )}
          </Box>

          {stressing && (
            <LinearProgress
              sx={{
                mt: 1,
                "& .MuiLinearProgress-bar": { bgcolor: "primary.main" },
                bgcolor: (t) => alpha(t.palette.primary.main, 0.1),
              }}
            />
          )}
        </Box>
      </Collapse>
    </Paper>
  );
}
