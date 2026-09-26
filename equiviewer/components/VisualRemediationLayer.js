import React, { useRef, useEffect, useState, useId } from 'react';
import { subscribeDiagnostics, getDiagnosticsSnapshot, logAnchorPrecision } from '../lib/diagnostics';
import {
  REMEDIATION_MODES,
  resolveMode,
  resolveShape,
  shapeClipPath,
  shapeSvgAttrs,
  enhancementFilter,
  sanitizeOverlayUrl,
} from '../lib/visualRemediation';

/**
 * Visual Remediation Layer
 * Anchors a remediation treatment over the video stream at a specific Hotspot.
 * Uses ResizeObserver to mathematically persist accurate anchors regardless of CSS letterboxing.
 *
 * Three treatments, documented in lib/visualRemediation.js: ENHANCE raises
 * contrast inside the region, SPOTLIGHT dims everything outside it, OVERLAY
 * draws an author-supplied image. ENHANCE is the default for new cues because
 * it is the only one that changes what a low-vision viewer can actually
 * resolve; the other two direct attention, which is a different problem.
 *
 * Aspect-ratio agnostic: when a `player` instance is provided, the actual
 * stream aspect ratio is read from player.getVideoData() so 4:3 and 9:16
 * vertical videos anchor correctly; `aspectRatio` is only the fallback.
 */

/**
 * backdrop-filter is what makes ENHANCE possible over a cross-origin embed.
 * Where it is missing the region cannot be enhanced at all, so the layer falls
 * back to drawing the ring alone: a marker with no dimming is a smaller loss
 * than dimming a frame we cannot compensate for.
 */
const supportsBackdropFilter = () => {
  if (typeof window === 'undefined' || !window.CSS || !window.CSS.supports) return false;
  return (
    window.CSS.supports('backdrop-filter', 'contrast(1.5)') ||
    window.CSS.supports('-webkit-backdrop-filter', 'contrast(1.5)')
  );
};

/**
 * Snap a CSS-pixel coordinate to the device-pixel grid. At browser zoom
 * levels up to 400% (WCAG 1.4.10), devicePixelRatio is fractional and naive
 * CSS-pixel math lands between device pixels, causing the SVG mask to shift
 * sub-pixel relative to the video frame. Rounding in device-pixel space
 * keeps the remediation anchors deterministic at every zoom level.
 */
const snapToDevicePixels = (value, dpr) => Math.round(value * dpr) / dpr;

