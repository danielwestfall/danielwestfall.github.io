// Copies the EquiViewer demo's static export (equiviewer/out) into the Astro
// build at dist/equiviewer, so GitHub Pages serves it at /equiviewer/.
// Run after `astro build` and `next build` (see "build" in package.json).
import { cpSync, existsSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('../equiviewer/out', import.meta.url));
const dest = fileURLToPath(new URL('../dist/equiviewer', import.meta.url));

if (!existsSync(src)) {
	console.error('equiviewer/out not found. Run `npm --prefix equiviewer run build` first.');
	process.exit(1);
}
rmSync(dest, { recursive: true, force: true });
cpSync(src, dest, { recursive: true });
console.log('Copied EquiViewer demo to dist/equiviewer/');
