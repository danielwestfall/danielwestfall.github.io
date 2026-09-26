const path = require("path");

// Portfolio build: a fully static export served by GitHub Pages under
// codea11y.dev/equiviewer/. There are no API routes or middleware.
const basePath = process.env.EQUIVIEWER_BASE_PATH ?? "/equiviewer";

module.exports = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  reactStrictMode: true,
  outputFileTracingRoot: path.resolve(__dirname),
};
