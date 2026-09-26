/**
 * codea11y design tokens — JS mirror for EquiViewer's MUI theme.
 *
 * CANONICAL COPY: danielwestfall.github.io/src/styles/tokens.css (the CSS
 * custom properties used by codea11y.dev and Tracking WCAG). The values below
 * must match it; change the CSS first, then carry the change here so the
 * three sites stay in step. `styles/globals.css` sets the same values as
 * --md-sys-color-* custom properties for the non-MUI parts of the app.
 *
 * Contrast (measured, WCAG 2.2 AA):
 *   light  primary #2337ff on #ffffff 6.86:1 · white on primary 6.86:1
 *          text #1c1b1f 17.1:1 · text-secondary #46464f 9.3:1 · outline #777680 4.48:1
 *   dark   primary #b6c4ff on #1c1b1f 10.1:1 · #002984 on primary 7.47:1
 *          text #e6e3ea 13.5:1 · text-secondary #c7c5d0 10.1:1
 *   Every palette colour used as text (secondary, info, success, warning,
 *   error) is ≥ 5.8:1 on its paper colour; each contrastText is ≥ 6.8:1.
 */

export const fonts = {
  body: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  display: '"Cal Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
};

export const light = {
  primary: "#2337ff",
  primaryDark: "#000d8a",
  onPrimary: "#ffffff",
  primaryContainer: "#dde1ff",
  onPrimaryContainer: "#000d8a",
  secondary: "#5f5f6f",
  onSecondary: "#ffffff",
  tertiary: "#7c5295",
  onTertiary: "#ffffff",
  error: "#ba1a1a",
  success: "#146c2e",
  successDark: "#0f5223",
  warning: "#8a5100",
  warningDark: "#6a3d00",
  onStatus: "#ffffff",
  background: "#fefbff",
  surface: "#ffffff",
  surfaceContainerLow: "#fbf9fd",
  surfaceContainer: "#f2f0f4",
  surfaceContainerHigh: "#ece9f0",
  onSurface: "#1c1b1f",
  onSurfaceVariant: "#46464f",
  outline: "#777680",
  outlineVariant: "#c7c5d0",
};

export const dark = {
  primary: "#b6c4ff",
  primaryDark: "#9bb0ff",
  onPrimary: "#002984",
  primaryContainer: "#0040dd",
  onPrimaryContainer: "#dde1ff",
  secondary: "#c7c5dd",
  onSecondary: "#30303f",
  tertiary: "#dfbbf3",
  onTertiary: "#481a64",
  error: "#ffb4ab",
  success: "#7dd88f",
  successDark: "#5cbf70",
  warning: "#ffb870",
  warningDark: "#f09a45",
  onStatus: "#00210a",
  onWarning: "#2e1500",
  background: "#141316",
  surface: "#1c1b1f",
  surfaceContainerLow: "#1c1b1f",
  surfaceContainer: "#201f22",
  surfaceContainerHigh: "#2b292d",
  onSurface: "#e6e3ea",
  onSurfaceVariant: "#c7c5d0",
  outline: "#918f99",
  outlineVariant: "#46464f",
};
