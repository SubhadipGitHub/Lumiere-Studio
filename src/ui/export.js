import { buildEditableHtml, buildProjectZip, fileSlug } from '../io/project.js';
import { createZip } from '../io/zip.js';
import { pct } from '../model/sliders.js';
import { doc, session } from '../model/store.js';
import { canvas, renderToCanvas, syncTimelineUI } from '../render/stage.js';
import { closeMenus, showToast, updateHistoryButtons, updatePlayPauseIcons } from './app.js';
import { addDays, daysUntil, hasCountdown, localIsoDate } from '../model/countdown.js';
import { ReorderedFramesError, VIDEO_PRESETS, encodeDesignVideo, outputSize, pickH264Config } from '../video/encoder.js';

// --- 11. VIDEO RECORDING & SNAPSHOT EXPORT ---

export let mediaRecorder = null;
export let recordedChunks = [];
export let exportCancelled = false;
export let recordProgressTimer = null;

export function triggerDownload(url, filename) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function exportSnapshotPNG() {
  if (session.playback.isRecording) return;
  try {
    // Poster frame (the user's own framing, fully visible text), rendered offscreen.
    renderToCanvas(doc, session.playback.elapsed, { poster: true }).toBlob((blob) => {
      if (!blob) {
        showToast('Unable to save the snapshot in this browser.', 'error');
        return;
      }
      downloadBlob(blob, `${fileSlug()}-${doc.aspectRatio.replace(':', 'x')}.png`);
      showToast('High-resolution PNG snapshot saved!');
    }, 'image/png');
  } catch (err) {
    showToast('Unable to save the snapshot in this browser.', 'error');
  }
}

// Tests (and future integrations) can intercept downloads: setDownloadHook(fn) / setDownloadHook(null).
let downloadHook = null;
export function setDownloadHook(fn) {
  downloadHook = typeof fn === 'function' ? fn : null;
}

