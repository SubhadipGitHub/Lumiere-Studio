// Direct manipulation on the preview: drag a panel to reposition its photo, pinch (touch) or
// scroll (mouse/trackpad) over it to zoom. Pointer Events cover mouse, pen and touch.
// Each gesture is one undo step (commitDoc with a per-gesture key and coalesceMs: Infinity).
import { commitDoc, doc, endCoalescing, session } from '../model/store.js';
import { panelAt } from '../render/geometry.js';
import { canvas } from '../render/stage.js';
import { pickColorAt } from './app.js';
import { currentTemplate } from './controls.js';

const MIN_SCALE = 0.8;
const MAX_SCALE = 2.5;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function getCanvasCoordinates(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * canvas.width,
    y: ((e.clientY - rect.top) / rect.height) * canvas.height
  };
}

// Topmost panel under the point, respecting rotation and arch/heart shapes (#17).
export function findSlotAtPoint(pos) {
  const rects = currentTemplate().getRects(canvas.width, canvas.height, doc.borderWidth * 2.4);
  return panelAt(rects, pos.x, pos.y);
}

const pointers = new Map(); // pointerId -> canvas coords
let gesture = null;         // { slot, rect, mode: 'pan' | 'pinch', ...start values }

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

// (Re)start the gesture from the current pointers, so lifting or adding a finger never jumps.
function beginGesture(slot, rect) {
  const pts = [...pointers.values()];
  const photo = doc.photos[slot];
  const base = { slot, rect, startPanX: photo.panX, startPanY: photo.panY, startScale: photo.scale, key: `gesture-${Date.now()}` };
  gesture = pts.length >= 2
    ? { ...base, mode: 'pinch', startDist: Math.max(1, distance(pts[0], pts[1])), startMid: midpoint(pts[0], pts[1]) }
    : { ...base, mode: 'pan', start: pts[0] };
}

function onPointerDown(e) {
  if (session.playback.isRecording) return;
  const pos = getCanvasCoordinates(e);
  if (session.pickingColor) {
    e.preventDefault();
    pickColorAt(pos);
    return;
  }
  if (!gesture) {
    const hit = findSlotAtPoint(pos);
    if (!hit) return;
    pointers.set(e.pointerId, pos);
    endCoalescing(); // a new gesture is a new undo step
    beginGesture(hit.index, hit.rect);
  } else {
    pointers.set(e.pointerId, pos);
    beginGesture(gesture.slot, gesture.rect); // second finger: switch to pinch
  }
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events have no capture */ }
  e.preventDefault();
}

function onPointerMove(e) {
  if (!gesture || !pointers.has(e.pointerId)) return;
  e.preventDefault();
  pointers.set(e.pointerId, getCanvasCoordinates(e));
  const pts = [...pointers.values()];
  const { slot, rect } = gesture;
  if (gesture.mode === 'pinch' && pts.length >= 2) {
    const mid = midpoint(pts[0], pts[1]);
    const scale = clamp(gesture.startScale * distance(pts[0], pts[1]) / gesture.startDist, MIN_SCALE, MAX_SCALE);
    commitDoc(d => {
      d.photos[slot].scale = scale;
      d.photos[slot].panX = clamp(gesture.startPanX + (mid.x - gesture.startMid.x) / rect.w, -0.5, 0.5);
      d.photos[slot].panY = clamp(gesture.startPanY + (mid.y - gesture.startMid.y) / rect.h, -0.5, 0.5);
    }, { key: gesture.key, coalesceMs: Infinity });
  } else if (gesture.mode === 'pan') {
    const p = pts[0];
    commitDoc(d => {
      d.photos[slot].panX = clamp(gesture.startPanX + (p.x - gesture.start.x) / rect.w, -0.5, 0.5);
      d.photos[slot].panY = clamp(gesture.startPanY + (p.y - gesture.start.y) / rect.h, -0.5, 0.5);
    }, { key: gesture.key, coalesceMs: Infinity });
  }
}

function onPointerEnd(e) {
  if (!pointers.delete(e.pointerId) || !gesture) return;
  if (pointers.size === 0) {
    gesture = null;
    endCoalescing();
  } else {
    const key = gesture.key;
    beginGesture(gesture.slot, gesture.rect); // pinch -> pan with the remaining finger
    gesture.key = key;                        // ... still the same undo step
  }
}

// Mouse wheel / trackpad zoom. Only a wheel over a panel is captured; elsewhere the page scrolls (#18).
export function handleCanvasWheel(e) {
  if (session.playback.isRecording) return;
  const hit = findSlotAtPoint(getCanvasCoordinates(e));
  if (!hit) return;
  e.preventDefault();
  const idx = hit.index;
  const delta = e.deltaY < 0 ? 0.06 : -0.06;
  commitDoc(d => {
    d.photos[idx].scale = clamp(d.photos[idx].scale + delta, MIN_SCALE, MAX_SCALE);
  }, { key: `wheel-${idx}` });
}

export function bindCanvasGestures() {
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerEnd);
  window.addEventListener('pointercancel', onPointerEnd);
  canvas.addEventListener('wheel', handleCanvasWheel, { passive: false });
}
