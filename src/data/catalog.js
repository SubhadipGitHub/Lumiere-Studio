// --- 1. EXPANDED LAYOUT TEMPLATES (10 CURATED DESIGNS) ---

// Height of the paper band above the photo in the 'invite-card' layout (fraction of the canvas).
export const INVITE_BAND = 0.2;

export const LAYOUT_TEMPLATES = [
  {
    id: 'classic-3-split',
    name: '3-Panel Classic Split',
    desc: '1 wide top hero + 2 bottom split',
    slotsCount: 3,
    getRects: (w, h, pad) => {
      const halfH = (h - pad * 3) / 2;
      const halfW = (w - pad * 3) / 2;
      return [
        { x: pad, y: pad, w: w - pad * 2, h: halfH },
        { x: pad, y: pad * 2 + halfH, w: halfW, h: halfH },
        { x: pad * 2 + halfW, y: pad * 2 + halfH, w: halfW, h: halfH }
      ];
    }
  },
  {
    id: 'vertical-2-split',
    name: '2-Panel Vertical Split',
    desc: 'Left & right side-by-side duo',
    slotsCount: 2,
    getRects: (w, h, pad) => {
      const halfW = (w - pad * 3) / 2;
      return [
        { x: pad, y: pad, w: halfW, h: h - pad * 2 },
        { x: pad * 2 + halfW, y: pad, w: halfW, h: h - pad * 2 }
      ];
    }
  },
  {
    id: 'horizontal-2-cinema',
    name: '2-Panel Horizontal Cinema',
    desc: 'Top & bottom widescreen frames',
    slotsCount: 2,
    getRects: (w, h, pad) => {
      const halfH = (h - pad * 3) / 2;
      return [
        { x: pad, y: pad, w: w - pad * 2, h: halfH },
        { x: pad, y: pad * 2 + halfH, w: w - pad * 2, h: halfH }
      ];
    }
  },
  {
    id: 'editorial-4-grid',
    name: '4-Panel Editorial Grid',
    desc: 'Balanced 2x2 gallery grid',
    slotsCount: 4,
    getRects: (w, h, pad) => {
      const halfW = (w - pad * 3) / 2;
      const halfH = (h - pad * 3) / 2;
      return [
        { x: pad, y: pad, w: halfW, h: halfH },
        { x: pad * 2 + halfW, y: pad, w: halfW, h: halfH },
        { x: pad, y: pad * 2 + halfH, w: halfW, h: halfH },
        { x: pad * 2 + halfW, y: pad * 2 + halfH, w: halfW, h: halfH }
      ];
    }
  },
  {
    id: 'cinema-4-filmstrip',
    name: '4-Panel Cinema Filmstrip',
    desc: 'Vertical storyboard with sprocket borders',
    slotsCount: 4,
    isFilmstrip: true,
    getRects: (w, h, pad) => {
      const sideMargin = Math.max(pad * 2.2, 68);
      const gap = Math.max(pad * 0.9, 18);
      const innerW = w - sideMargin * 2;
      const frameH = (h - gap * 5) / 4;
      return [0, 1, 2, 3].map(i => ({
        x: sideMargin,
        y: gap + i * (frameH + gap),
        w: innerW,
        h: frameH
      }));
    }
  },
  {
    id: 'mosaic-5-gallery',
    name: '5-Panel Mosaic Gallery',
    desc: '1 hero top + 4 supporting memory tiles',
    slotsCount: 5,
    getRects: (w, h, pad) => {
      const heroH = (h - pad * 4) * 0.48;
      const tileH = (h - pad * 4 - heroH) / 2;
      const halfW = (w - pad * 3) / 2;
      const topY2 = pad * 2 + heroH;
      const topY3 = topY2 + tileH + pad;
      return [
        { x: pad, y: pad, w: w - pad * 2, h: heroH },
        { x: pad, y: topY2, w: halfW, h: tileH },
        { x: pad * 2 + halfW, y: topY2, w: halfW, h: tileH },
        { x: pad, y: topY3, w: halfW, h: tileH },
        { x: pad * 2 + halfW, y: topY3, w: halfW, h: tileH }
      ];
    }
  },
  {
    id: 'polaroid-stack',
    name: 'Polaroid Memory Stack',
    desc: '3 tilted vintage prints over blurred backdrop',
    slotsCount: 3,
    isPolaroid: true,
    hasBlurredBackdrop: true,
    getRects: (w, h) => [
      { x: w * 0.09, y: h * 0.14, w: w * 0.82, h: h * 0.40, angle: -0.028 },
      { x: w * 0.07, y: h * 0.51, w: w * 0.43, h: h * 0.33, angle: 0.036 },
      { x: w * 0.50, y: h * 0.53, w: w * 0.43, h: h * 0.33, angle: -0.032 }
    ]
  },
  {
    id: 'archway-duo',
    name: 'Archway & Frame Duo',
    desc: 'Romantic arched top window + bottom strip',
    slotsCount: 2,
    getRects: (w, h, pad) => {
      const topH = (h - pad * 3) * 0.64;
      const botH = (h - pad * 3) * 0.36;
      return [
        { x: pad, y: pad, w: w - pad * 2, h: topH, shape: 'arch' },
        { x: pad, y: pad * 2 + topH, w: w - pad * 2, h: botH }
      ];
    }
  },
  {
    id: 'cameo-inset',
    name: 'Heart & Circle Cameo',
    desc: 'Full-bleed hero with floating heart inset',
    slotsCount: 2,
    getRects: (w, h, pad) => {
      const insetSize = Math.min(w, h) * 0.36;
      return [
        { x: pad, y: pad, w: w - pad * 2, h: h - pad * 2 },
        {
          x: w - insetSize - pad - 24,
          y: h - insetSize - pad - 32,
          w: insetSize,
          h: insetSize,
          shape: 'heart',
          isInset: true
        }
      ];
    }
  },
  {
    id: 'single-cinema',
    name: 'Single Full-Bleed Cinema',
    desc: '1 dramatic portrait with optional matte',
    slotsCount: 1,
    getRects: (w, h, pad) => [
      { x: pad, y: pad, w: w - pad * 2, h: h - pad * 2 }
    ]
  },
  {
    // Invitation card: a band of frame colour (the "paper") on top for the names, the photo below.
    // INVITE_BAND is shared with the floral-invite layer effect, whose fade starts at this edge.
    id: 'invite-card',
    name: 'Invitation Card',
    desc: '1 portrait under a paper band for your names',
    slotsCount: 1,
    getRects: (w, h, pad) => [
      { x: pad, y: h * INVITE_BAND, w: w - pad * 2, h: h * (1 - INVITE_BAND) - pad }
    ]
  }
];

