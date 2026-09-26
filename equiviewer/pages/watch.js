import React, { useState, useEffect, useRef } from "react";
import Head from "next/head";
import Wordmark from "../components/Wordmark";
import { useRouter } from "next/router";
import {
  Button,
  Typography,
  Grid,
  Box,
  Snackbar,
  CircularProgress,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import useTTS from "../hooks/useTTS";
import usePlaybackEngine from "../hooks/usePlaybackEngine";
import useVoiceRecognition from "../hooks/useVoiceRecognition";
import useHelpLevel from "../hooks/useHelpLevel";
import useDeepLinkSync from "../hooks/useDeepLinkSync";
import useWatchDataLoader from "../hooks/useWatchDataLoader";
import WatchVideoPane from "../components/WatchVideoPane";
import WatchSidebar from "../components/WatchSidebar";

const DEFAULT_VIDEO_ID = "AVx0oamyxLQ";

const WatchPlayer = () => {
  const router = useRouter();
  const [videoId, setVideoId] = useState("");
  const [videoError, setVideoError] = useState("");

  useEffect(() => {
    setVideoError("");
    if (router.isReady) {
      const raw = router.query.v;
      if (raw && /^[a-zA-Z0-9_-]{11}$/.test(raw)) {
        setVideoId(raw);
      } else if (!videoId) {
        setVideoId(DEFAULT_VIDEO_ID);
      }
    }
  }, [router.isReady, router.query.v, videoId]);

  // Video State
  const [videoMetadata, setVideoMetadata] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Data State
  const [ads, setAds] = useState([]);
  const [diySteps, setDiySteps] = useState([]);

  // Application Mode
  const [appMode, setAppMode] = useState("ad_player");
  const [toastMessage, setToastMessage] = useState("");
  const [showCC, setShowCC] = useState(true);

  // External APIs
  const { helpLevel, setHelpLevel } = useHelpLevel();
  const { voices, selectedVoice, speechRate, speechPitch, calculatedCPS, synth } = useTTS();
  const [player, setPlayer] = useState(null);
  const [scheduledSeek, setScheduledSeek] = useState(null);

  const diyStepsRef = useRef(diySteps);

  // Patent Claim: Deep-Linked State Hydration
  useDeepLinkSync({
    setHelpLevel,
    setAppMode,
    setScheduledSeek,
    validAppModes: ["ad_player", "diy_player"],
  });

  useEffect(() => {
    if (player && scheduledSeek !== null && typeof player.seekTo === 'function') {
      try {
        player.seekTo(scheduledSeek);
        player.pauseVideo();
        setScheduledSeek(null);
      } catch (e) { }
    }
  }, [player, scheduledSeek]);
  useEffect(() => {
    diyStepsRef.current = diySteps;
  }, [diySteps]);

  const manualLoopBreakRef = useRef(null);

  const { activeCaption, onStateChange, activeAdRef, runLatencyCalibration } = usePlaybackEngine({
    player,
    synth,
    ads,
    voices,
    selectedVoice,
    speechRate,
    speechPitch,
    calculatedCPS,
    videoId,
    appMode,
    diySteps,
    isEmbedded: false,
    embedAdEnabled: false,
    helpLevel,
  });

  const { isListening } = useVoiceRecognition({
    appMode,
    player,
    videoId,
    diyStepsRef,
    manualLoopBreakRef,
    setToastMessage,
  });

  useWatchDataLoader({
    videoId,
    setIsLoading,
    setVideoMetadata,
    setAds,
    setDiySteps,
  });

  const onError = (event) => {
    // 100: Video not found/private, 101/150: Embed disabled by owner
    if (event.data === 100 || event.data === 150 || event.data === 101) {
      setVideoError(
        "This video is private or the owner disabled embedding. Please search for an alternative.",
      );
    }
  };

  const onReady = (event) => {
    setPlayer(event.target);
    // Patent Claim 1.2 — Trigger latency calibration on player ready
    runLatencyCalibration(event.target);
  };

  const handleSearchAlternatives = () => {
    router.push("/video");
  };

  if (!router.isReady || !videoId) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
        }}
      >
        <Typography variant="h6">Loading Video ID...</Typography>
      </div>
    );
  }

  return (
    <div id="main-content" role="main" aria-label="EquiViewer Watch Mode" style={{ padding: "20px", maxWidth: "1200px", margin: "0 auto" }}>
      <Head>
        <title>
          {videoMetadata?.title
            ? `${videoMetadata.title} - EquiViewer`
            : "EquiViewer"}
        </title>
      </Head>

      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 3,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <Wordmark fontSize={{ xs: "1.35rem", sm: "1.75rem" }} />
          <Typography
            variant="caption"
            sx={{
              fontStyle: "italic",
              fontSize: "0.7rem",
              letterSpacing: "0.03em",
              color: "text.secondary",
              border: "1px solid",
              borderColor: "divider",
              borderRadius: "12px",
              px: 1,
              py: 0.25,
            }}
          >
            EquiViewer Engine v1.0 | Patent Pending
          </Typography>
        </Box>
        <Button
          variant="contained"
          color="secondary"
          startIcon={<EditIcon />}
          onClick={() => router.push(`/video?videoId=${videoId}`)}
        >
          Edit / Contribute
        </Button>
      </Box>

      {isLoading ? (
        <Box display="flex" justifyContent="center" m={10}>
          <CircularProgress />
        </Box>
      ) : (
        <Grid container spacing={4}>
          <WatchVideoPane
            videoId={videoId}
            videoError={videoError}
            videoMetadata={videoMetadata}
            onReady={onReady}
            onError={onError}
            onStateChange={onStateChange}
            onSearchAlternatives={handleSearchAlternatives}
            helpLevel={helpLevel}
            ads={ads}
            activeAdRef={activeAdRef}
            activeCaption={activeCaption}
            showCC={showCC}
            player={player}
          />

          <WatchSidebar
            appMode={appMode}
            setAppMode={setAppMode}
            ads={ads}
            diySteps={diySteps}
            showCC={showCC}
            setShowCC={setShowCC}
            helpLevel={helpLevel}
            setHelpLevel={setHelpLevel}
            player={player}
            isListening={isListening}
          />
        </Grid>
      )}

      <Snackbar
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        open={!!toastMessage}
        autoHideDuration={4000}
        onClose={() => setToastMessage("")}
        message={toastMessage}
      />
    </div>
  );
};

export default WatchPlayer;
