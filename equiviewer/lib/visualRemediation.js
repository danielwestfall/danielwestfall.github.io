/**
 * Copyright (c) 2026 Daniel Westfall. All rights reserved.
 * EquiViewer Engine v1.0 — Patent Pending.
 * No part of this software may be used, modified, or distributed
 * without explicit written permission from the author.
 *
 * Visual Remediation modes — lib/visualRemediation.js
 */

/**
 * Three ways to remediate a region of the frame, and the reasoning for each.
 *
 * ENHANCE (default for new cues)
 *   Raises contrast, saturation and luminance *inside* the region and leaves
 *   the rest of the frame alone. This is the one that helps a viewer who
 *   cannot separate the subject from its background — a grey cat on a grey
 *   sofa becomes legible because the local contrast ratio actually changes.
 *
 * SPOTLIGHT (the original behaviour, retained)
 *   Dims everything outside the region. This raises the *relative salience* of
 *   the target without changing its legibility at all, and it takes light away
 *   from a viewer who may need more of it. Genuinely useful for directing
 *   attention on content that already has adequate contrast; the wrong default
 *   for content that does not.
 *
 * OVERLAY
 *   Draws an author-supplied image over the region: an arrow, an outline, a
 *   contrasting plate behind unreadable on-screen text. The author supplies the
 *   judgement no filter can.
 *
 * Why filters work at all on a cross-origin YouTube embed: `backdrop-filter`
 * is a compositing operation on whatever is painted behind an element, not a
 * read of its pixels. Reading the pixels (canvas drawImage) throws on a
 * cross-origin iframe and always will — which is also why none of this can be
 * automatic. Nothing here can measure the contrast between the cat and the
 * sofa; the author points, the engine amplifies.
 */
export const REMEDIATION_MODES = Object.freeze({
  ENHANCE: "enhance",
  SPOTLIGHT: "spotlight",
  OVERLAY: "overlay",
});

/**
 * An ellipse suits a face, an object, a gesture. It is a poor fit for the thing
 * authors most often need to point at — on-screen text, a lower third, a sign,
 * a UI panel — all of which are rectangles, and all of which an ellipse either
 * clips at the corners or overshoots badly to contain.
 */
export const HOTSPOT_SHAPES = Object.freeze({
  ELLIPSE: "ellipse",
  RECT: "rect",
  ROUNDED: "rounded",
});

export const resolveShape = (hotspot) => {
  const shape = hotspot && hotspot.shape;
  return Object.values(HOTSPOT_SHAPES).includes(shape) ? shape : HOTSPOT_SHAPES.ELLIPSE;
};

const cornerRadiusFor = (shape, rx, ry) =>
  shape === HOTSPOT_SHAPES.ROUNDED ? Math.max(4, Math.min(rx, ry) * 0.3) : 0;

/**
 * One shape definition drives three renderings that must agree exactly: the
 * CSS clip on the enhancement lens, the hole in the SVG dimming mask, and the
 * focus ring. Deriving all three here is what stops them drifting apart.
 */
export const shapeClipPath = (shape, { cx, cy, rx, ry, containerW, containerH }) => {
  if (shape === HOTSPOT_SHAPES.ELLIPSE) {
    return `ellipse(${Math.max(0, rx)}px ${Math.max(0, ry)}px at ${cx}px ${cy}px)`;
  }
  const top = Math.max(0, cy - ry);
  const left = Math.max(0, cx - rx);
  const right = Math.max(0, (containerW || 0) - (cx + rx));
  const bottom = Math.max(0, (containerH || 0) - (cy + ry));
  const r = cornerRadiusFor(shape, rx, ry);
  return `inset(${top}px ${right}px ${bottom}px ${left}px${r ? ` round ${r}px` : ""})`;
};

/** The same shape as an SVG element description, for the mask hole and ring. */
export const shapeSvgAttrs = (shape, { cx, cy, rx, ry }) => {
  if (shape === HOTSPOT_SHAPES.ELLIPSE) {
    return { type: "ellipse", attrs: { cx, cy, rx: Math.max(0, rx), ry: Math.max(0, ry) } };
  }
  const r = cornerRadiusFor(shape, rx, ry);
  return {
    type: "rect",
    attrs: {
      x: cx - rx,
      y: cy - ry,
      width: Math.max(0, rx * 2),
      height: Math.max(0, ry * 2),
      rx: r,
      ry: r,
    },
  };
};