// --- 2. EXPANDED CATEGORIZED QUOTE PRESETS ---

export const QUOTE_PRESETS = [
  {
    category: 'Countdown',
    eyebrow: '{days} DAYS TO FOREVER',
    headline: 'Just {days} Days until “I do”',
    names: 'Aarav & Diya',
    subcaption: 'Counting every heartbeat till we say I do • Dec 2026'
  },
  {
    category: 'Countdown',
    eyebrow: 'SAVE THE DATE',
    headline: 'From “Yes” to “Always” — Almost There',
    names: 'Rohan & Meera',
    subcaption: '{days} Days Until Our Forever Begins'
  },
  {
    category: 'Poetic',
    eyebrow: 'OUR LOVE STORY',
    headline: 'In all the world, there is no heart for me like yours.',
    names: 'Kabir & Ananya',
    subcaption: 'Written in the stars, sealed with love'
  },
  {
    category: 'Poetic',
    eyebrow: 'TOGETHER ALWAYS',
    headline: 'Two souls, one rhythm,\na lifetime of quiet mornings together.',
    names: 'Vikram & Tara',
    subcaption: 'Every love story is beautiful, but ours is my favorite'
  },
  {
    category: 'Bengali',
    eyebrow: 'শুভ বিবাহ কাউন্টডাউন',
    headline: 'তুমি রবে নীরবে হৃদয়ে মম\nForever begins with you.',
    names: 'Ishaan & Mohini',
    subcaption: 'December 2026 • Kolkata'
  },
  {
    category: 'Bengali',
    eyebrow: 'নতুন পথচলা',
    headline: 'অনুরাগের রঙে আঁকা এক নতুন দিগন্ত',
    names: 'Arjun & Rituparna',
    subcaption: 'একসাথে পথ চলার নতুন শুরু — Two Hearts, One Home'
  },
  {
    category: 'Poetic',
    eyebrow: 'ALWAYS & FOREVER',
    headline: 'Home is wherever I’m with you.',
    names: 'Dev & Ishita',
    subcaption: 'Counting down the moments until forever'
  }
];

