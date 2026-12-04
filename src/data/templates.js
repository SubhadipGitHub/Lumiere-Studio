// The template gallery: 50 ready-made designs (Wedding, Countdown, Save the Date). Pure data.
//
// Each entry lists only what differs from TEMPLATE_BASE (model/templates.js expands it into a full
// design). Values use the design's own units: posY/sizeScale/glow and the effect strengths are
// fractions, borderWidth/cornerRadius/letterSpacing pixels. `scenes` are the illustrated samples
// (data/scenes.js) that fill slots 1-5 until the couple uploads their own photos.
// Names, dates and venues are fictional placeholders (CLAUDE.md: no real people).

export const TEMPLATE_CATEGORIES = Object.freeze(['All', 'Wedding', 'Countdown', 'Save the Date']);

// Short keys for the seven typefaces (OPTIONS.fonts in catalog.js).
export const TEMPLATE_FONTS = Object.freeze({
  cormorant: "'Cormorant Garamond', serif",
  playfair: "'Playfair Display', serif",
  vibes: "'Great Vibes', cursive",
  pinyon: "'Pinyon Script', cursive",
  cinzel: "'Cinzel', serif",
  bengali: "'Noto Serif Bengali', serif",
  sans: "'Plus Jakarta Sans', sans-serif"
});

// Shown under the preview, per category.
export const TEMPLATE_CATEGORY_HINTS = Object.freeze({
  Wedding: 'For the big day and the days around it: haldi, mehendi, sangeet, reception and thank-yous.',
  Countdown: 'Set your wedding date in the Quotes tab and {days} counts down by itself, every day you open or export.',
  'Save the Date': 'Announce the date. Change the date line in the Quotes tab to your own.'
});

// Defaults every template starts from (a classic 9:16 gold-on-charcoal reel).
export const TEMPLATE_BASE = Object.freeze({
  layout: 'classic-3-split', frame: '#1C1917', border: 10, radius: 8,
  quote: { font: 'cormorant', color: '#F6D365', backdrop: 'radial', size: 1, spacing: 1, posY: 0.2, glow: 0.75, numerals: 'latin' },
  fx: { filter: 'golden-hour', particles: 'sparkles', tint: 'gold', count: 65, size: 1, leak: 0.45, vignette: 0.35, grain: 0.18, layer: 'none', layerStrength: 0.6 },
  motion: { duration: 8, style: 'cinematic-mix', zoom: 0.12, fade: true, loop: false }
});

