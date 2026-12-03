// Full-screen preview: the design as large as the screen allows, the way it looks when posted
// (a 9:16 reel fills a phone screen edge to edge). The page enters browser full screen where it
// can (no element full screen on iPhone: the modal dialog still covers the whole viewport).
//
// Frames are mirrored from the live preview canvas (one drawImage per frame), so this view is
// always exactly what the studio renders, playback included. Preview only: exports never see it.
import { doc, session } from '../model/store.js';
import { canvas, formatSeconds, syncTimelineUI } from '../render/stage.js';
import { applySafeZones, toggleSafeZones, updatePlayPauseIcons } from './app.js';

const RATIO_NAMES = { '9:16': '9:16 Reel', '4:5': '4:5 Post', '1:1': '1:1 Square' };
const HIDE_AFTER_MS = 2600;
const $ = id => document.getElementById(id);

let hideTimer = null;
let enteredBrowserFullscreen = false;

const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;

export function openFullscreenPreview() {
  const dialog = $('fullscreenDialog');
  if (session.playback.isRecording || dialog.open || document.querySelector('dialog[open]')) return;
  session.fullscreenPreview = true;
  document.body.classList.add('overflow-hidden');
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
  layoutFullscreen();
  drawFullscreenFrame();
  syncFullscreenUI();
  showControls();
  $('fsBtnPlayPause').focus({ preventScroll: true });
  // Browser full screen needs a user gesture; without one (or without support) the dialog alone covers the viewport.
  const root = document.documentElement;
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  if (request && !fullscreenElement()) {
    try {
      const pending = request.call(root, { navigationUI: 'hide' });
      if (pending && typeof pending.catch === 'function') pending.catch(() => {});
    } catch (err) { /* not allowed here: stay in the in-page view */ }
  }
}

export function closeFullscreenPreview() {
  const dialog = $('fullscreenDialog');
  if (dialog.open) dialog.close();
}

function onClosed() {
  session.fullscreenPreview = false;
  document.body.classList.remove('overflow-hidden');
  clearTimeout(hideTimer);
  if (fullscreenElement()) {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    try {
      const pending = exit && exit.call(document);
      if (pending && typeof pending.catch === 'function') pending.catch(() => {});
    } catch (err) { /* already left */ }
  }
  enteredBrowserFullscreen = false;
  $('btnFullscreen').focus({ preventScroll: true });
}

// The frame keeps the design's aspect ratio at the largest size that fits (edge to edge on phones).
export function layoutFullscreen() {
  const pad = window.innerWidth < 640 ? 0 : 24;
  const availW = Math.max(1, window.innerWidth - pad * 2);
  const availH = Math.max(1, window.innerHeight - pad * 2);
  const ratio = canvas.width / canvas.height;
  let w = availW;
  let h = w / ratio;
  if (h > availH) {
    h = availH;
    w = h * ratio;
  }
  const frame = $('fsFrame');
  frame.style.width = `${Math.floor(w)}px`;
  frame.style.height = `${Math.floor(h)}px`;
}

// Called by the animation loop after each live frame while the view is open.
export function drawFullscreenFrame() {
  const out = $('fullscreenCanvas');
  if (out.width !== canvas.width || out.height !== canvas.height) {
    out.width = canvas.width;
    out.height = canvas.height;
    layoutFullscreen();
    syncFullscreenUI();
  }
  out.getContext('2d').drawImage(canvas, 0, 0);
  const { elapsed } = session.playback;
  const duration = doc.motion.duration;
  $('fsScrubber').value = Math.round((elapsed / duration) * 1000);
  $('fsTime').textContent = `${formatSeconds(elapsed)} / ${formatSeconds(duration)}`;
}

