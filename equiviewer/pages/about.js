import { alpha } from "@mui/material/styles";
import React from "react";
import Head from "next/head";
import {
  Container,
  Typography,
  Box,
  Card,
  CardContent,
  Button,
  Divider,
  Grid,
  Chip,
} from "@mui/material";
import LanguageIcon from "@mui/icons-material/Language";
import GitHubIcon from "@mui/icons-material/GitHub";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import TwitterIcon from "@mui/icons-material/Twitter";
import RecordVoiceOverIcon from "@mui/icons-material/RecordVoiceOver";
import LoopIcon from "@mui/icons-material/Loop";
import GroupsIcon from "@mui/icons-material/Groups";
import AccessibilityNewIcon from "@mui/icons-material/AccessibilityNew";
import SiteHeader from "../components/SiteHeader";

const FEATURES = [
  {
    icon: <RecordVoiceOverIcon sx={{ fontSize: 28, color: "primary.main" }} />,
    title: "Audio Description Engine",
    body: "Author time-stamped audio descriptions synchronized to any YouTube video. Choose between real-time ducking or extended pause modes.",
  },
  {
    icon: <LoopIcon sx={{ fontSize: 28, color: "secondary.main" }} />,
    title: "DIY Step Looping",
    body: "Break complex how-to videos into loopable segments with voice-controlled navigation. Ideal for hands-free learning while cooking, woodworking, or crafting.",
  },
  {
    icon: <GroupsIcon sx={{ fontSize: 28, color: "info.main" }} />,
    title: "Yours to Keep",
    body: "This demo runs entirely in your browser. Tracks save automatically on this device, and you can download them as a file, import them elsewhere, or export SSML and DAPT for other tools.",
  },
  {
    icon: <AccessibilityNewIcon sx={{ fontSize: 28, color: "primary.main" }} />,
    title: "WCAG-Compliant Output",
    body: "Built from the ground up with WCAG 2.2 AA compliance. Every feature is keyboard navigable, screen-reader friendly, and respects reduced-motion preferences.",
  },
];

const AboutPage = ({ colorMode, onToggleColorMode }) => {
  return (
    <>
      <SiteHeader colorMode={colorMode} onToggleColorMode={onToggleColorMode} />

      <Container maxWidth="md" sx={{ mt: 7, mb: 10, flex: 1 }} id="main-content" component="main">
        <Head>
          <title>About - EquiViewer</title>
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
            label="Portfolio Demo"
            size="small"
            sx={{
              mb: 2,
              bgcolor: (t) => alpha(t.palette.primary.main, 0.14),
              color: "primary.main",
              fontWeight: 700,
              fontSize: "0.7rem",
              letterSpacing: "0.06em",
            }}
          />
          <Typography variant="overline" display="block" sx={{ letterSpacing: "0.14em", color: "text.secondary", mb: 0.5 }}>
            Mission
          </Typography>
          <Typography variant="h3" component="h1" fontWeight={800} gutterBottom sx={{ letterSpacing: "-0.02em" }}>
            About EquiViewer
          </Typography>
          <Typography variant="h6" component="p" color="text.secondary" sx={{ mb: 3, fontWeight: 400, lineHeight: 1.6 }}>
            Bridging the gap in media accessibility and interactive learning.
          </Typography>
          <Typography variant="body1" paragraph sx={{ maxWidth: 620 }}>
            EquiViewer empowers creators and users to inject custom audio contexts into existing
            YouTube videos — no video editing required. Whether you are generating WCAG-compliant
            Audio Descriptions for the visually impaired or breaking down complex DIY videos into
            loopable, voice-controllable segments, EquiViewer provides the tools in one unified
            interface.
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 620 }}>
            This is a proof-of-concept portfolio build. The full version adds accounts and a
            community library where people share and vote on tracks; this demo keeps everything
            on your device, with no server and no sign-in.
          </Typography>
        </Box>

        {/* Feature highlights */}
        <Typography variant="overline" display="block" sx={{ letterSpacing: "0.14em", color: "text.secondary", mb: 1 }}>
          What it does
        </Typography>
        <Typography variant="h5" fontWeight={700} gutterBottom sx={{ mb: 3 }}>
          Core Features
        </Typography>

        <Grid container spacing={2} sx={{ mb: 7 }}>
          {FEATURES.map(({ icon, title, body }) => (
            <Grid item xs={12} sm={6} key={title}>
              <Card
                elevation={0}
                sx={{
                  height: "100%",
                  border: "1px solid",
                  borderColor: "divider",
                  borderRadius: 2,
                  transition: "box-shadow 0.2s ease, transform 0.2s ease",
                  "&:hover": {
                    boxShadow: "0 8px 28px rgba(0,0,0,0.16)",
                    transform: "translateY(-2px)",
                  },
                }}
              >
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ mb: 1.5 }}>{icon}</Box>
                  <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                    {title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
                    {body}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        <Divider sx={{ mb: 5 }} />

        {/* Creator card */}
        <Typography variant="overline" display="block" sx={{ letterSpacing: "0.14em", color: "text.secondary", mb: 1 }}>
          The person behind it
        </Typography>
        <Typography variant="h5" fontWeight={700} gutterBottom sx={{ mb: 3 }}>
          About the Creator
        </Typography>

        <Card
          elevation={0}
          sx={{
            borderRadius: 2,
            border: "1px solid",
            borderColor: "divider",
            boxShadow: "0 14px 40px rgba(0,0,0,0.12)",
          }}
        >
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Typography variant="h5" component="h2" fontWeight={800} gutterBottom sx={{ letterSpacing: "-0.01em" }}>
              Daniel Westfall
            </Typography>
            <Typography
              variant="subtitle1"
              component="p"
              color="primary"
              gutterBottom
              sx={{ fontWeight: 700, letterSpacing: "0.01em" }}
            >
              Digital Accessibility Specialist (CPWA)
            </Typography>

            <Typography variant="body1" paragraph sx={{ mt: 2, maxWidth: 580 }}>
              Hi, I&apos;m Daniel. I am a Digital Accessibility Manager and CPWA certified
              professional specializing in WCAG compliance, accessibility auditing, and inclusive
              design. I have deep expertise in assistive technologies, accessible development, and
              accessibility training.
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 580 }}>
              My passion is building more inclusive and accessible experiences for everyone, across
              both the web and games. EquiViewer represents a step towards making visual media
              universally comprehensible.
            </Typography>

            <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", mt: 4 }}>
              <Button
                variant="contained"
                startIcon={<LanguageIcon />}
                href="https://codea11y.dev/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Digital Workshop
              </Button>
              <Button
                variant="outlined"
                startIcon={<LinkedInIcon />}
                href="https://www.linkedin.com/in/danielwestfall/"
                target="_blank"
                rel="noopener noreferrer"
              >
                LinkedIn
              </Button>
              <Button
                variant="outlined"
                startIcon={<GitHubIcon />}
                href="https://github.com/danielwestfall"
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub
              </Button>
              <Button
                variant="outlined"
                startIcon={<TwitterIcon />}
                href="https://twitter.com/Dan_Westfall82"
                target="_blank"
                rel="noopener noreferrer"
              >
                Twitter
              </Button>
            </Box>
          </CardContent>
        </Card>
      </Container>
    </>
  );
};

export default AboutPage;
