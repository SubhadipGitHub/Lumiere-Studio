// Slider <-> doc bindings: the single place for each slider's scale factor, range and label format.
// Values are in slider units (e.g. 0-100 for a 0-1 doc value). min/max must match index.html (the
// smoke test checks); they are also the clamp range for validating imported designs.
export const pct = v => `${v}%`;
export const px = v => `${v}px`;

export const SLIDER_BINDINGS = [
  { id: 'borderWidthSlider', label: 'borderWidthVal', min: 0, max: 32, get: d => d.borderWidth, set: (d, v) => { d.borderWidth = v; }, fmt: px },
  { id: 'cornerRadiusSlider', label: 'cornerRadiusVal', min: 0, max: 48, get: d => d.cornerRadius, set: (d, v) => { d.cornerRadius = v; }, fmt: px },
  { id: 'textPosYSlider', label: 'textPosYVal', min: 7, max: 90, get: d => d.quote.posY * 100, set: (d, v) => { d.quote.posY = v / 100; }, fmt: pct },
  { id: 'fontSizeSlider', label: 'fontSizeVal', min: 65, max: 145, get: d => d.quote.sizeScale * 100, set: (d, v) => { d.quote.sizeScale = v / 100; }, fmt: pct },
  { id: 'letterSpacingSlider', label: 'letterSpacingVal', min: 0, max: 12, get: d => d.quote.letterSpacing, set: (d, v) => { d.quote.letterSpacing = v; }, fmt: px },
  { id: 'textGlowSlider', label: 'textGlowVal', min: 0, max: 100, get: d => d.quote.glow * 100, set: (d, v) => { d.quote.glow = v / 100; }, fmt: pct },
  { id: 'particleCountSlider', label: 'particleCountVal', min: 10, max: 120, get: d => d.effects.particleCount, set: (d, v) => { d.effects.particleCount = v; }, fmt: String },
  { id: 'sparkleSizeSlider', label: 'sparkleSizeVal', min: 50, max: 180, get: d => d.effects.sparkleSize * 100, set: (d, v) => { d.effects.sparkleSize = v / 100; }, fmt: pct },
  { id: 'lightLeakSlider', label: 'lightLeakVal', min: 0, max: 100, get: d => d.effects.lightLeak * 100, set: (d, v) => { d.effects.lightLeak = v / 100; }, fmt: pct },
  { id: 'vignetteSlider', label: 'vignetteVal', min: 0, max: 100, get: d => d.effects.vignette * 100, set: (d, v) => { d.effects.vignette = v / 100; }, fmt: pct },
  { id: 'layerStrengthSlider', label: 'layerStrengthVal', min: 0, max: 100, get: d => d.effects.layerStrength * 100, set: (d, v) => { d.effects.layerStrength = v / 100; }, fmt: pct },
  { id: 'grainSlider', label: 'grainVal', min: 0, max: 80, get: d => d.effects.grain * 100, set: (d, v) => { d.effects.grain = v / 100; }, fmt: pct },
  { id: 'zoomIntensitySlider', label: 'zoomIntensityVal', min: 0, max: 25, get: d => d.motion.zoomIntensity * 100, set: (d, v) => { d.motion.zoomIntensity = v / 100; }, fmt: pct }
];

// Quote text inputs -> doc.quote field.
export const TEXT_FIELDS = {
  eyebrowInput: 'eyebrow',
  headlineInput: 'headline',
  coupleNamesInput: 'coupleNames',
  subcaptionInput: 'subcaption'
};