export function syncFullscreenUI() {
  if (!session.fullscreenPreview) return;
  const playing = session.playback.isPlaying;
  $('fsIconPause').classList.toggle('hidden', !playing);
  $('fsIconPlay').classList.toggle('hidden', playing);
  $('fsBtnPlayPause').setAttribute('aria-label', playing ? 'Pause (Space)' : 'Play (Space)');
  $('fsRatioLabel').textContent = `${RATIO_NAMES[doc.aspectRatio] || doc.aspectRatio} · ${canvas.width} × ${canvas.height}`;
  $('fullscreenCanvas').setAttribute('aria-label', canvas.getAttribute('aria-label') || 'Design preview');
  applySafeZones(); // also paints the full-screen safe-zone button and overlay
}

// --- Auto-hiding controls (stay visible while paused or while a control has keyboard focus) ---

function controlsVisible() {
  return !$('fsTopBar').classList.contains('opacity-0');
}

function setControlsVisible(on) {
  ['fsTopBar', 'fsBottomBar'].forEach(id => {
    $(id).classList.toggle('opacity-0', !on);
    $(id).classList.toggle('pointer-events-none', !on);
  });
  $('fullscreenDialog').classList.toggle('cursor-none', !on);
}

function showControls() {
  setControlsVisible(true);
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    const focused = document.activeElement;
    const keyboardFocus = focused && focused.closest('.fs-bar') && focused.matches(':focus-visible');
    if (session.playback.isPlaying && !keyboardFocus && session.fullscreenPreview) setControlsVisible(false);
  }, HIDE_AFTER_MS);
}

function togglePlay() {
  if (session.playback.isRecording) return;
  session.playback.isPlaying = !session.playback.isPlaying;
  updatePlayPauseIcons();
  syncFullscreenUI();
  showControls();
}

function replay() {
  if (session.playback.isRecording) return;
  session.playback.elapsed = 0;
  session.playback.isPlaying = true;
  updatePlayPauseIcons();
  syncTimelineUI();
  syncFullscreenUI();
  showControls();
}

export function bindFullscreenEvents() {
  const dialog = $('fullscreenDialog');
  $('btnFullscreen').addEventListener('click', openFullscreenPreview);
  $('fsBtnClose').addEventListener('click', closeFullscreenPreview);
  $('fsBtnPlayPause').addEventListener('click', togglePlay);
  $('fsBtnReplay').addEventListener('click', replay);
  $('fsBtnSafeZones').addEventListener('click', () => {
    toggleSafeZones();
    showControls();
  });
  $('fsScrubber').addEventListener('input', (e) => {
    if (session.playback.isRecording) return;
    session.playback.elapsed = (Number(e.target.value) / 1000) * doc.motion.duration;
    syncTimelineUI();
    showControls();
  });
  // A tap on the design first brings the controls back; once they are showing it plays / pauses.
  $('fullscreenCanvas').addEventListener('click', () => {
    if (!controlsVisible()) showControls();
    else togglePlay();
  });
  dialog.addEventListener('pointermove', showControls);
  dialog.addEventListener('pointerdown', (e) => { if (e.target !== $('fullscreenCanvas')) showControls(); });
  dialog.addEventListener('close', onClosed);
  dialog.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    showControls();
    const onControl = e.target.matches('button, input');
    const key = e.key.toLowerCase();
    if ((key === ' ' && !onControl) || key === 'k') {
      e.preventDefault();
      togglePlay();
    } else if (key === 'f') {
      e.preventDefault();
      closeFullscreenPreview();
    } else if (key === 'r') {
      replay();
    } else if (key === 's' && doc.aspectRatio === '9:16') {
      toggleSafeZones();
    }
  });
  // Leaving browser full screen (Esc there is consumed by the browser) also closes the view.
  const onFullscreenChange = () => {
    if (fullscreenElement()) enteredBrowserFullscreen = true;
    else if (enteredBrowserFullscreen) {
      enteredBrowserFullscreen = false;
      closeFullscreenPreview();
    }
    if (session.fullscreenPreview) layoutFullscreen();
  };
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);
  window.addEventListener('resize', () => { if (session.fullscreenPreview) layoutFullscreen(); });
}
