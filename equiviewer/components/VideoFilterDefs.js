/**
 * Copyright (c) 2026 Daniel Westfall. All rights reserved.
 * EquiViewer Engine v1.0 — Patent Pending.
 * No part of this software may be used, modified, or distributed
 * without explicit written permission from the author.
 *
 * Video Filter Definitions — components/VideoFilterDefs.js
 */
import React from "react";
import { filterElementId, filterParams } from "../lib/videoFilters";

/**
 * The SVG filter definitions the viewer's whole-frame enhancement references.
 *
 * Only the active preset is rendered, and only while it is active: an SVG
 * filter chain is re-evaluated on every composited frame of video, so leaving
 * five unused definitions in the document is not free on a weak GPU.
 *
 * `colorInterpolationFilters="sRGB"` on every filter is not optional. The SVG
 * default is linearRGB, which would silently apply every curve below in a
 * different colour space than the one the numbers were chosen in, making the
 * midtone behaviour wrong in a way that is hard to see and harder to debug.
 */
export default function VideoFilterDefs({ presetId, strength }) {
  if (!presetId || presetId === "none") return null;

  const id = filterElementId(presetId);
  const p = filterParams(presetId, strength);

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      style={{ position: "absolute", width: 0, height: 0, pointerEvents: "none" }}
    >
      <defs>
        {presetId === "contrast" && (
          <filter id={id} colorInterpolationFilters="sRGB">
            <feComponentTransfer>
              <feFuncR type="linear" slope={p.slope} intercept={p.intercept} />
              <feFuncG type="linear" slope={p.slope} intercept={p.intercept} />
              <feFuncB type="linear" slope={p.slope} intercept={p.intercept} />
            </feComponentTransfer>
            <feColorMatrix type="saturate" values={p.sat} />
          </filter>
        )}

        {presetId === "separation" && (
          <filter id={id} colorInterpolationFilters="sRGB">
            <feComponentTransfer>
              <feFuncR type="table" tableValues={p.table} />
              <feFuncG type="table" tableValues={p.table} />
              <feFuncB type="table" tableValues={p.table} />
            </feComponentTransfer>
          </filter>
        )}

        {presetId === "mono" && (
          <filter id={id} colorInterpolationFilters="sRGB">
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncR type="table" tableValues={p.table} />
              <feFuncG type="table" tableValues={p.table} />
              <feFuncB type="table" tableValues={p.table} />
            </feComponentTransfer>
          </filter>
        )}

        {presetId === "amber" && (
          <filter id={id} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values={p.matrix} />
            <feComponentTransfer>
              <feFuncR type="linear" slope={p.lift} />
              <feFuncG type="linear" slope={p.lift} />
              <feFuncB type="linear" slope={p.lift} />
            </feComponentTransfer>
          </filter>
        )}

        {presetId === "outline" && (
          <filter id={id} colorInterpolationFilters="sRGB">
            {/* Blur first. A Laplacian on raw video outlines the compression
                blocks as enthusiastically as it outlines the subject, which is
                why naive sharpening makes streamed footage worse rather than
                better. A sub-pixel blur puts the kernel above that noise floor. */}
            <feGaussianBlur in="SourceGraphic" stdDeviation={p.preBlur} result="soft" />
            <feConvolveMatrix
              in="soft"
              order="3"
              preserveAlpha="true"
              kernelMatrix="0 -1 0  -1 4 -1  0 -1 0"
              result="edges"
            />
            {/* Edge energy becomes opacity, scaled by strength, so the result
                is ink laid along boundaries rather than a brightness change. */}
            <feColorMatrix in="edges" type="luminanceToAlpha" result="edgeAlpha" />
            {/* Gamma below 1 lifts the small alphas a Laplacian produces into
                visible range; the slope then scales by strength. Noise control
                is the pre-blur's job, not the curve's — an exponent above 1
                here suppressed real edges as hard as noise and measured as no
                change at all. */}
            <feComponentTransfer in="edgeAlpha" result="edgeInk">
              <feFuncA type="gamma" exponent={p.edgeGamma} amplitude="1" offset="0" />
            </feComponentTransfer>
            <feComponentTransfer in="edgeInk" result="edgeInk2">
              <feFuncA type="linear" slope={p.edgeAlpha} intercept="0" />
            </feComponentTransfer>
            <feFlood floodColor="#000000" result="ink" />
            <feComposite in="ink" in2="edgeInk2" operator="in" result="lines" />
            {/* Drawn over the untouched original, so the picture keeps its own
                detail and gains outlines, rather than being replaced by them. */}
            <feMerge>
              <feMergeNode in="SourceGraphic" />
              <feMergeNode in="lines" />
            </feMerge>
          </filter>
        )}
      </defs>
    </svg>
  );
}
