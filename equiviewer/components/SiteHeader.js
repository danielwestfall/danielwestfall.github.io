import React from "react";
import {
  AppBar,
  Toolbar,
  Box,
  Button,
  IconButton,
  Tooltip,
} from "@mui/material";
import Link from "next/link";
import { useRouter } from "next/router";
import Wordmark from "./Wordmark";
import LightModeIcon from "@mui/icons-material/LightMode";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";

/**
 * Shared site header for static/editorial pages (About, Help, Terms, Privacy).
 * Receives colorMode + onToggleColorMode from _app.js via page props.
 */
const SiteHeader = ({ colorMode = "dark", onToggleColorMode }) => {
  const router = useRouter();

  const navLinks = [
    { label: "Help", href: "/help" },
    { label: "About", href: "/about" },
  ];

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        zIndex: 100,
        borderBottom: "1px solid",
        borderColor: "divider",
      }}
    >
      <Toolbar sx={{ justifyContent: "space-between", minHeight: { xs: 54, sm: 60 } }}>
        {/* Wordmark */}
        <Wordmark />

        {/* Nav + controls */}
        <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 0.5, sm: 1.5 } }}>
          {navLinks.map(({ label, href }) => (
            <Button
              key={href}
              component={Link}
              href={href}
              size="small"
              sx={{
                color:
                  router.pathname === href ? "primary.main" : "text.secondary",
                fontWeight: router.pathname === href ? 700 : 500,
                fontSize: "0.85rem",
                textTransform: "none",
                px: 1,
                "&:hover": { color: "text.primary", bgcolor: "action.hover" },
              }}
            >
              {label}
            </Button>
          ))}

          <Button
            component={Link}
            href="/video"
            size="small"
            variant="contained"
            endIcon={<ArrowForwardIcon fontSize="small" />}
            sx={{ fontSize: "0.8rem", px: 2, borderRadius: "20px", whiteSpace: "nowrap" }}
          >
            Open App
          </Button>

          {onToggleColorMode && (
            <Tooltip
              title={colorMode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              <IconButton
                onClick={onToggleColorMode}
                size="small"
                aria-label={
                  colorMode === "dark" ? "Switch to light mode" : "Switch to dark mode"
                }
                sx={{
                  border: "1px solid",
                  borderColor: "divider",
                  color: "text.secondary",
                  "&:hover": { color: "text.primary", bgcolor: "action.hover" },
                }}
              >
                {colorMode === "dark" ? (
                  <LightModeIcon fontSize="small" />
                ) : (
                  <DarkModeIcon fontSize="small" />
                )}
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </Toolbar>
    </AppBar>
  );
};

export default SiteHeader;
