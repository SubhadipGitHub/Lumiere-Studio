import { commitDoc, doc, endCoalescing, session } from '../model/store.js';
import { canvas } from '../render/renderer.js';
import { currentTemplate } from './controls.js';

// Canvas drag state (session-only)
export let dragState = {
  active: false,
  slotIndex: -1,
  startX: 0,
  startY: 0,
  initialPanX: 0,
  initialPanY: 0,
  panelW: 1,
  panelH: 1
};


// --- 10. INTERACTIVE CANVAS DRAG-TO-PAN & WHEEL-TO-ZOOM ---

export function getCanvasCoordinates(e) {
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  return {
    x: ((clientX - rect.left) / rect.width) * canvas.width,
    y: ((clientY - rect.top) / rect.height) * canvas.height
  };
}

export function findSlotAtPoint(pos) {
  const pad = doc.borderWidth * 2.4;
  const rects = currentTemplate().getRects(canvas.width, canvas.height, pad);
  for (let i = rects.length - 1; i >= 0; i--) {
    const r = rects[i];
    if (pos.x >= r.x && pos.x <= r.x + r.w && pos.y >= r.y && pos.y <= r.y + r.h) {
      return { index: i, rect: r };
    }
  }
  return null;
}

export function handlePointerDown(e) {
  if (session.playback.isRecording) return;
  const pos = getCanvasCoordinates(e);
  const hit = findSlotAtPoint(pos);
  if (hit) {
    endCoalescing(); // each drag is its own undo step
    dragState = {
      active: true,
      slotIndex: hit.index,
      startX: pos.x,
      startY: pos.y,
      initialPanX: doc.photos[hit.index].panX,
      initialPanY: doc.photos[hit.index].panY,
      panelW: hit.rect.w,
      panelH: hit.rect.h
    };
  }
}

export function handlePointerMove(e) {
  if (!dragState.active) return;
  e.preventDefault();
  const pos = getCanvasCoordinates(e);
  const dx = (pos.x - dragState.startX) / dragState.panelW;
  const dy = (pos.y - dragState.startY) / dragState.panelH;
  const idx = dragState.slotIndex;
  commitDoc(d => {
    d.photos[idx].panX = Math.max(-0.5, Math.min(0.5, dragState.initialPanX + dx));
    d.photos[idx].panY = Math.max(-0.5, Math.min(0.5, dragState.initialPanY + dy));
  }, { key: `drag-${idx}`, coalesceMs: Infinity });
}

export function handlePointerUp() {
  if (dragState.active) {
    dragState.active = false;
    endCoalescing();
  }
}

export function handleCanvasWheel(e) {
  if (session.playback.isRecording) return;
  e.preventDefault();
  const hit = findSlotAtPoint(getCanvasCoordinates(e));
  if (!hit) return;
  const idx = hit.index;
  const delta = e.deltaY < 0 ? 0.06 : -0.06;
  commitDoc(d => {
    d.photos[idx].scale = Math.max(0.8, Math.min(2.5, d.photos[idx].scale + delta));
  }, { key: `wheel-${idx}` });
}
