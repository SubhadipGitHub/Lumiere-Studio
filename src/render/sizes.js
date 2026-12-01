// Output canvas size for each aspect ratio (always 1080 wide). Pure.
export function canvasSizeFor(aspectRatio) {
  if (aspectRatio === '9:16') return { w: 1080, h: 1920 };
  if (aspectRatio === '4:5') return { w: 1080, h: 1350 };
  return { w: 1080, h: 1080 };
}
