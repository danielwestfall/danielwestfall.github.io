import "../styles/globals.css";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { Box } from "@mui/material";
import Footer from "../components/Footer";
import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { codea11yDarkTheme, codea11yLightTheme } from "../lib/codea11yTheme";
import Codea11yBar from "../components/Codea11yBar";

function MyApp({ Component, pageProps }) {
  const router = useRouter();
  const [isEmbedded, setIsEmbedded] = useState(false);
  const [colorMode, setColorMode] = useState("dark");

  useEffect(() => {
    if (router.isReady) {
      setIsEmbedded(router.query.embed === "true");
    }
  }, [router.isReady, router.query.embed]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const savedMode = window.localStorage.getItem("equiviewer-color-mode");
    if (savedMode === "dark" || savedMode === "light") {
      setColorMode(savedMode);
      return;
    }

    // Served from codea11y.dev, the demo shares an origin with the main site,
    // so it can follow the theme picked in codea11y.dev's Reading options
    // panel when the visitor hasn't chosen one here.
    try {
      const panel = JSON.parse(
        window.localStorage.getItem(`a11yp:${window.location.hostname}`) || "{}",
      );
      const t = panel.theme || "";
      if (t === "site-dark" || t === "yellow" || t === "dark") {
        setColorMode("dark");
        return;
      }
      if (t === "site-light" || t === "light" || t === "sepia") {
        setColorMode("light");
        return;
      }
    } catch (err) {
      void err;
    }

    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    setColorMode(prefersDark ? "dark" : "light");
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.setAttribute("data-theme", colorMode);
  }, [colorMode]);

  useEffect(() => {
    // Mobile Web Speech API Sandbox Unlock
    // Fires an invisible, silent utterance on the very first user interaction
    const unlockAudio = () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        const utterance = new SpeechSynthesisUtterance("");
        utterance.volume = 0;
        window.speechSynthesis.speak(utterance);
      }
      window.removeEventListener("click", unlockAudio);
      window.removeEventListener("touchstart", unlockAudio);
    };

    window.addEventListener("click", unlockAudio);
    window.addEventListener("touchstart", unlockAudio);

    return () => {
      window.removeEventListener("click", unlockAudio);
      window.removeEventListener("touchstart", unlockAudio);
    };
  }, []);

  const activeTheme = colorMode === "light" ? codea11yLightTheme : codea11yDarkTheme;

  // Only an explicit toggle is remembered; otherwise the mode keeps following
  // the Reading options panel or the system setting.
  const toggleColorMode = () => {
    setColorMode((previousMode) => {
      const next = previousMode === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem("equiviewer-color-mode", next);
      } catch (err) {
        void err;
      }
      return next;
    });
  };

  return (
    <ThemeProvider theme={activeTheme}>
      <CssBaseline />
      <a href="#main-content" className="skip-to-main">Skip to main content</a>
      <Box
        sx={{ display: "flex", flexDirection: "column", minHeight: "100vh", "@supports (height: 100dvh)": { minHeight: "100dvh" } }}
      >
        {!isEmbedded && <Codea11yBar />}
        <Component {...pageProps} colorMode={colorMode} onToggleColorMode={toggleColorMode} />
        {!isEmbedded && <Footer colorMode={colorMode} onToggleColorMode={toggleColorMode} />}
      </Box>
    </ThemeProvider>
  );
}

export default MyApp;
