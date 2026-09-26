import React from "react";
import { Grid } from "@mui/material";
import AdAuthoringPanel from "./AdAuthoringPanel";
import DiyAuthoringPanel from "./DiyAuthoringPanel";

import { useEditorState } from "../contexts/EditorContext";

/**
 * The right column of the video page: AD or DIY authoring panel,
 * conditionally rendered based on appMode.
 */
export default function AuthoringColumn({
  appMode,
  selectedVoice,
  speechRate,
  speechPitch,
  voices,
  synth,
  mounted,
  videoMetadata,
  handleCaptureTime,
  handleAddAd,
  testSpeech,
  setSpeechRate,
  setSpeechPitch,
  handleAddDiyStep,
}) {
  const {
    newAdTime, setNewAdTime,
    newAdMode, setNewAdMode,
    newAdVideoRate, setNewAdVideoRate,
    newAdVideoVolume, setNewAdVideoVolume,
    newAdText, setNewAdText,
    newAdVoice, setNewAdVoice,
    newAdRate, setNewAdRate,
    newAdPitch, setNewAdPitch,
    newAdHotspot, setNewAdHotspot,
    newStepStart, setNewStepStart,
    newStepEnd, setNewStepEnd,
    newStepAd, setNewStepAd,
  } = useEditorState();
  if (appMode.includes("player")) return null;

  return (
    <Grid item xs={12} md={5}>
      {appMode === "ad_editor" && (
        <AdAuthoringPanel
          newAdTime={newAdTime}
          onSetNewAdTime={setNewAdTime}
          newAdMode={newAdMode}
          onSetNewAdMode={setNewAdMode}
          newAdVideoRate={newAdVideoRate}
          onSetNewAdVideoRate={setNewAdVideoRate}
          newAdVideoVolume={newAdVideoVolume}
          onSetNewAdVideoVolume={setNewAdVideoVolume}
          newAdText={newAdText}
          onSetNewAdText={setNewAdText}
          newAdVoice={newAdVoice}
          onSetNewAdVoice={setNewAdVoice}
          newAdRate={newAdRate}
          onSetNewAdRate={setNewAdRate}
          newAdPitch={newAdPitch}
          onSetNewAdPitch={setNewAdPitch}
          newAdHotspot={newAdHotspot}
          onSetNewAdHotspot={setNewAdHotspot}
          selectedVoice={selectedVoice}
          speechRate={speechRate}
          speechPitch={speechPitch}
          voices={voices}
          synth={synth}
          mounted={mounted}
          onCaptureTime={handleCaptureTime}
          onAddAd={handleAddAd}
          onTestSpeech={testSpeech}
          videoMetadata={videoMetadata}
        />
      )}

      {appMode === "diy_editor" && (
        <DiyAuthoringPanel
          newStepStart={newStepStart}
          onSetNewStepStart={setNewStepStart}
          newStepEnd={newStepEnd}
          onSetNewStepEnd={setNewStepEnd}
          newStepAd={newStepAd}
          onSetNewStepAd={setNewStepAd}
          speechRate={speechRate}
          onSetSpeechRate={setSpeechRate}
          speechPitch={speechPitch}
          onSetSpeechPitch={setSpeechPitch}
          onCaptureTime={handleCaptureTime}
          onAddDiyStep={handleAddDiyStep}
          videoMetadata={videoMetadata}
        />
      )}
    </Grid>
  );
}
