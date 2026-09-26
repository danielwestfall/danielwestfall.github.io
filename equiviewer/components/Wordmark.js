/**
 * Copyright (c) 2026 Daniel Westfall. All rights reserved.
 * EquiViewer Engine v1.0 — Patent Pending.
 * No part of this software may be used, modified, or distributed
 * without explicit written permission from the author.
 *
 * Wordmark — components/Wordmark.js
 */
import { Typography, Link as MuiLink } from "@mui/material";
import Link from "next/link";

/**
 * The EquiViewer wordmark: "Equi" in the brand colour, "Viewer" in the body
 * colour, linking home.
 *
 * Text rather than a bitmap, which is what a wordmark should be on an
 * accessibility tool: it scales with the user's font size, recolours with the
 * light/dark theme instead of baking one background in, stays sharp at any
 * zoom or pixel density, and reaches a screen reader as the two words it
 * actually is rather than as alt text describing a picture of them.
 *
 * @param {Object} props
 * @param {Object} props.fontSize - MUI responsive font size; defaults to the
 *   site header's scale.
 * @param {string} props.href - Link target. Defaults to the app.
 * @param {Object} props.sx - Extra styles merged onto the link.
 */
const Wordmark = ({
  fontSize = { xs: "1.25rem", sm: "1.45rem" },
  href = "/video",
  sx = {},
}) => {
  const base = {
    fontFamily: '"Cal Sans", system-ui, sans-serif',
    // Cal Sans ships one weight; heavier values were faux-bolded.
    fontWeight: 400,
    fontSize,
    letterSpacing: 0,
  };

  return (
    <MuiLink
      component={Link}
      href={href}
      underline="none"
      aria-label="EquiViewer home"
      sx={{ display: "flex", alignItems: "center", gap: 0, lineHeight: 1, ...sx }}
    >
      <Typography component="span" sx={{ ...base, color: "primary.main" }}>
        Equi
      </Typography>
      <Typography component="span" sx={{ ...base, color: "text.primary" }}>
        Viewer
      </Typography>
    </MuiLink>
  );
};

export default Wordmark;
