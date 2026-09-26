import React, { createContext, useContext, useState } from "react";

import { DEFAULT_HOTSPOT } from "../lib/visualRemediation";

const EditorContext = createContext(null);

export function EditorProvider({ children }) {
  // ── AD Authoring State ────────────────────────────────────────────
  const [newAdText, setNewAdText] = useState("");
  const [newAdTime, setNewAdTime] = useState(0);
  const [newAdMode, setNewAdMode] = useState("pause");
  const [newAdVideoRate, setNewAdVideoRate] = useState(1);
  const [newAdVideoVolume, setNewAdVideoVolume] = useState(50);
  const [newAdVoice, setNewAdVoice] = useState("");
  const [newAdRate, setNewAdRate] = useState(1);
  const [newAdPitch, setNewAdPitch] = useState(1);
  const [newAdHotspot, setNewAdHotspot] = useState({ ...DEFAULT_HOTSPOT });

  // ── DIY State ─────────────────────────────────────────────────────
  const [diySteps, setDiySteps] = useState([]);
  const [newStepStart, setNewStepStart] = useState(0);
  const [newStepEnd, setNewStepEnd] = useState(0);
  const [newStepAd, setNewStepAd] = useState("");

  // ── Save & UI State ───────────────────────────────────────────────
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  const value = {
    newAdText, setNewAdText,
    newAdTime, setNewAdTime,
    newAdMode, setNewAdMode,
    newAdVideoRate, setNewAdVideoRate,
    newAdVideoVolume, setNewAdVideoVolume,
    newAdVoice, setNewAdVoice,
    newAdRate, setNewAdRate,
    newAdPitch, setNewAdPitch,
    newAdHotspot, setNewAdHotspot,
    diySteps, setDiySteps,
    newStepStart, setNewStepStart,
    newStepEnd, setNewStepEnd,
    newStepAd, setNewStepAd,
    hasUnsavedChanges, setHasUnsavedChanges,
    toastMessage, setToastMessage,
  };

  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
}

export function useEditorState() {
  const context = useContext(EditorContext);
  if (!context) {
    throw new Error("useEditorState must be used within an EditorProvider");
  }
  return context;
}
