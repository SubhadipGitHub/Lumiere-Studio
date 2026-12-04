// Template pack "Studio Cuts": uncommon designs built on the layer effects (cut-outs, fades,
// reveals, overlays). Same format as data/templates.js; `fx.layer` names a layer effect id.
// A template whose layer effect is switched off or deleted is left out of the gallery automatically.
// Names, dates and venues are fictional placeholders.

export default {
  id: 'studio-cuts',
  category: 'Studio Cuts',
  hint: 'Cut-outs, fades and reveals you will not see everywhere. Fine-tune the effect under Sparkles & FX → Layer Effects.',
  templates: [
    {
      id: 'peekaboo-heart', name: 'Peekaboo Heart', tags: 'heart window cutout countdown pink loop',
      scenes: ['sunset', 'rings', 'champagne', 'petals', 'beach'],
      layout: 'mosaic-5-gallery', frame: '#F6E4E1', border: 6, radius: 10,
      text: ['{days} DAYS', 'Our hearts are counting', 'Kavya & Reyansh', 'Mumbai • 2027'],
      quote: { font: 'vibes', color: '#7A1F35', backdrop: 'none', posY: 0.76, glow: 0.1 },
      fx: { layer: 'heart-window', layerStrength: 0.75, filter: 'soft-rose', particles: 'hearts', tint: 'rosegold', count: 30, leak: 0.2, vignette: 0.1, grain: 0.08 },
      motion: { style: 'slow-zoom-in', loop: true }
    },
    {
      id: 'royal-jharokha', name: 'Royal Jharokha', tags: 'arch window palace royal maroon cutout',
      scenes: ['mandap', 'haldi', 'lanterns', 'florals', 'rings'],
      layout: 'single-cinema', frame: '#5B1A2A', border: 0, radius: 0,
      text: ['THROUGH THE JHAROKHA', 'A royal love story', 'Vikram & Tara', 'Palace lawns • Jaipur'],
      quote: { font: 'cinzel', backdrop: 'none', size: 0.95, spacing: 2, posY: 0.77, glow: 0.3 },
      fx: { layer: 'arch-window', layerStrength: 0.8, particles: 'glitter', count: 50 },
      motion: { duration: 10, style: 'slow-zoom-in' }
    },
    {
      id: 'moon-gate', name: 'Moon Gate', tags: 'circle window moon night stars navy loop',
      scenes: ['starry', 'lanterns', 'city', 'mountains', 'bokeh'],
      layout: 'single-cinema', frame: '#0F1E3A', border: 0, radius: 0,
      text: ['MEET ME UNDER THE MOON', 'Two hearts, one sky', 'Ayan & Priyanka', 'Ladakh • 2027'],
      quote: { color: '#FFFFFF', backdrop: 'none', posY: 0.77, glow: 0.3 },
      fx: { layer: 'moon-window', layerStrength: 0.8, filter: 'moody-editorial', particles: 'stars', tint: 'silver', count: 90, leak: 0.1, vignette: 0.3 },
      motion: { duration: 15, style: 'slow-zoom-out', loop: true }
    },
    {
      id: 'love-stamp', name: 'Sealed with Love Stamp', tags: 'postage stamp letter vintage kraft',
      scenes: ['letter', 'rings', 'florals', 'petals', 'champagne'],
      frame: '#C9A27E', border: 8, radius: 2,
      text: ['FIRST CLASS • FOREVER', 'Sealed with love', 'Shaurya & Aisha', 'Delivered 14 · 02 · 2027'],
      quote: { font: 'playfair', color: '#FFFFFF', backdrop: 'gradient', posY: 0.5 },
      fx: { layer: 'stamp-edge', layerStrength: 0.5, filter: 'vintage-film', particles: 'petals', tint: 'rosegold', count: 35, grain: 0.3 }
    },
    {
      id: 'torn-diary', name: 'Torn Diary Page', tags: 'torn paper diary handwriting script cream',
      scenes: ['florals', 'sunset', 'letter', 'rings', 'petals'],
      layout: 'vertical-2-split', frame: '#FBF5EA', border: 6, radius: 0,
      text: ['', 'Dear diary, I’m marrying my best friend', 'Rohan & Meera', ''],
      quote: { font: 'vibes', color: '#3D2B1F', backdrop: 'none', size: 0.9, posY: 0.12, glow: 0.1 },
      fx: { layer: 'paper-tear', layerStrength: 0.7, filter: 'natural', particles: 'petals', tint: 'rosegold', count: 25, leak: 0.2, vignette: 0.1, grain: 0.15 },
      motion: { duration: 10, style: 'gentle-pan' }
    },
    {
      id: 'faded-memory', name: 'Faded Memory', tags: 'fade soft beach vintage cream dreamy',
      scenes: ['beach', 'sunset', 'florals', 'rings', 'letter'],
      layout: 'single-cinema', frame: '#F3E9DC', border: 0, radius: 0,
      text: ['SOME DAYS STAY FOREVER', 'Barefoot, salt air & you', 'Luca & Anaya', 'Goa • Winter 2027'],
      quote: { font: 'playfair', color: '#3D2B1F', backdrop: 'none', posY: 0.2, glow: 0.1 },
      fx: { layer: 'edge-fade', layerStrength: 0.6, filter: 'vintage-film', tint: 'white', count: 25, leak: 0.3, vignette: 0.05, grain: 0.25 },
      motion: { duration: 10, style: 'slow-zoom-in' }
    },
    {
      id: 'dip-to-gold', name: 'Dip to Gold', tags: 'fade gold countdown rings glitter loop',
      scenes: ['rings', 'champagne', 'florals', 'bokeh', 'sunset'],
      layout: 'single-cinema', frame: '#D4AF37', border: 12, radius: 24,
      text: ['{days} DAYS', 'Until we say “I do”', 'Aryan & Myra', 'Mumbai • 2027'],
      quote: { font: 'cinzel', color: '#FFFFFF', backdrop: 'glass', posY: 0.5 },
      fx: { layer: 'dip-fade', layerStrength: 0.5, particles: 'glitter', count: 70 },
      motion: { style: 'slow-zoom-in', loop: true }
    },
    {
      id: 'widescreen-love', name: 'Widescreen Love Story', tags: 'cinema trailer movie letterbox bars film',
      scenes: ['city', 'sunset', 'starry', 'beach', 'lanterns'],
      layout: 'horizontal-2-cinema', border: 4, radius: 0,
      text: ['A LOVE STORY', 'Coming this winter', 'Starring Neel & Rhea', '20 · 03 · 2027 • Only in theatres of the heart'],
      quote: { font: 'cinzel', color: '#FFFFFF', backdrop: 'gradient', spacing: 4, posY: 0.5 },
      fx: { layer: 'letterbox', layerStrength: 0.5, filter: 'moody-editorial', particles: 'stars', tint: 'white', count: 20, leak: 0.2, vignette: 0.5, grain: 0.3 },
      motion: { duration: 10, style: 'gentle-pan' }
    },
    {
      id: 'double-exposure-dream', name: 'Double Exposure Dream', tags: 'double exposure blend artistic night sunset loop',
      scenes: ['starry', 'sunset', 'mountains', 'beach', 'lanterns'],
      layout: 'single-cinema', border: 0, radius: 0,
      text: ['TWO SOULS', 'One frame, one forever', 'Dev & Ishita', 'Shillong • 2027'],
      quote: { color: '#FFFFFF', backdrop: 'none', size: 1.1, posY: 0.72, glow: 0.6 },
      fx: { layer: 'double-exposure', layerStrength: 0.55, filter: 'natural', particles: 'fireflies', tint: 'white', count: 40, leak: 0.15, vignette: 0.45, grain: 0.2 },
      motion: { duration: 15, style: 'slow-zoom-in', loop: true }
    },
    {
      id: 'pretty-in-pink', name: 'Pretty in Pink', tags: 'duotone colour wash pink bold poster loop',
      scenes: ['city', 'beach', 'mountains', 'champagne', 'rings'],
      layout: 'editorial-4-grid', frame: '#C94458', border: 8, radius: 0,
      text: ['PRETTY IN PINK', 'Mr & Mrs, in every colour', 'Yash & Riya', '21 · 11 · 2027'],
      quote: { font: 'sans', color: '#FFFFFF', backdrop: 'hairline', spacing: 2, posY: 0.5 },
      fx: { layer: 'duotone', layerStrength: 0.7, filter: 'natural', particles: 'hearts', tint: 'white', count: 40, leak: 0.1, vignette: 0.2, grain: 0.1 },
      motion: { duration: 5, loop: true }
    },
    {
      id: 'midnight-reception', name: 'Midnight Reception', tags: 'duotone navy blue night reception party',
      scenes: ['sunset', 'beach', 'florals', 'haldi', 'mandap'],
      layout: 'mosaic-5-gallery', frame: '#1E2A5A', border: 8, radius: 8,
      text: ['AFTER DARK', 'Our midnight reception', 'Kunal & Esha', 'Dinner • Dancing • 9 PM'],
      quote: { font: 'playfair', backdrop: 'glass', posY: 0.24 },
      fx: { layer: 'duotone', layerStrength: 0.6, filter: 'moody-editorial', particles: 'stars', tint: 'silver', count: 80 },
      motion: { style: 'slow-zoom-in' }
    },
    {
      id: 'iris-in', name: 'Silent Film Iris', tags: 'iris reveal black white silent film vintage',
      scenes: ['city', 'beach', 'sunset', 'starry', 'mountains'],
      layout: 'cinema-4-filmstrip', border: 8,
      text: ['AND SO IT BEGINS', 'A silent film\nstarring two hearts', 'Omkar & Tanvi', 'Reel 1 • 2027'],
      quote: { font: 'cinzel', color: '#FFFFFF', backdrop: 'gradient', spacing: 2, posY: 0.5 },
      fx: { layer: 'iris-reveal', layerStrength: 0.5, filter: 'classic-bw', particles: 'stars', tint: 'white', count: 15, leak: 0, vignette: 0.6, grain: 0.5 },
      motion: { duration: 10, style: 'gentle-pan' }
    },
    {
      id: 'curtain-call', name: 'Curtain Call', tags: 'curtain reveal announcement save the date velvet',
      scenes: ['champagne', 'rings', 'calendar', 'bokeh', 'city'],
      frame: '#7A1426', border: 8, radius: 10,
      text: ['THE BIG REVEAL', 'We’re getting married!', 'Rohan & Meera', 'Save the date • 06 · 03 · 2027'],
      quote: { font: 'playfair', backdrop: 'glass', posY: 0.24 },
      fx: { layer: 'curtain-reveal', layerStrength: 0.55, particles: 'glitter', count: 90, size: 1.2 }
    },
    {
      id: 'postmarked', name: 'Postmarked Save the Date', tags: 'stamp calendar kraft save the date minimal',
      scenes: ['calendar', 'letter', 'florals', 'rings', 'haldi'],
      layout: 'single-cinema', frame: '#E9D8BE', border: 0, radius: 0,
      text: ['POSTMARKED', 'Save the date', 'Neel & Rhea', '14 · 02 · 2027 • Kolkata'],
      quote: { font: 'playfair', color: '#3D2B1F', backdrop: 'none', posY: 0.19, glow: 0.1 },
      fx: { layer: 'stamp-edge', layerStrength: 0.35, filter: 'natural', particles: 'none', leak: 0, vignette: 0.05, grain: 0.15 },
      motion: { duration: 5, style: 'slow-zoom-in' }
    },
    {
      id: 'haldi-heart', name: 'Haldi Heart', tags: 'haldi yellow heart window marigold loop',
      scenes: ['mandap', 'haldi', 'florals', 'petals', 'sunset'],
      layout: 'single-cinema', frame: '#F2B33D', border: 0, radius: 0,
      text: ['HALDI HAI!', 'Turmeric, giggles & us', 'Nikhil & Pooja', 'Yellow dress code, please'],
      quote: { font: 'playfair', color: '#5A2A0A', backdrop: 'none', posY: 0.76, glow: 0.1 },
      fx: { layer: 'heart-window', layerStrength: 0.7, particles: 'petals', tint: 'amber', count: 50, leak: 0.3, vignette: 0.1, grain: 0.1 },
      motion: { style: 'gentle-pan', loop: true }
    },
    {
      id: 'above-the-clouds', name: 'Above the Clouds', tags: 'fade mountains mist calm slate loop',
      scenes: ['mountains', 'starry', 'lanterns', 'sunset', 'florals'],
      layout: 'single-cinema', frame: '#2C3531', border: 0, radius: 0,
      text: ['A QUIET YES', 'Somewhere above the clouds', 'Rajat & Mitali', 'Darjeeling • 2027'],
      quote: { color: '#FFFFFF', backdrop: 'none', posY: 0.2, glow: 0.4 },
      fx: { layer: 'edge-fade', layerStrength: 0.5, filter: 'moody-editorial', particles: 'fireflies', tint: 'white', count: 35, leak: 0.15, vignette: 0.3, grain: 0.15 },
      motion: { duration: 15, style: 'slow-zoom-out', loop: true }
    }
  ]
};
