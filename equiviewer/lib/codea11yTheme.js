/**
 * EquiViewer's MUI themes, built from the shared codea11y tokens so the app
 * matches codea11y.dev and Tracking WCAG. Replaces the former "Obsidian
 * Cinema" amber theme, whose #FF8A00 primary measured 2.36:1 against the white
 * text it carried.
 */
import { createTheme, alpha } from "@mui/material/styles";
import { light, dark, fonts } from "./codea11yTokens";

function build(mode) {
  const t = mode === "dark" ? dark : light;
  const onWarning = t.onWarning || t.onStatus;

  return createTheme({
    palette: {
      mode,
      primary: { main: t.primary, dark: t.primaryDark, contrastText: t.onPrimary },
      secondary: { main: t.secondary, contrastText: t.onSecondary },
      info: { main: t.tertiary, contrastText: t.onTertiary },
      success: { main: t.success, dark: t.successDark, contrastText: t.onStatus },
      warning: { main: t.warning, dark: t.warningDark, contrastText: onWarning },
      error: { main: t.error },
      background: { default: t.background, paper: t.surface },
      text: { primary: t.onSurface, secondary: t.onSurfaceVariant },
      divider: t.outlineVariant,
      action: {
        hover: alpha(t.primary, 0.08),
        selected: alpha(t.primary, 0.14),
      },
    },
    typography: {
      fontFamily: fonts.body,
      h1: { fontFamily: fonts.display, fontWeight: 400, letterSpacing: 0 },
      h2: { fontFamily: fonts.display, fontWeight: 400, letterSpacing: 0 },
      h3: { fontFamily: fonts.display, fontWeight: 400 },
      h4: { fontFamily: fonts.display, fontWeight: 400 },
      button: { textTransform: "none", fontWeight: 600 },
    },
    shape: { borderRadius: 8 },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: { backgroundColor: t.background, backgroundImage: "none" },
          "::selection": { backgroundColor: t.primaryContainer, color: t.onPrimaryContainer },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: { padding: "8px 20px", borderRadius: 20 },
          outlined: { borderColor: t.outline },
          outlinedPrimary: { borderColor: t.primary },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: "none", border: `1px solid ${t.outlineVariant}` },
        },
      },
      MuiAppBar: {
        styleOverrides: {
          root: {
            backgroundColor: t.surface,
            color: t.onSurface,
            borderBottom: `1px solid ${t.outlineVariant}`,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            backgroundColor: t.surfaceContainerLow,
            // Control borders use outline (≥4.4:1), not the faint divider,
            // so inputs meet 1.4.11 Non-text Contrast.
            "& .MuiOutlinedInput-notchedOutline": { borderColor: t.outline },
            "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: t.onSurfaceVariant },
            "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: t.primary },
          },
        },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            color: t.onSurfaceVariant,
            borderColor: t.outline,
            "&.Mui-selected": {
              color: t.onPrimaryContainer,
              backgroundColor: t.primaryContainer,
              borderColor: t.primary,
            },
            "&.Mui-selected:hover": { backgroundColor: alpha(t.primary, 0.3) },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            backgroundColor: t.surfaceContainerHigh,
            color: t.onSurface,
            border: `1px solid ${t.outlineVariant}`,
          },
        },
      },
      MuiLink: {
        defaultProps: { underline: "always" },
      },
    },
  });
}

export const codea11yLightTheme = build("light");
export const codea11yDarkTheme = build("dark");