export const TEMPLATES = Object.freeze([
  // ---------------------------------------------------------------- Countdown (17)
  {
    id: 'golden-countdown', name: 'Golden Hour Countdown', category: 'Countdown', tags: 'gold sunset classic reel',
    scenes: ['sunset', 'rings', 'florals', 'bokeh', 'champagne'],
    text: ['{days} DAYS TO FOREVER', 'Just {days} days until “I do”', 'Aarav & Diya', 'Counting every heartbeat • Kolkata']
  },
  {
    id: 't-minus', name: 'T-Minus: Mission Forever', category: 'Countdown', tags: 'space stars night launch blue',
    scenes: ['starry', 'city', 'mountains', 'lanterns', 'bokeh'],
    layout: 'horizontal-2-cinema', frame: '#0F1E3A', border: 8, radius: 4,
    text: ['T-MINUS {days} DAYS', 'Mission: Forever', 'Neel & Rhea', 'Launching 20 · 03 · 2027'],
    quote: { font: 'cinzel', color: '#FFFFFF', backdrop: 'gradient', size: 0.95, spacing: 4, posY: 0.5 },
    fx: { filter: 'moody-editorial', particles: 'stars', tint: 'silver', count: 90, leak: 0.15, vignette: 0.5, grain: 0.12 },
    motion: { duration: 10, style: 'slow-zoom-in' }
  },
  {
    id: 'wedding-loading', name: 'Wedding Loading…', category: 'Countdown', tags: 'viral funny modern trend',
    scenes: ['bokeh', 'rings', 'champagne', 'city', 'calendar'],
    layout: 'mosaic-5-gallery', frame: '#FFFFFF', border: 6, radius: 16,
    text: ['WEDDING LOADING…', '{days} days to go', 'Yash & Riya', 'Keep your dancing shoes ready'],
    quote: { font: 'sans', color: '#FFFFFF', backdrop: 'glass', spacing: 2, posY: 0.24, glow: 0.6 },
    fx: { filter: 'natural', particles: 'glitter', tint: 'iridescent', count: 70, leak: 0.3, vignette: 0.2, grain: 0.08 }
  },
  {
    id: 'sleeps-till-i-do', name: 'Sleeps Till “I Do”', category: 'Countdown', tags: 'cute hearts pink romantic',
    scenes: ['petals', 'florals', 'rings', 'letter', 'bokeh'],
    layout: 'cameo-inset', frame: '#E8CFC9', border: 12, radius: 24,
    text: ['ONLY', '{days} sleeps till I do', 'Kavya & Reyansh', 'Soon-to-be Mrs. & Mr.'],
    quote: { font: 'vibes', color: '#FADADD', size: 1.1 },
    fx: { filter: 'soft-rose', particles: 'hearts', tint: 'rosegold', count: 55, leak: 0.35, vignette: 0.3, grain: 0.1 },
    motion: { style: 'slow-zoom-in' }
  },
  {
    id: 'final-countdown', name: 'The Final Countdown', category: 'Countdown', tags: 'film black white cinema dramatic',
    scenes: ['city', 'starry', 'sunset', 'beach', 'mountains'],
    layout: 'cinema-4-filmstrip', frame: '#1C1917', border: 8, radius: 2,
    text: ['THE FINAL COUNTDOWN', '{days} days.\nOne forever.', 'Omkar & Tanvi', 'Shillong • Spring 2027'],
    quote: { font: 'playfair', color: '#FFFFFF', backdrop: 'gradient', posY: 0.5, glow: 0.8 },
    fx: { filter: 'classic-bw', particles: 'stars', tint: 'white', count: 50, leak: 0, vignette: 0.55, grain: 0.35 },
    motion: { duration: 10, style: 'gentle-pan' }
  },
  {
    id: 'more-mornings', name: 'Mornings Until Forever', category: 'Countdown', tags: 'soft arch petals dreamy',
    scenes: ['florals', 'sunset', 'letter', 'rings', 'petals'],
    layout: 'archway-duo', frame: '#FAF7F2', border: 14, radius: 12,
    text: ['ONLY {days} MORE MORNINGS', 'until every morning is ours', 'Sameer & Leela', 'Udaipur • 06 · 02 · 2027'],
    quote: { color: '#FFFFFF', backdrop: 'gradient', size: 1.05, posY: 0.7 },
    fx: { filter: 'soft-rose', particles: 'petals', tint: 'rosegold', count: 45, leak: 0.5, vignette: 0.3, grain: 0.15 },
    motion: { duration: 10, style: 'slow-zoom-out' }
  },
  {
    id: 'mr-mrs-loading', name: 'Mr & Mrs Loading', category: 'Countdown', tags: 'minimal modern grid editorial',
    scenes: ['rings', 'calendar', 'champagne', 'florals', 'letter'],
    layout: 'editorial-4-grid', frame: '#1C1917', border: 4, radius: 0,
    text: ['MR & MRS LOADING', '{days} days to go', 'Kunal & Esha', 'Goa • 27 · 11 · 2027'],
    quote: { font: 'sans', color: '#FFFFFF', backdrop: 'hairline', size: 0.95, spacing: 3, posY: 0.5, glow: 0.5 },
    fx: { filter: 'moody-editorial', particles: 'sparkles', tint: 'white', count: 40, leak: 0.1, vignette: 0.3, grain: 0.2 },
    motion: { duration: 5, style: 'slow-zoom-in' }
  },
  {
    id: 'char-haat-countdown', name: 'Char Haat Countdown', category: 'Countdown', tags: 'bengali bangla mandap marigold traditional',
    scenes: ['mandap', 'haldi', 'florals', 'lanterns', 'rings'],
    frame: '#5B1A2A', border: 12, radius: 10,
    text: ['বিয়ের আর {days} দিন', 'চার হাত এক হবে', 'Soham & Anwesha', 'ফাল্গুন ১৪৩৩ • Kolkata'],
    quote: { font: 'bengali', numerals: 'bengali' },
    fx: { particles: 'fairylights', tint: 'amber', count: 55, leak: 0.4 }
  },
  {
    id: 'gaye-holud-countdown', name: 'Gaye Holud Countdown', category: 'Countdown', tags: 'bengali bangla haldi yellow',
    scenes: ['haldi', 'mandap', 'florals', 'sunset', 'petals'],
    layout: 'vertical-2-split', frame: '#F2B33D', border: 10, radius: 20,
    text: ['আর মাত্র {days} দিন', 'গায়ে হলুদ', 'Ritwik & Srijita', 'Yellow, marigolds & a lot of love'],
    quote: { font: 'bengali', color: '#FFFFFF', backdrop: 'gradient', size: 1.1, posY: 0.5, numerals: 'bengali' },
    fx: { particles: 'petals', tint: 'amber', count: 60, leak: 0.55, vignette: 0.25, grain: 0.12 },
    motion: { style: 'gentle-pan' }
  },
  {
    id: 'sangeet-countdown', name: 'Sangeet Countdown', category: 'Countdown', tags: 'dance party lights music',
    scenes: ['bokeh', 'city', 'champagne', 'lanterns', 'starry'],
    frame: '#2A1B3D', border: 8, radius: 14,
    text: ['SANGEET IN {days} DAYS', 'Dance floor,\nhere we come', 'Jay & Simran', 'Practise those steps • Jaipur'],
    quote: { font: 'playfair', color: '#FFB74D', backdrop: 'glass', posY: 0.24 },
    fx: { filter: 'natural', particles: 'fairylights', tint: 'iridescent', count: 80, leak: 0.2, vignette: 0.4, grain: 0.1 },
    motion: { loop: true }
  },
  {
    id: 'best-day-ever', name: 'Best Day Ever', category: 'Countdown', tags: 'script gold glitter blur',
    scenes: ['champagne', 'rings', 'florals', 'sunset', 'beach'],
    layout: 'single-cinema', frame: 'transparent', border: 12, radius: 24,
    text: ['COUNTDOWN', '{days} days until\nthe best day ever', 'Aryan & Myra', 'Mumbai • 2027'],
    quote: { font: 'pinyon', size: 1.05, posY: 0.5 },
    fx: { filter: 'vintage-film', particles: 'glitter', count: 75 },
    motion: { style: 'slow-zoom-in' }
  },
  {
    id: 'next-adventure', name: 'Our Biggest Adventure', category: 'Countdown', tags: 'travel mountains hills nature',
    scenes: ['mountains', 'beach', 'starry', 'sunset', 'lanterns'],
    layout: 'horizontal-2-cinema', frame: '#F3E2C7', border: 12, radius: 14,
    text: ['{days} DAYS TO OUR', 'Biggest adventure yet', 'Rajat & Mitali', 'Darjeeling • 14 · 01 · 2027'],
    quote: { font: 'playfair', color: '#FFFFFF', backdrop: 'gradient', posY: 0.5 },
    fx: { filter: 'natural', particles: 'fireflies', count: 45, leak: 0.3, vignette: 0.3, grain: 0.1 },
    motion: { duration: 10, style: 'gentle-pan' }
  },
  {
    id: 'counting-heartbeats', name: 'Counting Heartbeats', category: 'Countdown', tags: 'hearts pink loop romantic',
    scenes: ['petals', 'rings', 'florals', 'letter', 'bokeh'],
    layout: 'vertical-2-split', frame: '#E8CFC9', border: 10, radius: 18,
    text: ['{days} DAYS', 'A million heartbeats\nand counting', 'Varun & Nisha', 'Kochi • 2027'],
    quote: { font: 'vibes', color: '#FADADD', size: 1.05, posY: 0.5 },
    fx: { filter: 'soft-rose', particles: 'hearts', tint: 'rosegold', count: 70, leak: 0.3, vignette: 0.3, grain: 0.1 },
    motion: { style: 'slow-zoom-in', loop: true }
  },
  {
    id: 'fiance-era', name: 'Fiancé Era Ends Soon', category: 'Countdown', tags: 'viral funny modern grid',
    scenes: ['city', 'champagne', 'bokeh', 'rings', 'calendar'],
    layout: 'editorial-4-grid', frame: '#FFFFFF', border: 8, radius: 6,
    text: ['FIANCÉ ERA ENDS IN', '{days} days', 'Krish & Naina', 'Next era: husband & wife'],
    quote: { font: 'sans', color: '#FFFFFF', backdrop: 'hairline', size: 1.15, spacing: 2, posY: 0.5 },
    fx: { filter: 'moody-editorial', particles: 'glitter', tint: 'silver', count: 50 },
    motion: { duration: 5, loop: true }
  },
  {
    id: 'mehendi-countdown', name: 'Mehendi Countdown', category: 'Countdown', tags: 'henna green gold mosaic',
    scenes: ['florals', 'haldi', 'mandap', 'petals', 'letter'],
    layout: 'mosaic-5-gallery', frame: '#2F4A3A', border: 10, radius: 12,
    text: ['{days} DAYS TO MEHENDI', 'Her hands, his name', 'Farhan & Zoya', 'Henna, songs & sweets • Lucknow'],
    quote: { font: 'pinyon', backdrop: 'gradient', posY: 0.22 },
    fx: { count: 60 }
  },
  {
    id: 'written-in-stars', name: 'Written in the Stars', category: 'Countdown', tags: 'night stars moon loop calm',
    scenes: ['starry', 'lanterns', 'city', 'mountains', 'bokeh'],
    layout: 'single-cinema', frame: '#0F1E3A', border: 0, radius: 0,
    text: ['{days} NIGHTS LEFT', 'Written in the stars', 'Ayan & Priyanka', 'Under the same sky • 2027'],
    quote: { color: '#FFFFFF', backdrop: 'none', size: 1.15, posY: 0.24, glow: 0.5 },
    fx: { filter: 'moody-editorial', particles: 'stars', tint: 'silver', count: 110, size: 1.2, leak: 0.1, vignette: 0.5, grain: 0.1 },
    motion: { duration: 15, style: 'slow-zoom-out', loop: true }
  },
  {
    id: 'minimal-countdown', name: 'Minimal Countdown', category: 'Countdown', tags: 'minimal clean light number daily florals',
    scenes: ['florals', 'calendar', 'letter', 'rings', 'haldi'],
    layout: 'single-cinema', frame: '#FAF7F2', border: 18, radius: 28,
    text: ['DAYS TO GO', '{days}', 'Ethan & Maya', '09 · 10 · 2027'],
    quote: { font: 'vibes', color: '#1C1917', backdrop: 'none', size: 1.45, posY: 0.5, glow: 0.2 },
    fx: { filter: 'natural', tint: 'white', count: 20, leak: 0, vignette: 0.1, grain: 0.05 },
    motion: { duration: 5, style: 'slow-zoom-in' }
  },

  // ---------------------------------------------------------------- Wedding (17)
  {
    id: 'just-married', name: 'Just Married', category: 'Wedding', tags: 'sunset script gold blur',
    scenes: ['sunset', 'beach', 'champagne', 'rings', 'florals'],
    layout: 'single-cinema', frame: 'transparent', border: 8, radius: 20,
    text: ['JUST MARRIED', 'And so the adventure begins', 'Aarav & Diya', '14 · 02 · 2027'],
    quote: { font: 'vibes', color: '#FFFFFF', backdrop: 'gradient', size: 1.1, posY: 0.72 },
    fx: { count: 70, leak: 0.6 },
    motion: { style: 'slow-zoom-in' }
  },
  {
    id: 'shubho-bibaho', name: 'Shubho Bibaho', category: 'Wedding', tags: 'bengali bangla mandap traditional arch',
    scenes: ['mandap', 'haldi', 'florals', 'lanterns', 'rings'],
    layout: 'archway-duo', frame: '#5B1A2A', border: 12, radius: 8,
    text: ['শুভ বিবাহ', 'সাত পাকে বাঁধা দুটি মন', 'Anirban & Debolina', '২৫ মাঘ ১৪৩৩ • Kolkata'],
    quote: { font: 'bengali', backdrop: 'hairline', posY: 0.22, numerals: 'bengali' },
    fx: { particles: 'fairylights', tint: 'amber', count: 50, leak: 0.4 },
    motion: { duration: 10, style: 'slow-zoom-out' }
  },
  {
    id: 'we-did-it', name: 'We Did It!', category: 'Wedding', tags: 'celebration glitter loop party',
    scenes: ['champagne', 'bokeh', 'rings', 'city', 'petals'],
    layout: 'mosaic-5-gallery', border: 8, radius: 10,
    text: ['WE DID IT!', 'Officially Mr & Mrs', 'Rohan & Meera', 'Thank you for all the love'],
    quote: { font: 'playfair', backdrop: 'glass', posY: 0.24 },
    fx: { filter: 'natural', particles: 'glitter', tint: 'iridescent', count: 90, size: 1.2 },
    motion: { duration: 5, loop: true }
  },
  {
    id: 'pov-i-do', name: 'POV: We Said “I Do”', category: 'Wedding', tags: 'viral pov trend modern',
    scenes: ['sunset', 'beach', 'rings', 'champagne', 'letter'],
    layout: 'vertical-2-split', frame: '#FFFFFF', border: 6, radius: 0,
    text: ['POV', 'You just watched us say “I do”', 'Dev & Ishita', 'Volume up for this one'],
    quote: { font: 'sans', color: '#FFFFFF', backdrop: 'gradient', size: 0.95, posY: 0.7 },
    fx: { filter: 'natural', tint: 'white', count: 40, leak: 0.25, vignette: 0.2, grain: 0.1 },
    motion: { duration: 5, style: 'slow-zoom-in' }
  },
  {
    id: 'wedding-album', name: 'Our Wedding Album', category: 'Wedding', tags: 'film vintage retro filmstrip',
    scenes: ['mandap', 'florals', 'rings', 'champagne', 'sunset'],
    layout: 'cinema-4-filmstrip', frame: '#3D2B1F', border: 8,
    text: ['OUR WEDDING ALBUM', 'A day we’ll replay forever', 'Kabir & Ananya', 'Reel 01 • Jaipur'],
    quote: { color: '#FFB74D', backdrop: 'gradient', posY: 0.5 },
    fx: { filter: 'vintage-film', tint: 'amber', count: 40, leak: 0.5, vignette: 0.5, grain: 0.45 },
    motion: { duration: 10, style: 'gentle-pan' }
  },
  {
    id: 'royal-wedding', name: 'The Royal Wedding', category: 'Wedding', tags: 'royal palace gold regal',
    scenes: ['mandap', 'lanterns', 'champagne', 'florals', 'haldi'],
    frame: '#D4AF37', border: 14, radius: 6,
    text: ['THE ROYAL WEDDING', 'Two families,\none celebration', 'Vikram & Tara', 'Palace lawns • Udaipur'],
    quote: { font: 'cinzel', backdrop: 'hairline', size: 0.95, spacing: 3, posY: 0.24 },
    fx: { particles: 'glitter', count: 80, leak: 0.5 },
    motion: { duration: 10, style: 'slow-zoom-in' }
  },
  {
    id: 'haldi-diaries', name: 'Haldi Diaries', category: 'Wedding', tags: 'haldi yellow marigold grid',
    scenes: ['haldi', 'florals', 'petals', 'sunset', 'mandap'],
    layout: 'editorial-4-grid', frame: '#F2B33D', border: 10, radius: 18,
    text: ['HALDI DIARIES', 'Yellow is our colour today', 'Nikhil & Pooja', 'Turmeric, laughter & marigolds'],
    quote: { font: 'playfair', color: '#FFFFFF', backdrop: 'glass', posY: 0.5 },
    fx: { particles: 'petals', tint: 'amber', count: 70, leak: 0.6, vignette: 0.2 }
  },
  {
    id: 'mehendi-magic', name: 'Mehendi & Magic', category: 'Wedding', tags: 'henna green arch fireflies',
    scenes: ['florals', 'petals', 'haldi', 'letter', 'bokeh'],
    layout: 'archway-duo', frame: '#2F4A3A', border: 10, radius: 8,
    text: ['MEHENDI NIGHT', 'Every swirl tells our story', 'Farhan & Zoya', 'Henna • Music • Sweets'],
    quote: { font: 'pinyon', posY: 0.22 },
    fx: { particles: 'fireflies', count: 55 },
    motion: { style: 'slow-zoom-out' }
  },
  {
    id: 'sangeet-night', name: 'Sangeet Night', category: 'Wedding', tags: 'dance party polaroid lights loop',
    scenes: ['bokeh', 'city', 'lanterns', 'champagne', 'starry'],
    layout: 'polaroid-stack',
    text: ['SANGEET NIGHT', 'Dance like everybody’s watching', 'Jay & Simran', 'Bring your best moves'],
    quote: { font: 'playfair', color: '#FADADD', backdrop: 'glass', posY: 0.5 },
    fx: { filter: 'natural', particles: 'fairylights', tint: 'iridescent', count: 75 },
    motion: { loop: true }
  },
  {
    id: 'shubho-drishti', name: 'Shubho Drishti', category: 'Wedding', tags: 'bengali bangla first look heart',
    scenes: ['mandap', 'lanterns', 'florals', 'rings', 'haldi'],
    layout: 'cameo-inset', frame: '#5B1A2A', border: 12, radius: 16,
    text: ['শুভদৃষ্টি', 'প্রথম দেখার মতোই আজও', 'Sourav & Payel', 'বিবাহ বাসর • Santiniketan'],
    quote: { font: 'bengali', backdrop: 'gradient', posY: 0.24, numerals: 'bengali' },
    fx: { count: 60 },
    motion: { duration: 10, style: 'slow-zoom-in' }
  },
  {
    id: 'mr-and-mrs', name: 'Mr & Mrs Minimal', category: 'Wedding', tags: 'minimal black white classic',
    scenes: ['city', 'rings', 'letter', 'champagne', 'florals'],
    layout: 'vertical-2-split', frame: '#FFFFFF', border: 10, radius: 0,
    text: ['MR & MRS', 'Two names, one story', 'Rahul & Priya', 'Est. 2027'],
    quote: { font: 'cinzel', color: '#FFFFFF', backdrop: 'hairline', spacing: 4, posY: 0.5 },
    fx: { filter: 'classic-bw', particles: 'stars', tint: 'white', count: 25, leak: 0, vignette: 0.3, grain: 0.25 },
    motion: { style: 'slow-zoom-in' }
  },
  {
    id: 'beach-vows', name: 'Beach Vows', category: 'Wedding', tags: 'beach sea destination goa loop',
    scenes: ['beach', 'sunset', 'champagne', 'starry', 'rings'],
    layout: 'horizontal-2-cinema', frame: '#FAF7F2', border: 10, radius: 16,
    text: ['BEACH VOWS', 'Barefoot, in love,\nby the sea', 'Luca & Anaya', 'Palolem • Goa'],
    quote: { font: 'vibes', color: '#FFFFFF', backdrop: 'gradient', size: 1.05, posY: 0.5 },
    fx: { filter: 'natural', tint: 'white', count: 60 },
    motion: { duration: 10, style: 'gentle-pan', loop: true }
  },
  {
    id: 'we-said-yes', name: 'Under a Sky Full of Stars', category: 'Wedding', tags: 'night stars arch loop',
    scenes: ['starry', 'lanterns', 'mountains', 'city', 'bokeh'],
    layout: 'archway-duo', frame: '#0F1E3A', border: 12, radius: 10,
    text: ['WE SAID YES', 'Under a sky full of stars', 'Ayan & Priyanka', 'Ladakh • Summer 2027'],
    quote: { color: '#FFFFFF', backdrop: 'none', size: 1.1, posY: 0.7, glow: 0.6 },
    fx: { filter: 'moody-editorial', particles: 'stars', tint: 'silver', count: 100, leak: 0.1, vignette: 0.45 },
    motion: { duration: 15, style: 'slow-zoom-out', loop: true }
  },
  {
    id: 'happily-ever-after', name: 'Happily Ever After', category: 'Wedding', tags: 'polaroid hearts pink script',
    scenes: ['petals', 'florals', 'rings', 'letter', 'sunset'],
    layout: 'polaroid-stack',
    text: ['HAPPILY EVER AFTER', 'starts right now', 'Shaurya & Aisha', 'Delhi • 2027'],
    quote: { font: 'vibes', color: '#FADADD', posY: 0.5 },
    fx: { filter: 'soft-rose', particles: 'hearts', tint: 'rosegold', count: 60 }
  },
  {
    id: 'thank-you', name: 'Thank You Card', category: 'Wedding', tags: 'thanks light cream elegant',
    scenes: ['florals', 'letter', 'rings', 'calendar', 'champagne'],
    layout: 'editorial-4-grid', frame: '#FAF7F2', border: 16, radius: 14,
    text: ['THANK YOU', 'for celebrating with us', 'Kabir & Ananya', 'Our hearts are full'],
    quote: { font: 'playfair', color: '#1C1917', backdrop: 'none', posY: 0.5, glow: 0.15 },
    fx: { filter: 'soft-rose', particles: 'petals', tint: 'rosegold', count: 35, leak: 0.2, vignette: 0.1, grain: 0.05 },
    motion: { style: 'slow-zoom-in' }
  },
  {
    id: 'first-dance', name: 'Our First Dance', category: 'Wedding', tags: 'lanterns lights reception loop',
    scenes: ['lanterns', 'bokeh', 'starry', 'city', 'champagne'],
    frame: '#0F1E3A', border: 8, radius: 12,
    text: ['OUR FIRST DANCE', 'Just you, me\nand a thousand lights', 'Sameer & Leela', 'Reception • Kochi'],
    quote: { font: 'pinyon', color: '#FFB74D', posY: 0.24 },
    fx: { particles: 'fireflies', tint: 'amber', count: 70 },
    motion: { duration: 10, style: 'slow-zoom-in', loop: true }
  },
  {
    id: 'reception-glam', name: 'Reception Glam', category: 'Wedding', tags: 'glamour gold night city',
    scenes: ['city', 'champagne', 'bokeh', 'starry', 'rings'],
    layout: 'mosaic-5-gallery', frame: '#D4AF37', border: 6, radius: 4,
    text: ['RECEPTION', 'Black tie, gold lights,\nforever us', 'Aryan & Myra', 'Mumbai • 8 PM onwards'],
    quote: { font: 'cinzel', backdrop: 'glass', size: 0.9, spacing: 3, posY: 0.24 },
    fx: { filter: 'moody-editorial', particles: 'glitter', count: 90 }
  },

  // ---------------------------------------------------------------- Save the Date (16)
  {
    id: 'classic-save-the-date', name: 'Classic Save the Date', category: 'Save the Date', tags: 'classic gold calendar',
    scenes: ['calendar', 'rings', 'florals', 'letter', 'sunset'],
    frame: '#FAF7F2', border: 12,
    text: ['SAVE THE DATE', '14 · 02 · 2027', 'Aarav & Diya', 'Kolkata • Invitation to follow'],
    quote: { size: 1.15, posY: 0.24 },
    fx: { count: 55 },
    motion: { style: 'slow-zoom-in' }
  },
  {
    id: 'save-our-date', name: 'Save Our Date', category: 'Save the Date', tags: 'rings arch petals pink',
    scenes: ['rings', 'florals', 'petals', 'champagne', 'letter'],
    layout: 'archway-duo', frame: '#E8CFC9', border: 12, radius: 12,
    text: ['SAVE OUR DATE', 'We’re getting married!', 'Rohan & Meera', '06 · 03 · 2027 • Jaipur'],
    quote: { font: 'vibes', color: '#FFFFFF', backdrop: 'gradient', size: 1.1, posY: 0.72 },
    fx: { filter: 'soft-rose', particles: 'petals', tint: 'rosegold', count: 50 },
    motion: { duration: 10, style: 'slow-zoom-out' }
  },
  {
    id: 'plot-twist', name: 'Plot Twist', category: 'Save the Date', tags: 'viral funny announcement modern loop',
    scenes: ['city', 'rings', 'champagne', 'bokeh', 'calendar'],
    layout: 'vertical-2-split', border: 6, radius: 4,
    text: ['PLOT TWIST', 'We’re getting married', 'Yash & Riya', 'Save the date: 21 · 11 · 2027'],
    quote: { font: 'sans', color: '#FFFFFF', backdrop: 'glass', size: 1.05, posY: 0.5 },
    fx: { filter: 'natural', particles: 'glitter', tint: 'white', count: 45, leak: 0.2, vignette: 0.3 },
    motion: { duration: 5, style: 'slow-zoom-in', loop: true }
  },
  {
    id: 'hard-launch', name: 'Soft Launch → Hard Launch', category: 'Save the Date', tags: 'viral trend heart announcement',
    scenes: ['letter', 'rings', 'sunset', 'beach', 'champagne'],
    layout: 'cameo-inset', frame: '#FFFFFF', border: 10, radius: 18,
    text: ['FROM SOFT LAUNCH', 'to save the date', 'Kunal & Esha', 'Officially: 05 · 12 · 2027'],
    quote: { font: 'playfair', color: '#FFFFFF', backdrop: 'gradient', posY: 0.24 },
    fx: { filter: 'natural', particles: 'hearts', tint: 'white', count: 40 }
  },
  {
    id: 'mark-your-calendars', name: 'Mark Your Calendars', category: 'Save the Date', tags: 'minimal clean light calendar',
    scenes: ['calendar', 'florals', 'letter', 'rings', 'haldi'],
    layout: 'single-cinema', frame: '#FAF7F2', border: 16, radius: 24,
    text: ['MARK YOUR CALENDARS', '20 · 03 · 2027', 'Neel & Rhea', 'Shillong • Details soon'],
    quote: { font: 'sans', color: '#1C1917', backdrop: 'none', size: 1.1, spacing: 2, posY: 0.2, glow: 0.1 },
    fx: { filter: 'natural', count: 25, leak: 0.1, vignette: 0.05, grain: 0.05 },
    motion: { duration: 5, style: 'slow-zoom-in' }
  },
  {
    id: 'youre-invited', name: 'You’re Invited', category: 'Save the Date', tags: 'invitation letter script pink',
    scenes: ['letter', 'florals', 'rings', 'petals', 'calendar'],
    layout: 'horizontal-2-cinema', frame: '#E8CFC9', border: 12, radius: 10,
    text: ['YOU’RE INVITED', 'to the beginning of forever', 'Shaurya & Aisha', 'Save the date • 30 · 01 · 2027'],
    quote: { font: 'pinyon', color: '#FFFFFF', size: 1.1, posY: 0.5 },
    fx: { filter: 'soft-rose', tint: 'rosegold', count: 55 },
    motion: { style: 'gentle-pan' }
  },
  {
    id: 'she-said-yes', name: 'She Said Yes!', category: 'Save the Date', tags: 'engagement proposal ring glitter loop',
    scenes: ['rings', 'champagne', 'sunset', 'petals', 'bokeh'],
    layout: 'single-cinema', frame: 'transparent', border: 10, radius: 24,
    text: ['SHE SAID YES!', 'Now booking: forever', 'Varun & Nisha', 'Engaged • 2026'],
    quote: { font: 'playfair', backdrop: 'glass', size: 1.05, posY: 0.74 },
    fx: { particles: 'glitter', count: 85, size: 1.3 },
    motion: { style: 'slow-zoom-in', loop: true }
  },
  {
    id: 'dinta-mone-rekho', name: 'Dinta Mone Rekho', category: 'Save the Date', tags: 'bengali bangla invitation traditional',
    scenes: ['mandap', 'calendar', 'haldi', 'florals', 'lanterns'],
    layout: 'vertical-2-split', frame: '#5B1A2A', border: 10, radius: 12,
    text: ['দিনটা মনে রেখো', 'নিমন্ত্রণ আসছে…', 'Arjun & Rituparna', 'ফাল্গুন ১৪৩৩ • Kolkata'],
    quote: { font: 'bengali', posY: 0.24, numerals: 'bengali' },
    fx: { particles: 'fairylights', count: 55 }
  },
  {
    id: 'destination-goa', name: 'Destination: Goa', category: 'Save the Date', tags: 'beach destination travel mosaic',
    scenes: ['beach', 'sunset', 'champagne', 'starry', 'lanterns'],
    layout: 'mosaic-5-gallery', frame: '#FAF7F2', border: 8, radius: 14,
    text: ['SAVE THE DATE', 'Pack your bags,\nwe’re getting married!', 'Luca & Anaya', 'Goa • 27–29 · 11 · 2027'],
    quote: { font: 'playfair', color: '#FFFFFF', backdrop: 'gradient', posY: 0.24 },
    fx: { filter: 'natural', tint: 'white', count: 50, leak: 0.5 },
    motion: { duration: 10, style: 'gentle-pan' }
  },
  {
    id: 'save-the-date-hills', name: 'Save the Date in the Hills', category: 'Save the Date', tags: 'mountains hills mist nature',
    scenes: ['mountains', 'starry', 'lanterns', 'sunset', 'florals'],
    layout: 'archway-duo', frame: '#2C3531', border: 12, radius: 10,
    text: ['SAVE THE DATE', 'Up in the clouds', 'Rajat & Mitali', 'Darjeeling • Winter 2027'],
    quote: { color: '#FFFFFF', backdrop: 'none', size: 1.1, posY: 0.24, glow: 0.7 },
    fx: { filter: 'moody-editorial', particles: 'fireflies', tint: 'white', count: 40, leak: 0.2, vignette: 0.4, grain: 0.2 },
    motion: { duration: 15, style: 'slow-zoom-out' }
  },
  {
    id: 'officially-engaged', name: 'Officially Engaged', category: 'Save the Date', tags: 'engagement ring modern grid',
    scenes: ['rings', 'champagne', 'calendar', 'bokeh', 'letter'],
    layout: 'editorial-4-grid', border: 10, radius: 20,
    text: ['OFFICIALLY ENGAGED', 'The wedding date is set', 'Omkar & Tanvi', '14 · 01 · 2027 • Pune'],
    quote: { font: 'sans', backdrop: 'glass', spacing: 2, posY: 0.5 },
    fx: { filter: 'natural', particles: 'glitter', count: 60 }
  },
  {
    id: 'save-the-date-countdown', name: 'Save the Date + Countdown', category: 'Save the Date', tags: 'countdown city night',
    scenes: ['city', 'calendar', 'rings', 'champagne', 'bokeh'],
    frame: '#0F1E3A', border: 10, radius: 10,
    text: ['SAVE THE DATE', '{days} days to go', 'Krish & Naina', 'Mumbai • 05 · 12 · 2027'],
    quote: { font: 'playfair', color: '#FFFFFF', backdrop: 'hairline', posY: 0.24 },
    fx: { filter: 'moody-editorial', particles: 'stars', tint: 'white', count: 70 },
    motion: { style: 'slow-zoom-in' }
  },
  {
    id: 'coming-soon', name: 'Coming Soon to a Mandap', category: 'Save the Date', tags: 'viral funny movie film poster',
    scenes: ['mandap', 'haldi', 'florals', 'rings', 'petals'],
    layout: 'cinema-4-filmstrip',
    text: ['COMING SOON', 'to a mandap near you', 'Nikhil & Pooja', 'Starring: the two of us • 2027'],
    quote: { font: 'cinzel', color: '#FFB74D', backdrop: 'gradient', spacing: 3, posY: 0.5 },
    fx: { filter: 'vintage-film', tint: 'amber', count: 45, grain: 0.4 },
    motion: { style: 'gentle-pan' }
  },
  {
    id: 'save-the-evening', name: 'Save the Evening', category: 'Save the Date', tags: 'reception party gold heart loop',
    scenes: ['champagne', 'bokeh', 'city', 'lanterns', 'rings'],
    layout: 'cameo-inset', border: 10, radius: 0,
    text: ['SAVE THE EVENING', 'Dinner, dancing & forever', 'Sameer & Leela', 'Reception • 31 · 12 · 2027'],
    quote: { font: 'vibes', backdrop: 'gradient', size: 1.1, posY: 0.24 },
    fx: { particles: 'glitter', count: 70 },
    motion: { duration: 10, style: 'slow-zoom-in', loop: true }
  },
  {
    id: 'tying-the-knot', name: 'We’re Tying the Knot', category: 'Save the Date', tags: 'formal invitation families polaroid',
    scenes: ['florals', 'letter', 'rings', 'calendar', 'haldi'],
    layout: 'polaroid-stack',
    text: ['TOGETHER WITH THEIR FAMILIES', 'We’re tying the knot', 'Reyansh & Kavya', '18 · 04 · 2027 • Bengaluru'],
    quote: { font: 'cinzel', backdrop: 'glass', size: 0.9, spacing: 2, posY: 0.5 },
    fx: { count: 50 },
    motion: { duration: 10 }
  },
  {
    id: 'hold-the-date', name: 'Hold the Date', category: 'Save the Date', tags: 'lanterns wish night loop',
    scenes: ['lanterns', 'beach', 'starry', 'sunset', 'bokeh'],
    layout: 'horizontal-2-cinema', frame: '#2A1B3D', border: 10, radius: 12,
    text: ['HOLD THE DATE', 'Make a wish with us', 'Ritwik & Srijita', 'Kochi • 11 · 01 · 2027'],
    quote: { color: '#FFB74D', size: 1.1, posY: 0.5 },
    fx: { particles: 'fireflies', tint: 'amber', count: 65 },
    motion: { duration: 10, style: 'slow-zoom-out', loop: true }
  }
]);
