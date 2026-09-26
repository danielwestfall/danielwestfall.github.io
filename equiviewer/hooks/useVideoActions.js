import useVideoNavActions from "./useVideoNavActions";
import useAdCrudActions from "./useAdCrudActions";
import useDiyCrudActions from "./useDiyCrudActions";
import usePersistenceActions from "./usePersistenceActions";
import useModerationActions from "./useModerationActions";

/**
 * Aggregates all video-page handler sub-hooks into one interface.
 * Keeps the external API stable so video.js requires no structural change.
 */
export default function useVideoActions({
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
}) {
  const nav = useVideoNavActions({
    videoInput,
    setVideoId,
    setVideoInput,
    setToastMessage,
    hasUnsavedChanges,
  });

  const adCrud = useAdCrudActions({
    player,
    ads,
    setAds,
    videoId,
    voices,
    selectedVoice,
    speechRate,
    speechPitch,
  });

  const diyCrud = useDiyCrudActions({
    videoId,
    selectedVoice,
    speechRate,
    diySteps,
    setDiySteps,
  });

  const persistence = usePersistenceActions({
    ads,
    setAds,
    diySteps,
    videoId,
    videoMetadata,
    setHasUnsavedChanges,
    setToastMessage,
  });

  const moderation = useModerationActions({
    player,
    videoId,
    helpLevel,
    appMode,
    setToastMessage,
  });

  return {
    ...nav,
    ...adCrud,
    ...diyCrud,
    ...persistence,
    ...moderation,
  };
}
