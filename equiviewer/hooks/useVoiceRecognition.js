import { useState, useEffect, useRef } from "react";

/**
 * Hook for voice-command recognition.
 * Active only in "player" or "diy_editor" modes.
 *
 * @param {Object} opts
 * @param {string} opts.appMode - Current app mode
 * @param {Object|null} opts.player - YouTube player instance
 * @param {string} opts.videoId - Current video ID
 * @param {React.MutableRefObject} opts.diyStepsRef - Ref to current DIY steps
 * @param {React.MutableRefObject} opts.manualLoopBreakRef - Ref for loop-break ID
 * @param {function} opts.setToastMessage - Toast setter
 */
export default function useVoiceRecognition({
  appMode,
  player,
  videoId,
  diyStepsRef,
  manualLoopBreakRef,
  setToastMessage,
}) {
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);
  const appModeRef = useRef(appMode);

  useEffect(() => {
    appModeRef.current = appMode;
  }, [appMode]);

  const [voiceCommands, setVoiceCommands] = useState({
    next: ["next step", "continue", "skip"],
    pause: ["pause", "stop"],
    play: ["play", "start"],
    lang: "en-US",
  });

  useEffect(() => {
    const loadCommands = () => {
      try {
        const saved = localStorage.getItem("customVoiceCommands");
        if (saved) {
          const parsed = JSON.parse(saved);
          setVoiceCommands({
            next: parsed.next || ["next step", "continue", "skip"],
            pause: parsed.pause || ["pause", "stop"],
            play: parsed.play || ["play", "start"],
            lang: parsed.lang || "en-US",
          });
        }
      } catch (e) {
        // Safe fail
      }
    };
    loadCommands();
    window.addEventListener("voiceCommandsUpdated", loadCommands);
    return () => window.removeEventListener("voiceCommandsUpdated", loadCommands);
  }, []);

  const voiceCommandsRef = useRef(voiceCommands);
  useEffect(() => {
    voiceCommandsRef.current = voiceCommands;
    if (recognitionRef.current && voiceCommands.lang) {
      if (recognitionRef.current.lang !== voiceCommands.lang) {
        recognitionRef.current.lang = voiceCommands.lang;
        // Auto-restart recognition so the new language takes immediate effect natively
        try {
          recognitionRef.current.stop();
        } catch(e) {}
      }
    }
  }, [voiceCommands]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    // Only mount recognition if in DIY mode
    if (
      SpeechRecognition &&
      (appMode === "diy_editor" || appMode === "diy_player")
    ) {
      if (!recognitionRef.current) {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = false;
        recognition.lang = voiceCommandsRef.current?.lang || "en-US";

        recognition.onresult = (event) => {
          const latestResult = event.results[
            event.results.length - 1
          ][0].transcript
            .toLowerCase()
            .trim();
          console.log("Voice Command Recognized:", latestResult);

          const curCmds = voiceCommandsRef.current;

          if (curCmds.next.some(cmd => latestResult.includes(cmd))) {
            if (player) {
              const time = player.getCurrentTime();
              const activeStep = diyStepsRef.current.find(
                (step) =>
                  step.videoId === videoId &&
                  time >= step.startTime &&
                  time <= step.endTime + 0.5,
              );
              if (activeStep) {
                manualLoopBreakRef.current = activeStep.id;
                setToastMessage(
                  `Voice Command Accepted: Breaking loop for step.`,
                );
              } else {
                player.playVideo();
              }
            }
          } else if (curCmds.pause.some(cmd => latestResult.includes(cmd))) {
            player?.pauseVideo();
          } else if (curCmds.play.some(cmd => latestResult.includes(cmd))) {
            player?.playVideo();
          }
        };

        recognition.onstart = () => setIsListening(true);
        recognition.onend = () => {
          setIsListening(false);
          if (
            recognitionRef.current &&
            (appModeRef.current === "diy_editor" ||
              appModeRef.current === "diy_player")
          ) {
            try {
              recognitionRef.current.start();
            } catch (e) {
              /* already started */
            }
          }
        };

        recognitionRef.current = recognition;
        try {
          recognition.start();
        } catch (e) {
          /* already started */
        }
      }
    } else if ((appMode === "ad_editor" || appMode === "ad_player") && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        /* not running */
      }
      recognitionRef.current = null;
      setIsListening(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appMode, videoId, player]);

  return { isListening };
}
