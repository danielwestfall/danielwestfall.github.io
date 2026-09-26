import { withBase } from "../lib/demoData";
import { alpha } from "@mui/material/styles";
import React from "react";
import Head from "next/head";
import {
  Container,
  Typography,
  Box,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Chip,
  Paper,
  Button,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import MicIcon from "@mui/icons-material/Mic";
import LoopIcon from "@mui/icons-material/Loop";
import RecordVoiceOverIcon from "@mui/icons-material/RecordVoiceOver";
import SearchIcon from "@mui/icons-material/Search";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import SiteHeader from "../components/SiteHeader";

const VOICE_COMMANDS = [
  { cmd: '"Play" / "Start"', desc: "Resume playback" },
  { cmd: '"Pause" / "Stop"', desc: "Pause playback" },
  { cmd: '"Next Step" / "Continue"', desc: "Break current DIY loop and jump to next step" },
];

const HelpPage = ({ colorMode, onToggleColorMode }) => {
  return (
    <>
      <SiteHeader colorMode={colorMode} onToggleColorMode={onToggleColorMode} />

      <Container maxWidth="md" sx={{ mt: 7, mb: 10, flex: 1 }} id="main-content" component="main">
        <Head>
          <title>Help & Guide - EquiViewer</title>
        </Head>

        {/* Hero */}
        <Box
          sx={{
            mb: 7,
            p: { xs: 3, sm: 5 },
            borderRadius: 2,
            border: "1px solid",
            borderColor: "divider",
            bgcolor: (t) => alpha(t.palette.primary.main, 0.06),
          }}
        >
          <Chip
            label="User Guide"
            size="small"
            sx={{
              mb: 2,
              bgcolor: (t) => alpha(t.palette.info.main, 0.08),
              color: "info.main",
              fontWeight: 700,
              fontSize: "0.7rem",
              letterSpacing: "0.06em",
            }}
          />
          <Typography variant="h3" component="h1" fontWeight={800} gutterBottom sx={{ letterSpacing: "-0.02em" }}>
            User Guide &amp; Help
          </Typography>
          <Typography variant="h6" component="p" color="text.secondary" sx={{ mb: 3, fontWeight: 400, lineHeight: 1.6 }}>
            EquiViewer provides distinct modes for authoring and viewing accessible video content.
          </Typography>
          <Button
            variant="contained"
            endIcon={<ArrowForwardIcon />}
            href={withBase("/video")}
            sx={{ borderRadius: "20px" }}
          >
            Open the App
          </Button>
        </Box>

        {/* Accordions */}
        <Accordion
          defaultExpanded
          elevation={0}
          sx={{ border: "1px solid", borderColor: "divider", borderRadius: "8px !important", mb: 1.5, "&:before": { display: "none" } }}
        >
          <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: 3, py: 1.5 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <RecordVoiceOverIcon sx={{ color: "primary.main", fontSize: 20 }} />
              <Typography variant="subtitle1" fontWeight={700}>
                Audio Description (AD) Editor
              </Typography>
            </Box>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 3, pb: 3 }}>
            <Typography variant="body1" paragraph>
              <strong>Author Descriptions:</strong> Pause the video at any timestamp and write a custom description for unseen visual events.
            </Typography>
            <Typography variant="body1" paragraph>
              <strong>Text-To-Speech:</strong> EquiViewer uses the Web Speech API to automatically read your descriptions at the right timestamps. Pick from any available system voice and adjust the reading rate per entry.
            </Typography>
            <Typography variant="body1">
              <strong>Standard vs. Extended AD:</strong> <em>Extended</em> pauses the video while the voice reads. <em>Standard</em> ducks the video audio and reads in real-time without ever stopping playback.
            </Typography>
          </AccordionDetails>
        </Accordion>

        <Accordion
          elevation={0}
          sx={{ border: "1px solid", borderColor: "divider", borderRadius: "8px !important", mb: 1.5, "&:before": { display: "none" } }}
        >
          <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: 3, py: 1.5 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <LoopIcon sx={{ color: "secondary.main", fontSize: 20 }} />
              <Typography variant="subtitle1" fontWeight={700}>
                DIY Mode Map
              </Typography>
            </Box>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 3, pb: 3 }}>
            <Typography variant="body1" paragraph>
              <strong>Segment Looping:</strong> Define named Steps (e.g., &quot;Step 1: 00:30 – 01:15&quot;). The video loops within that time range until you advance manually or by voice command.
            </Typography>
            <Typography variant="body1">
              <strong>Contextual Aids:</strong> Attach optional audio notes that play continuously during each loop — great for personal reminders or filling gaps left by the original creator.
            </Typography>
          </AccordionDetails>
        </Accordion>

        <Accordion
          elevation={0}
          sx={{ border: "1px solid", borderColor: "divider", borderRadius: "8px !important", mb: 1.5, "&:before": { display: "none" } }}
        >
          <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: 3, py: 1.5 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <MicIcon sx={{ color: "info.main", fontSize: 20 }} />
              <Typography variant="subtitle1" fontWeight={700}>
                Player Mode &amp; Voice Control
              </Typography>
            </Box>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 3, pb: 3 }}>
            <Typography variant="body1" paragraph>
              <strong>Immersive Viewing:</strong> A clean, full-width interface centered on the video. TTS AD blocks render as high-contrast CC overlays directly on the player.
            </Typography>
            <Typography variant="body1" paragraph>
              <strong>Hands-Free Voice Control:</strong> Built for users with hands occupied during a task. Enable your microphone and use the commands below:
            </Typography>

            {/* Voice command reference table */}
            <Paper
              elevation={0}
              sx={{
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 2,
                overflow: "hidden",
                mt: 1,
              }}
            >
              {VOICE_COMMANDS.map(({ cmd, desc }, i) => (
                <Box
                  key={cmd}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 2,
                    px: 2,
                    py: 1.25,
                    borderBottom: i < VOICE_COMMANDS.length - 1 ? "1px solid" : "none",
                    borderColor: "divider",
                  }}
                >
                  <Box
                    component="code"
                    sx={{
                      flex: "0 0 auto",
                      minWidth: 180,
                      fontFamily: "monospace",
                      fontSize: "0.82rem",
                      color: "secondary.main",
                      bgcolor: (t) => alpha(t.palette.secondary.main, 0.07),
                      borderRadius: 1,
                      px: 1,
                      py: 0.25,
                    }}
                  >
                    {cmd}
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    {desc}
                  </Typography>
                </Box>
              ))}
            </Paper>
          </AccordionDetails>
        </Accordion>

        <Accordion
          elevation={0}
          sx={{ border: "1px solid", borderColor: "divider", borderRadius: "8px !important", mb: 4, "&:before": { display: "none" } }}
        >
          <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: 3, py: 1.5 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <SearchIcon sx={{ color: "primary.main", fontSize: 20 }} />
              <Typography variant="subtitle1" fontWeight={700}>
                Loading Videos
              </Typography>
            </Box>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 3, pb: 3 }}>
            <Typography variant="body1" paragraph>
              Paste any YouTube URL or 11-character video ID into the Load Video field.
            </Typography>
            <Typography variant="body1" paragraph>
              If a publisher has disabled embedding, EquiViewer tells you so you can try another upload. (The full version also searches YouTube for alternatives; this demo has no server to search with.)
            </Typography>
            <Typography variant="body1">
              Instantly convert any YouTube link by replacing{" "}
              <Box component="code" sx={{ fontFamily: "monospace", fontSize: "0.85rem", color: "secondary.main" }}>
                www.youtube.com
              </Box>{" "}
              with{" "}
              <Box component="code" sx={{ fontFamily: "monospace", fontSize: "0.85rem", color: "secondary.main" }}>
                phasethru.vercel.app
              </Box>{" "}
              in your address bar.
            </Typography>
          </AccordionDetails>
        </Accordion>

        {/* CTA */}
        <Box
          sx={{
            textAlign: "center",
            p: 4,
            borderRadius: 2,
            border: "1px solid",
            borderColor: "divider",
            bgcolor: "background.paper",
          }}
        >
          <Typography variant="h6" fontWeight={700} gutterBottom>
            Ready to get started?
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Load any YouTube video and start building accessibility layers in minutes.
          </Typography>
          <Button variant="contained" size="large" href={withBase("/video")} endIcon={<ArrowForwardIcon />} sx={{ borderRadius: "24px", px: 4 }}>
            Open EquiViewer
          </Button>
        </Box>
      </Container>
    </>
  );
};

export default HelpPage;
