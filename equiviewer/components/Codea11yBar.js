/**
 * Codea11yBar — components/Codea11yBar.js
 *
 * A slim strip above every non-embedded page that ties the EquiViewer demo
 * back to codea11y.dev, Daniel Westfall's portfolio, where Tracking WCAG and
 * the launch post live. Colours come from the shared codea11y theme.
 */
import { Box, Link } from "@mui/material";

// The demo is served from codea11y.dev/equiviewer/, so these are plain
// root-relative links back into the main site (not next/link, which would
// prefix the /equiviewer base path).
const links = [
  { label: "codea11y.dev", href: "/" },
  { label: "More projects", href: "/projects/" },
  { label: "Why I built EquiViewer", href: "/blog/equiviewer-launch/" },
];

const Codea11yBar = () => (
  <Box
    component="nav"
    aria-label="codea11y.dev"
    sx={{
      bgcolor: (t) => (t.palette.mode === "dark" ? "#0f0e11" : "#f2f0f4"),
      color: "text.secondary",
      borderBottom: "1px solid",
      borderColor: "divider",
      px: { xs: 2, sm: 3 },
      py: 0.5,
      fontSize: "0.85rem",
    }}
  >
    <Box
      component="ul"
      sx={{
        listStyle: "none",
        m: 0,
        p: 0,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: { xs: "0 16px", sm: "0 24px" },
      }}
    >
      <Box component="li" sx={{ mr: "auto" }}>
        EquiViewer demo · an accessibility project by Daniel Westfall
      </Box>
      {links.map(({ label, href }) => (
        <Box component="li" key={href}>
          <Link
            href={href}
            sx={{
              display: "inline-flex",
              alignItems: "center",
              minHeight: 32,
              color: "primary.main",
              fontWeight: 600,
              textUnderlineOffset: "3px",
            }}
          >
            {label}
          </Link>
        </Box>
      ))}
    </Box>
  </Box>
);

export default Codea11yBar;