// --- 3. SPARKLE COLOR TINTS & COLOR GRADING FILTERS ---

export const SPARKLE_TINTS = {
  gold: { primary: [255, 224, 130], secondary: [246, 190, 75], glow: 'rgba(255, 215, 110, ' },
  white: { primary: [255, 255, 255], secondary: [230, 240, 255], glow: 'rgba(255, 255, 255, ' },
  rosegold: { primary: [255, 195, 210], secondary: [244, 145, 175], glow: 'rgba(255, 182, 200, ' },
  amber: { primary: [255, 185, 95], secondary: [245, 130, 45], glow: 'rgba(255, 170, 75, ' },
  silver: { primary: [225, 235, 242], secondary: [185, 200, 215], glow: 'rgba(215, 228, 240, ' },
  iridescent: { isIridescent: true }
};

export const FILTER_PRESETS = [
  { id: 'golden-hour', name: 'Warm Golden Hour', css: 'sepia(0.18) saturate(1.22) contrast(1.04) brightness(1.03)', tint: 'rgba(255, 196, 110, 0.12)' },
  { id: 'vintage-film', name: 'Vintage Kodak Film', css: 'sepia(0.26) saturate(1.1) contrast(0.96) brightness(1.02)', tint: 'rgba(218, 178, 132, 0.14)' },
  { id: 'soft-rose', name: 'Soft Pastel Rose', css: 'saturate(1.08) contrast(0.98) brightness(1.04)', tint: 'rgba(244, 182, 194, 0.15)' },
  { id: 'moody-editorial', name: 'Moody Editorial', css: 'contrast(1.14) saturate(0.88) brightness(0.96)', tint: 'rgba(42, 34, 28, 0.14)' },
  { id: 'classic-bw', name: 'Classic B&W', css: 'grayscale(1) contrast(1.16) brightness(1.02)', tint: 'rgba(0, 0, 0, 0)' },
  { id: 'natural', name: 'Original (True Color)', css: 'none', tint: 'rgba(0, 0, 0, 0)' }
];

// Every value a design or preference may hold for each choice control. These are the allow-lists
// for validating saved/imported data (model/schema.js, model/defaults.js). They must match the
// buttons and options in index.html; the smoke test checks that they do.
export const OPTIONS = Object.freeze({
  aspectRatios: ['9:16', '4:5', '1:1'],
  frameColors: ['#1C1917', '#FAF7F2', '#FFFFFF', '#D4AF37', '#E8CFC9', 'transparent'],
  textColors: ['#F6D365', '#FFFFFF', '#FADADD', '#FFB74D', '#1C1917'],
  fonts: [
    "'Cormorant Garamond', serif",
    "'Playfair Display', serif",
    "'Great Vibes', cursive",
    "'Pinyon Script', cursive",
    "'Cinzel', serif",
    "'Noto Serif Bengali', serif",
    "'Plus Jakarta Sans', sans-serif"
  ],
  backdrops: ['radial', 'glass', 'gradient', 'hairline', 'none'],
  particleTypes: ['sparkles', 'stars', 'glitter', 'fireflies', 'petals', 'fairylights', 'hearts', 'none'],
  durations: [5, 8, 10, 15],
  motionStyles: ['cinematic-mix', 'slow-zoom-in', 'slow-zoom-out', 'gentle-pan'],
  tabs: ['templates', 'photos', 'layout', 'quotes', 'effects', 'motion'],
  quoteCategories: ['All', 'Countdown', 'Poetic', 'Bengali']
});
