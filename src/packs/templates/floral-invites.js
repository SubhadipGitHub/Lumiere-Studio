// Template pack "Floral Invites": invitation-card reels. One full-bleed photo melts into the paper
// (the frame colour) under the couple's names, framed by watercolour florals and gold line-work
// (the floral-invite layer effect). Same format as data/templates.js.
//
// `namesJoin`: these templates show the couple in the headline ("Aarohi Weds Kabir") and leave the
// names line empty. When the couple keep their own names on applying, model/templates.js writes them
// into the headline joined with this word ("Mira & Rohit" -> "Mira Weds Rohit").
// Names, dates and venues are fictional placeholders.

export default {
  id: 'floral-invites',
  category: 'Floral Invites',
  hint: 'Invitation-card reels: your photo melts into the paper under your names. Type your names in the headline (Quotes tab); the paper is the frame colour.',
  templates: [
    {
      id: 'ivory-blossom', name: 'Ivory Blossom Invite', tags: 'invitation ivory cream red floral watercolour weds bengali traditional loop',
      scenes: ['mandap', 'florals', 'rings', 'petals', 'haldi'],
      layout: 'invite-card', frame: '#FAF3E8', border: 0, radius: 0, namesJoin: 'Weds',
      text: ['', 'Aarohi Weds Kabir', '', '12th February 2027'],
      quote: { font: 'cormorant', color: '#A3243B', backdrop: 'none', size: 1.45, spacing: 0, posY: 0.13, glow: 0 },
      fx: { layer: 'floral-invite', layerStrength: 0.6, filter: 'natural', particles: 'petals', tint: 'rosegold', count: 14, leak: 0.1, vignette: 0, grain: 0.06 },
      motion: { duration: 10, style: 'slow-zoom-in', zoom: 0.08, loop: true }
    },
    {
      id: 'blossom-countdown', name: 'Blossom Countdown', tags: 'countdown invitation blush floral weds loop',
      scenes: ['sunset', 'florals', 'rings', 'petals', 'champagne'],
      layout: 'invite-card', frame: '#FBF0EC', border: 0, radius: 0, namesJoin: 'Weds',
      text: ['{days} DAYS TO GO', 'Ishaan Weds Nandini', '', 'Until forever • 08 · 03 · 2027'],
      quote: { font: 'playfair', color: '#8E2C48', backdrop: 'none', size: 1.2, spacing: 0, posY: 0.13, glow: 0 },
      fx: { layer: 'floral-invite', layerStrength: 0.6, filter: 'soft-rose', particles: 'hearts', tint: 'rosegold', count: 16, leak: 0.1, vignette: 0, grain: 0.05 },
      motion: { duration: 10, style: 'slow-zoom-in', zoom: 0.08, loop: true }
    },
    {
      id: 'bibaho-nimantran', name: 'Bibaho Nimantran', tags: 'bengali bangla invitation ivory red floral traditional',
      scenes: ['mandap', 'haldi', 'florals', 'lanterns', 'rings'],
      layout: 'invite-card', frame: '#FAF3E8', border: 0, radius: 0,
      text: ['', 'শুভ বিবাহ', 'Srijita & Arnab', '২৫ মাঘ ১৪৩৩ • Kolkata'],
      quote: { font: 'bengali', color: '#A3243B', backdrop: 'none', size: 1.3, spacing: 0, posY: 0.14, glow: 0, numerals: 'bengali' },
      fx: { layer: 'floral-invite', layerStrength: 0.65, filter: 'golden-hour', particles: 'petals', tint: 'rosegold', count: 14, leak: 0.15, vignette: 0, grain: 0.06 },
      motion: { duration: 10, style: 'slow-zoom-in', zoom: 0.08 }
    },
    {
      id: 'sage-garden', name: 'Sage Garden Save the Date', tags: 'save the date sage green garden script floral',
      scenes: ['mountains', 'florals', 'sunset', 'rings', 'calendar'],
      layout: 'invite-card', frame: '#EEF1E6', border: 0, radius: 0, namesJoin: '&',
      text: ['SAVE THE DATE', 'Anusha & Vivaan', '', '21 · 11 · 2027 • Udaipur'],
      quote: { font: 'pinyon', color: '#3E5641', backdrop: 'none', size: 1.1, spacing: 0, posY: 0.14, glow: 0 },
      fx: { layer: 'floral-invite', layerStrength: 0.55, filter: 'natural', particles: 'petals', tint: 'white', count: 12, leak: 0.05, vignette: 0, grain: 0.05 },
      motion: { duration: 10, style: 'gentle-pan', zoom: 0.08 }
    },
    {
      id: 'blush-rose-invite', name: 'Blush Rose Invite', tags: 'invitation blush pink script floral families',
      scenes: ['petals', 'florals', 'beach', 'champagne', 'rings'],
      layout: 'invite-card', frame: '#F8E6E4', border: 0, radius: 0, namesJoin: '&',
      text: ['TOGETHER WITH THEIR FAMILIES', 'Mira & Rohit', '', '14th December 2027 • Kolkata'],
      quote: { font: 'vibes', color: '#B0405A', backdrop: 'none', size: 1.15, spacing: 0, posY: 0.14, glow: 0 },
      fx: { layer: 'floral-invite', layerStrength: 0.6, filter: 'soft-rose', particles: 'petals', tint: 'rosegold', count: 18, leak: 0.1, vignette: 0, grain: 0.05 },
      motion: { duration: 10, style: 'slow-zoom-in', zoom: 0.08, loop: true }
    },
    {
      id: 'wine-gold-invite', name: 'Wine & Gold Invite', tags: 'invitation wine maroon gold royal night floral weds',
      scenes: ['lanterns', 'mandap', 'starry', 'bokeh', 'rings'],
      layout: 'invite-card', frame: '#3B1520', border: 0, radius: 0, namesJoin: 'Weds',
      text: ['', 'Meher Weds Advait', '', 'The 9th of January 2028 • Jaipur'],
      quote: { font: 'cinzel', color: '#F6D365', backdrop: 'none', size: 1.05, spacing: 2, posY: 0.13, glow: 0.2 },
      fx: { layer: 'floral-invite', layerStrength: 0.6, filter: 'golden-hour', particles: 'glitter', tint: 'gold', count: 30, leak: 0.2, vignette: 0.15, grain: 0.08 },
      motion: { duration: 10, style: 'slow-zoom-in', zoom: 0.08 }
    }
  ]
};
