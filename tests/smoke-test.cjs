// Headless-Chrome smoke test of the BUILT app (dist/). No dependencies: Node 22+ (global WebSocket/fetch) and Chrome.
//   npm run build && npm run test:smoke
// Env: CHROME_PATH (browser binary), SMOKE_WORK_DIR (scratch dir), SMOKE_ROOT (site dir, default dist/), CI (adds --no-sandbox).
// Drives the real page over the Chrome DevTools Protocol and checks the Phase 0 + Phase 1 behaviour.
// Phase 3 replaces this with Playwright; until then, run it before every commit that touches index.html.
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.resolve(process.env.SMOKE_ROOT || path.join(__dirname, '..', 'dist'));
if (!fs.existsSync(path.join(root, 'index.html'))) { console.error(`No built app at ${root}. Run npm run build first.`); process.exit(1); }
const work = process.env.SMOKE_WORK_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'lumiere-smoke-'));
const CHROME = process.env.CHROME_PATH || {
  win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  linux: 'google-chrome'
}[process.platform];
const PORT = 9333;
const dlDir = path.join(work, 'downloads');
fs.rmSync(dlDir, { recursive: true, force: true });
fs.mkdirSync(dlDir, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

const memoryPages = new Map(); // path -> html (e.g. a generated editable copy)
const TYPES = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  if (memoryPages.has(p)) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(memoryPages.get(p)); }
  const f = path.join(root, p);
  if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    res.end(d);
  });
}).listen(0);

