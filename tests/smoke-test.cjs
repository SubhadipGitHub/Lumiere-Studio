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
        frame: same(data('#frameColorSwatches button[data-color]', 'color'), OPTIONS.frameColors),
        text: same(data('#textColorSwatches button[data-color]', 'color'), OPTIONS.textColors),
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
        tabs: tabs.length === 6 && tabs.filter(t => t.getAttribute('aria-selected') === 'true').length === 1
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
      keyboard.right === 'layout/tab-layout' && keyboard.end === 'motion' && keyboard.wrapped === 'templates'
      && keyboard.first === 'btnSnapshot' && keyboard.second === 'btnSnapshotFrame' && keyboard.closed && keyboard.focusBack === 'btnSaveMenu', JSON.stringify(keyboard));

    // ---------- Phase 1: UI derived from state ----------
    const uiSync = await evaluate(`(() => {
      commitDoc(d => { d.aspectRatio = '4:5'; d.layoutId = 'editorial-4-grid'; d.effects.particleType = 'petals'; d.quote.color = '#FFFFFF'; });
      const pressed = sel => document.querySelector(sel).getAttribute('aria-pressed') === 'true';
      return {
        ratio: pressed('.ratio-btn[data-ratio="4:5"]') && !pressed('.ratio-btn[data-ratio="9:16"]'),
        ratioClass: document.querySelector('.ratio-btn[data-ratio="4:5"]').classList.contains('ring-1'),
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
      const at = (id, fx, fy) => ({ pointerId: id, pointerType: 'mouse', isPrimary: id === 1, clientX: r.left + r.width * fx, clientY: r.top + r.height * fy, bubbles: true, cancelable: true });
      const before = doc.photos[0].panX;
      const steps = undoHistory.past.length;
      canvas.dispatchEvent(new PointerEvent('pointerdown', at(1, 0.30, 0.25)));
      window.dispatchEvent(new PointerEvent('pointermove', at(1, 0.35, 0.25)));
      window.dispatchEvent(new PointerEvent('pointermove', at(1, 0.40, 0.26)));
      window.dispatchEvent(new PointerEvent('pointermove', at(1, 0.45, 0.27)));
      window.dispatchEvent(new PointerEvent('pointerup', at(1, 0.45, 0.27)));
      const panned = doc.photos[0].panX;
      const added = undoHistory.past.length - steps;
      undo();
      return { before, panned, added, restored: doc.photos[0].panX === before };
    })()`);
    check('canvas drag-to-pan (pointer events) is one undo step', dragUndo.panned > dragUndo.before && dragUndo.added === 1 && dragUndo.restored, JSON.stringify(dragUndo));

    const pinch = await evaluate(`(() => {
      const r = canvas.getBoundingClientRect();
      const at = (id, fx, fy) => ({ pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: r.left + r.width * fx, clientY: r.top + r.height * fy, bubbles: true, cancelable: true });
      const before = doc.photos[0].scale;
      const steps = undoHistory.past.length;
      canvas.dispatchEvent(new PointerEvent('pointerdown', at(11, 0.45, 0.25)));
      canvas.dispatchEvent(new PointerEvent('pointerdown', at(12, 0.55, 0.25)));
      for (const spread of [0.08, 0.12, 0.16]) {
        window.dispatchEvent(new PointerEvent('pointermove', at(11, 0.5 - spread, 0.25)));
        window.dispatchEvent(new PointerEvent('pointermove', at(12, 0.5 + spread, 0.25)));
      }
      window.dispatchEvent(new PointerEvent('pointerup', at(12, 0.66, 0.25)));
      window.dispatchEvent(new PointerEvent('pointermove', at(11, 0.36, 0.25))); // remaining finger keeps panning, same step
      window.dispatchEvent(new PointerEvent('pointerup', at(11, 0.36, 0.25)));
      const zoomed = doc.photos[0].scale;
      const added = undoHistory.past.length - steps;
      undo();
      return { before, zoomed: Math.round(zoomed * 100) / 100, added, restored: doc.photos[0].scale === before };
    })()`);
    check('two-finger pinch zooms the photo up to the 2.5x cap (one undo step)', pinch.zoomed === 2.5 && pinch.added === 1 && pinch.restored, JSON.stringify(pinch));

    const hitTest = await evaluate(`(() => {
      commitDoc(d => { d.layoutId = 'cameo-inset'; d.aspectRatio = '9:16'; });
      const rects = currentTemplate().getRects(canvas.width, canvas.height, doc.borderWidth * 2.4);
      const heart = rects[1];
      const cornerOfHeartBox = findSlotAtPoint({ x: heart.x + 4, y: heart.y + 4 });       // outside the heart curve
      const insideHeart = findSlotAtPoint({ x: heart.x + heart.w / 2, y: heart.y + heart.h * 0.6 });
      // Wheel over the gap between panels must not block page scrolling (#18)
      const gap = new WheelEvent('wheel', { deltaY: -100, clientX: canvas.getBoundingClientRect().left + 1, clientY: canvas.getBoundingClientRect().top + 1, bubbles: true, cancelable: true });
      canvas.dispatchEvent(gap);
      const r = canvas.getBoundingClientRect();
      const before = doc.photos[0].scale;
      const over = new WheelEvent('wheel', { deltaY: -100, clientX: r.left + r.width * 0.3, clientY: r.top + r.height * 0.3, bubbles: true, cancelable: true });
      canvas.dispatchEvent(over);
      const result = { corner: cornerOfHeartBox && cornerOfHeartBox.index, inside: insideHeart && insideHeart.index, gapScrollAllowed: !gap.defaultPrevented, panelZoomed: over.defaultPrevented && doc.photos[0].scale > before };
      undo(); undo();
      return result;
    })()`);
    check('hit-testing follows panel shapes; wheel only captured over a panel (#17, #18)', hitTest.corner === 0 && hitTest.inside === 1 && hitTest.gapScrollAllowed && hitTest.panelZoomed, JSON.stringify(hitTest));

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
    check('after reset, reload uses defaults', await evaluate(`doc.aspectRatio === '9:16' && session.activeTab === 'templates' && doc.effects.filterId === 'golden-hour'`));

    // ---------- Phase 6: template gallery ----------
    const gallery = await evaluate(`(() => {
      const cards = () => Array.from(document.querySelectorAll('#templateGrid [data-template]'));
      const all = cards().length;
      const counts = Object.fromEntries(Array.from(document.querySelectorAll('.tcat-btn'), b => [b.dataset.cat, b.querySelector('[data-count]').textContent]));
      document.querySelector('.tcat-btn[data-cat="Countdown"]').click();
      const countdownOnly = cards().every(c => templateById(c.dataset.template).category === 'Countdown') && cards().length === GALLERY_TEMPLATES.filter(t => t.category === 'Countdown').length;
      const pillPressed = document.querySelector('.tcat-btn[data-cat="Countdown"]').getAttribute('aria-pressed');
      document.querySelector('.tcat-btn[data-cat="All"]').click();
      const search = document.getElementById('templateSearch');
      search.value = 'bengali'; search.dispatchEvent(new Event('input'));
      const bengali = cards().length;
      search.value = 'zzqx'; search.dispatchEvent(new Event('input'));
      const none = { cards: cards().length, message: document.getElementById('templateCount').textContent };
      search.value = ''; search.dispatchEvent(new Event('input'));
      // What config.js switches on (src/packs): every category with templates gets a pill with its count
      const expected = Object.fromEntries(GALLERY_CATEGORIES.map(c => [c, String(c === 'All' ? GALLERY_TEMPLATES.length : GALLERY_TEMPLATES.filter(t => t.category === c).length)]));
      return { visible: !document.getElementById('panel-templates').classList.contains('hidden'), all, total: GALLERY_TEMPLATES.length, counts, expected, countdownOnly, pillPressed, bengali, none, back: cards().length };
    })()`);
    check('template gallery: every enabled template (built-in + packs), one pill per category, filter and search',
      gallery.visible && gallery.all === gallery.total && gallery.total > 0 && JSON.stringify(gallery.counts) === JSON.stringify(gallery.expected)
      && gallery.countdownOnly && gallery.pillPressed === 'true' && gallery.bengali >= 5 && gallery.none.cards === 0 && /No templates match/.test(gallery.none.message) && gallery.back === gallery.total, JSON.stringify(gallery));
    const thumbsReady = await waitFor(() => evaluate(`Array.from(document.querySelectorAll('#templateGrid img')).every(i => i.src.startsWith('data:image/jpeg') && i.src.length > 4000)`), 60000);
    check('template thumbnails are real renders of every template', thumbsReady, await evaluate(`Array.from(document.querySelectorAll('#templateGrid img')).filter(i => !i.src).length + ' missing'`));

    const tplPreview = await evaluate(`(async () => {
      const dialog = document.getElementById('templateDialog');
      const card = document.querySelector('#templateGrid [data-template="t-minus"]');
      card.click();
      await new Promise(r => setTimeout(r, 400));
      const opened = { total: GALLERY_TEMPLATES.length, open: dialog.open, paused: session.templatePreviewOpen, title: document.getElementById('templateDialogTitle').textContent, pos: document.getElementById('templateDialogPosition').textContent, size: document.getElementById('templatePreviewCanvas').width + 'x' + document.getElementById('templatePreviewCanvas').height, focus: document.activeElement.id };
      document.getElementById('btnTemplateNext').click();
      const next = document.getElementById('templateDialogTitle').textContent;
      dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
      const back = document.getElementById('templateDialogTitle').textContent;
      document.querySelector('.tpl-ratio-btn[data-ratio="1:1"]').click();
      const square = document.getElementById('templatePreviewCanvas').width + 'x' + document.getElementById('templatePreviewCanvas').height;
      const ratioPressed = document.querySelector('.tpl-ratio-btn[data-ratio="1:1"]').getAttribute('aria-pressed');
      // Pixels: the preview canvas really draws (not blank)
      const px = document.getElementById('templatePreviewCanvas').getContext('2d').getImageData(0, 0, 540, 540).data;
      let lit = 0; for (let i = 0; i < px.length; i += 16) if (px[i] + px[i + 1] + px[i + 2] > 60) lit++;
      document.getElementById('btnTemplateCancel').click();
      await new Promise(r => setTimeout(r, 150)); // the dialog's close event is queued
      return { opened, next, back, square, ratioPressed, lit, closed: !dialog.open, resumed: !session.templatePreviewOpen, focusBack: document.activeElement.dataset.template, docUntouched: doc.layoutId === 'classic-3-split' };
    })()`);
    check('template preview: opens, animates, browses with buttons and arrow keys, previews other sizes, closes without changes',
      tplPreview.opened.open && tplPreview.opened.paused && tplPreview.opened.title === 'T-Minus: Mission Forever' && new RegExp(`^\\d+ of ${tplPreview.opened.total}$`).test(tplPreview.opened.pos) && tplPreview.opened.size === '540x960' && tplPreview.opened.focus === 'btnTemplateApply'
      && tplPreview.next !== tplPreview.opened.title && tplPreview.back === tplPreview.opened.title && tplPreview.square === '540x540' && tplPreview.ratioPressed === 'true' && tplPreview.lit > 2000
      && tplPreview.closed && tplPreview.resumed && tplPreview.focusBack === 't-minus' && tplPreview.docUntouched, JSON.stringify(tplPreview));

    const applied = await evaluate(`(async () => {
      const c = document.createElement('canvas'); c.width = 60; c.height = 40;
      c.getContext('2d').fillStyle = '#3366aa'; c.getContext('2d').fillRect(0, 0, 60, 40);
      await loadImageIntoSlot(new File([await new Promise(r => c.toBlob(r, 'image/png'))], 'ours.png', { type: 'image/png' }), 0);
      commitDoc(d => { d.quote.coupleNames = 'Test Pair'; d.quote.weddingDate = addDays(localIsoDate(), 12); });
      const before = JSON.stringify(doc);
      const steps = undoHistory.past.length;
      document.querySelector('#templateGrid [data-template="char-haat-countdown"]').click();
      await new Promise(r => setTimeout(r, 300));
      const keepRow = !document.getElementById('templateKeepNamesRow').classList.contains('hidden') && document.getElementById('templateKeepNames').checked;
      document.getElementById('btnTemplateApply').click();
      await new Promise(r => setTimeout(r, 600));
      const after = {
        layout: doc.layoutId, font: doc.quote.fontFamily, numerals: doc.quote.numerals, names: doc.quote.coupleNames, date: doc.quote.weddingDate,
        ownPhoto: doc.photos[0].assetId.startsWith('photo-'), scene: doc.photos[1].assetId, sceneDrawn: !!getPhotoImage(doc.photos[1]),
        label: canvas.getAttribute('aria-label'), oneStep: undoHistory.past.length === steps + 1, applied: !document.querySelector('[data-template="char-haat-countdown"] [data-applied]').classList.contains('hidden'),
        toast: document.getElementById('toastMessage').textContent,
        clean: sanitizeDoc(JSON.parse(JSON.stringify(doc)), prefs).issues === 0, notSaved: !uploadedAssetIds(doc).some(id => id.startsWith('sample-'))
      };
      const slotCard = document.querySelectorAll('#photoSlotsContainer img')[1].src.startsWith('data:image/jpeg');
      undo();
      return { keepRow, after, slotCard, undone: JSON.stringify(doc) === before };
    })()`);
    check('using a template: one undo step, keeps our photo, names and date, fills the rest with sample scenes',
      applied.keepRow && applied.after.layout === 'classic-3-split' && applied.after.font.includes('Bengali') && applied.after.numerals === 'bengali' && applied.after.names === 'Test Pair'
      && applied.after.ownPhoto && applied.after.scene === 'sample-haldi' && applied.after.sceneDrawn && /বিয়ের আর ১২ দিন/.test(applied.after.label) && applied.after.oneStep
      && applied.after.applied && /Applied “Char Haat Countdown”/.test(applied.after.toast) && applied.after.clean && applied.after.notSaved && applied.slotCard && applied.undone, JSON.stringify(applied));
    await sleep(600); // let the debounced prefs save land, or the page's pagehide flush would overwrite the next step

    await evaluate(`localStorage.setItem('lumiere:prefs', JSON.stringify({ schemaVersion: 1, prefs: { aspectRatio: '<img src=x>', fontFamily: 'evil, serif', lastTab: 'quotes', filterId: 'vintage-film', extra: 1 } }))`);
    await load();
    const tamperedPrefs = await evaluate(`({ ratio: doc.aspectRatio, font: doc.quote.fontFamily === DEFAULT_PREFS.fontFamily, tab: session.activeTab, filter: doc.effects.filterId, extra: 'extra' in prefs })`);
    check('tampered prefs are sanitised field by field', tamperedPrefs.ratio === '9:16' && tamperedPrefs.font && tamperedPrefs.tab === 'quotes' && tamperedPrefs.filter === 'vintage-film' && !tamperedPrefs.extra, JSON.stringify(tamperedPrefs));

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
        manifestOk: manifest.format === 'lumiere-project' && manifest.schemaVersion === DOC_SCHEMA_VERSION && manifest.assets.length === 1 && manifest.appVersion === APP_VERSION,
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

    // ---------- Phase 4: offline WebCodecs MP4 export (independently verified by mediabunny) ----------
    const toBase64 = `blob => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(blob); })`;
    const mb = await import('mediabunny');
    const inspectMp4 = async b64 => {
      const input = new mb.Input({ source: new mb.BufferSource(Buffer.from(b64, 'base64')), formats: mb.ALL_FORMATS });
      const track = await input.getPrimaryVideoTrack();
      const keys = [];
      let packets = 0;
      for await (const packet of new mb.EncodedPacketSink(track).packets()) {
        if (packet.type === 'key') keys.push(packets);
        packets++;
      }
      return {
        format: (await input.getFormat()).name, codec: track.codec, codecString: await track.getCodecParameterString(),
        size: track.codedWidth + 'x' + track.codedHeight, duration: await input.computeDuration(), packets, keys: keys.join(',')
      };
    };

    const reel = await evaluate(`(async () => {
      commitDoc(d => { d.motion.duration = 5; d.motion.loop = false; d.layoutId = 'classic-3-split'; d.aspectRatio = '9:16'; });
      const supported = !!(await pickH264Config(1080, 1920, 8e6));
      let got = null;
      setDownloadHook((blob, name) => { got = { blob, name }; });
      const exporting = exportVideo('reel');
      await new Promise(r => setTimeout(r, 400));
      const during = {
        recording: session.playback.isRecording, offline: session.offlineExport,
        inert: document.getElementById('controlPanel').hasAttribute('inert'),
        editRefused: commitDoc(d => { d.layoutId = 'single-cinema'; }) === false,
        overlay: !document.getElementById('recordingOverlay').classList.contains('hidden'),
        progress: document.getElementById('recordProgressBar').style.width
      };
      await exporting;
      setDownloadHook(null);
      if (!got) return { supported, during, toast: document.getElementById('toastMessage').textContent };
      const v = document.createElement('video');
      v.muted = true;
      v.src = URL.createObjectURL(got.blob);
      await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('video element error')); });
      // A decoded frame must match the renderer at the same time (patch averages, so grain/compression don't matter).
      v.currentTime = 2.5;
      await new Promise(r => { v.onseeked = r; });
      await new Promise(r => setTimeout(r, 400)); // headless Chrome paints the decoded frame a moment after seeked
      const grab = document.createElement('canvas'); grab.width = 1080; grab.height = 1920;
      grab.getContext('2d').drawImage(v, 0, 0, 1080, 1920);
      const ref = renderToCanvas(doc, 2.5);
      const avg = (c, x, y) => { const p = c.getContext('2d').getImageData(x - 15, y - 15, 31, 31).data; const s = [0, 0, 0]; for (let i = 0; i < p.length; i += 4) { s[0] += p[i]; s[1] += p[i + 1]; s[2] += p[i + 2]; } return s.map(v => v / (p.length / 4)); };
      const diffs = [[540, 520], [270, 1440], [810, 1440], [540, 1000]].map(([x, y]) => { const a = avg(grab, x, y), b = avg(ref, x, y); return Math.round(Math.max(...a.map((v, i) => Math.abs(v - b[i])))); });
      return {
        supported, during, name: got.name, type: got.blob.type, mb: +(got.blob.size / 1048576).toFixed(2),
        duration: v.duration, size: v.videoWidth + 'x' + v.videoHeight, maxPatchDiff: Math.max(...diffs),
        unlocked: !session.playback.isRecording && !session.offlineExport && !document.getElementById('controlPanel').hasAttribute('inert'),
        layoutKept: doc.layoutId === 'classic-3-split',
        base64: await (${toBase64})(got.blob)
      };
    })()`);
    check('WebCodecs H.264 encoder available in this Chrome', reel.supported, JSON.stringify(reel.during));
    check('offline export locks editing, shows progress, then unlocks',
      reel.during.recording && reel.during.offline && reel.during.inert && reel.during.editRefused && reel.during.overlay && reel.unlocked && reel.layoutKept, JSON.stringify(reel.during));
    check('Reels export is a playable 1080×1920 MP4 of exactly 5.0 s',
      reel.type === 'video/mp4' && /-reel\.mp4$/.test(reel.name) && reel.size === '1080x1920' && Math.abs(reel.duration - 5) < 0.02, JSON.stringify({ ...reel, base64: undefined, during: undefined }));
    check('decoded video frames match the renderer (frame-exact timing)', reel.maxPatchDiff <= 24, `max patch diff ${reel.maxPatchDiff}`);
    const reelInfo = reel.base64 ? await inspectMp4(reel.base64) : {};
    check('mediabunny parses it: MP4, AVC, 150 frames, keyframe every 2 s, 5 s',
      reelInfo.format === 'MP4' && reelInfo.codec === 'avc' && reelInfo.size === '1080x1920' && reelInfo.packets === 150 && reelInfo.keys === '0,60,120' && Math.abs(reelInfo.duration - 5) < 0.001,
      JSON.stringify(reelInfo));

    const small = await evaluate(`(async () => {
      let got = null;
      setDownloadHook((blob, name) => { got = { blob, name }; });
      document.getElementById('btnVideoSmall').click();
      await new Promise(r => { const t = setInterval(() => { if (!session.playback.isRecording) { clearInterval(t); r(); } }, 50); });
      setDownloadHook(null);
      return got ? { name: got.name, mb: +(got.blob.size / 1048576).toFixed(2), base64: await (${toBase64})(got.blob) } : null;
    })()`);
    const smallInfo = small ? await inspectMp4(small.base64) : {};
    check('720p export is 720×1280 and much smaller', !!small && /-720p\.mp4$/.test(small.name) && smallInfo.size === '720x1280' && smallInfo.packets === 150 && small.mb < reel.mb * 0.6,
      JSON.stringify({ name: small && small.name, mb: small && small.mb, reelMb: reel.mb, smallInfo }));

    const cancelOffline = await evaluate(`(async () => {
      let downloaded = false;
      setDownloadHook(() => { downloaded = true; });
      const exporting = exportVideo('reel');
      // Feedback must be immediate (the first encoder check can take seconds): same tick as the click.
      const immediate = !document.getElementById('recordingOverlay').classList.contains('hidden') && document.getElementById('controlPanel').hasAttribute('inert');
      await new Promise(r => setTimeout(r, 700));
      document.getElementById('btnCancelExport').click();
      await exporting;
      setDownloadHook(null);
      return { immediate, downloaded, recording: session.playback.isRecording, offline: session.offlineExport, overlayHidden: document.getElementById('recordingOverlay').classList.contains('hidden'), toast: document.getElementById('toastMessage').textContent };
    })()`);
    check('export shows progress at once; cancelling stops it with no download', cancelOffline.immediate && !cancelOffline.downloaded && !cancelOffline.recording && !cancelOffline.offline && cancelOffline.overlayHidden && cancelOffline.toast.includes('cancelled'), JSON.stringify(cancelOffline));

    // ---------- Phase 4: seamless loop (#22), PNG of this moment, schema v2 ----------
    const loop = await evaluate(`(() => {
      const hash = c => { const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 2166136261; for (let i = 0; i < px.length; i += 7) h = Math.imul(h ^ px[i], 16777619); return h >>> 0; };
      const warm = d => { for (let i = 0; i < 3; i++) hash(renderToCanvas(d, 1)); };
      const base = JSON.parse(JSON.stringify(doc));
      Object.assign(base.effects, { particleType: 'sparkles', grain: 0.3, lightLeak: 0.5 });
      base.motion.duration = 8;
      const looped = { ...base, motion: { ...base.motion, loop: true } };
      const plain = { ...base, motion: { ...base.motion, loop: false } };
      warm(looped);
      const loopStart = hash(renderToCanvas(looped, 0)), loopEnd = hash(renderToCanvas(looped, 8)), loopMid = hash(renderToCanvas(looped, 4));
      const plainStart = hash(renderToCanvas(plain, 0)), plainEnd = hash(renderToCanvas(plain, 8));
      return { loopSeamless: loopStart === loopEnd, loopMoves: loopMid !== loopStart, plainJumps: plainStart !== plainEnd };
    })()`);
    check('seamless loop: frame at t = duration equals frame 0 (and it still moves) (#22)', loop.loopSeamless && loop.loopMoves && loop.plainJumps, JSON.stringify(loop));

    const loopUi = await evaluate(`(() => {
      const toggle = document.getElementById('loopToggle');
      toggle.checked = true; toggle.dispatchEvent(new Event('change'));
      const on = { loop: doc.motion.loop, fadeDisabled: document.getElementById('textFadeToggle').disabled };
      undo();
      return { on, off: { loop: doc.motion.loop, checked: toggle.checked, fadeEnabled: !document.getElementById('textFadeToggle').disabled } };
    })()`);
    check('loop toggle is undoable and disables the (then irrelevant) fade setting', loopUi.on.loop && loopUi.on.fadeDisabled && !loopUi.off.loop && !loopUi.off.checked && loopUi.off.fadeEnabled, JSON.stringify(loopUi));

    const framePng = await evaluate(`(async () => {
      commitDoc(d => { d.motion.zoomIntensity = 0.25; d.motion.style = 'slow-zoom-in'; d.motion.loop = false; });
      session.playback.isPlaying = false;
      session.playback.elapsed = 4;
      let got = null;
      setDownloadHook((blob, name) => { got = { blob, name }; });
      document.getElementById('btnSnapshotFrame').click();
      // Wait for the download itself (PNG encoding is slow on CI runners), up to 15 s.
      for (let i = 0; i < 150 && !got; i++) await new Promise(r => setTimeout(r, 100));
      setDownloadHook(null);
      if (!got) return { name: null, differsFromPoster: false, error: 'no PNG within 15 s' };
      const bmp = await createImageBitmap(got.blob);
      const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; c.getContext('2d').drawImage(bmp, 0, 0);
      const poster = renderToCanvas(doc, 4, { poster: true });
      const at = (cv, x, y) => Array.from(cv.getContext('2d').getImageData(x, y, 1, 1).data.slice(0, 3));
      session.playback.isPlaying = true;
      return { name: got.name, differsFromPoster: JSON.stringify(at(c, 300, 700)) !== JSON.stringify(at(poster, 300, 700)) };
    })()`);
    check('"PNG of this moment" captures the moving frame at the playhead', /-at-4\.0s\.png$/.test(framePng.name) && framePng.differsFromPoster, JSON.stringify(framePng));

    const v1Project = await evaluate(`(async () => {
      const enc = new TextEncoder();
      const v1 = { format: 'lumiere-project', schemaVersion: 1, appVersion: '0.4.0', doc: { layoutId: 'archway-duo', motion: { duration: 10, style: 'gentle-pan', textFade: true } } };
      await importProjectFile(new File([createZip([{ name: 'manifest.json', data: enc.encode(JSON.stringify(v1)) }])], 'old.lumiere'));
      const toast = document.getElementById('toastMessage').textContent;
      const zip = readZip(await (await buildProjectZip()).arrayBuffer());
      const manifest = JSON.parse(new TextDecoder().decode(await zip.read('manifest.json')));
      return { layout: doc.layoutId, loop: doc.motion.loop, duration: doc.motion.duration, warned: /newer|couldn/.test(toast), savedVersion: manifest.schemaVersion };
    })()`);
    check('v0.4 (schema 1) projects migrate cleanly; new projects save at the current schema',
      v1Project.layout === 'archway-duo' && v1Project.loop === false && v1Project.duration === 10 && !v1Project.warned && v1Project.savedVersion === await evaluate(`DOC_SCHEMA_VERSION`), JSON.stringify(v1Project));
    await evaluate(`resetDesign()`);

    // ---------- Fallback: real-time MediaRecorder export (VideoEncoder hidden) ----------
    // Browsers without WebCodecs H.264 record the live preview instead; these checks cover that path.
    await evaluate(`window.__realVideoEncoder = window.VideoEncoder; window.VideoEncoder = undefined;`);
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
    await evaluate(`window.VideoEncoder = window.__realVideoEncoder;`);

    // ---------- Phase 5: design system (thumbnails, one selection style, type scale, custom colours) ----------
    const design = await evaluate(`(() => {
      commitDoc(d => { d.aspectRatio = '9:16'; d.layoutId = 'cameo-inset'; });
      const cards = Array.from(document.querySelectorAll('#layoutTemplateSelector button'));
      const thumbs = cards.map(c => c.querySelector('svg'));
      const cameoSvg = cards.find(c => c.dataset.layout === 'cameo-inset').querySelector('svg');
      const before916 = cameoSvg.getAttribute('viewBox');
      commitDoc(d => { d.aspectRatio = '1:1'; });
      const after11 = document.querySelector('#layoutTemplateSelector [data-layout="cameo-inset"] svg').getAttribute('viewBox');
      undo();
      // One selected style across option groups
      const selectedOptions = Array.from(document.querySelectorAll('.ratio-btn, .dur-btn, .motion-btn, .particle-btn, .tint-btn, #filterPresetSelector button, #layoutTemplateSelector button'))
        .filter(b => b.getAttribute('aria-pressed') === 'true');
      const oneStyle = selectedOptions.every(b => b.classList.contains('ring-1') && b.classList.contains('bg-cream') && b.classList.contains('border-charcoal') && !b.classList.contains('border-2'));
      // Type scale: nothing under 11 px; interactive labels at 12 px
      const tooSmall = Array.from(document.querySelectorAll('body *')).filter(el => el.childElementCount === 0 && el.textContent.trim() && el.offsetParent !== null && parseFloat(getComputedStyle(el).fontSize) < 11).map(el => el.textContent.trim().slice(0, 20));
      const smallControls = Array.from(document.querySelectorAll('button, label')).filter(el => el.offsetParent !== null && el.textContent.trim() && el.getAttribute('role') !== 'menuitem' && parseFloat(getComputedStyle(el).fontSize) < 12).map(el => (el.id || el.textContent.trim()).slice(0, 20));
      return { thumbs: thumbs.filter(Boolean).length, layouts: LAYOUT_TEMPLATES.length, cameoHasHeart: cameoSvg.innerHTML.includes('<path'), before916, after11, selectedCount: selectedOptions.length, oneStyle, tooSmall: tooSmall.slice(0, 5), smallControls: smallControls.slice(0, 5) };
    })()`);
    check('layout picker shows a geometry thumbnail per layout, following the aspect ratio', design.thumbs === design.layouts && design.layouts === 11 && design.cameoHasHeart && design.before916 === '0 0 1080 1920' && design.after11 === '0 0 1080 1080', JSON.stringify(design));
    check('one selected style across option groups; no text under 11 px; controls at 12 px+',
      design.selectedCount === 7 && design.oneStyle && design.tooSmall.length === 0 && design.smallControls.length === 0, JSON.stringify({ selected: design.selectedCount, oneStyle: design.oneStyle, tooSmall: design.tooSmall, smallControls: design.smallControls }));

    const colours = await evaluate(`(async () => {
      const input = document.getElementById('textColorCustom');
      input.value = '#3a7bd5';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      const custom = { value: doc.quote.color, customRinged: document.querySelector('[data-custom-swatch="text"]').classList.contains('ring-2'), swatchesOff: Array.from(document.querySelectorAll('#textColorSwatches button[data-color]')).every(b => b.getAttribute('aria-pressed') === 'false') };
      // Pick the frame colour from a known spot: solid photo in slot 0, effects off
      const c = document.createElement('canvas'); c.width = 64; c.height = 48;
      const g = c.getContext('2d'); g.fillStyle = 'rgb(30, 140, 90)'; g.fillRect(0, 0, 64, 48);
      await loadImageIntoSlot(new File([await new Promise(r => c.toBlob(r, 'image/png'))], 'green.png', { type: 'image/png' }), 0);
      commitDoc(d => { d.layoutId = 'single-cinema'; d.effects.filterId = 'natural'; d.effects.particleType = 'none'; d.effects.lightLeak = 0; d.effects.vignette = 0; d.effects.grain = 0; d.quote.eyebrow = ''; d.quote.headline = ''; d.quote.coupleNames = ''; d.quote.subcaption = ''; });
      session.playback.isPlaying = false;
      renderFrame();
      document.getElementById('btnPickFrameColor').click();
      const armed = { session: session.pickingColor, pressed: document.getElementById('btnPickFrameColor').getAttribute('aria-pressed'), hint: document.getElementById('canvasHint').textContent };
      const r = canvas.getBoundingClientRect();
      canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 31, clientX: r.left + r.width * 0.5, clientY: r.top + r.height * 0.6, bubbles: true, cancelable: true }));
      const picked = { frame: doc.frameColor, done: session.pickingColor === null, panUnchanged: doc.photos[0].panX === 0 };
      session.playback.isPlaying = true;
      // Saved and reloaded through the project schema
      const { doc: cleaned, issues } = sanitizeDoc(JSON.parse(JSON.stringify(doc)), prefs);
      return { custom, armed, picked, roundTrip: cleaned.frameColor === doc.frameColor && cleaned.quote.color === doc.quote.color && issues === 0 };
    })()`);
    const green = /^#([0-9A-F]{2})([0-9A-F]{2})([0-9A-F]{2})$/.exec(colours.picked.frame || '');
    const nearGreen = green && Math.abs(parseInt(green[1], 16) - 30) < 12 && Math.abs(parseInt(green[2], 16) - 140) < 12 && Math.abs(parseInt(green[3], 16) - 90) < 12;
    check('custom colour picker sets any colour and rings the custom swatch', colours.custom.value === '#3A7BD5' && colours.custom.customRinged && colours.custom.swatchesOff, JSON.stringify(colours.custom));
    check('pick-from-preview samples the clicked colour (and does not start a drag)', colours.armed.session === 'frame' && colours.armed.pressed === 'true' && /pick the frame colour/.test(colours.armed.hint) && nearGreen && colours.picked.done && colours.picked.panUnchanged && colours.roundTrip, JSON.stringify(colours));
    await evaluate(`resetDesign()`);

    // ---------- Phase 5: wedding countdown, countdown series, safe zones ----------
    const countdown = await evaluate(`(() => {
      resetDesign();
      const iso = n => addDays(localIsoDate(), n);
      const date = document.getElementById('weddingDateInput');
      date.value = iso(12);
      date.dispatchEvent(new Event('change', { bubbles: true }));
      const latin = { label: canvas.getAttribute('aria-label'), badge: document.getElementById('countdownBadge').textContent, preset: document.querySelector('#quotePresetsContainer button').textContent.replace(/\\s+/g, ' ') };
      const numerals = document.getElementById('numeralsSelect');
      numerals.value = 'bengali';
      numerals.dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('btnUseCountdown').click();
      const bengali = { eyebrow: doc.quote.eyebrow, label: canvas.getAttribute('aria-label'), badge: document.getElementById('countdownBadge').textContent };
      undo(); undo();
      date.value = iso(1);
      date.dispatchEvent(new Event('change', { bubbles: true }));
      const oneDay = canvas.getAttribute('aria-label');
      return { latin, bengali, oneDay };
    })()`);
    check('countdown: {days} counts down to the wedding date everywhere (preview, badge, presets)',
      /12 DAYS TO FOREVER/.test(countdown.latin.label) && countdown.latin.badge === '12 days to go' && /12 DAYS TO FOREVER/.test(countdown.latin.preset), JSON.stringify(countdown.latin));
    check('countdown: Bengali digits and title; singular "1 DAY"',
      countdown.bengali.eyebrow === 'বিয়ের আর {days} দিন' && /বিয়ের আর ১২ দিন/.test(countdown.bengali.label) && countdown.bengali.badge === '১২ days to go' && /1 DAY TO FOREVER/.test(countdown.oneDay) && /Just 1 Day until/.test(countdown.oneDay),
      JSON.stringify({ bengali: countdown.bengali, oneDay: countdown.oneDay }));

    const series = await evaluate(`(async () => {
      const date = document.getElementById('weddingDateInput');
      date.value = addDays(localIsoDate(), 5);
      date.dispatchEvent(new Event('change', { bubbles: true }));
      let got = null;
      setDownloadHook((blob, name) => { got = { blob, name }; });
      await exportCountdownSeries();
      setDownloadHook(null);
      const zip = readZip(await got.blob.arrayBuffer());
      const first = await createImageBitmap(new Blob([await zip.read(zip.names[0])], { type: 'image/jpeg' }));
      const last = await createImageBitmap(new Blob([await zip.read(zip.names[zip.names.length - 1])], { type: 'image/jpeg' }));
      const pixels = bmp => { const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const g = c.getContext('2d'); g.drawImage(bmp, 0, 0); return g.getImageData(0, Math.round(bmp.height * 0.15), bmp.width, Math.round(bmp.height * 0.1)).data; };
      const a = pixels(first), b = pixels(last);
      let diff = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 40) diff++;
      // No date: a clear message instead of a download
      date.value = ''; date.dispatchEvent(new Event('change', { bubbles: true }));
      let noDate = false; setDownloadHook(() => { noDate = true; });
      await exportCountdownSeries(); setDownloadHook(null);
      return { name: got.name, files: zip.names, size: first.width + 'x' + first.height, titleDiffers: diff > 200, noDateDownloaded: noDate, toast: document.getElementById('toastMessage').textContent };
    })()`);
    check('countdown series: one JPEG per day (5 → 1), each with its own number; needs a date',
      /-countdown-series\.zip$/.test(series.name) && series.files.length === 5 && /-05-days-to-go\.jpg$/.test(series.files[0]) && /-01-days-to-go\.jpg$/.test(series.files[4])
      && series.size === '1080x1920' && series.titleDiffers && !series.noDateDownloaded && /wedding date/.test(series.toast), JSON.stringify(series));

    const safe = await evaluate(`(() => {
      const overlay = document.getElementById('safeZoneOverlay');
      const btn = document.getElementById('btnSafeZones');
      commitDoc(d => { d.aspectRatio = '9:16'; d.quote.posY = 0.2; });
      btn.click();
      renderFrame();
      const shownReel = !overlay.classList.contains('hidden') && btn.getAttribute('aria-pressed') === 'true';
      const clearAtDefault = document.getElementById('safeZoneWarning').classList.contains('hidden');
      commitDoc(d => { d.quote.posY = 0.08; });
      renderFrame();
      const warnsWhenCovered = !document.getElementById('safeZoneWarning').classList.contains('hidden');
      commitDoc(d => { d.aspectRatio = '1:1'; });
      const hiddenForSquare = overlay.classList.contains('hidden') && btn.disabled;
      undo(); undo();
      const backOnReel = !overlay.classList.contains('hidden');
      btn.click();
      const pngUnaffected = renderToCanvas(doc, 0, { poster: true }).width === 1080; // overlay is DOM-only
      return { shownReel, clearAtDefault, warnsWhenCovered, hiddenForSquare, backOnReel, off: overlay.classList.contains('hidden'), pref: prefs.showSafeZones, pngUnaffected };
    })()`);
    check('safe-zone overlay: Reels only, warns when the quote is covered, remembered as a preference',
      safe.shownReel && safe.clearAtDefault && safe.warnsWhenCovered && safe.hiddenForSquare && safe.backOnReel && safe.off && safe.pref === false && safe.pngUnaffected, JSON.stringify(safe));
    await evaluate(`resetDesign()`);

    // ---------- Phase 6: layer effects (optional pack, src/packs) ----------
    const layers = await evaluate(`(() => {
      resetDesign();
      const buttons = Array.from(document.querySelectorAll('#layerEffectSelector button'));
      const slider = document.getElementById('layerStrengthSlider');
      const offState = { disabled: slider.disabled, pressed: document.querySelector('#layerEffectSelector [data-layer="none"]').getAttribute('aria-pressed') };
      const steps = undoHistory.past.length;
      const fx = LAYER_EFFECTS[0];
      buttons.find(b => b.dataset.layer === fx.id).click();
      const picked = { effect: doc.effects.layerEffect === fx.id, strength: doc.effects.layerStrength === fx.strength, enabled: !slider.disabled, label: document.getElementById('layerStrengthLabel').textContent === fx.strengthLabel,
        hint: document.getElementById('layerEffectHint').textContent === fx.desc, pressed: document.querySelector('#layerEffectSelector [data-layer="' + fx.id + '"]').getAttribute('aria-pressed'),
        aria: canvas.getAttribute('aria-label').includes(fx.name + ' effect'), oneStep: undoHistory.past.length === steps + 1 };
      undo();
      // Every effect: renders something different from "none"; stills show the finished look (reveals open,
      // no dip); a seamless loop ends on exactly its first frame.
      const px = c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; return n; };
      const base = JSON.parse(JSON.stringify(doc));
      base.effects.particleType = 'sparkles'; base.motion.loop = true;
      const render = (fx, t, opts = {}) => px(renderToCanvas({ ...base, effects: { ...base.effects, layerEffect: fx } }, t, { scale: 0.25, ...opts }));
      const none = render('none', 0.5);
      const results = LAYER_EFFECTS.map(e => {
        const T = base.motion.duration;
        return { id: e.id, visible: diff(render(e.id, 0.5), none) > 200, loopSeam: diff(render(e.id, 0), render(e.id, T)), posterOpen: diff(render(e.id, 0, { poster: true }), render('none', 0, { poster: true })) };
      });
      const reveals = results.filter(r => { const e = layerEffectById(r.id); return e.kind === 'Reveal' || e.id === 'dip-fade'; });
      return { count: buttons.length, effects: LAYER_EFFECTS.length, offState, picked, results, revealsOpenInStills: reveals.every(r => r.posterOpen === 0) };
    })()`);
    check('layer effects: picker (one per enabled effect + None), defaults and labels, one undo step',
      layers.count === layers.effects + 1 && layers.offState.disabled && layers.offState.pressed === 'true'
      && Object.values(layers.picked).every(v => v === true || v === 'true'), JSON.stringify({ ...layers, results: undefined }));
    check('layer effects: each one changes the design, stills show the finished look, loops end on their first frame',
      layers.results.every(r => r.visible && r.loopSeam === 0) && layers.revealsOpenInStills, JSON.stringify(layers.results.filter(r => !r.visible || r.loopSeam)));

    // ---------- Phase 6: full-screen preview ----------
    const fullscreen = await evaluate(`(async () => {
      const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const dlg = document.getElementById('fullscreenDialog');
      const out = document.getElementById('fullscreenCanvas');
      const box = () => document.getElementById('fsFrame').getBoundingClientRect();
      commitDoc(d => { d.aspectRatio = '9:16'; });
      document.getElementById('btnFullscreen').click();
      await frame();
      const b = box();
      const opened = { open: dlg.open, flag: session.fullscreenPreview, size: out.width + 'x' + out.height, aspect: +(b.width / b.height).toFixed(2),
        fits: b.width <= innerWidth && b.height <= innerHeight, large: b.height >= innerHeight - 60, focus: document.activeElement.id, label: out.getAttribute('aria-label') === canvas.getAttribute('aria-label') };
      // The view mirrors the live preview frame by frame (paused, so both hold the same frame).
      session.playback.isPlaying = false; session.playback.elapsed = 3; updatePlayPauseIcons();
      await frame(); await frame();
      for (let i = 0; i < 4; i++) { ctx.getImageData(0, 0, 1, 1); out.getContext('2d').getImageData(0, 0, 1, 1); } // warm up CPU readback
      const live = ctx.getImageData(0, 0, 1080, 1920).data, mirror = out.getContext('2d').getImageData(0, 0, 1080, 1920).data;
      let diff = 0; for (let i = 0; i < live.length; i += 64) if (Math.abs(live[i] - mirror[i]) > 8) diff++;
      const paused = { icon: !document.getElementById('fsIconPlay').classList.contains('hidden'), label: document.getElementById('fsBtnPlayPause').getAttribute('aria-label') };
      // Space plays, a click on the design (controls showing) pauses again
      dlg.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
      const spacePlays = session.playback.isPlaying;
      out.click();
      const clickPauses = !session.playback.isPlaying;
      // Safe zones follow the shared preference
      document.getElementById('fsBtnSafeZones').click();
      const zones = { overlay: !document.getElementById('fsSafeZoneOverlay').classList.contains('hidden'), stage: !document.getElementById('safeZoneOverlay').classList.contains('hidden'), pref: prefs.showSafeZones };
      document.getElementById('fsBtnSafeZones').click();
      // A square design re-lays out the view
      commitDoc(d => { d.aspectRatio = '1:1'; });
      await frame(); await frame();
      const square = { size: out.width + 'x' + out.height, aspect: +(box().width / box().height).toFixed(2), zonesOff: document.getElementById('fsBtnSafeZones').disabled };
      document.getElementById('fsBtnClose').click();
      await new Promise(r => setTimeout(r, 100));
      const closed = { open: dlg.open, flag: session.fullscreenPreview, focus: document.activeElement.id };
      // F opens it from the page, F inside it closes it; not while typing
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', bubbles: true }));
      const fOpens = dlg.open;
      dlg.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', bubbles: true }));
      await new Promise(r => setTimeout(r, 100));
      const fCloses = !dlg.open;
      document.getElementById('coupleNamesInput').dispatchEvent(new KeyboardEvent('keydown', { key: 'f', bubbles: true }));
      const typingIgnored = !dlg.open;
      undo(); undo();
      session.playback.isPlaying = true; updatePlayPauseIcons();
      return { opened, diff, paused, spacePlays, clickPauses, zones, square, closed, fOpens, fCloses, typingIgnored };
    })()`);
    check('full-screen preview: largest fit at the design ratio, mirrors the live frame, own playback + safe zones, closes back to its button',
      fullscreen.opened.open && fullscreen.opened.flag && fullscreen.opened.size === '1080x1920' && Math.abs(fullscreen.opened.aspect - 0.56) < 0.02 && fullscreen.opened.fits && fullscreen.opened.large
      && fullscreen.opened.focus === 'fsBtnPlayPause' && fullscreen.opened.label && fullscreen.diff < 50 && fullscreen.paused.icon && /^Play/.test(fullscreen.paused.label)
      && fullscreen.spacePlays && fullscreen.clickPauses && fullscreen.zones.overlay && fullscreen.zones.stage && fullscreen.zones.pref
      && fullscreen.square.size === '1080x1080' && Math.abs(fullscreen.square.aspect - 1) < 0.02 && fullscreen.square.zonesOff
      && !fullscreen.closed.open && !fullscreen.closed.flag && fullscreen.closed.focus === 'btnFullscreen' && fullscreen.fOpens && fullscreen.fCloses && fullscreen.typingIgnored,
      JSON.stringify(fullscreen));

    // ---------- Phase 5: sticky, shrinking preview on phones ----------
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 1, mobile: true });
    await load();
    const sticky = await evaluate(`(async () => {
      const stage = document.getElementById('stage');
      const headerH = document.querySelector('header').offsetHeight;
      const before = { top: Math.round(stage.getBoundingClientRect().top), canvasH: Math.round(canvas.getBoundingClientRect().height) };
      window.scrollTo(0, 900);
      await new Promise(r => setTimeout(r, 400));
      const after = { top: Math.round(stage.getBoundingClientRect().top), canvasH: Math.round(canvas.getBoundingClientRect().height), compact: stage.classList.contains('stage-compact') };
      const tab = document.getElementById('tab-quotes').getBoundingClientRect();
      window.scrollTo(0, 0);
      await new Promise(r => setTimeout(r, 400));
      return { headerH, before, after, expanded: !stage.classList.contains('stage-compact'), overflowX: document.documentElement.scrollWidth > innerWidth };
    })()`);
    await send('Emulation.clearDeviceMetricsOverride');
    await load();
    check('phones: preview sticks under the header and shrinks while editing',
      sticky.after.top === sticky.headerH && sticky.after.compact && sticky.after.canvasH < sticky.before.canvasH * 0.7 && sticky.expanded && !sticky.overflowX, JSON.stringify(sticky));

    // ---------- Phase 5: reduced motion + input hints ----------
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await load();
    await sleep(500);
    const calm = await evaluate(`({ playing: session.playback.isPlaying, elapsed: session.playback.elapsed, playLabel: document.getElementById('btnPlayPause').getAttribute('aria-label'), hint: document.getElementById('canvasHint').textContent })`);
    await evaluate(`document.getElementById('btnPlayPause').click()`);
    const resumed = await evaluate(`session.playback.isPlaying`);
    await send('Emulation.setEmulatedMedia', { features: [] });
    check('prefers-reduced-motion: preview starts paused on a still (play still works)', !calm.playing && calm.elapsed === 2 && calm.playLabel === 'Play preview' && resumed, JSON.stringify(calm));
    check('canvas hint matches the input type (#23)', calm.hint === 'Drag a panel to reposition · Scroll over it to zoom', calm.hint);
    await load();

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
