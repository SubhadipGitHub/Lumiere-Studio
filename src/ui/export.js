import { buildEditableHtml, buildProjectZip, fileSlug } from '../io/project.js';
import { createZip } from '../io/zip.js';
import { pct } from '../model/sliders.js';
import { doc, session } from '../model/store.js';
import { canvas, renderFrame, syncTimelineUI, updateCanvasResolution } from '../render/renderer.js';
import { closeMenus, showToast, updateHistoryButtons, updatePlayPauseIcons } from './app.js';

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
    // Poster frame: the user's own framing and fully visible text, whatever the playhead is.
    // toBlob snapshots the bitmap synchronously, so the next live frame can't leak in.
    renderFrame({ poster: true });
    canvas.toBlob((blob) => {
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

// The same design as PNG posters at every aspect ratio, zipped. The ratio is switched on the doc
// directly (not via commitDoc) because it is restored synchronously, before any frame is
// painted. toBlob copies each bitmap at call time, so all three captures are taken in one go.
export const VARIANT_SIZES = [
  { ratio: '9:16', label: '9x16-reel' },
  { ratio: '4:5', label: '4x5-post' },
  { ratio: '1:1', label: '1x1-square' }
];

export async function exportVariantPack() {
  if (session.playback.isRecording) return;
  const originalRatio = doc.aspectRatio;
  const captures = [];
  try {
    VARIANT_SIZES.forEach(({ ratio, label }) => {
      doc.aspectRatio = ratio;
      updateCanvasResolution();
      renderFrame({ poster: true });
      captures.push(new Promise(resolve => canvas.toBlob(blob => resolve({ blob, label }), 'image/png')));
    });
  } finally {
    doc.aspectRatio = originalRatio;
    updateCanvasResolution();
    renderFrame();
  }
  try {
    const results = await Promise.all(captures);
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
    showToast('Video recording is not supported in this browser. Try Save PNG instead.', 'error');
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
