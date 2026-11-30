import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const CSP_PLACEHOLDER = "'sha256-__CSP_SCRIPT_HASHES__'"; // looks like a hash, so the singlefile plugin's CSP check stays quiet

// The app ships as ONE self-contained index.html (JS + CSS inline). That is what makes the
// "editable copy" download work: the page can clone itself (see src/pristine.js).
//
// Content-Security-Policy: index.html carries a CSP <meta> whose script-src lists the sha256 of
// every inline script. The hashes are computed after the single-file inlining (closeBundle), and
// the meta is removed in dev (Vite's dev server injects its own scripts).
function cspScriptHashes() {
  let outDir;
  return {
    name: 'lumiere-csp-hashes',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        return ctx.server ? html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\s*/, '') : html;
      }
    },
    closeBundle() {
      const file = resolve(outDir, 'index.html');
      let html = readFileSync(file, 'utf8');
      if (!html.includes(CSP_PLACEHOLDER)) throw new Error('CSP placeholder missing from built index.html');
      const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*type="application\/json")[^>]*>([\s\S]*?)<\/script>/g)]
        .map(([, code]) => `'sha256-${createHash('sha256').update(code, 'utf8').digest('base64')}'`);
      if (!hashes.length) throw new Error('no inline scripts found to hash');
      html = html.replace(CSP_PLACEHOLDER, hashes.join(' '));
      writeFileSync(file, html);
    }
  };
}

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version)
  },
  plugins: [viteSingleFile(), cspScriptHashes()],
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    reportCompressedSize: false
  },
  test: {
    include: ['tests/unit/**/*.test.js'],
    environment: 'node'
  }
});
