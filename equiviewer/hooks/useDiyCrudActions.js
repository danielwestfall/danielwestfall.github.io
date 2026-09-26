import { useCallback } from "react";
import { generateId } from "../lib/utils";
import { useEditorState } from "../contexts/EditorContext";

/**
 * Handles all DIY (Do-It-Yourself loop) step CRUD operations.
 */
export default function useDiyCrudActions({
  videoId,
  selectedVoice,
  speechRate,
  diySteps,
  setDiySteps,
}) {
  const {
    newStepStart,
    newStepEnd,
    newStepAd,
    newAdVoice,
    newAdRate,
    setHasUnsavedChanges,
    setToastMessage,
  } = useEditorState();
  // ── DIY CRUD ───────────────────────────────────────────────────────

  const handleAddDiyStep = useCallback(() => {
    if (newStepStart >= newStepEnd) {
      setToastMessage("End time must be greater than start time.");
      return;
    }

    const newStep = {
      id: generateId(),
      videoId: videoId,
      startTime: parseFloat(newStepStart),
      endTime: parseFloat(newStepEnd),
      text: newStepAd,
      voice: newAdVoice || selectedVoice,
      rate: newAdRate || speechRate,
    };

    const updatedSteps = [...diySteps, newStep].sort(
      (a, b) => a.startTime - b.startTime,
    );
    setDiySteps(updatedSteps);
    setHasUnsavedChanges(true);
    setToastMessage("AD added to timeline.");
  }, [
    videoId, newStepStart, newStepEnd, newStepAd, newAdVoice, newAdRate,
    selectedVoice, speechRate, diySteps,
    setDiySteps, setHasUnsavedChanges, setToastMessage,
  ]);

  const handleDeleteDiyStep = useCallback(
    (id) => {
      setDiySteps(diySteps.filter((s) => s.id !== id));
      setHasUnsavedChanges(true);
    },
    [diySteps, setDiySteps, setHasUnsavedChanges],
  );

  return {
    handleAddDiyStep,
    handleDeleteDiyStep,
  };
}
