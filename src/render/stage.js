// The live preview: the on-page canvas, its animation loop and timeline. Exports and thumbnails
// use renderToCanvas() instead, so they never disturb (or get disturbed by) the preview.
import { doc, session } from '../model/store.js';
import { stopVideoRecording } from '../ui/export.js';
import { updateSafeZoneWarning } from '../ui/app.js';
import { drawFullscreenFrame } from '../ui/fullscreen.js';
import { canvasSizeFor, drawDesign, drawDesignScaled } from './renderer.js';

export const canvas = document.getElementById('reelCanvas');
export const ctx = canvas.getContext('2d');

const WRAPPER_WIDTHS = {
  '9:16': 'max-w-[330px] sm:max-w-[360px]',
  '4:5': 'max-w-[370px] sm:max-w-[410px]',
  '1:1': 'max-w-[390px] sm:max-w-[440px]'
};

export function updateCanvasResolution() {
  const { w, h } = canvasSizeFor(doc.aspectRatio);
  canvas.width = w;
  canvas.height = h;
  document.getElementById('canvasStageWrapper').className =
    `relative flex items-center justify-center w-full ${WRAPPER_WIDTHS[doc.aspectRatio] || WRAPPER_WIDTHS['1:1']} transition-all duration-300`;
}

// Draws the current design into the live canvas at the playhead. opts.poster: see drawDesign.
export function renderFrame(opts = {}) {
  drawDesign(canvas, doc, session.playback.elapsed, opts);
  updateSafeZoneWarning();
}

// A fresh canvas with `design` drawn at `timeSec`: full resolution, or `scale` times it (thumbnails).
export function renderToCanvas(design, timeSec, { scale = 1, ...opts } = {}) {
  const { w, h } = canvasSizeFor(design.aspectRatio);
  const out = document.createElement('canvas');
  out.width = Math.round(w * scale);
  out.height = Math.round(h * scale);
  if (scale === 1) drawDesign(out, design, timeSec, opts);
  else drawDesignScaled(out, design, timeSec, opts);
  return out;
}

export function animationLoop(timestamp) {
  if (!session.playback.lastTimestamp) {
    session.playback.lastTimestamp = timestamp;
  }
  // Export records in real time, so wall-clock time must drive the timeline (clamping would turn
  // slow frames into a longer, slow-motion video). Preview is clamped to avoid visible jumps.
  // Hidden tabs are handled in the visibilitychange listener, which restarts the clock.
  const rawDt = Math.max(0, (timestamp - session.playback.lastTimestamp) / 1000);
  const dt = session.playback.isRecording ? rawDt : Math.min(rawDt, 0.25);
  session.playback.lastTimestamp = timestamp;

  if (session.playback.isPlaying) {
    session.playback.elapsed += dt;
    if (session.playback.elapsed >= doc.motion.duration) {
      if (session.playback.isRecording) {
        session.playback.elapsed = doc.motion.duration;
        stopVideoRecording();
      } else {
        session.playback.elapsed = 0;
      }
    }
    syncTimelineUI();
  }

  // Offline video export renders its own frames, and the template preview dialog draws its own
  // animation over a hidden preview: leave them the CPU.
  if (!session.offlineExport && !session.templatePreviewOpen) {
    renderFrame();
    if (session.fullscreenPreview) drawFullscreenFrame(); // mirror the frame into the full-screen view
  }
  requestAnimationFrame(animationLoop);
}

export function syncTimelineUI() {
  const ratio = session.playback.elapsed / doc.motion.duration;
  document.getElementById('timelineScrubber').value = Math.round(ratio * 1000);
  document.getElementById('currentTimeDisplay').textContent = formatSeconds(session.playback.elapsed);
  document.getElementById('totalTimeDisplay').textContent = formatSeconds(doc.motion.duration);
}

export function formatSeconds(sec) {
  const mins = Math.floor(sec / 60);
  const rem = (sec % 60).toFixed(1);
  return `${String(mins).padStart(2, '0')}:${rem.padStart(4, '0')}`;
}