export default function VisualRemediationLayer({ activeAdData, player = null, aspectRatio = 16 / 9 }) {
  const svgIdPrefix = useId();
  const filterId = `${svgIdPrefix}-spotlight-blur`;
  const maskId = `${svgIdPrefix}-remediation-spotlight`;
  const containerRef = useRef(null);
  const [videoBounds, setVideoBounds] = useState({
    xOffset: 0,
    yOffset: 0,
    videoWidth: 0,
    videoHeight: 0,
    // Container, not video: CSS inset() for the rectangular shapes measures
    // from the clipped element's own edges, which is this layer, not the
    // letterboxed picture inside it.
    containerWidth: 0,
    containerHeight: 0,
  });
  const [isChaosActive, setIsChaosActive] = useState(false);
  const [stochasticWidth, setStochasticWidth] = useState('100%');
  const [dynamicAspectRatio, setDynamicAspectRatio] = useState(aspectRatio);
  // Resolved after mount: CSS.supports is a browser API and must not run
  // during SSR, where it would desynchronise the server and client markup.
  const [canEnhance, setCanEnhance] = useState(true);

  useEffect(() => {
    const ok = supportsBackdropFilter();
    setCanEnhance(ok);
    if (!ok) {
      console.warn(
        '[Remediation] backdrop-filter is unavailable in this browser. Enhance ' +
          'mode will draw its focus ring without raising local contrast.',
      );
    }
  }, []);

  // Aspect Ratio Agnosticism — read the actual stream dimensions from the
  // player instead of assuming 16:9, so 4:3 and 9:16 vertical videos anchor
  // correctly. getVideoData() does not expose dimensions on all player
  // builds, so the static aspectRatio prop remains the deterministic fallback.
  useEffect(() => {
    if (!player || typeof player.getVideoData !== 'function') {
      setDynamicAspectRatio(aspectRatio);
      return;
    }
    try {
      const data = player.getVideoData();
      const w = data?.width ?? data?.videoWidth;
      const h = data?.height ?? data?.videoHeight;
      if (w > 0 && h > 0) {
        const measured = w / h;
        setDynamicAspectRatio(measured);
        console.log(`[Patent 2.1] Aspect Ratio Agnosticism: player.getVideoData() reports ${w}x${h} → ratio ${measured.toFixed(4)}.`);
      } else {
        setDynamicAspectRatio(aspectRatio);
      }
    } catch (e) {
      setDynamicAspectRatio(aspectRatio);
    }
  }, [player, aspectRatio, activeAdData]);

  useEffect(() => {
    return subscribeDiagnostics(() => {
      const snap = getDiagnosticsSnapshot();
      setIsChaosActive(snap.stochasticResizeActive);
    });
  }, []);

  useEffect(() => {
    let intervalId;
    if (isChaosActive) {
      intervalId = setInterval(() => {
        setStochasticWidth(prev => prev === '100%' ? '300px' : '100%');
      }, 500);
    } else {
      setStochasticWidth('100%');
    }
    return () => { if (intervalId) clearInterval(intervalId); };
  }, [isChaosActive]);

  useEffect(() => {
    if (!containerRef.current) return;
    
    // Patent Claim: SVG Anchor Persistence
    // Solves for exact video pixel tracking within the responsive container layout
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        requestAnimationFrame(() => {
          const tStart = performance.now();
          const { width, height } = entry.contentRect;
          
          // Compute aspect-ratio-aware Physical Anchors
          let videoW = width;
          let videoH = width / dynamicAspectRatio;
          let xOff = 0;
          let yOff = 0;

          if (videoH > height) {
            videoH = height;
            videoW = height * dynamicAspectRatio;
            xOff = (width - videoW) / 2;
          } else {
            yOff = (height - videoH) / 2;
          }

          // Sub-Pixel Determinism: snap bounds to the device-pixel grid so
          // the mask cannot drift sub-pixel at fractional zoom levels (≤400%).
          const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
          videoW = snapToDevicePixels(videoW, dpr);
          videoH = snapToDevicePixels(videoH, dpr);
          xOff = snapToDevicePixels(xOff, dpr);
          yOff = snapToDevicePixels(yOff, dpr);
          console.log(`[Patent 2.1] Dynamic Pixel-to-Coordinate Mapping: ResizeObserver fired. Container=${width.toFixed(0)}x${height.toFixed(0)}, Video=${videoW.toFixed(0)}x${videoH.toFixed(0)}, Offset=(${xOff.toFixed(1)}, ${yOff.toFixed(1)}), AspectRatio=${dynamicAspectRatio.toFixed(4)}, DPR=${dpr}.`);
          setVideoBounds({
            xOffset: xOff,
            yOffset: yOff,
            videoWidth: videoW,
            videoHeight: videoH,
            containerWidth: width,
            containerHeight: height
          });
          const tEnd = performance.now();
          logAnchorPrecision(tEnd - tStart);
        });
      }
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [dynamicAspectRatio]);

  const hasHotspot = activeAdData && activeAdData.x !== undefined && activeAdData.y !== undefined;

  let absCx = 0;
  let absCy = 0;
  let absRx = 0;
  let absRy = 0;

  if (hasHotspot) {
    const { x, y, width = 20, height = 20 } = activeAdData;
    // Sub-Pixel Determinism: hotspot center/radii are snapped to the
    // device-pixel grid so the spotlight stays registered with the video
    // frame at fractional devicePixelRatio values (browser zoom up to 400%).
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    absCx = snapToDevicePixels(videoBounds.xOffset + (videoBounds.videoWidth * (x / 100)), dpr);
    absCy = snapToDevicePixels(videoBounds.yOffset + (videoBounds.videoHeight * (y / 100)), dpr);
    absRx = snapToDevicePixels(videoBounds.videoWidth * (width / 100), dpr);
    absRy = snapToDevicePixels(videoBounds.videoHeight * (height / 100), dpr);
    console.log(`[Patent 2.1] Visual Remediation Active (${resolveMode(activeAdData)}): Hotspot mapped to device pixels cx=${absCx.toFixed(0)}, cy=${absCy.toFixed(0)}, rx=${absRx.toFixed(0)}, ry=${absRy.toFixed(0)} from metadata (${x}%, ${y}%), DPR=${dpr}.`);
  }

  const mode = resolveMode(activeAdData);
  const isEnhance = mode === REMEDIATION_MODES.ENHANCE;
  const isOverlay = mode === REMEDIATION_MODES.OVERLAY;
  const isSpotlight = mode === REMEDIATION_MODES.SPOTLIGHT;
  const overlayUrl = isOverlay ? sanitizeOverlayUrl(activeAdData?.imageUrl) : '';

  // One geometry, three renderings. The CSS clip on the lens, the hole in the
  // dimming mask and the focus ring are all derived from it, so they cannot
  // drift apart when the shape changes.
  const shape = resolveShape(activeAdData);
  const geometry = {
    cx: absCx,
    cy: absCy,
    rx: absRx,
    ry: absRy,
    containerW: videoBounds.containerWidth,
    containerH: videoBounds.containerHeight,
  };
  const clipShape = shapeClipPath(shape, geometry);
  const { type: ShapeTag, attrs: shapeAttrs } = shapeSvgAttrs(shape, geometry);
  // The overlay image is positioned at the shape's bounding box, so the same
  // shape expressed in its own coordinates is simply the box itself.
  const overlayLocalClip = shapeClipPath(shape, {
    cx: absRx,
    cy: absRy,
    rx: absRx,
    ry: absRy,
    containerW: absRx * 2,
    containerH: absRy * 2,
  });

  return (
    <div 
      ref={containerRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: stochasticWidth,
        height: '100%',
        pointerEvents: 'none',
        zIndex: 5,
        transition: isChaosActive ? 'width 0.5s ease-in-out' : 'none'
      }}
    >
      {/* ENHANCE — raise contrast inside the region and touch nothing else.
          backdrop-filter reaches the cross-origin embed because it filters what
          is composited behind this element rather than reading its pixels. */}
      {hasHotspot && isEnhance && canEnhance && absRx > 0 && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            clipPath: clipShape,
            WebkitClipPath: clipShape,
            backdropFilter: enhancementFilter(activeAdData?.strength),
            WebkitBackdropFilter: enhancementFilter(activeAdData?.strength),
            transition: 'clip-path 0.3s ease',
          }}
        />
      )}

      {/* OVERLAY — the author's own artwork, fitted to the region. */}
      {hasHotspot && isOverlay && overlayUrl && absRx > 0 && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={overlayUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          style={{
            position: 'absolute',
            left: absCx - absRx,
            top: absCy - absRy,
            width: absRx * 2,
            height: absRy * 2,
            objectFit: 'contain',
            // Clip the image to the authored shape so artwork cannot spill out
            // of the region. Expressed against the image's own box, not the
            // container: clip-path resolves against the element it is on.
            clipPath: overlayLocalClip,
            WebkitClipPath: overlayLocalClip,
            opacity: Math.min(100, Math.max(0, activeAdData?.imageOpacity ?? 100)) / 100,
            mixBlendMode: activeAdData?.imageBlend || 'normal',
            transition: 'all 0.3s ease',
          }}
        />
      )}

      {hasHotspot && !isOverlay && (
        <svg
          width="100%"
          height="100%"
          aria-hidden="true"
          style={{
            transition: 'all 0.3s ease',
          }}
        >
          <defs>
            <filter id={filterId}>
              <feGaussianBlur in="SourceGraphic" stdDeviation="8" />
            </filter>
            <mask id={maskId}>
              <rect x="0" y="0" width="100%" height="100%" fill="white" />
              <ShapeTag {...shapeAttrs} fill="black" filter={`url(#${filterId})`} />
            </mask>
          </defs>

          {/* SPOTLIGHT only. Enhance deliberately takes no light away: a viewer
              who cannot resolve the subject needs more luminance, not less. */}
          {isSpotlight && (
            <rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              fill="rgba(0, 0, 0, 0.75)"
              mask={`url(#${maskId})`}
            />
          )}

          {/* Focus ring, drawn as a white core inside a black casing. A single
              coloured stroke disappears against content of that colour — the
              old pink dashes vanished on anything pink or pale. A light/dark
              pair is visible on any background, which is the same reasoning
              behind WCAG's focus-appearance requirements. */}
          <ShapeTag {...shapeAttrs} fill="none" stroke="rgba(0,0,0,0.9)" strokeWidth="6" />
          <ShapeTag {...shapeAttrs} fill="none" stroke="#ffffff" strokeWidth="2.5" />
        </svg>
      )}
    </div>
  );
}
