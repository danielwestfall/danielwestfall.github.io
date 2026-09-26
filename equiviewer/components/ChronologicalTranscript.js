import React, { useMemo, useRef, useEffect } from 'react';
import { Box, Typography, Paper, List, ListItem, ListItemButton, ListItemText, Chip } from "@mui/material";
import { formatTime } from "../lib/utils";

/**
 * Patent Claim 4.1 — Bidirectional Navigational Transcript (TBMA Interleaver)
 *
 * Automatically compiles all AD annotations and DIY Steps into a unified
 * chronological Interactive Movie Script. Acts as a bidirectional remote control:
 *
 *   Direction A (Transcript → Player): Clicking an entry calls player.seekTo(),
 *   forcing the playhead to that timestamp.
 *
 *   Direction B (Player → Transcript): The video's currentTime drives the
 *   "active" entry highlight and auto-scrolls the transcript list to stay in sync,
 *   so the script always follows the video — not just the other way around.
 */
export default function ChronologicalTranscript({ ads, diySteps, player, currentTime = 0 }) {
  const listRef = useRef(null);
  const activeItemRef = useRef(null);

  // Interleave and sort all AD + DIY entries chronologically
  const interleavedData = useMemo(() => {
    const arr = [];

    (ads || []).forEach(ad => {
      arr.push({
        type:    'AD',
        time:    ad.time,
        endTime: null,
        id:      ad.id,
        text:    ad.text,
        mode:    ad.mode,
        desc:    null,
      });
    });

    (diySteps || []).forEach(step => {
      arr.push({
        type:    'DIY',
        time:    step.startTime,
        endTime: step.endTime,
        id:      step.id,
        text:    step.name || step.text || "DIY step",
        desc:    step.description,
      });
    });

    return arr.sort((a, b) => a.time - b.time);
  }, [ads, diySteps]);

  // Patent Claim 4.1 — Direction B: Derive the active entry from currentTime
  const activeItemId = useMemo(() => {
    if (!interleavedData.length) return null;

    // Find the last entry whose timestamp is <= currentTime
    let active = null;
    for (const item of interleavedData) {
      if (item.time <= currentTime) {
        active = item;
      } else {
        break;
      }
    }

    return active?.id ?? null;
  }, [interleavedData, currentTime]);

  // Auto-scroll the active item into view as the playhead advances
  useEffect(() => {
    if (activeItemRef.current) {
      activeItemRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
      // This effect runs on every playhead tick; logging here floods the
      // console and adds main-thread work to the exact path we measure.
      if (typeof window !== "undefined" && window.__EV_DEBUG === true) {
        console.log(`[Patent 4.1] Bidirectional Transcript: active entry at ${currentTime.toFixed(1)}s.`);
      }
    }
  }, [activeItemId, currentTime]);

  // Patent Claim 4.1 — Direction A: Clicking a transcript entry seeks the player
  const handleSeek = (item) => {
    if (player && typeof player.seekTo === 'function') {
      player.seekTo(item.time);
      player.playVideo();
      console.log(`[Patent 4.1] Bidirectional Transcript: Transcript → Player sync. seekTo(${item.time}s) called. Playhead repositioned to "${item.text?.substring(0, 40)}".`);
    }
  };

  if (interleavedData.length === 0) return null;

  return (
    <Paper sx={{ mt: 3, p: 2, maxHeight: '400px', overflowY: 'auto' }} ref={listRef}>
      <Typography variant="h6" sx={{ color: "text.primary", mb: 2 }}>
        Navigable Transcript
      </Typography>
      <List dense>
        {interleavedData.map((item) => {
          const isActive = item.id === activeItemId;
          return (
            <ListItem
              key={`${item.type}-${item.id}`}
              disablePadding
              ref={isActive ? activeItemRef : null}
            >
              <ListItemButton
                onClick={() => handleSeek(item)}
                sx={{
                  borderRadius: 1,
                  transition: 'background-color 0.3s ease',
                  backgroundColor: isActive ? 'rgba(255, 61, 0, 0.12)' : 'transparent',
                  borderLeft: isActive ? '3px solid var(--md-sys-color-primary)' : '3px solid transparent',
                }}
              >
                <Chip
                  size="small"
                  label={item.type}
                  color={item.type === 'AD' ? 'primary' : 'success'}
                  sx={{ mr: 2, minWidth: '50px', fontWeight: isActive ? 'bold' : 'normal' }}
                />
                <ListItemText
                  primary={`[${formatTime(item.time)}] ${item.text}`}
                  secondary={item.desc ? item.desc : null}
                  primaryTypographyProps={{
                    fontWeight: isActive ? 700 : 400,
                    color: isActive ? 'var(--md-sys-color-primary)' : 'inherit',
                  }}
                />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
    </Paper>
  );
}
