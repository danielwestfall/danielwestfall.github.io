import React from "react";
import YouTube from "react-youtube";
import { Button, Grid, Typography } from "@mui/material";
import VisualRemediationLayer from "./VisualRemediationLayer";
import ViewerEnhancementControl from "./ViewerEnhancementControl";

export default function WatchVideoPane({
  videoId,
  videoError,
  videoMetadata,
  onReady,
  onError,
  onStateChange,
  onSearchAlternatives,
  helpLevel,
  ads,
  activeAdRef,
  activeCaption,
  showCC,
  player,
}) {
  return (
    <Grid item xs={12} md={8}>
      <div
        style={{
          position: "relative",
          paddingTop: "56.25%",
          width: "100%",
          backgroundColor: "#000",
          marginBottom: "15px",
        }}
      >
        {videoError ? (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              padding: "20px",
              textAlign: "center",
            }}
          >
            <Typography variant="h6" color="error" gutterBottom>
              Video Unavailable
            </Typography>
            <Typography>{videoError}</Typography>
            <Button
              variant="outlined"
              color="primary"
              sx={{ mt: 3 }}
              onClick={onSearchAlternatives}
            >
              Choose Another Video
            </Button>
          </div>
        ) : (
          <YouTube
            key={videoId}
            videoId={videoId}
            onReady={onReady}
            onError={onError}
            onStateChange={onStateChange}
            opts={{ playerVars: { controls: 1, playsinline: 1 } }}
            className="youtube-container"
          />
        )}

        {helpLevel !== "expert" && (
          <VisualRemediationLayer
            activeAdData={ads.find((ad) => ad.id === activeAdRef?.current)?.hotspot}
            player={player}
          />
        )}

        {activeCaption && showCC && (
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

      <ViewerEnhancementControl compact />

      <Typography variant="h5" gutterBottom sx={{ color: "text.primary" }}>
        {videoMetadata?.title || "Unknown Video"}
      </Typography>
    </Grid>
  );
}