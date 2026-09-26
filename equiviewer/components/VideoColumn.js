import React from "react";
import YouTube from "react-youtube";
import {
  Button,
  Typography,
  Grid,
  Box,
  Switch,
  FormControlLabel,
} from "@mui/material";
import { formatTime, estimateDuration } from "../lib/utils";
import VisualRemediationLayer from "./VisualRemediationLayer";
import ViewerEnhancementControl from "./ViewerEnhancementControl";
import EmbedControlBar from "./EmbedControlBar";
import SampleTracks from "./SampleTracks";
import ChronologicalTranscript from "./ChronologicalTranscript";
import VideoMetadataBar from "./VideoMetadataBar";
import { useEditorState } from "../contexts/EditorContext";

/**
 * The left column of the video page: YouTube player, captions, CC toggle,
 * community browser, transcript, export buttons, and metadata bar.
 */
export default function VideoColumn({
  videoId,
  isEmbedded,
  appMode,
  onReady,
  onError,
  onStateChange,
  activeAdRef,
  ads,
  activeCaption,
  showCC,
  setShowCC,
  isListening,
  embedAdEnabled,
  setEmbedAdEnabled,
  synth,
  currentVideoAds,
  player,
  currentTime,
  diySteps,
  videoMetadata,
  hasUnsavedChanges,
  adSets,
  setSelectedSetId,
  setAds,
  setToastMessage,
  selectedSetId,
  fetchSamples,
  handleExportSSML,
  handleExportDAPT,
  handleFileUpload,
  handleDownloadBackup,
}) {
  const { newAdHotspot } = useEditorState();
  const isEditingHotspot = appMode === "ad_editor" && newAdHotspot?.enabled;
  const playbackHotspot = ads.find((a) => a.id === activeAdRef?.current)?.hotspot;
  const activeAdData = isEditingHotspot ? newAdHotspot : playbackHotspot;

  return (
    <Grid
      item
      xs={12}
      md={appMode.includes("player") ? 12 : 7}
      style={isEmbedded ? { height: "100%", padding: 0 } : {}}
    >
      <div
        style={{
          position: "relative",
          paddingTop: isEmbedded
            ? "0"
            : appMode.includes("player")
              ? "45%"
              : "56.25%",
          height: isEmbedded ? "100%" : "auto",
          width: "100%",
          flexGrow: 1,
          backgroundColor: "#000",
          marginBottom: isEmbedded ? "0" : "15px",
        }}
      >
        <YouTube
          key={videoId}
          videoId={videoId}
          onReady={onReady}
          onError={onError}
          onStateChange={onStateChange}
          opts={{ playerVars: { controls: 1, playsinline: 1 } }}
          className="youtube-container"
        />

        {/* Visual Remediation Spotlighting Mask */}
        <VisualRemediationLayer
          activeAdData={activeAdData}
          player={player}
        />

        {/* Caption overlay with a11y */}
        {appMode.includes("player") && activeCaption && showCC && (
          <div
            style={{
              position: "absolute",
              bottom: "10%",
              width: "100%",
              textAlign: "center",
              pointerEvents: "none",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "5px",
              zIndex: 10,
            }}
          >
            <span
              role="status"
              aria-live="polite"
              style={{
                backgroundColor: "rgba(0,0,0,0.75)",
                color: "#ffffff",
                border: "1px solid rgba(255, 61, 0, 0.55)",
                boxShadow: "0 0 0 1px rgba(255, 61, 0, 0.15)",
                padding: "4px 8px",
                borderRadius: "4px",
                fontSize: "1.2rem",
                fontWeight: "bold",
              }}
            >
              [AD]: {activeCaption}
            </span>
          </div>
        )}
      </div>

      {/* Viewer's own contrast control. Not shown in embeds, where the host
          page owns the chrome and there is no room for it. */}
      {!isEmbedded && <ViewerEnhancementControl compact />}

      {/* Player mode voice control status */}
      {appMode === "diy_player" && !isEmbedded && (
        <div
          style={{
            textAlign: "center",
            marginTop: "10px",
            minHeight: "40px",
          }}
        >
          <Typography
            variant="caption"
            aria-live="polite"
            style={{
              color: isListening ? "#ffffff" : "rgba(255, 255, 255, 0.7)",
              fontWeight: "bold",
            }}
          >
            {isListening
              ? "🎙️ Voice Control Active (Try your custom commands!)"
              : "🎙️ Voice Control requires Chrome or Edge. Not available in this browser."}
          </Typography>
        </div>
      )}

      {/* Standalone Player CC Toggle */}
      {appMode.includes("player") && !isEmbedded && (
        <Box sx={{ display: "flex", justifyContent: "center", mt: 1 }}>
          <FormControlLabel
            control={
              <Switch
                checked={showCC}
                onChange={(e) => setShowCC(e.target.checked)}
                size="small"
                color="primary"
              />
            }
            label={<Typography variant="caption">Show Closed Captions (CC)</Typography>}
          />
        </Box>
      )}

      {/* Embed control bar */}
      {isEmbedded && appMode.includes("player") && (
        <EmbedControlBar
          videoId={videoId}
          appMode={appMode}
          embedAdEnabled={embedAdEnabled}
          setEmbedAdEnabled={setEmbedAdEnabled}
          showCC={showCC}
          setShowCC={setShowCC}
          synth={synth}
          currentVideoAds={currentVideoAds}
        />
      )}

      {/* Bundled sample tracks for this video */}
      {!isEmbedded && (
        <SampleTracks
          adSets={adSets}
          selectedSetId={selectedSetId}
          onLoadSet={(set) => {
            setSelectedSetId(set.id);
            setAds((prev) => [
              ...prev.filter((ad) => ad.videoId !== videoId),
              ...set.ads,
            ].sort((a, b) => a.time - b.time));
            setToastMessage(`Loaded sample track: ${set.name}`);
          }}
        />
      )}

      {/* Navigable Transcript (TBMA) */}
      {!isEmbedded && (ads.length > 0 || diySteps.length > 0) && (
        <ChronologicalTranscript
          ads={ads.filter((ad) => !ad.videoId || ad.videoId === videoId)}
          diySteps={diySteps.filter((s) => s.videoId === videoId)}
          player={player}
          currentTime={currentTime}
        />
      )}

      {/* Cross-Platform Export */}
      {!isEmbedded && !appMode.includes("player") && ads.length > 0 && (
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 1 }}>
          <Button
            size="small"
            variant="outlined"
            onClick={handleExportSSML}
            sx={{ textTransform: "none" }}
          >
            Export SSML
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={handleExportDAPT}
            sx={{ textTransform: "none" }}
          >
            Export DAPT (JSON-LD)
          </Button>
        </Box>
      )}

      {/* Video metadata + save/import tools */}
      {!appMode.includes("player") && (
        <VideoMetadataBar
          videoMetadata={videoMetadata}
          hasUnsavedChanges={hasUnsavedChanges}
          onFileUpload={handleFileUpload}
          onDownloadBackup={handleDownloadBackup}
        />
      )}
    </Grid>
  );
}
