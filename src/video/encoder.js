// Offline, frame-exact MP4 export with WebCodecs (#2).
//
// Each frame is drawn with drawDesign() at exactly t = i / fps and handed to a VideoEncoder (H.264),
// then muxed by mp4.js. Unlike real-time MediaRecorder capture, slow devices or a background tab
// can't drop frames or stretch the timing, and the result is always MP4.
import { canvasSizeFor, drawDesign } from '../render/renderer.js';
import { muxH264 } from './mp4.js';

export const VIDEO_FPS = 30;

// scale: fraction of the 1080-wide design size. Bitrates suit graphics + photos with gentle motion.
export const VIDEO_PRESETS = Object.freeze({
  reel: { label: 'Reels 1080p', scale: 1, bitrate: 8_000_000, suffix: 'reel' },
  small: { label: '720p', scale: 2 / 3, bitrate: 2_500_000, suffix: '720p' }
});

// H.264 High, Main, Baseline at level 4.0 (covers 1080x1920 @ 30fps).
const H264_CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028'];

export class VideoUnsupportedError extends Error {}
export class ReorderedFramesError extends Error {}

const even = n => Math.max(2, Math.round(n / 2) * 2);

export function outputSize(aspectRatio, preset) {
  const { w, h } = canvasSizeFor(aspectRatio);
  return { width: even(w * preset.scale), height: even(h * preset.scale) };
}

// The first supported encoder config, or null (no WebCodecs, or no H.264 encoder).
export async function pickH264Config(width, height, bitrate, latencyMode = 'quality') {
  if (typeof globalThis.VideoEncoder !== 'function' || typeof globalThis.VideoFrame !== 'function') return null;
  for (const codec of H264_CODECS) {
    const config = { codec, width, height, bitrate, framerate: VIDEO_FPS, latencyMode, avc: { format: 'avc' } };
    try {
      const { supported } = await VideoEncoder.isConfigSupported(config);
      if (supported) return config;
    } catch (err) {
      // try the next profile
    }
  }
  return null;
}

// Yield to the event loop without timers (setTimeout is throttled to 1/s in background tabs).
const channel = typeof MessageChannel === 'function' ? new MessageChannel() : null;
const waiting = [];
if (channel) channel.port1.onmessage = () => { const next = waiting.shift(); if (next) next(); };
const yieldToEventLoop = () => new Promise(resolve => {
  if (!channel) { setTimeout(resolve, 0); return; }
  waiting.push(resolve);
  channel.port2.postMessage(0);
});

// Backpressure: don't queue more than `max` frames in the encoder.
function waitForEncoderQueue(encoder, max) {
  if (encoder.encodeQueueSize <= max) return Promise.resolve();
  return new Promise(resolve => {
    const check = () => {
      if (encoder.encodeQueueSize > max) return;
      encoder.removeEventListener('dequeue', check);
      clearInterval(poll);
      resolve();
    };
    encoder.addEventListener('dequeue', check);
    const poll = setInterval(check, 15); // for engines without the dequeue event
  });
}

const copyBytes = source => {
  const view = source instanceof ArrayBuffer ? new Uint8Array(source) : new Uint8Array(source.buffer, source.byteOffset, source.byteLength);
  return view.slice();
};

/**
 * Renders and encodes `design` (a doc snapshot) to an MP4 Blob.
 * onProgress(fraction 0..1) is called as frames are encoded. Abort with `signal`.
 * Throws VideoUnsupportedError (no H.264 encoder), ReorderedFramesError (B-frames), or AbortError.
 */
export async function encodeDesignVideo(design, { preset = VIDEO_PRESETS.reel, latencyMode = 'quality', onProgress, signal } = {}) {
  const { width, height } = outputSize(design.aspectRatio, preset);
  const config = await pickH264Config(width, height, preset.bitrate, latencyMode);
  if (!config) throw new VideoUnsupportedError('No H.264 video encoder in this browser');

  const full = canvasSizeFor(design.aspectRatio);
  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = full.w;
  frameCanvas.height = full.h;
  let output = frameCanvas;
  if (width !== full.w || height !== full.h) {
    output = document.createElement('canvas');
    output.width = width;
    output.height = height;
  }
  const outputCtx = output.getContext('2d');
  outputCtx.imageSmoothingQuality = 'high';

  const samples = [];
  let description = null;
  let failure = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      if (!description && meta && meta.decoderConfig && meta.decoderConfig.description) {
        description = copyBytes(meta.decoderConfig.description);
      }
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push({ data, key: chunk.type === 'key', timestamp: chunk.timestamp });
    },
    error: err => { failure = err; }
  });

  const frameCount = Math.round(design.motion.duration * VIDEO_FPS);
  const frameMicros = 1e6 / VIDEO_FPS;
  try {
    encoder.configure(config);
    for (let i = 0; i < frameCount; i++) {
      if (signal && signal.aborted) throw new DOMException('Video export cancelled', 'AbortError');
      if (failure) throw failure;
      drawDesign(frameCanvas, design, i / VIDEO_FPS);
      if (output !== frameCanvas) outputCtx.drawImage(frameCanvas, 0, 0, width, height);
      const frame = new VideoFrame(output, { timestamp: Math.round(i * frameMicros), duration: Math.round(frameMicros) });
      encoder.encode(frame, { keyFrame: i % (VIDEO_FPS * 2) === 0 }); // keyframe every 2 s
      frame.close();
      await waitForEncoderQueue(encoder, 6);
      if (onProgress && (i % 3 === 0 || i === frameCount - 1)) onProgress((i + 1) / frameCount);
      if (i % 2 === 0) await yieldToEventLoop(); // keep the UI (progress, Cancel) responsive
    }
    await encoder.flush();
    if (failure) throw failure;
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }

  if (samples.length !== frameCount) throw new Error(`encoder returned ${samples.length} of ${frameCount} frames`);
  for (let i = 1; i < samples.length; i++) {
    if (samples[i].timestamp <= samples[i - 1].timestamp) throw new ReorderedFramesError('encoder produced B-frames');
  }
  const bytes = muxH264({ width, height, fps: VIDEO_FPS, description, samples });
  return new Blob([bytes], { type: 'video/mp4' });
}