(async () => {
  const port = server.address().port;
  const url = `http://127.0.0.1:${port}/`;
  const chrome = spawn(CHROME, ['--headless=new', ...(process.env.CI ? ['--no-sandbox'] : []), `--remote-debugging-port=${PORT}`, `--user-data-dir=${path.join(work, 'profile')}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  try {
    let targets = [];
    for (let i = 0; i < 50 && !targets.length; i++) {
      try { targets = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).filter(t => t.type === 'page'); } catch {}
      if (!targets.length) await sleep(200);
    }
    const ws = new WebSocket(targets[0].webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r, { once: true }));
    let nextId = 1;
    const pending = new Map();
    const errors = [];
    const cspViolations = [];
    ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
      if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
      if (msg.method === 'Log.entryAdded' && /Content Security Policy/i.test(msg.params.entry.text)) cspViolations.push(msg.params.entry.text);
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push(msg.params.args.map(a => a.value ?? a.description).join(' '));
    });
    const send = (method, params = {}) => new Promise(r => { const id = nextId++; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.result?.exceptionDetails) throw new Error(`${r.result.exceptionDetails.exception?.description || 'eval failed'}\n  in: ${expression.slice(0, 120)}`);
      return r.result?.result?.value;
    };
    const waitFor = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await fn()) return true; } catch {} await sleep(150); } return false; };
    // Boot is done when session.ready is set, or when it is waiting on the "Welcome back" prompt.
    const bootState = () => evaluate(`typeof session === 'undefined' ? null : (session.ready ? 'ready' : (document.getElementById('restoreDialog').open ? 'prompt' : null))`);
    // restore: what to answer if the prompt appears ('fresh' | 'continue'). Returns whether the prompt appeared.
    let lastLoadPrompted = false;
    const load = async ({ page = '', restore = 'fresh' } = {}) => {
      await send('Page.navigate', { url: `${url}${page}?debug` }); // ?debug exposes module exports as globals
      await sleep(300);
      if (!(await waitFor(async () => !!(await bootState()), 15000))) return false;
      lastLoadPrompted = (await bootState()) === 'prompt';
      if (lastLoadPrompted) await evaluate(`document.getElementById('${restore === 'continue' ? 'btnRestoreContinue' : 'btnRestoreFresh'}').click()`);
      return waitFor(async () => (await bootState()) === 'ready', 15000);
    };
    const downloads = () => fs.readdirSync(dlDir).filter(f => !f.endsWith('.crdownload'));

    const ver = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const bws = new WebSocket(ver.webSocketDebuggerUrl);
    await new Promise(r => bws.addEventListener('open', r, { once: true }));
    await new Promise(r => { bws.addEventListener('message', r, { once: true }); bws.send(JSON.stringify({ id: 1, method: 'Browser.setDownloadBehavior', params: { behavior: 'allow', downloadPath: dlDir } })); });

    await send('Runtime.enable');
    await send('Log.enable');
    await send('Page.enable');
    await load();
    await evaluate(`localStorage.clear(); clearAllDrafts()`);
    check('app boots', await load());

    // ---------- Phase 0 ----------
    check('version badge shows APP_VERSION', (await evaluate(`document.getElementById('appVersion').textContent === 'v' + APP_VERSION`)));
    check('quote inputs match rendered doc (#5)', await evaluate(`document.getElementById('subcaptionInput').value === doc.quote.subcaption`));
    check('sliders match doc (#5)', await evaluate(`SLIDER_BINDINGS.every(b => Number(document.getElementById(b.id).value) === Math.round(b.get(doc)))`));
    check('Bengali font loaded before render (#7)', await evaluate(`document.fonts.check("italic 600 40px 'Noto Serif Bengali'", 'শুভ')`));
    check('compiled Tailwind styles applied (no CDN)', (await evaluate(`getComputedStyle(document.body).backgroundColor`)) === 'rgb(250, 247, 242)');

    await evaluate(`(async () => {
      const c = document.createElement('canvas'); c.width = 40; c.height = 40;
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      await loadImageIntoSlot(new File([blob], '<img src=x onerror="window.__xss=1">.png', { type: 'image/png' }), 0);
    })()`);
    await sleep(300);
    check('crafted file name does not execute (#3)', (await evaluate(`window.__xss`)) === undefined);
    check('crafted file name shown as text (#3)', await evaluate(`document.querySelector('#photoSlotsContainer .truncate').textContent.includes('<img src=x')`));

    await evaluate(`loadImageIntoSlot(new File(['not an image'], 'IMG_0001.heic', { type: 'image/heic' }), 1)`);
    await sleep(500);
    const toast = await evaluate(`document.getElementById('toastMessage').textContent`);
    check('HEIC failure shows error toast (#10)', toast.includes('HEIC') && await evaluate(`!document.getElementById('toastIconError').classList.contains('hidden')`), toast);

    const presetFonts = await evaluate(`(() => {
      const btns = Array.from(document.querySelectorAll('#quotePresetsContainer button'));
      const before = doc.quote.fontFamily;
      btns.find(b => b.textContent.includes('Bengali')).click();
      const during = doc.quote.fontFamily;
      btns.find(b => b.textContent.includes('Poetic')).click();
      return { before, during, after: doc.quote.fontFamily, select: document.getElementById('fontFamilySelect').value };
    })()`);
    check('Bengali preset font switch is reversible (#13)', presetFonts.during.includes('Bengali') && presetFonts.after === presetFonts.before && presetFonts.select === presetFonts.before, JSON.stringify(presetFonts));

    const posterDiff = await evaluate(`(() => {
      session.playback.isPlaying = false; session.playback.elapsed = 0.02;
      const region = () => ctx.getImageData(100, canvas.height * doc.quote.posY - 40, canvas.width - 200, 80).data;
      renderFrame(); const live = region();
      renderFrame({ poster: true }); const poster = region();
      let diff = 0; for (let i = 0; i < live.length; i += 4) if (Math.abs(live[i] - poster[i]) > 40) diff++;
      session.playback.isPlaying = true;
      return diff;
    })()`);
    check('PNG poster frame shows text hidden at t≈0 (#6)', posterDiff > 500, `${posterDiff} px differ`);
    await evaluate(`document.getElementById('btnSnapshot').click()`);
    check('PNG downloaded', await waitFor(() => downloads().some(f => f.endsWith('.png')), 15000));

    // ---------- v0.4.0: HTML controls match the JS allow-lists (OPTIONS, SLIDER_BINDINGS) ----------
    const drift = await evaluate(`(() => {
      const data = (sel, key) => Array.from(document.querySelectorAll(sel), el => el.dataset[key]);
      const opts = sel => Array.from(document.querySelectorAll(sel + ' option'), o => o.value);
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      return {
        ratios: same(data('.ratio-btn', 'ratio'), OPTIONS.aspectRatios),
        frame: same(data('#frameColorSwatches button', 'color'), OPTIONS.frameColors),
        text: same(data('#textColorSwatches button', 'color'), OPTIONS.textColors),
        fonts: same(opts('#fontFamilySelect'), OPTIONS.fonts),
        backdrops: same(opts('#textBackdropSelect'), OPTIONS.backdrops),
        particles: same(data('.particle-btn', 'particle'), OPTIONS.particleTypes),
        durations: same(data('.dur-btn', 'dur').map(Number), OPTIONS.durations),
        motion: same(data('.motion-btn', 'motion'), OPTIONS.motionStyles),
        tabs: same(data('.tab-btn', 'tab'), OPTIONS.tabs),
        cats: same(data('.qcat-btn', 'cat'), OPTIONS.quoteCategories),
        tints: same(data('.tint-btn', 'tint'), Object.keys(SPARKLE_TINTS)),
        sliders: SLIDER_BINDINGS.every(b => { const el = document.getElementById(b.id); return Number(el.min) === b.min && Number(el.max) === b.max; })
      };
    })()`);
    check('HTML option lists and slider ranges match OPTIONS / SLIDER_BINDINGS', Object.values(drift).every(Boolean), JSON.stringify(drift));

    // ---------- v0.2.1: About dialog ----------
    const about = await evaluate(`(() => {
      const dlg = document.getElementById('aboutDialog');
      document.getElementById('btnAbout').click();
      const openedFromLogo = dlg.open;
      const text = dlg.textContent.replace(/\\s+/g, ' ');
      const links = ['aboutChangelogLink', 'aboutVersionsLink', 'aboutSourceLink'].map(id => document.getElementById(id).href);
      document.getElementById('btnAboutClose').click();
      const closedByButton = !dlg.open;
      document.getElementById('btnSettings').click();
      document.getElementById('btnMenuAbout').click();
      const openedFromMenu = dlg.open && document.getElementById('settingsMenu').classList.contains('hidden');
      dlg.dispatchEvent(new MouseEvent('click', { bubbles: true })); // click on the backdrop (target = dialog)
      return { openedFromLogo, closedByButton, openedFromMenu, closedByBackdrop: !dlg.open,
               credits: text.includes('Conceptualized by') && text.includes('Sneha Khasnabis') && text.includes('Supported by') && text.includes('Subhadip Dutta') && text.includes('LOVE'),
               version: text.includes('v' + APP_VERSION), links: links.every(h => h.startsWith('https://')) };
    })()`);
    check('About dialog: opens from logo and menu, shows credits + version, closes', Object.values(about).every(Boolean), JSON.stringify(about));

    // ---------- Phase 3: accessibility (WCAG 2.2 AA basics) ----------
    const a11y = await evaluate(`(() => {
      const hasName = el => !!(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || (el.labels && el.labels.length));
      const fields = Array.from(document.querySelectorAll('input, select, textarea')).filter(el => el.type !== 'hidden' && el.id !== 'projectFileInput');
      const buttons = Array.from(document.querySelectorAll('button'));
      const tabs = Array.from(document.querySelectorAll('[role=tab]'));
      return {
        unnamedFields: fields.filter(el => !hasName(el)).map(el => el.id || el.className.slice(0, 24)),
        unnamedButtons: buttons.filter(b => !(b.getAttribute('aria-label') || b.textContent.trim())).map(b => b.id || b.className.slice(0, 24)),
        uploadsKeyboardReachable: Array.from(document.querySelectorAll('#batchUploadInput, .slot-file-input')).every(el => getComputedStyle(el).display !== 'none' && el.tabIndex >= 0),
        tabs: tabs.length === 5 && tabs.filter(t => t.getAttribute('aria-selected') === 'true').length === 1
          && tabs.every(t => document.getElementById(t.getAttribute('aria-controls'))?.getAttribute('role') === 'tabpanel')
          && tabs.filter(t => t.tabIndex === 0).length === 1,
        namedGroups: Array.from(document.querySelectorAll('[role=group]')).filter(g => document.getElementById(g.getAttribute('aria-labelledby'))).length,
        canvasLabel: document.getElementById('reelCanvas').getAttribute('aria-label'),
        sliderValueText: document.getElementById('lightLeakSlider').getAttribute('aria-valuetext')
      };
    })()`);
    check('every control has an accessible name; uploads reachable by keyboard; tabs and groups wired',
      a11y.unnamedFields.length === 0 && a11y.unnamedButtons.length === 0 && a11y.uploadsKeyboardReachable && a11y.tabs && a11y.namedGroups >= 10,
      JSON.stringify({ ...a11y, canvasLabel: undefined }));
    check('canvas has a live text description; sliders announce formatted values',
      /^Design preview, 9:16: 3-Panel Classic Split with 3 photo panels/.test(a11y.canvasLabel) && a11y.sliderValueText === '45%', `${a11y.canvasLabel} | ${a11y.sliderValueText}`);

    const keyboard = await evaluate(`(() => {
      const tablist = document.querySelector('[role=tablist]');
      const press = (el, key) => el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      selectTab('photos');
      document.getElementById('tab-photos').focus();
      press(tablist, 'ArrowRight');
      const right = session.activeTab + '/' + document.activeElement.id;
      press(tablist, 'End');
      const end = session.activeTab;
      press(tablist, 'ArrowRight');
      const wrapped = session.activeTab;
      document.getElementById('btnSaveMenu').click();
      const first = document.activeElement.id;
      press(document.getElementById('saveMenu'), 'ArrowDown');
      const second = document.activeElement.id;
      press(document.getElementById('saveMenu'), 'Escape');
      return { right, end, wrapped, first, second, closed: document.getElementById('saveMenu').classList.contains('hidden'), focusBack: document.activeElement.id };
    })()`);
    check('keyboard: arrow/Home/End tabs (wrapping); menus focus, arrow-navigate and return focus on Escape',
      keyboard.right === 'layout/tab-layout' && keyboard.end === 'motion' && keyboard.wrapped === 'photos'
      && keyboard.first === 'btnSnapshot' && keyboard.second === 'btnVariantPack' && keyboard.closed && keyboard.focusBack === 'btnSaveMenu', JSON.stringify(keyboard));

    // ---------- Phase 1: UI derived from state ----------
    const uiSync = await evaluate(`(() => {
      commitDoc(d => { d.aspectRatio = '4:5'; d.layoutId = 'editorial-4-grid'; d.effects.particleType = 'petals'; d.quote.color = '#FFFFFF'; });
      const pressed = sel => document.querySelector(sel).getAttribute('aria-pressed') === 'true';
      return {
        ratio: pressed('.ratio-btn[data-ratio="4:5"]') && !pressed('.ratio-btn[data-ratio="9:16"]'),
        ratioClass: document.querySelector('.ratio-btn[data-ratio="4:5"]').classList.contains('border-2'),
        layout: pressed('#layoutTemplateSelector [data-layout="editorial-4-grid"]'),
        particle: pressed('.particle-btn[data-particle="petals"]'),
        color: pressed('#textColorSwatches [data-color="#FFFFFF"]'),
        slotCards: document.querySelectorAll('#photoSlotsContainer .slot-file-input').length,
        canvasH: canvas.height
      };
    })()`);
    check('controls repaint from doc after a commit', uiSync.ratio && uiSync.ratioClass && uiSync.layout && uiSync.particle && uiSync.color && uiSync.slotCards === 4 && uiSync.canvasH === 1350, JSON.stringify(uiSync));

    // ---------- Phase 1: undo / redo ----------
    const textUndo = await evaluate(`(async () => {
      const input = document.getElementById('eyebrowInput');
      const original = input.value;
      const steps = undoHistory.past.length;
      for (const ch of ['S', 'A', 'V', 'E']) { input.value += ch; input.dispatchEvent(new Event('input', { bubbles: true })); }
      input.dispatchEvent(new Event('blur'));
      const typed = doc.quote.eyebrow;
      const added = undoHistory.past.length - steps;
      document.getElementById('btnUndo').click();
      return { added, typedOk: typed === original + 'SAVE', restored: doc.quote.eyebrow === original && input.value === original };
    })()`);
    check('typing burst is one undo step; undo restores text', textUndo.added === 1 && textUndo.typedOk && textUndo.restored, JSON.stringify(textUndo));

    const layoutUndo = await evaluate(`(() => {
      const before = doc.layoutId;
      document.querySelector('#layoutTemplateSelector [data-layout="polaroid-stack"]').click();
      const changed = doc.layoutId === 'polaroid-stack';
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
      const undone = doc.layoutId === before;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: true }));
      const redone = doc.layoutId === 'polaroid-stack';
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
      return { changed, undone, redone, cardSelected: document.querySelector('#layoutTemplateSelector [data-layout="' + before + '"]').getAttribute('aria-pressed') };
    })()`);
    check('layout change undo (Ctrl+Z) / redo (Ctrl+Shift+Z)', layoutUndo.changed && layoutUndo.undone && layoutUndo.redone && layoutUndo.cardSelected === 'true', JSON.stringify(layoutUndo));

    const sliderUndo = await evaluate(`(async () => {
      const slider = document.querySelector('.slot-slider[data-slot="1"][data-prop="scale"]');
      const steps = undoHistory.past.length;
      for (const v of [120, 140, 160, 180]) { slider.value = v; slider.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 30)); }
      slider.dispatchEvent(new Event('change', { bubbles: true }));
      const scaled = doc.photos[1].scale;
      const label = document.getElementById('slot-1-scale-val').textContent;
      const sameNode = document.querySelector('.slot-slider[data-slot="1"][data-prop="scale"]') === slider;
      const added = undoHistory.past.length - steps;
      undo();
      return { scaled, label, sameNode, added, restored: doc.photos[1].scale === 1 && slider.value === '100' };
    })()`);
    check('slot slider drag is one undo step, not re-rendered mid-drag', sliderUndo.scaled === 1.8 && sliderUndo.label === '1.80x' && sliderUndo.sameNode && sliderUndo.added === 1 && sliderUndo.restored, JSON.stringify(sliderUndo));

    const dragUndo = await evaluate(`(() => {
      const r = canvas.getBoundingClientRect();
      const at = (fx, fy) => ({ clientX: r.left + r.width * fx, clientY: r.top + r.height * fy, bubbles: true });
      const before = doc.photos[0].panX;
      const steps = undoHistory.past.length;
      canvas.dispatchEvent(new MouseEvent('mousedown', at(0.30, 0.25)));
      window.dispatchEvent(new MouseEvent('mousemove', at(0.35, 0.25)));
      window.dispatchEvent(new MouseEvent('mousemove', at(0.40, 0.26)));
      window.dispatchEvent(new MouseEvent('mousemove', at(0.45, 0.27)));
      window.dispatchEvent(new MouseEvent('mouseup', at(0.45, 0.27)));
      const panned = doc.photos[0].panX;
      const added = undoHistory.past.length - steps;
      undo();
      return { before, panned, added, restored: doc.photos[0].panX === before };
    })()`);
    check('canvas drag-to-pan is one undo step', dragUndo.panned > dragUndo.before && dragUndo.added === 1 && dragUndo.restored, JSON.stringify(dragUndo));

    const redoCleared = await evaluate(`(() => {
      document.querySelector('.tint-btn[data-tint="silver"]').click();
      undo();
      const hadFuture = undoHistory.future.length > 0 && !document.getElementById('btnRedo').disabled;
      document.querySelector('.tint-btn[data-tint="amber"]').click();
      return hadFuture && undoHistory.future.length === 0 && document.getElementById('btnRedo').disabled;
    })()`);
    check('new change clears redo stack; buttons reflect history', redoCleared);

    const resetDesignResult = await evaluate(`(() => {
      const noSeed = d => JSON.stringify({ ...d, seed: 0 }); // a reset design gets a new sparkle seed
      const fresh = noSeed(createDefaultDoc(prefs));
      document.getElementById('btnResetDesign').click();
      const isFresh = noSeed(doc) === fresh;
      undo();
      return { isFresh, undone: noSeed(doc) !== fresh };
    })()`);
    check('Reset design restores defaults and is undoable', resetDesignResult.isFresh && resetDesignResult.undone, JSON.stringify(resetDesignResult));

    // ---------- Phase 1: preferences ----------
    await evaluate(`(() => {
      document.querySelector('.ratio-btn[data-ratio="1:1"]').click();
      const font = document.getElementById('fontFamilySelect'); font.value = "'Playfair Display', serif"; font.dispatchEvent(new Event('change'));
      document.querySelector('#textColorSwatches [data-color="#FADADD"]').click();
      document.querySelector('.tint-btn[data-tint="rosegold"]').click();
      document.querySelector('#filterPresetSelector [data-filter="classic-bw"]').click();
      document.querySelector('.tab-btn[data-tab="effects"]').click();
      document.querySelector('.qcat-btn[data-cat="Poetic"]').click();
    })()`);
    await sleep(600); // debounce
    const stored = await evaluate(`JSON.parse(localStorage.getItem('lumiere:prefs'))`);
    check('prefs saved to localStorage with schemaVersion', stored && stored.schemaVersion === 1 && stored.prefs.aspectRatio === '1:1' && stored.prefs.lastTab === 'effects', JSON.stringify(stored));

    await load();
    const restored = await evaluate(`({
      ratio: doc.aspectRatio, font: doc.quote.fontFamily, color: doc.quote.color, tint: doc.effects.sparkleTint, filter: doc.effects.filterId,
      tab: session.activeTab, panelVisible: !document.getElementById('panel-effects').classList.contains('hidden'),
      cat: session.quoteCategory, presetsFiltered: Array.from(document.querySelectorAll('#quotePresetsContainer button')).every(b => b.textContent.includes('Poetic')),
      fontSelect: document.getElementById('fontFamilySelect').value, canvasH: canvas.height, undoSteps: undoHistory.past.length,
      ratioPressed: document.querySelector('.ratio-btn[data-ratio="1:1"]').getAttribute('aria-pressed')
    })`);
    check('reload restores preferences into a fresh design', restored.ratio === '1:1' && restored.font === "'Playfair Display', serif" && restored.color === '#FADADD' && restored.tint === 'rosegold' && restored.filter === 'classic-bw' && restored.canvasH === 1080 && restored.ratioPressed === 'true' && restored.fontSelect === restored.font, JSON.stringify(restored));
    check('reload restores tab and quote category', restored.tab === 'effects' && restored.panelVisible && restored.cat === 'Poetic' && restored.presetsFiltered);
    check('undo history is not persisted', restored.undoSteps === 0);

    await evaluate(`document.getElementById('btnResetPrefs').click()`);
    check('Reset preferences clears storage', (await evaluate(`localStorage.getItem('lumiere:prefs')`)) === null);
    await load();
    check('after reset, reload uses defaults', await evaluate(`doc.aspectRatio === '9:16' && session.activeTab === 'photos' && doc.effects.filterId === 'golden-hour'`));

    await evaluate(`localStorage.setItem('lumiere:prefs', JSON.stringify({ schemaVersion: 1, prefs: { aspectRatio: '<img src=x>', fontFamily: 'evil, serif', lastTab: 'quotes', filterId: 'vintage-film', extra: 1 } }))`);
    await load();
    check('tampered prefs are sanitised field by field', await evaluate(`doc.aspectRatio === '9:16' && doc.quote.fontFamily === DEFAULT_PREFS.fontFamily && session.activeTab === 'quotes' && doc.effects.filterId === 'vintage-film' && !('extra' in prefs)`));

    await evaluate(`localStorage.setItem('lumiere:prefs', '{not json')`);
    check('corrupt prefs JSON falls back to defaults', (await load()) && await evaluate(`doc.aspectRatio === '9:16' && prefsStorageOk`));

    const blocker = await send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }); Object.defineProperty(window, 'indexedDB', { get() { throw new DOMException('blocked', 'SecurityError'); } });` });
    const errorsBefore = errors.length;
    const blockedBoot = await load();
    const blocked = await evaluate(`(() => {
      document.querySelector('.ratio-btn[data-ratio="4:5"]').click();
      document.querySelector('.tab-btn[data-tab="motion"]').click();
      flushPrefs();
      return { ok: prefsStorageOk && autosaveOk, note: document.getElementById('storageNote').textContent, ratio: doc.aspectRatio };
    })()`);
    check('blocked storage: app still works, note explains, nothing throws', blockedBoot && blocked.ok === false && blocked.note.includes('blocking') && blocked.ratio === '4:5' && errors.length === errorsBefore, JSON.stringify(blocked));
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: blocker.result.identifier });
    await load();
    await evaluate(`localStorage.clear()`);
    await load();

    // ---------- Phase 2: deterministic rendering ----------
    const det = await evaluate(`(() => {
      const frameHash = () => { const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data; let h = 2166136261; for (let i = 0; i < px.length; i += 7) h = Math.imul(h ^ px[i], 16777619); return h >>> 0; };
      session.playback.isPlaying = false;
      session.playback.elapsed = 3.3;
      // Warm-up: after a few readbacks Chrome moves the canvas from GPU to CPU rasterisation, which
      // changes anti-aliasing slightly. Compare only after that switch.
      for (let i = 0; i < 4; i++) { renderFrame(); frameHash(); }
      renderFrame(); const a = frameHash();
      renderFrame(); const b = frameHash();
      const seed = doc.seed;
      document.getElementById('btnShuffleSparkles').click();
      renderFrame(); const shuffled = frameHash();
      undo();
      renderFrame(); const restored = frameHash();
      session.playback.isPlaying = true;
      return { repeatable: a === b, shuffleChanges: shuffled !== a, undoRestores: restored === a && doc.seed === seed };
    })()`);
    check('same doc + time renders identical frames; Shuffle is undoable', det.repeatable && det.shuffleChanges && det.undoRestores, JSON.stringify(det));

    // A small real photo used by the project tests (known bytes). Page globals die on reload, so re-inject after load().
    const injectTestPhoto = () => evaluate(`window.__testPhoto = async (color, name) => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 48;
      const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, 64, 48);
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      return new File([blob], name, { type: 'image/png' });
    }`);
    await injectTestPhoto();
    const normalizedDoc = `JSON.stringify({ ...doc, photos: doc.photos.map(p => ({ ...p, assetId: p.assetId.startsWith('sample-') ? p.assetId : 'PHOTO' })) })`;

    // ---------- Phase 2: .lumiere project round-trip ----------
    const roundTrip = await evaluate(`(async () => {
      const file = await __testPhoto('#c33', 'Our Photo.png');
      const originalBytes = new Uint8Array(await file.arrayBuffer());
      await loadImageIntoSlot(file, 0);
      commitDoc(d => { d.layoutId = 'mosaic-5-gallery'; d.quote.coupleNames = 'Riya & Kabir'; d.photos[0].scale = 1.5; d.effects.particleType = 'hearts'; });
      const before = ${normalizedDoc};
      const zipBlob = await buildProjectZip();
      resetDesign();
      await importProjectFile(new File([zipBlob], 'test.lumiere'));
      const after = ${normalizedDoc};
      const asset = photoAssets.get(doc.photos[0].assetId);
      const restoredBytes = asset && asset.blob ? new Uint8Array(await asset.blob.arrayBuffer()) : new Uint8Array();
      const zip = readZip(await zipBlob.arrayBuffer());
      const manifest = JSON.parse(new TextDecoder().decode(await zip.read('manifest.json')));
      const toast = document.getElementById('toastMessage').textContent;
      undo();
      const undoneToReset = doc.layoutId === 'classic-3-split';
      redo();
      return {
        same: before === after,
        bytesEqual: restoredBytes.length === originalBytes.length && restoredBytes.every((v, i) => v === originalBytes[i]),
        imageDecodes: !!getPhotoImage(doc.photos[0]),
        zipNames: zip.names.join(','),
        manifestOk: manifest.format === 'lumiere-project' && manifest.schemaVersion === 1 && manifest.assets.length === 1 && manifest.appVersion === APP_VERSION,
        toast, undoneToReset, redone: doc.layoutId === 'mosaic-5-gallery'
      };
    })()`);
    check('.lumiere export → import round-trips the design and original photo bytes', roundTrip.same && roundTrip.bytesEqual && roundTrip.imageDecodes && roundTrip.manifestOk && roundTrip.zipNames.includes('manifest.json'), JSON.stringify(roundTrip));
    check('opening a project is undoable', roundTrip.undoneToReset && roundTrip.redone && roundTrip.toast.includes('Opened'), roundTrip.toast);

    await evaluate(`document.getElementById('btnSaveProject').click()`);
    check('Save → Project file downloads a .lumiere ZIP', await waitFor(() => downloads().some(f => f.endsWith('.lumiere')), 10000)
      && fs.readFileSync(path.join(dlDir, downloads().find(f => f.endsWith('.lumiere')))).subarray(0, 4).toString('hex') === '504b0304', downloads().join(', '));

    // ---------- Phase 2: untrusted project input ----------
    const tampered = await evaluate(`(async () => {
      const ok = await __testPhoto('#3c3', 'ok.png');
      const evil = {
        format: 'lumiere-project', schemaVersion: 1, appVersion: '0.3.0',
        doc: {
          layoutId: 'nope', borderWidth: 9999, frameColor: 'red; background:url(x)', seed: 'x',
          quote: { eyebrow: '<img src=x onerror="window.__xss2=1">', fontFamily: 'evil, serif', posY: 5 },
          photos: [
            { assetId: '../../etc/passwd', name: 'a' },
            { assetId: 'photo-missing', name: 'b' },
            { assetId: 'photo-ok', name: '<img src=x onerror="window.__xss3=1">' }
          ]
        },
        assets: [{ id: 'photo-missing', path: '../escape.png' }, { id: 'photo-ok', type: 'image/png', path: 'photos/photo-ok.png' }]
      };
      const enc = new TextEncoder();
      const zip = createZip([{ name: 'manifest.json', data: enc.encode(JSON.stringify(evil)) }, { name: 'photos/photo-ok.png', data: new Uint8Array(await ok.arrayBuffer()) }]);
      await importProjectFile(new File([zip], 'evil.lumiere'));
      await new Promise(r => setTimeout(r, 200));
      const cards = Array.from(document.querySelectorAll('#photoSlotsContainer .truncate'), el => el.textContent);
      return {
        layout: doc.layoutId === 'classic-3-split', border: doc.borderWidth === 32, frame: doc.frameColor === '#1C1917',
        font: doc.quote.fontFamily === prefs.fontFamily, posY: doc.quote.posY === 0.9, seed: Number.isInteger(doc.seed),
        badIdsReset: doc.photos[0].assetId === 'sample-0' && doc.photos[1].assetId === 'sample-1',
        goodPhotoLoaded: !doc.photos[2].assetId.startsWith('sample-') && !!getPhotoImage(doc.photos[2]),
        nameShownAsText: cards[2] && cards[2].includes('<img src=x'), eyebrowIsText: doc.quote.eyebrow.startsWith('<img'),
        noXss: !window.__xss2 && !window.__xss3,
        toast: document.getElementById('toastMessage').textContent,
        errorIcon: !document.getElementById('toastIconError').classList.contains('hidden')
      };
    })()`);
    check('tampered project: values sanitised, bad paths/ids dropped, no XSS, user warned',
      Object.entries(tampered).every(([k, v]) => k === 'toast' || v) && tampered.toast.includes('couldn’t be read'), JSON.stringify(tampered));

    const rejects = await evaluate(`(async () => {
      const toastAfter = async file => { await importProjectFile(file); return document.getElementById('toastMessage').textContent; };
      const enc = new TextEncoder();
      const notZip = await toastAfter(new File(['hello world, definitely not a zip file'], 'x.lumiere'));
      const otherZip = await toastAfter(new File([createZip([{ name: 'hello.txt', data: enc.encode('hi') }])], 'y.lumiere'));
      const newer = await toastAfter(new File([createZip([{ name: 'manifest.json', data: enc.encode(JSON.stringify({ format: 'lumiere-project', schemaVersion: 99, appVersion: '9.0.0', doc: { layoutId: 'single-cinema' } })) }])], 'z.lumiere'));
      return { notZip, otherZip, newer, newerLoaded: doc.layoutId === 'single-cinema' };
    })()`);
    check('non-projects are rejected with a clear message', rejects.notZip.includes('isn’t a Lumière Studio project') && rejects.otherZip.includes('isn’t a Lumière Studio project'), JSON.stringify(rejects));
    check('a newer-version project still opens, with a warning', rejects.newer.includes('newer') && rejects.newerLoaded, rejects.newer);

    // ---------- Phase 2: all-sizes pack ----------
    const pack = await evaluate(`(async () => {
      const ratioBefore = doc.aspectRatio, heightBefore = canvas.height;
      let captured = null;
      setDownloadHook((blob, name) => { captured = { blob, name }; });
      try { await exportVariantPack(); } finally { setDownloadHook(null); }
      const zip = readZip(await captured.blob.arrayBuffer());
      const dims = [];
      for (const name of zip.names) {
        const bmp = await createImageBitmap(new Blob([await zip.read(name)], { type: 'image/png' }));
        dims.push(name.split('-').slice(-2).join('-') + '=' + bmp.width + 'x' + bmp.height);
      }
      return { name: captured.name, dims: dims.join(' '), ratioKept: doc.aspectRatio === ratioBefore && canvas.height === heightBefore };
    })()`);
    check('All sizes pack: 3 PNGs at 1080×1920 / 1350 / 1080, live canvas untouched',
      pack.dims === '9x16-reel.png=1080x1920 4x5-post.png=1080x1350 1x1-square.png=1080x1080' && pack.ratioKept && pack.name.endsWith('-all-sizes.zip'), JSON.stringify(pack));

    // ---------- Phase 2: drag & drop ----------
    const dropped = await evaluate(`(async () => {
      commitDoc(d => { d.layoutId = 'classic-3-split'; });
      const dt = new DataTransfer();
      dt.items.add(await __testPhoto('#33c', 'dropped.png'));
      const r = canvas.getBoundingClientRect();
      document.getElementById('canvasStageWrapper').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width * 0.75, clientY: r.top + r.height * 0.75, bubbles: true, cancelable: true }));
      await new Promise(res => setTimeout(res, 600));
      return { slot2: doc.photos[2].name, slot0: doc.photos[0].name };
    })()`);
    check('dropping a photo on a panel loads it into that panel', dropped.slot2 === 'dropped' && dropped.slot0 !== 'dropped', JSON.stringify(dropped));

    // ---------- Phase 2: autosave & "Welcome back" ----------
    const beforeReload = await evaluate(normalizedDoc);
    const savedOk = await waitFor(() => evaluate(`loadDraft().then(d => !!d && d.record.projectId === session.projectId && d.assets.size >= 1 && JSON.stringify(d.record.doc) === JSON.stringify(doc))`), 8000);
    check('autosave writes the design + photos to IndexedDB', savedOk);

    await load({ restore: 'continue' });
    const restoredState = await evaluate(`({ same: ${normalizedDoc} === ${JSON.stringify(beforeReload)}, photo: !!getPhotoImage(doc.photos[2]), undo: undoHistory.past.length, toast: document.getElementById('toastMessage').textContent })`);
    check('reload asks "Continue?" and restores design + photos with empty undo history', lastLoadPrompted && restoredState.same && restoredState.photo && restoredState.undo === 0 && restoredState.toast.includes('Welcome back'), JSON.stringify(restoredState));

    const oldProjectId = await evaluate(`session.projectId`);
    await load({ restore: 'fresh' });
    const fresh = await evaluate(`({ layout: doc.layoutId, sameProject: session.projectId === ${JSON.stringify(oldProjectId)} })`);
    const oldKeptUntilChange = await evaluate(`loadDraft(${JSON.stringify(oldProjectId)}).then(d => !!d)`);
    await evaluate(`commitDoc(d => { d.quote.eyebrow = 'NEW DESIGN'; })`);
    const replaced = await waitFor(() => evaluate(`Promise.all([loadDraft(${JSON.stringify(oldProjectId)}), loadDraft()]).then(([old, latest]) => !old && !!latest && latest.record.doc.quote.eyebrow === 'NEW DESIGN')`), 8000);
    check('"Start fresh" keeps the old draft until the first change, then replaces it', lastLoadPrompted && fresh.layout === 'classic-3-split' && !fresh.sameProject && oldKeptUntilChange && replaced, JSON.stringify({ ...fresh, oldKeptUntilChange, replaced }));

    await evaluate(`document.getElementById('btnToggleAutosave').click()`);
    const off = await waitFor(() => evaluate(`loadDraft().then(d => !d && prefs.autosave === false && document.getElementById('btnToggleAutosave').getAttribute('aria-checked') === 'false')`), 5000);
    await sleep(600); // prefs debounce
    await load();
    const noPrompt = !lastLoadPrompted;
    await evaluate(`commitDoc(d => { d.quote.eyebrow = 'NOT SAVED'; })`);
    await sleep(1500);
    const stillEmpty = await evaluate(`loadDraft().then(d => !d)`);
    await evaluate(`document.getElementById('btnToggleAutosave').click()`);
    check('autosave off deletes saved designs, stays off after reload, and can be turned back on', off && noPrompt && stillEmpty && await evaluate(`prefs.autosave === true`));

    // ---------- Phase 2: editable copy (.html) ----------
    await injectTestPhoto();
    const editable = await evaluate(`(async () => {
      commitDoc(d => { d.quote.coupleNames = 'Editable Pair'; d.layoutId = 'vertical-2-split'; });
      await loadImageIntoSlot(await __testPhoto('#c3c', 'copy-photo.png'), 1);
      window.__expected = ${normalizedDoc};
      const html = await buildEditableHtml();
      return { html, expected: window.__expected, projectId: session.projectId };
    })()`);
    // Count real elements (the app's own script mentions these tags in comments/selectors).
    const embeddedParts = html => evaluate(`(() => { const d = new DOMParser().parseFromString(${JSON.stringify(html)}, 'text/html'); return d.querySelectorAll('script#lumiere-embedded-project').length + '/' + d.querySelectorAll('style[data-offline-tailwind]').length; })()`);
    check('editable copy embeds the project once (CSS/JS already inline)', (await embeddedParts(editable.html)) === '1/0' && editable.html.includes('bg-rose-500\\/25') && !editable.html.includes('__testPhoto'), `size ${editable.html.length}`);
    memoryPages.set('/__editable.html', editable.html);
    await evaluate(`clearAllDrafts()`);
    await load({ page: '__editable.html' });
    const opened = await evaluate(`({ same: ${normalizedDoc} === ${JSON.stringify(editable.expected)}, photo: !!getPhotoImage(doc.photos[1]), projectId: session.projectId, toast: document.getElementById('toastMessage').textContent })`);
    check('opening the editable copy loads its design and photos', !lastLoadPrompted && opened.same && opened.photo && opened.projectId === editable.projectId && opened.toast.includes('editable copy'), JSON.stringify(opened));

    await evaluate(`commitDoc(d => { d.quote.eyebrow = 'EDITED IN COPY'; })`);
    await waitFor(() => evaluate(`loadDraft(session.projectId).then(d => !!d && d.record.doc.quote.eyebrow === 'EDITED IN COPY')`), 8000);
    await load({ page: '__editable.html', restore: 'continue' });
    const copyPrompt = lastLoadPrompted;
    check('reopening the editable copy offers its own edits', copyPrompt && await evaluate(`doc.quote.eyebrow === 'EDITED IN COPY' && document.getElementById('restoreTitle').textContent === 'Continue your edits?'`));
    const reexport = await evaluate(`buildEditableHtml()`);
    check('re-exporting an editable copy does not duplicate embedded data', (await embeddedParts(reexport)) === '1/0');

    await send('Network.enable');
    await send('Network.setBlockedURLs', { urls: ['*cdn.tailwindcss.com*', '*fonts.googleapis.com*', '*fonts.gstatic.com*'] });
    const errorsBeforeOffline = errors.length;
    await evaluate(`clearAllDrafts()`);
    const offlineBoot = await load({ page: '__editable.html' });
    const offline = await evaluate(`({ tailwindLoaded: !!window.tailwind, bg: getComputedStyle(document.body).backgroundColor, header: getComputedStyle(document.querySelector('header')).position, same: ${normalizedDoc} === ${JSON.stringify(editable.expected)} })`);
    await send('Network.setBlockedURLs', { urls: [] });
    check('editable copy works with the CDN and fonts blocked (offline styling, no errors)', offlineBoot && !offline.tailwindLoaded && offline.bg === 'rgb(250, 247, 242)' && offline.header === 'sticky' && offline.same && errors.length === errorsBeforeOffline, JSON.stringify(offline));

    await load();
    await evaluate(`clearAllDrafts()`);
    await load();

    // ---------- Phase 3: render core, asset pipeline, typography ----------
    await injectTestPhoto();
    // Every layout x ratio: solid-colour photos, effects off; each panel's centre must show its photo.
    const structure = await evaluate(`(async () => {
      const colors = [[208, 64, 64], [64, 208, 64], [64, 64, 208], [208, 208, 64], [64, 208, 208]];
      const files = await Promise.all(colors.map((c, i) => __testPhoto('rgb(' + c.join(',') + ')', 'slot' + i + '.png')));
      await loadImagesIntoSlots(files);
      const base = JSON.parse(JSON.stringify(doc));
      Object.assign(base.effects, { filterId: 'natural', particleType: 'none', lightLeak: 0, vignette: 0, grain: 0 });
      Object.assign(base.quote, { eyebrow: '', headline: '', coupleNames: '', subcaption: '' });
      const failures = [];
      let checked = 0;
      for (const tpl of LAYOUT_TEMPLATES) {
        for (const ratio of OPTIONS.aspectRatios) {
          const design = { ...base, layoutId: tpl.id, aspectRatio: ratio };
          const out = renderToCanvas(design, 0, { poster: true });
          const g = out.getContext('2d');
          tpl.getRects(out.width, out.height, design.borderWidth * 2.4).forEach((r, i) => {
            const [pr, pg, pb] = g.getImageData(Math.round(r.x + r.w / 2), Math.round(r.y + r.h / 2), 1, 1).data;
            const [er, eg, eb] = colors[i];
            checked++;
            if (Math.abs(pr - er) > 14 || Math.abs(pg - eg) > 14 || Math.abs(pb - eb) > 14) failures.push(tpl.id + '@' + ratio + '#' + i + '=' + [pr, pg, pb]);
          });
        }
      }
      const expected = LAYOUT_TEMPLATES.reduce((n, t) => n + t.slotsCount, 0) * OPTIONS.aspectRatios.length;
      return { checked, expected, failures: failures.slice(0, 5) };
    })()`);
    check('every layout × ratio shows each slot\'s photo at its panel centre', structure.checked === structure.expected && structure.failures.length === 0, JSON.stringify(structure));

    const wrapping = await evaluate(`(() => {
      const base = JSON.parse(JSON.stringify(doc));
      Object.assign(base.effects, { particleType: 'none', lightLeak: 0, vignette: 0, grain: 0 });
      Object.assign(base.quote, { backdropStyle: 'none', posY: 0.5, headline: 'Short' });
      const withText = { ...base, quote: { ...base.quote,
        eyebrow: 'THE MOST WONDERFUL COUNTDOWN TO OUR WEDDING CELEBRATION BEGINS RIGHT NOW',
        coupleNames: 'Alexandrina Montgomery-Fitzgerald & Bartholomew Wolstenholme-Featherstonehaugh',
        subcaption: 'Saturday the fourteenth of December 2026 • The Heritage Rajbari Palace Gardens, North Kolkata' } };
      const noText = { ...base, quote: { ...base.quote, eyebrow: '', coupleNames: '', subcaption: '' } };
      const a = renderToCanvas(withText, 0, { poster: true }).getContext('2d');
      const b = renderToCanvas(noText, 0, { poster: true }).getContext('2d');
      // The outer 3% on each side of the text band must be untouched by the long lines.
      const band = [Math.round(a.canvas.height * 0.3), Math.round(a.canvas.height * 0.4)];
      let diff = 0;
      for (const x0 of [0, a.canvas.width - 32]) {
        const pa = a.getImageData(x0, band[0], 32, band[1]).data;
        const pb = b.getImageData(x0, band[0], 32, band[1]).data;
        for (let i = 0; i < pa.length; i += 4) if (Math.abs(pa[i] - pb[i]) > 24) diff++;
      }
      return { marginPixelsTouched: diff };
    })()`);
    check('long eyebrow / names / venue lines wrap inside the margins (#15)', wrapping.marginPixelsTouched === 0, JSON.stringify(wrapping));

    const pipeline = await evaluate(`(async () => {
      // Five 12 MP photos (4000 x 3000)
      const big = await Promise.all([0, 1, 2, 3, 4].map(async i => {
        const c = document.createElement('canvas'); c.width = 4000; c.height = 3000;
        const g = c.getContext('2d');
        const grad = g.createLinearGradient(0, 0, 4000, 3000); grad.addColorStop(0, '#' + (i + 3) + '05'); grad.addColorStop(1, '#fd' + i);
        g.fillStyle = grad; g.fillRect(0, 0, 4000, 3000);
        return new File([await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8))], 'big' + i + '.jpg', { type: 'image/jpeg' });
      }));
      await loadImagesIntoSlots(big);
      commitDoc(d => { d.layoutId = 'mosaic-5-gallery'; d.frameColor = 'transparent'; d.effects.filterId = 'golden-hour'; });
      const img = getPhotoImage(doc.photos[0]);
      const css = FILTER_PRESETS.find(f => f.id === 'golden-hour').css;
      const first = gradedSource(img, css);
      const cached = gradedSource(img, css) === first;
      const target = document.createElement('canvas'); target.width = 1080; target.height = 1920;
      drawDesign(target, doc, 1); // warm caches
      const t0 = performance.now();
      for (let i = 0; i < 30; i++) drawDesign(target, doc, i / 30);
      const avgMs = (performance.now() - t0) / 30;
      return { cached, sourceSize: first.width + 'x' + first.height, avgFrameMs: Math.round(avgMs * 10) / 10 };
    })()`);
    check('photos are downscaled + graded once and cached; frames stay fast with five 12 MP photos (#11, #12)',
      pipeline.cached && pipeline.sourceSize === '2400x1800' && pipeline.avgFrameMs < 150, JSON.stringify(pipeline));
    await evaluate(`resetDesign()`);

    // ---------- Phase 0: export lock (now also undo/redo) ----------
    await evaluate(`document.querySelector('.dur-btn[data-dur="5"]').click()`);
    await evaluate(`document.getElementById('btnExportVideo').click()`);
    await sleep(1200);
    const lock = await evaluate(`(() => {
      const layout = doc.layoutId;
      document.getElementById('btnPlayPause').click();
      document.getElementById('btnReplay').click();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
      document.querySelector('#layoutTemplateSelector [data-layout="single-cinema"]').click();
      return { recording: session.playback.isRecording, playing: session.playback.isPlaying, elapsed: session.playback.elapsed,
               inert: document.getElementById('controlPanel').hasAttribute('inert'), undoDisabled: document.getElementById('btnUndo').disabled,
               settingsDisabled: document.getElementById('btnSettings').disabled, layoutUnchanged: doc.layoutId === layout, duration: doc.motion.duration };
    })()`);
    check('export locks controls, undo and settings (#16)', lock.recording && lock.inert && lock.undoDisabled && lock.settingsDisabled && lock.layoutUnchanged, JSON.stringify(lock));
    check('pause/replay ignored while exporting (#1)', lock.playing && lock.elapsed > 0.8 && lock.duration === 5, `elapsed=${lock.elapsed.toFixed(2)}`);
    await waitFor(async () => !(await evaluate('session.playback.isRecording')), 40000);
    await waitFor(() => downloads().some(f => /\.(webm|mp4)$/.test(f)), 10000);
    const vids = downloads().filter(f => /\.(webm|mp4)$/.test(f));
    const after = await evaluate(`({ recording: session.playback.isRecording, inert: document.getElementById('controlPanel').hasAttribute('inert'), undoEnabled: !document.getElementById('btnUndo').disabled })`);
    check('export completes, unlocks UI and undo (#1)', !after.recording && !after.inert && after.undoEnabled, JSON.stringify(after));
    check('video file downloaded', vids.length === 1 && fs.statSync(path.join(dlDir, vids[0])).size > 20000, vids.join(', '));

    await evaluate(`document.getElementById('btnExportVideo').click()`);
    await sleep(1000);
    await evaluate(`document.getElementById('btnCancelExport').click()`);
    await sleep(1500);
    const cancelled = await evaluate(`({ recording: session.playback.isRecording, overlayHidden: document.getElementById('recordingOverlay').classList.contains('hidden') })`);
    check('cancel stops export without downloading', !cancelled.recording && cancelled.overlayHidden && downloads().filter(f => /\.(webm|mp4)$/.test(f)).length === 1, JSON.stringify(cancelled));

    check('no uncaught errors in console', errors.length === 0, errors.join(' | '));
    check('no Content-Security-Policy violations', cspViolations.length === 0, cspViolations.slice(0, 3).join(' | '));
    ws.close();
    bws.close();
  } catch (err) {
    check('test harness', false, err.message);
  } finally {
    chrome.kill();
    server.close();
    const failed = results.filter(r => !r.ok).length;
    console.log(`\n${results.length - failed}/${results.length} checks passed`);
    process.exitCode = failed ? 1 : 0;
  }
})();
