// Canvas typography config. Pure data: unit-tested.
//
// Keys are the stored doc.quote.fontFamily values (OPTIONS.fonts), so saved designs keep working.
// Each entry says how the headline is drawn: only faces that are actually loaded (no faux italic
// or faux bold, #8), and every stack falls back to Noto Serif Bengali so Bengali text never drops
// to a random system font (#14).
const BENGALI = "'Noto Serif Bengali'";

export const HEADLINE_FONTS = Object.freeze({
  "'Cormorant Garamond', serif": { stack: `'Cormorant Garamond', ${BENGALI}, serif`, style: 'italic', weight: 600, script: false },
  "'Playfair Display', serif": { stack: `'Playfair Display', ${BENGALI}, serif`, style: 'italic', weight: 600, script: false },
  "'Great Vibes', cursive": { stack: `'Great Vibes', ${BENGALI}, cursive`, style: 'normal', weight: 400, script: true },
  "'Pinyon Script', cursive": { stack: `'Pinyon Script', ${BENGALI}, cursive`, style: 'normal', weight: 400, script: true },
  "'Cinzel', serif": { stack: `'Cinzel', ${BENGALI}, serif`, style: 'normal', weight: 600, script: false },
  "'Noto Serif Bengali', serif": { stack: `${BENGALI}, 'Cormorant Garamond', serif`, style: 'normal', weight: 600, script: false },
  "'Plus Jakarta Sans', sans-serif": { stack: `'Plus Jakarta Sans', ${BENGALI}, sans-serif`, style: 'normal', weight: 600, script: false }
});

const FALLBACK = HEADLINE_FONTS["'Cormorant Garamond', serif"];

export function headlineFont(fontFamily) {
  return HEADLINE_FONTS[fontFamily] || FALLBACK;
}

// The fixed lines of the quote block (eyebrow, names, date/venue), with the same Bengali fallback.
export const LINE_FONTS = Object.freeze({
  eyebrow: { stack: `'Plus Jakarta Sans', ${BENGALI}, sans-serif`, style: 'normal', weight: 700 },
  names: { stack: `'Playfair Display', ${BENGALI}, serif`, style: 'italic', weight: 600 },
  subcaption: { stack: `'Cormorant Garamond', ${BENGALI}, serif`, style: 'normal', weight: 500 }
});

export const cssFont = (font, sizePx) => `${font.style} ${font.weight} ${sizePx}px ${font.stack}`;

// Every face the renderer can use, as [cssFont, sampleText] pairs for document.fonts.load().
// The Bengali sample makes the browser fetch the on-demand Bengali subsets too.
export function canvasFontLoads() {
  const latin = 'Aa';
  const bengali = 'শুভ বিবাহ';
  const loads = [];
  [...Object.values(HEADLINE_FONTS), ...Object.values(LINE_FONTS)].forEach(font => {
    loads.push([cssFont(font, 40), latin]);
  });
  [400, 600, 700].forEach(weight => loads.push([`normal ${weight} 40px ${BENGALI}`, bengali]));
  return loads;
}