export function downloadBlob(blob, filename) {
  if (downloadHook) {
    downloadHook(blob, filename);
    return;
  }
  const url = URL.createObjectURL(blob);
  triggerDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// The same design as PNG posters at every aspect ratio, zipped. Each size renders a copy of the
// design offscreen: the live preview and the design itself are never touched.
export const VARIANT_SIZES = [
  { ratio: '9:16', label: '9x16-reel' },
  { ratio: '4:5', label: '4x5-post' },
  { ratio: '1:1', label: '1x1-square' }
];

export async function exportVariantPack() {
  if (session.playback.isRecording) return;
  try {
    const results = await Promise.all(VARIANT_SIZES.map(({ ratio, label }) => {
      const variant = { ...JSON.parse(JSON.stringify(doc)), aspectRatio: ratio };
      const rendered = renderToCanvas(variant, session.playback.elapsed, { poster: true });
      return new Promise(resolve => rendered.toBlob(blob => resolve({ blob, label }), 'image/png'));
    }));
    if (results.some(r => !r.blob)) throw new Error('toBlob failed');
    const slug = fileSlug();
    const files = [];
    for (const { blob, label } of results) {
      files.push({ name: `${slug}-${label}.png`, data: new Uint8Array(await blob.arrayBuffer()) });
    }
    downloadBlob(createZip(files), `${slug}-all-sizes.zip`);
    showToast('All three sizes saved as a ZIP: reel, post and square.');
  } catch (err) {
    showToast('Couldn’t create the size pack in this browser.', 'error');
  }
}

export async function exportProjectFile() {
  if (session.playback.isRecording) return;
  try {
    downloadBlob(await buildProjectZip(), `${fileSlug()}.lumiere`);
    showToast('Project saved. Open it here anytime (Save → Open a project) to keep editing.');
  } catch (err) {
    console.warn('Project export failed', err);
    showToast('Couldn’t save the project file in this browser.', 'error');
  }
}

export async function exportEditableHtml() {
  if (session.playback.isRecording) return;
  try {
    const html = await buildEditableHtml();
    downloadBlob(new Blob([html], { type: 'text/html' }), `${fileSlug()}-editable.html`);
    showToast('Editable copy saved. Open the file in any browser to keep editing or share it.');
  } catch (err) {
    console.warn('Editable copy export failed', err);
    showToast('Couldn’t create the editable copy in this browser.', 'error');
  }
}

// Countdown series: one JPEG per day from today down to "1 day to go", each rendered as of that day
// (JPEG keeps a month of images around 20 MB instead of ~100 MB of PNGs).
export const MAX_SERIES_DAYS = 30;

export async function exportCountdownSeries() {
  if (session.playback.isRecording) return;
  const q = doc.quote;
  if (!q.weddingDate) {
    showToast('Set your wedding date in the Quotes tab first.', 'error');
    return;
  }
  if (![q.eyebrow, q.headline, q.coupleNames, q.subcaption].some(hasCountdown)) {
    showToast('Add {days} to a line of your quote, so each image shows its own number.', 'error');
    return;
  }
  const remaining = daysUntil(q.weddingDate, localIsoDate());
  if (remaining === 0) {
    showToast('The wedding date is today or has passed, so there is nothing left to count down.', 'error');
    return;
  }
  const count = Math.min(remaining, MAX_SERIES_DAYS);
  const design = JSON.parse(JSON.stringify(doc));
  const slug = fileSlug();
  showToast(`Creating ${count} countdown image${count === 1 ? '' : 's'}…`);
  try {
    const files = [];
    for (let k = count; k >= 1; k--) {
      const day = renderToCanvas(design, 0, { poster: true, asOf: addDays(q.weddingDate, -k) });
      const blob = await new Promise(resolve => day.toBlob(resolve, 'image/jpeg', 0.92));
      files.push({ name: `${slug}-${String(k).padStart(2, '0')}-days-to-go.jpg`, data: new Uint8Array(await blob.arrayBuffer()) });
    }
    downloadBlob(createZip(files), `${slug}-countdown-series.zip`);
    showToast(`Saved ${count} countdown image${count === 1 ? '' : 's'}, one per day until the wedding.`);
  } catch (err) {
    console.warn('Countdown series failed', err);
    showToast('Couldn’t create the countdown series in this browser.', 'error');
  }
}

// "PNG of this moment": the frame at the playhead exactly as it moves, with the quote fully shown.
export function exportFramePNG() {
  if (session.playback.isRecording) return;
  const at = session.playback.elapsed;
  renderToCanvas(doc, at, { fullText: true }).toBlob((blob) => {
    if (!blob) {
      showToast('Unable to save the snapshot in this browser.', 'error');
      return;
    }
    downloadBlob(blob, `${fileSlug()}-${doc.aspectRatio.replace(':', 'x')}-at-${at.toFixed(1)}s.png`);
    showToast(`Saved the frame at ${at.toFixed(1)}s as a PNG.`);
  }, 'image/png');
}

// --- Video: offline WebCodecs MP4 (preferred), real-time MediaRecorder as the fallback ---
let offlineExport = null; // AbortController while an offline export runs

function showOfflineProgress(fraction, duration) {
  document.getElementById('recordProgressBar').style.width = `${Math.round(fraction * 100)}%`;
  document.getElementById('recordTimeLabel').textContent = `${(fraction * duration).toFixed(1)}s / ${duration.toFixed(1)}s`;
}

/**
 * Exports the design as a video. presetKey: 'reel' (1080p) or 'small' (720p).
 * Uses frame-exact offline encoding where WebCodecs has H.264; otherwise records in real time.
 */
export async function exportVideo(presetKey = 'reel') {
  if (session.playback.isRecording) return;
  const preset = VIDEO_PRESETS[presetKey] || VIDEO_PRESETS.reel;
  const design = JSON.parse(JSON.stringify(doc)); // snapshot: the export never sees later edits
  const { width, height } = outputSize(design.aspectRatio, preset);

  // Lock and show the overlay right away: the browser's first encoder check can take ~1.5 s.
  const controller = new AbortController();
  offlineExport = controller;
  const wasPlaying = session.playback.isPlaying;
  session.playback.isRecording = true; // same locks as a recording: no edits, undo or menus
  session.playback.isPlaying = false;  // the preview pauses (and stops drawing) while frames render
  session.offlineExport = true;
  updatePlayPauseIcons();
  setExportLock(true);
  document.getElementById('recordTimeLabel').textContent = 'Preparing the video encoder…';

  if (!(await pickH264Config(width, height, preset.bitrate))) {
    offlineExport = null;
    session.offlineExport = false;
    session.playback.isRecording = false;
    session.playback.isPlaying = wasPlaying;
    setExportLock(false);
    if (controller.signal.aborted) return; // cancelled while preparing
    if (presetKey !== 'reel') showToast('This browser can’t make the smaller MP4, so it records the full-size video instead.', 'error');
    startVideoRecording();
    return;
  }

  try {
    const onProgress = f => showOfflineProgress(f, design.motion.duration);
    let blob;
    try {
      blob = await encodeDesignVideo(design, { preset, signal: controller.signal, onProgress });
    } catch (err) {
      if (!(err instanceof ReorderedFramesError)) throw err;
      blob = await encodeDesignVideo(design, { preset, latencyMode: 'realtime', signal: controller.signal, onProgress });
    }
    downloadBlob(blob, `${fileSlug()}-${preset.suffix}.mp4`);
    const mb = (blob.size / 1048576).toFixed(1);
    showToast(`Your ${design.motion.duration}s video is ready (MP4, ${width}×${height}, ${mb} MB).`);
  } catch (err) {
    if (err && err.name === 'AbortError') {
      showToast('Video export cancelled.');
    } else {
      console.warn('Video export failed', err);
      showToast('Couldn’t create the video in this browser. Try again, or use Save → PNG.', 'error');
    }
  } finally {
    offlineExport = null;
    session.offlineExport = false;
    session.playback.isRecording = false;
    session.playback.isPlaying = wasPlaying;
    session.playback.lastTimestamp = 0;
    updatePlayPauseIcons();
    setExportLock(false);
  }
}

// While exporting, everything that could change the recorded frames is made inert.
export function setExportLock(locked) {
  ['controlPanel', 'playbackBar'].forEach(id => {
    const el = document.getElementById(id);
    el.toggleAttribute('inert', locked);
    el.classList.toggle('opacity-50', locked);
    el.classList.toggle('pointer-events-none', locked);
  });
  document.getElementById('btnSaveMenu').disabled = locked;
  document.getElementById('btnSettings').disabled = locked;
  if (locked) closeMenus();
  updateHistoryButtons(); // undo/redo are disabled while isRecording

  document.getElementById('recordingOverlay').classList.toggle('hidden', !locked);
  document.getElementById('exportBtnText').textContent = locked ? 'Cancel Export' : 'Export Video';
  const dot = document.getElementById('recordDot');
  dot.classList.toggle('animate-ping', locked);
  dot.classList.toggle('bg-rose-500', locked);
  if (!locked) {
    document.getElementById('recordProgressBar').style.width = '0%';
  }
}

export function updateRecordProgress() {
  const pct = Math.min(100, (session.playback.elapsed / doc.motion.duration) * 100);
  document.getElementById('recordProgressBar').style.width = `${pct}%`;
  document.getElementById('recordTimeLabel').textContent =
    `${session.playback.elapsed.toFixed(1)}s / ${doc.motion.duration.toFixed(1)}s`;
}

export function finishRecording() {
  session.playback.isRecording = false;
  clearInterval(recordProgressTimer);
  recordProgressTimer = null;
  setExportLock(false);
}

export function startVideoRecording() {
  if (session.playback.isRecording) return;

  if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
    showToast('Video export is not supported in this browser. Try Save → PNG instead.', 'error');
    return;
  }

  let supportedMime = '';
  try {
    const stream = canvas.captureStream(30);
    const mimeTypes = [
      'video/mp4;codecs=avc1',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    supportedMime = mimeTypes.find(m => MediaRecorder.isTypeSupported(m)) || '';
    mediaRecorder = supportedMime
      ? new MediaRecorder(stream, { mimeType: supportedMime, videoBitsPerSecond: 7000000 })
      : new MediaRecorder(stream);
  } catch (err) {
    showToast('Could not start the video encoder. Try Save PNG instead.', 'error');
    return;
  }

  recordedChunks = [];
  exportCancelled = false;

  mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) recordedChunks.push(e.data);
  };

  mediaRecorder.onerror = () => {
    exportCancelled = true;
    showToast('Video export failed in this browser. Try again, or use Save PNG.', 'error');
    stopVideoRecording();
  };

  mediaRecorder.onstop = () => {
    mediaRecorder.stream.getTracks().forEach(track => track.stop());
    finishRecording();
    if (exportCancelled) {
      recordedChunks = [];
      return;
    }
    const ext = supportedMime.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(recordedChunks, { type: supportedMime || 'video/webm' });
    recordedChunks = [];
    const url = URL.createObjectURL(blob);
    triggerDownload(url, `lumiere-prewedding-reel-${Date.now()}.${ext}`);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    showToast(ext === 'mp4'
      ? `Your ${doc.motion.duration}s pre-wedding reel (MP4) is ready!`
      : `Your ${doc.motion.duration}s reel is ready as WebM. Some apps (e.g. Instagram) need MP4, so you may have to convert it.`);
  };

  session.playback.elapsed = 0;
  session.playback.isPlaying = true;
  session.playback.isRecording = true;
  updatePlayPauseIcons();
  syncTimelineUI();
  setExportLock(true);
  updateRecordProgress();

  try {
    mediaRecorder.start(100);
  } catch (err) {
    finishRecording();
    showToast('Could not start the video encoder. Try Save PNG instead.', 'error');
    return;
  }
  recordProgressTimer = setInterval(updateRecordProgress, 80);
}

export function stopVideoRecording() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }
}

export function cancelVideoRecording() {
  if (!session.playback.isRecording) return;
  if (offlineExport) {
    offlineExport.abort(); // exportVideo() reports the cancellation and unlocks the UI
    return;
  }
  exportCancelled = true;
  stopVideoRecording();
  showToast('Video export cancelled.');
}

// rAF stops in hidden tabs. Restart the clock on return so the timeline doesn't jump, and pause
// the encoder while hidden so an export doesn't get a frozen segment.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) session.playback.lastTimestamp = 0;
  if (!session.playback.isRecording || !mediaRecorder) return;
  if (document.hidden && mediaRecorder.state === 'recording') {
    mediaRecorder.pause();
  } else if (!document.hidden && mediaRecorder.state === 'paused') {
    mediaRecorder.resume();
  }
});
