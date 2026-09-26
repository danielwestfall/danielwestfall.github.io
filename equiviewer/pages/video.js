/**
 * Copyright (c) 2026 Daniel Westfall. All rights reserved.
 * EquiViewer Engine v1.0 — Patent Pending.
 * No part of this software may be used, modified, or distributed
 * without explicit written permission from the author.
 *
 * Main Orchestrator — video.js
 */
import React, { useState, useEffect, useRef } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { formatTime, estimateDuration } from "../lib/utils";
import useTTS from "../hooks/useTTS";
import usePlaybackEngine from "../hooks/usePlaybackEngine";
import useVoiceRecognition from "../hooks/useVoiceRecognition";
import useHelpLevel from "../hooks/useHelpLevel";
import useVideoActions from "../hooks/useVideoActions";
import useDeepLinkSync from "../hooks/useDeepLinkSync";
import useVideoPlayerCallbacks from "../hooks/useVideoPlayerCallbacks";
import useVideoDataLoader from "../hooks/useVideoDataLoader";
import { EditorProvider, useEditorState } from "../contexts/EditorContext";
import dynamic from "next/dynamic";
import {
  Alert,
  Button,
  Grid,
  Snackbar,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import VideoColumn from "../components/VideoColumn";
import AdTimeline from "../components/AdTimeline";
import DiyTimeline from "../components/DiyTimeline";
import VideoToolbar from "../components/VideoToolbar";
import { saveLocalTracks } from "../lib/demoData";

const AuthoringColumn = dynamic(() => import("../components/AuthoringColumn"), { ssr: false });
const DiagnosticsDashboard = dynamic(() => import("../components/DiagnosticsDashboard"), { ssr: false });

const DEFAULT_VIDEO_ID = "AVx0oamyxLQ";

const VideoPlayerInternal = () => {
  const router = useRouter();
  const [isEmbedded, setIsEmbedded] = useState(false);

  // ── Hooks ─────────────────────────────────────────────────────────
  const { helpLevel, setHelpLevel } = useHelpLevel();
  const {
    voices,
    selectedVoice,
    setSelectedVoice,
    speechRate,
    setSpeechRate,
    speechPitch,
    setSpeechPitch,
    calculatedCPS,
    synth,
    mounted,
    testSpeech,
    voiceStatus,
    markVoiceUnusable,
  } = useTTS();

  // ── Video Selection State ─────────────────────────────────────────
  const [videoId, setVideoId] = useState("");
  const [videoInput, setVideoInput] = useState("");
  const [videoMetadata, setVideoMetadata] = useState(null);
  const [scheduledSeek, setScheduledSeek] = useState(null);
  const [player, setPlayer] = useState(null);

  // ── App Mode ──────────────────────────────────────────────────────
  const [appMode, setAppMode] = useState("ad_editor");

  // Patent Claim: Deep-Linked State Hydration
  useDeepLinkSync({
    setHelpLevel,
    setAppMode,
    setScheduledSeek,
    setIsEmbedded,
  });

  useEffect(() => {
    if (player && scheduledSeek !== null && typeof player.seekTo === "function") {
      try {
        player.seekTo(scheduledSeek);
        player.pauseVideo();
        setScheduledSeek(null);
      } catch (e) {}
    }
  }, [player, scheduledSeek]);

  useEffect(() => {
    if (router.isReady) {
      if (
        router.query.videoId &&
        /^[a-zA-Z0-9_-]{11}$/.test(router.query.videoId)
      ) {
        setVideoId(router.query.videoId);
      } else if (!videoId) {
        setVideoId(DEFAULT_VIDEO_ID);
      }
    }
  }, [router.isReady, router.query.videoId, videoId]);

  // ── AD Data ───────────────────────────────────────────────────────
  const [ads, setAds] = useState([]);
  const [adSets, setAdSets] = useState([]);
  const [selectedSetId, setSelectedSetId] = useState(null);

  // ── Editor Context State ──────────────────────────────────────────
  const {
    diySteps, setDiySteps,
    hasUnsavedChanges, setHasUnsavedChanges,
    toastMessage, setToastMessage,
    newAdVoice, setNewAdVoice
  } = useEditorState();

  // ── Embed State ───────────────────────────────────────────────────
  const [embedAdEnabled, setEmbedAdEnabled] = useState(false);
  const [showCC, setShowCC] = useState(true);

  // ── Playback Engine ───────────────────────────────────────────────
  const {
    isPlaying,
    currentTime,
    activeCaption,
    playAd,
    onStateChange,
    playVideoWithAds,
    manualLoopBreakRef,
    diyStepsRef,
    activeAdRef,
    enginePhase,
    runLatencyCalibration,
  } = usePlaybackEngine({
    player,
    synth,
    ads,
    voices,
    selectedVoice,
    voiceStatus,
    speechRate,
    speechPitch,
    calculatedCPS,
    videoId,
    appMode,
    diySteps,
    isEmbedded,
    embedAdEnabled,
    helpLevel,
    onSpeechIssue: setToastMessage,
    onVoiceFailure: markVoiceUnusable,
  });

  // The authoring panel's voice select is the only voice control in the UI, but
  // cues that carry no voice of their own resolve through the engine's global
  // selectedVoice (ad.voice || selectedVoice). Unless the two move together,
  // choosing a voice changes Test TTS and nothing else, and playback keeps
  // using a default the author never picked — and, on Firefox/Windows, may not
  // be able to hear at all.
  useEffect(() => {
    if (newAdVoice && newAdVoice !== selectedVoice) setSelectedVoice(newAdVoice);
  }, [newAdVoice, selectedVoice, setSelectedVoice]);

  // ── Voice Recognition ─────────────────────────────────────────────
  const { isListening } = useVoiceRecognition({
    appMode,
    player,
    videoId,
    diyStepsRef,
    manualLoopBreakRef,
    setToastMessage,
  });

  // ── Embedded mode query param ─────────────────────────────────────
  useEffect(() => {
    if (!isEmbedded || !router.isReady) return;
    const VALID_EMBED_MODES = new Set(["ad_player", "diy_player", "ad_editor", "diy_editor"]);
    const target = VALID_EMBED_MODES.has(router.query.mode)
      ? router.query.mode
      : "ad_player";
    if (appMode !== target) setAppMode(target);
  }, [isEmbedded, router.isReady, router.query.mode, appMode]);

  // ── Data Loading ──────────────────────────────────────────────────
  const { fetchSamples } = useVideoDataLoader({
    videoId,
    setAds,
    setAdSets,
    setSelectedSetId,
    setDiySteps,
    setNewAdVoice,
  });

  // ── Auto-save to this browser ─────────────────────────────────────
  // The demo has no database: every change is written to localStorage a
  // moment after it happens. The first run is skipped because it fires
  // before the loader's saved data has reached state, and would overwrite
  // the visitor's work with an empty timeline.
  const autosaveReady = useRef(false);
  useEffect(() => {
    if (!autosaveReady.current) {
      autosaveReady.current = true;
      return undefined;
    }
    const timer = setTimeout(() => {
      if (saveLocalTracks(ads, diySteps)) setHasUnsavedChanges(false);
    }, 400);
    return () => clearTimeout(timer);
  }, [ads, diySteps, setHasUnsavedChanges]);

  // ── Unsaved changes warning ───────────────────────────────────────
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // ── Handlers (extracted to useVideoActions sub-hooks) ─────────────
  const {
    handleLoadVideo,
    handleCaptureTime,
    handleAddAd,
    handleDeleteAd,
    handleUpdateAd,
    handleAddDiyStep,
    handleDeleteDiyStep,
    handleCopyDeepLink,
    handleFileUpload,
    handleDownloadBackup,
    handleExportSSML,
    handleExportDAPT,
    pendingNavigation,
    confirmNavigation,
    cancelNavigation,
  } = useVideoActions({
    videoId,
    videoInput,
    setVideoId,
    setVideoInput,
    ads,
    setAds,
    diySteps,
    setDiySteps,
    player,
    videoMetadata,
    setVideoMetadata,
    setToastMessage,
    hasUnsavedChanges,
    setHasUnsavedChanges,
    voices,
    selectedVoice,
    speechRate,
    speechPitch,
    helpLevel,
    appMode,
  });

  // ── YouTube callbacks ─────────────────────────────────────────────
  const { onReady, onError } = useVideoPlayerCallbacks({
    setPlayer,
    setVideoMetadata,
    runLatencyCalibration,
    setToastMessage,
  });

  // ── Derived state ─────────────────────────────────────────────────
  const currentVideoAds = ads.filter((ad) => ad.videoId === videoId);

  // ── Render ────────────────────────────────────────────────────────
  return (
    <div
      id="main-content"
      role="main"
      style={{
        padding: isEmbedded ? "0px" : "16px",
        width: "100%",
        maxWidth: isEmbedded ? "100%" : "1200px",
        margin: "0 auto",
        boxSizing: "border-box",
        overflowX: "hidden",
        height: isEmbedded ? "100vh" : "auto",
        display: isEmbedded ? "flex" : "block",
        flexDirection: isEmbedded ? "column" : "unset",
      }}
    >
      <Head>
        <title>EquiViewer — Audio Description Player</title>
        <meta
          name="description"
          content="A proof-of-concept demo: author and play back audio descriptions for YouTube videos, with DIY looping and voice control. Everything stays in your browser."
        />
      </Head>

      {!isEmbedded && (
        <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
          This is a portfolio demo of EquiViewer. There are no accounts and no
          server: what you write is saved in this browser only. Use{" "}
          <strong>Download track</strong> to keep a copy or move it to another
          device.
        </Alert>
      )}

      {/* ── Header & Toolbar ────────────────────────────────────────── */}
      {!isEmbedded && (
        <VideoToolbar
          appMode={appMode}
          onChangeMode={setAppMode}
          videoInput={videoInput}
          onChangeVideoInput={setVideoInput}
          onLoadVideo={handleLoadVideo}
          onCopyDeepLink={handleCopyDeepLink}
        />
      )}

      <Grid
        container
        spacing={isEmbedded ? 0 : { xs: 2, md: 4 }}
        style={isEmbedded ? { height: "100%", margin: 0 } : {}}
      >
        {/* ── Video Column ─────────────────────────────────────────── */}
        <VideoColumn
          videoId={videoId}
          isEmbedded={isEmbedded}
          appMode={appMode}
          onReady={onReady}
          onError={onError}
          onStateChange={onStateChange}
          activeAdRef={activeAdRef}
          ads={ads}
          activeCaption={activeCaption}
          showCC={showCC}
          setShowCC={setShowCC}
          isListening={isListening}
          embedAdEnabled={embedAdEnabled}
          setEmbedAdEnabled={setEmbedAdEnabled}
          synth={synth}
          currentVideoAds={currentVideoAds}
          player={player}
          currentTime={currentTime}
          diySteps={diySteps}
          videoMetadata={videoMetadata}
          hasUnsavedChanges={hasUnsavedChanges}
          adSets={adSets}
          selectedSetId={selectedSetId}
          setSelectedSetId={setSelectedSetId}
          setAds={setAds}
          setToastMessage={setToastMessage}
          fetchSamples={fetchSamples}
          handleExportSSML={handleExportSSML}
          handleExportDAPT={handleExportDAPT}
          handleFileUpload={handleFileUpload}
          handleDownloadBackup={handleDownloadBackup}
        />

        {/* ── Authoring Column ─────────────────────────────────────── */}
        <AuthoringColumn
          appMode={appMode}
          selectedVoice={selectedVoice}
          speechRate={speechRate}
          speechPitch={speechPitch}
          voices={voices}
          synth={synth}
          mounted={mounted}
          videoMetadata={videoMetadata}
          handleCaptureTime={handleCaptureTime}
          handleAddAd={handleAddAd}
          testSpeech={testSpeech}
          setSpeechRate={setSpeechRate}
          setSpeechPitch={setSpeechPitch}
          handleAddDiyStep={handleAddDiyStep}
        />
      </Grid>

      {/* ── AD Timeline ──────────────────────────────────────────────── */}
      {appMode === "ad_editor" && (
        <AdTimeline
          currentVideoAds={currentVideoAds}
          hasUnsavedChanges={hasUnsavedChanges}
          onPlayVideoWithAds={playVideoWithAds}
          formatTime={formatTime}
          onPlayAd={playAd}
          onDeleteAd={handleDeleteAd}
          onUpdateAd={handleUpdateAd}
          voices={voices}
          estimateDuration={estimateDuration}
        />
      )}

      {/* ── DIY Timeline ─────────────────────────────────────────────── */}
      {appMode === "diy_editor" && (
        <DiyTimeline
          diySteps={diySteps}
          videoId={videoId}
          formatTime={formatTime}
          onDeleteDiyStep={handleDeleteDiyStep}
        />
      )}

      {/* ── Diagnostics Dashboard ────────────────────────────────────── */}
      {!isEmbedded && <DiagnosticsDashboard />}

      {/* ── Toast ────────────────────────────────────────────────────── */}
      <Snackbar
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        open={!!toastMessage}
        autoHideDuration={4000}
        onClose={() => setToastMessage("")}
        message={toastMessage}
      />

      {/* ── Dialogs ──────────────────────────────────────────────────── */}
      {/* ── Unsaved Changes Confirmation ─────────────────────────────── */}
      <Dialog
        open={!!pendingNavigation}
        onClose={cancelNavigation}
        aria-labelledby="unsaved-changes-title"
      >
        <DialogTitle id="unsaved-changes-title">Unsaved Changes</DialogTitle>
        <DialogContent>
          <DialogContentText>
            You have unsaved AD changes for this video. Loading a new video will
            retain them in memory, but they haven&apos;t been saved yet. Continue?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={cancelNavigation}>Cancel</Button>
          <Button onClick={confirmNavigation} variant="contained" color="primary" autoFocus>
            Continue
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
};

export default function VideoPlayer() {
  return (
    <EditorProvider>
      <VideoPlayerInternal />
    </EditorProvider>
  );
}
