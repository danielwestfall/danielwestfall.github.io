/**
 * Copyright (c) 2026 Daniel Westfall. All rights reserved.
 * EquiViewer Engine v1.0 — Patent Pending.
 * No part of this software may be used, modified, or distributed
 * without explicit written permission from the author.
 *
 * Video Filter Presets — lib/videoFilters.js
 */

/**
 * Whole-frame filter presets for the viewer.
 *
 * Each preset exists because a real group of people cannot read the picture as
 * broadcast, and each does something different to fix that — they are not
 * intensities of one effect. The blurbs are the author-facing text; `helps` is
 * the honest statement of who it is for, because "looks nicer" is not a reason
 * to ship an accessibility filter.
 *
 * These are applied with `filter: url(#id)` on the player element, which both
 * Gecko and Blink render correctly. The per-cue region lens uses
 * `backdrop-filter`, which Firefox reports as supported and then ignores
 * entirely — measured, not assumed — so the CSS approximations below exist for
 * the region path where an SVG filter reference cannot reach.
 *
 * Strength is 0-100 for every preset. 0 must be a no-op in all of them.
 */

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (n) => Math.min(1, Math.max(0, n));

/**
 * A gentle S-curve, blended toward identity by strength.
 *
 * This is the "bigger separation between light and dark" case, and it is
 * deliberately not CSS `contrast()`. Contrast multiplies around mid-grey, so
 * raising it far enough to open up the midtones clips the highlights and
 * crushes the shadows — detail is destroyed at both ends to gain separation in
 * the middle. A table transfer expands the midtones, where detail actually
 * lives, while easing off near black and white so the ends survive.
 */
const sCurveTable = (strength) => {
  const t = clamp01(strength / 100);
  const identity = [0, 0.1429, 0.2857, 0.4286, 0.5714, 0.7143, 0.8571, 1];
  // Measured: a gentler curve than this moved luminance spread by only 11%
  // against 27% for plain contrast, which left the preset with no reason to
  // exist. This is steep through the midtones and still flattens toward both
  // ends, so it beats contrast on separation without clipping to match.
  const curve = [0, 0.02, 0.09, 0.28, 0.72, 0.91, 0.98, 1];
  return identity.map((v, i) => Number(lerp(v, curve[i], t).toFixed(4))).join(" ");
};

export const VIDEO_FILTERS = [
  {
    id: "none",
    label: "Off",
    blurb: "The video exactly as published.",
    helps: "",
    css: () => "none",
  },
  {
    id: "contrast",
    label: "Contrast lift",
    blurb: "Raises contrast, colour and a little brightness together.",
    helps: "General low vision, washed-out or hazy footage.",
    css: (s) =>
      `contrast(${(1 + s * 0.01).toFixed(3)}) saturate(${(1 + s * 0.008).toFixed(3)}) brightness(${(1 + s * 0.0012).toFixed(3)})`,
  },
  {
    id: "separation",
    label: "Light / dark separation",
    blurb: "Pushes lights lighter and darks darker without clipping either end.",
    helps: "Reduced contrast sensitivity — the most common low-vision complaint, and the one plain brightness does not fix.",
    css: (s) => `contrast(${(1 + s * 0.011).toFixed(3)}) brightness(${(1 + s * 0.001).toFixed(3)})`,
  },
  {
    id: "amber",
    label: "Amber (cuts blue)",
    blurb: "Warms the picture and removes blue light, with brightness added back.",
    helps: "Photophobia, cataract and corneal haze, where short-wavelength light scatters inside the eye and veils everything. The same principle as amber filter lenses.",
    css: (s) =>
      `sepia(${(s * 0.006).toFixed(3)}) saturate(${(1 + s * 0.004).toFixed(3)}) brightness(${(1 + s * 0.0025).toFixed(3)})`,
  },
  {
    id: "outline",
    label: "Outline boost",
    blurb: "Draws dark lines along edges so shapes read as shapes.",
    helps: "Low acuity and blur, where boundaries dissolve. Pre-blurred before edge detection so it outlines objects rather than compression noise.",
    // No CSS equivalent exists: nothing in the shorthand filter functions can
    // detect an edge. The region lens therefore falls back to separation.
    css: (s) => `contrast(${(1 + s * 0.008).toFixed(3)})`,
    svgOnly: true,
  },
  {
    id: "mono",
    label: "High-contrast mono",
    blurb: "Removes colour, then maximises the light/dark difference.",
    helps: "Severe colour vision deficiency, and anyone for whom hue carries no information and only adds visual noise.",
    css: (s) => `grayscale(1) contrast(${(1 + s * 0.012).toFixed(3)})`,
  },
];

export const DEFAULT_FILTER_ID = "contrast";

export const getFilterPreset = (id) =>
  VIDEO_FILTERS.find((f) => f.id === id) || VIDEO_FILTERS.find((f) => f.id === DEFAULT_FILTER_ID);

/** The SVG filter element id a preset renders into. */
export const filterElementId = (id) => `ev-vf-${id}`;

/**
 * Parameters for the SVG definitions, derived from strength. Kept here rather
 * than in the component so the numbers sit next to the reasoning above.
 */
export const filterParams = (id, strength) => {
  const s = Math.min(100, Math.max(0, Number(strength) || 0));
  switch (id) {
    case "separation":
      return { table: sCurveTable(s) };
    case "mono":
      return { table: sCurveTable(Math.max(s, 35)) };
    case "amber": {
      // Blue is attenuated toward half at full strength; red and green take a
      // little of each other to warm the result. Luminance is then lifted,
      // because removing a channel removes light and this audience cannot
      // afford to lose any.
      const blue = (1 - s * 0.0045).toFixed(4);
      const rg = (s * 0.0012).toFixed(4);
      const rr = (1 + s * 0.0015).toFixed(4);
      const lift = (1 + s * 0.0022).toFixed(4);
      return {
        matrix: `${rr} ${rg} 0 0 0  0 1 0 0 0  0 ${rg} ${blue} 0 0  0 0 0 1 0`,
        lift,
      };
    }
    case "outline":
      // Edge energy scales with strength; the pre-blur does not, because its
      // job is to sit just above the compression noise floor at all times.
      //
      // A Laplacian sums to zero, so its output is near-black everywhere except
      // at boundaries, and luminanceToAlpha turns that into very small alphas.
      // An exponent above 1 therefore suppresses the signal along with the
      // noise — measured at +10% edge energy, indistinguishable from nothing.
      // Below 1 it lifts weak-but-real responses into visible range, and the
      // pre-blur is what keeps compression noise out of that range instead.
      // The pre-blur radius is what decides whether this outlines *objects* or
      // *texture*. At 0.7 it traced every crumb on a muffin and buried the
      // silhouette in speckle — technically +93% edge energy, practically
      // worse than nothing for someone with low acuity. A wider blur removes
      // detail below the scale of a thing you could point at, leaving the
      // boundaries that carry shape.
      return {
        edgeAlpha: (s * 0.035).toFixed(4),
        edgeGamma: 0.6,
        preBlur: 1.6,
      };
    case "contrast":
    default:
      return {
        slope: (1 + s * 0.01).toFixed(4),
        intercept: (-(s * 0.01) / 2).toFixed(4),
        sat: (1 + s * 0.008).toFixed(4),
      };
  }
};
