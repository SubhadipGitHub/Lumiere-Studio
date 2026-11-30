// Headless-Chrome smoke test. No dependencies: needs Node 22+ (global WebSocket/fetch) and Chrome.
//   node tests/smoke-test.js
// Env: CHROME_PATH (browser binary), SMOKE_WORK_DIR (scratch dir for profile + downloads).
// Drives the real page over the Chrome DevTools Protocol and checks the Phase 0 + Phase 1 behaviour.
// Phase 3 replaces this with Playwright; until then, run it before every commit that touches index.html.
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '..');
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

const TYPES = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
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
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${path.join(work, 'profile')}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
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
    ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
      if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push(msg.params.args.map(a => a.value ?? a.description).join(' '));
    });
    const send = (method, params = {}) => new Promise(r => { const id = nextId++; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.result?.exceptionDetails) throw new Error(`${r.result.exceptionDetails.exception?.description || 'eval failed'}\n  in: ${expression.slice(0, 120)}`);
      return r.result?.result?.value;
    };
    const waitFor = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await fn()) return true; } catch {} await sleep(150); } return false; };
    const booted = () => evaluate(`typeof doc !== 'undefined' && !!doc && document.querySelectorAll('#layoutTemplateSelector button').length === 10 && typeof undoHistory !== 'undefined'`);
    const load = async () => {
      await send('Page.navigate', { url });
      await sleep(300);
      return waitFor(booted, 15000);
    };
    const downloads = () => fs.readdirSync(dlDir).filter(f => !f.endsWith('.crdownload'));

    const ver = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const bws = new WebSocket(ver.webSocketDebuggerUrl);
    await new Promise(r => bws.addEventListener('open', r, { once: true }));
    await new Promise(r => { bws.addEventListener('message', r, { once: true }); bws.send(JSON.stringify({ id: 1, method: 'Browser.setDownloadBehavior', params: { behavior: 'allow', downloadPath: dlDir } })); });

    await send('Runtime.enable');
    await send('Page.enable');
    await load();
    await evaluate(`localStorage.clear()`);
    check('app boots', await load());

    // ---------- Phase 0 ----------
    check('version badge shows APP_VERSION', (await evaluate(`document.getElementById('appVersion').textContent === 'v' + APP_VERSION`)));
    check('quote inputs match rendered doc (#5)', await evaluate(`document.getElementById('subcaptionInput').value === doc.quote.subcaption`));
    check('sliders match doc (#5)', await evaluate(`SLIDER_BINDINGS.every(b => Number(document.getElementById(b.id).value) === Math.round(b.get(doc)))`));
    check('Bengali font loaded before render (#7)', await evaluate(`document.fonts.check("italic 600 40px 'Noto Serif Bengali'", 'শুভ')`));
    check('Tailwind styles applied (pinned CDN)', (await evaluate(`getComputedStyle(document.body).backgroundColor`)) === 'rgb(250, 247, 242)');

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
      const fresh = JSON.stringify(createDefaultDoc(prefs));
      document.getElementById('btnResetDesign').click();
      const isFresh = JSON.stringify(doc) === fresh;
      undo();
      return { isFresh, undone: JSON.stringify(doc) !== fresh };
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

    const blocker = await send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });` });
    const errorsBefore = errors.length;
    const blockedBoot = await load();
    const blocked = await evaluate(`(() => {
      document.querySelector('.ratio-btn[data-ratio="4:5"]').click();
      document.querySelector('.tab-btn[data-tab="motion"]').click();
      flushPrefs();
      return { ok: prefsStorageOk, note: document.getElementById('storageNote').textContent, ratio: doc.aspectRatio };
    })()`);
    check('blocked storage: app still works, note explains, nothing throws', blockedBoot && blocked.ok === false && blocked.note.includes('blocking') && blocked.ratio === '4:5' && errors.length === errorsBefore, JSON.stringify(blocked));
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: blocker.result.identifier });
    await load();
    await evaluate(`localStorage.clear()`);
    await load();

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