export const DEFAULT_HOTSPOT = Object.freeze({
  enabled: false,
  x: 50,
  y: 50,
  width: 20,
  height: 20,
  shape: HOTSPOT_SHAPES.ELLIPSE,
  // Width and height move together by default, which is the single "focus
  // radius" behaviour authors already know. Unlinking is what makes a wide,
  // short box over a subtitle possible.
  linkSize: true,
  mode: REMEDIATION_MODES.ENHANCE,
  strength: 60,
  imageUrl: "",
  imageOpacity: 100,
  imageBlend: "normal",
});

/**
 * Hotspots authored before modes existed carry no `mode`. They were placed by
 * an author who was looking at the dimming behaviour, so that is what they
 * keep — silently restyling existing content is worse than an inconsistent
 * default. Only new cues start on ENHANCE.
 */
export const resolveMode = (hotspot) =>
  (hotspot && hotspot.mode) || REMEDIATION_MODES.SPOTLIGHT;

/**
 * Map a 0–100 author strength onto filter values.
 *
 * Contrast is the term that does the work; saturation helps separate objects
 * that differ in hue but not luminance; the brightness lift is deliberately
 * small, because pushing it hard blows out highlights and destroys detail at
 * the top end — the opposite of the goal.
 */
export const enhancementFilter = (strength = 60) => {
  const s = Math.min(100, Math.max(0, Number(strength) || 0));
  const contrast = (1 + s * 0.010).toFixed(3);
  const saturate = (1 + s * 0.008).toFixed(3);
  const brightness = (1 + s * 0.0012).toFixed(3);
  return `contrast(${contrast}) saturate(${saturate}) brightness(${brightness})`;
};

/**
 * An overlay image URL travels to every viewer of a published description, so
 * it is a request those viewers make to a host the author chose. Restrict it
 * to https and inline data images: http would break on an https deployment and
 * leak the request in clear, and any other scheme has no business here.
 *
 * This is not a guarantee of good intent — an https URL can still be a
 * tracking pixel — which is a moderation question, not one CSS can answer.
 */
export const sanitizeOverlayUrl = (raw) => {
  if (!raw || typeof raw !== "string") return "";
  const url = raw.trim();
  if (/^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);/i.test(url)) return url;
  try {
    const parsed = new URL(url, typeof window !== "undefined" ? window.location.href : undefined);
    return parsed.protocol === "https:" ? parsed.href : "";
  } catch {
    return "";
  }
};

export const BLEND_MODES = ["normal", "multiply", "screen", "overlay", "difference"];

const clampPercent = (value, fallback, min = 0, max = 100) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

/**
 * Hotspots arrive from a file the user picked or a database row another author
 * wrote, so nothing in them is trusted. Absent fields fall back to the
 * defaults, and an unrecognised mode becomes SPOTLIGHT rather than ENHANCE:
 * pre-mode content is exactly what an absent mode looks like.
 */
export const sanitizeHotspot = (hotspot) => {
  if (!hotspot || typeof hotspot !== "object") return null;
  const mode = Object.values(REMEDIATION_MODES).includes(hotspot.mode)
    ? hotspot.mode
    : REMEDIATION_MODES.SPOTLIGHT;
  return {
    enabled: hotspot.enabled !== false,
    x: clampPercent(hotspot.x, DEFAULT_HOTSPOT.x),
    y: clampPercent(hotspot.y, DEFAULT_HOTSPOT.y),
    width: clampPercent(hotspot.width, DEFAULT_HOTSPOT.width, 1),
    height: clampPercent(hotspot.height, DEFAULT_HOTSPOT.height, 1),
    shape: resolveShape(hotspot),
    linkSize: hotspot.linkSize !== false,
    mode,
    strength: clampPercent(hotspot.strength, DEFAULT_HOTSPOT.strength),
    imageUrl: sanitizeOverlayUrl(hotspot.imageUrl),
    imageOpacity: clampPercent(hotspot.imageOpacity, 100, 10),
    imageBlend: BLEND_MODES.includes(hotspot.imageBlend) ? hotspot.imageBlend : "normal",
  };
};
