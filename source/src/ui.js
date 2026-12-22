// Everything that is DOM: menu, heads-up display, judging sheet, card desk.
import { COLORS, WHEEL, hexOf } from './design.js';

const $ = (s, r = document) => r.querySelector(s);
const frac = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const baked = (kind, id) => window.BAKED?.[kind]?.[id] || '';

const ICONS = {
  undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v5h5"/></svg>',
  sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 5l10 7-10 7z"/><path d="M19 5v14" fill="none"/></svg>',
  help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/></svg>',
};

const TOOLS = {
  fine: { nm: 'Fine', sb: 'dots, detail' },
  std: { nm: 'Standard', sb: 'outlines' },
  flood: { nm: 'Flood', sb: 'fills' },
  red: { nm: 'Red sugar', sb: 'shake it' },
  green: { nm: 'Green sugar', sb: 'shake it' },
};
const BLURB = {
  clippy: 'Wire, hat, googly eyes',
  ornament: 'Piped snowflake, gold dots',
  merry: 'Script lettering and holly',
  gingerbread: 'Scarf, zig-zags, a grin',
  snowman: 'Top hat and coal buttons',
  tree: 'Garland, star, ornaments',
};

export class UI {
  constructor() {
    const root = document.createElement('div');
    root.id = 'ui';
    root.innerHTML = `
<div id="hud" class="hidden">
  <header id="bar">
    <button class="btn" id="bHome" title="Back to the cookie menu">${ICONS.home}<span>Cookies</span></button>
    <h2 id="cname"></h2>
    <button class="chip" id="chipStencil" aria-pressed="true" title="Guide lines (S)"><i></i>Stencil</button>
    <button class="chip" id="chipEasy" aria-pressed="false"><i></i>Easy mode</button>
  </header>
  <div id="top">
    <button class="btn" id="bUndo" title="Undo (Z)">${ICONS.undo}<span>Undo</span></button>
    <button class="btn" id="bView" title="Reset view (V)">${ICONS.reset}<span>View</span></button>
    <button class="btn" id="bMute" title="Mute everything" aria-label="Mute everything">${ICONS.sound}</button>
  </div>
  <aside id="recipe"></aside>
  <aside id="meters">
    <div class="m" data-m="flood">
      <label for="tipSize">Tip size<output id="tsT"></output></label>
      <input id="tipSize" class="rng" type="range" min="0" max="100" value="14" title="Tip size (- and +)">
      <label>Fill depth<output id="fdT"></output></label>
      <div class="gauge" id="fdB"><i id="fd"></i></div>
      <p id="seal" class="neu"></p>
    </div>
    <div class="m" data-m="sugar">
      <label>Shake power<output id="shT"></output></label><div class="gauge"><i id="sh"></i></div>
      <label>Sugar left<output id="slT"></output></label><div class="gauge"><i id="sl"></i></div>
    </div>
  </aside>
  <div id="foot">
    <p id="hint" role="status"></p>
    <div id="tray"><div id="dock"></div><div id="palette"></div></div>
  </div>
  <button id="finish" class="cta">Judge my cookie</button>
  <div id="wheel" class="hidden"></div>
</div>
<div id="home" class="hidden"></div>
<div id="result" class="modal hidden"></div>
<div id="cardm" class="modal hidden"></div>
<div id="confirm" class="modal hidden"></div>
<div id="music" class="waiting">
  <button id="mPlay" title="Music (M)" aria-label="Music on or off"><span class="eq"><i></i><i></i><i></i></span><span class="mi">${ICONS.note}</span></button>
  <div class="mt"><b id="mTitle"></b><small id="mSub"></small></div>
  <button id="mNext" title="Next song" aria-label="Next song">${ICONS.next}</button>
  <input id="mVol" class="rng" type="range" min="0" max="100" value="60" aria-label="Music volume">
</div>`;
    document.body.appendChild(root);
    this.hud = $('#hud');
    this.dock = $('#dock');
    this.hintEl = $('#hint');
    this.palette = $('#palette');
    this.recipe = $('#recipe');
    this.wheel = $('#wheel');
    this.panels = {};
    for (const m of document.querySelectorAll('#meters .m')) this.panels[m.dataset.m] = m;
    this.showMeters(null);
    // cache what changes many times a second, and only touch the DOM when a value really changes
    this.live = new Map();
  }
  put(id, prop, v) {
    const k = id + prop;
    if (this.live.get(k) === v) return;
    this.live.set(k, v);
    const e = document.getElementById(id);
    if (prop === 'text') e.textContent = v;
    else if (prop === 'html') e.innerHTML = v;
    else if (prop === 'class') e.className = v;
    else if (prop === 'fill') e.style.transform = `scaleX(${v})`;
    else e.style.setProperty(prop, v);
  }

  /**
   * Start was pressed while the kitchen is still being set up: swap the menu for the outline of the game
   * screen and a progress bar. Everything that moves here is moved by the browser's compositor, so it
   * keeps going even while the page is busy.
   */
  loading(on, easy, back) {
    let e = $('#load');
    if (on && !e) {
      e = document.createElement('div');
      e.id = 'load';
      const row = (w) => `<li><i></i><b style="width:${w}%"></b></li>`;
      e.innerHTML = `<div class="sk sk-bar"><b></b><b></b></div><div class="sk sk-top"></div>
${easy ? '' : `<div class="sk sk-list"><i class="pic"></i><ul>${[62, 48, 70, 54, 66, 44, 58, 50].map(row).join('')}</ul></div>`}
<div class="sk sk-go"></div>
<div class="oven"><h2>Preheating the oven</h2><div class="track" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100"><i></i></div>
<p><span aria-live="polite"></span><em></em></p><small>The first load takes the longest on slower computers.</small></div>
<div class="sk sk-tray">${'<span><i></i><b></b></span>'.repeat(easy ? 2 : 3)}${easy ? '' : '<u>' + '<i></i>'.repeat(6) + '</u>'}</div>`;
      document.body.append(e);
      this.hideHome();
      this.showProgress();
    } else if (!on && e) {
      e.id = 'loaded'; // keep the looks, free the name
      e.classList.add('gone');
      setTimeout(() => e.remove(), 320);
      if (back) (clearTimeout(this.homeT), $('#home').classList.remove('leave', 'hidden'));
    }
  }
  /** Real progress, kept from page load on, whether or not the loader is showing yet. */
  progress(p, label) {
    this.done = p;
    this.step = label;
    this.showProgress();
  }
  showProgress() {
    const e = $('#load');
    if (!e) return;
    const p = this.done || 0.02,
      track = e.querySelector('.track');
    track.firstElementChild.style.transform = `scaleX(${p})`;
    track.setAttribute('aria-valuenow', Math.round(p * 100));
    const s = e.querySelector('span');
    if (s.textContent !== this.step) s.textContent = this.step || 'Warming up the kitchen';
    e.querySelector('em').textContent = Math.round(p * 100) + '%';
  }
  flashHome(text) {
    const p = $('.pitch p');
    if (p) p.textContent = text;
  }

  /* heads-up display ----------------------------------------------------- */
  setTitle(t) {
    $('#cname').textContent = t;
  }
  setStencilChip(on, easy) {
    const s = $('#chipStencil'),
      e = $('#chipEasy');
    s.classList.toggle('on', on);
    s.setAttribute('aria-pressed', on);
    s.classList.toggle('hidden', easy);
    e.classList.toggle('on', easy);
    e.setAttribute('aria-pressed', easy);
  }
  setMuted(m) {
    $('#bMute').innerHTML = m ? ICONS.mute : ICONS.sound;
  }
  setMusic(s) {
    const e = $('#music');
    e.classList.toggle('playing', s.playing);
    e.classList.toggle('off', !s.on);
    e.classList.toggle('waiting', s.waiting);
    $('#mTitle').textContent = s.title;
    $('#mTitle').title = s.credit;
    $('#mSub').textContent = !s.on ? 'Music off' : s.waiting ? 'Click to start' : s.playing ? `Song ${s.idx + 1} of ${s.count}` : 'Paused';
    const v = $('#mVol');
    if (document.activeElement !== v) v.value = Math.round(s.vol * 100);
    v.style.setProperty('--v', Math.round(s.vol * 100) + '%');
  }
  setTools(ids, on, cb) {
    this.dock.innerHTML = ids
      .map((id, i) => {
        const t = TOOLS[id];
        return `<button class="tool ${id === on ? 'on' : ''}" data-t="${id}" title="${t.nm} (${i + 1})"><kbd>${i + 1}</kbd><img src="${baked('tools', id)}" alt=""><b>${t.nm}</b><small>${t.sb}</small></button>`;
      })
      .join('');
    this.dock.onclick = (e) => {
      const b = e.target.closest('.tool');
      if (b) cb(b.dataset.t);
    };
  }
  selectTool(id) {
    for (const b of this.dock.querySelectorAll('.tool')) b.classList.toggle('on', b.dataset.t === id);
  }
  setPalette(ids, on, cb, more) {
    const sw = (id, hex, name) => `<button class="sw ${id === on ? 'on' : ''}" data-c="${id}" title="${name}" aria-label="${name}" style="--c:${hex}"></button>`;
    this.palette.innerHTML = `<div class="row">${ids.map((c) => sw(c, hexOf(c), COLORS[c][0])).join('')}${
      this.customColor ? sw('custom', this.customColor, 'Custom color') : ''
    }<button class="sw more" data-w="1" title="More colors" aria-label="More colors"></button></div><span id="colName"></span>`;
    this.live.delete('colNametext');
    this.palette.onclick = (e) => {
      const b = e.target.closest('.sw');
      if (b) b.dataset.w ? more() : cb(b.dataset.c);
    };
    this.setColorName(on);
  }
  setColorName(c) {
    $('#colName').textContent = c === 'custom' ? 'Custom color' : (COLORS[c]?.[0] ?? c);
  }
  markColor(c, want) {
    for (const b of this.palette.querySelectorAll('.sw[data-c]')) {
      b.classList.toggle('on', b.dataset.c === c);
      b.classList.toggle('want', !!want && b.dataset.c === want && c !== want);
    }
    if ($('#colName')) this.setColorName(c);
  }
  showPalette(v) {
    this.palette.classList.toggle('hidden', !v);
  }
  buildWheel(cb) {
    const ring = (r0, r1, ids) =>
      ids
        .map((id, i) => {
          const n = ids.length,
            a = (i / n) * Math.PI * 2 - Math.PI / 2,
            b = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
          const p = (r, t) => `${(134 + Math.cos(t) * r).toFixed(1)} ${(134 + Math.sin(t) * r).toFixed(1)}`;
          return `<path data-c="${id}" d="M${p(r0, a)}L${p(r1, a)}A${r1} ${r1} 0 0 1 ${p(r1, b)}L${p(r0, b)}A${r0} ${r0} 0 0 0 ${p(r0, a)}Z" fill="${hexOf(id)}"><title>${COLORS[id][0]}</title></path>`;
        })
        .join('');
    this.wheel.innerHTML = `<svg viewBox="0 0 268 268">${ring(92, 132, WHEEL[0])}${ring(58, 91, WHEEL[1])}${ring(28, 57, WHEEL[2])}<circle id="wc" cx="134" cy="134" r="22"/></svg><p id="wcap">Pick any of 30 colors</p>`;
    this.wheel.onclick = (e) => {
      const b = e.target.closest('[data-c]');
      if (b) (cb(b.dataset.c), this.toggleWheel(false));
    };
    this.wheel.onmouseover = (e) => {
      const b = e.target.closest('[data-c]');
      if (b) ($('#wc').setAttribute('fill', hexOf(b.dataset.c)), ($('#wcap').textContent = COLORS[b.dataset.c][0]));
    };
  }
  toggleWheel(v) {
    this.wheel.classList.toggle('hidden', v === undefined ? !this.wheel.classList.contains('hidden') : !v);
  }
  showMeters(t) {
    for (const [k, e] of Object.entries(this.panels)) e.classList.toggle('hidden', k !== t);
  }
  setFillDepth(f, t) {
    this.put('fd', 'fill', frac(f).toFixed(2));
    this.put('fdB', 'class', f > 0.85 ? 'gauge warn' : 'gauge');
    this.put('fdT', 'text', t);
  }
  setTipSize(k, w) {
    const e = $('#tipSize');
    if (document.activeElement !== e) e.value = Math.round(frac(k) * 100);
    e.style.setProperty('--v', Math.round(frac(k) * 100) + '%');
    $('#tsT').textContent = w.toFixed(2) + '\u2033';
  }
  setSeal(kind, t) {
    this.put('seal', 'class', kind);
    this.put('seal', 'text', t);
  }
  setShake(p, left) {
    this.put('sh', 'fill', frac(p / 1.2).toFixed(2));
    this.put('shT', 'text', p > 0.1 ? 'shaking' : '');
    this.put('sl', 'fill', frac(left).toFixed(2));
    this.put('slT', 'text', Math.round(frac(left) * 100) + '%');
  }
  setHint(t) {
    this.baseHint = t;
    if (!this.hintEl.classList.contains('flash')) this.hintEl.innerHTML = t;
  }
  flash(t, ms = 2600) {
    clearTimeout(this.hintTimer);
    this.hintEl.innerHTML = t;
    this.hintEl.classList.add('flash');
    this.hintTimer = setTimeout(() => {
      this.hintEl.classList.remove('flash');
      this.hintEl.innerHTML = this.baseHint;
    }, ms);
  }
  toast(t, ms = 2800) {
    const e = document.createElement('div');
    e.className = 'toast';
    e.textContent = t;
    document.body.appendChild(e);
    setTimeout(() => e.remove(), ms);
  }
  setRecipe(d, kind, cb) {
    const r = this.recipe;
    r.dataset.kind = kind;
    r.onclick = null;
    if (kind === 'sugar') {
      r.innerHTML = '<div class="free"><b>Shake it on</b><p>Grab a jar and shake it over the cookie. Red, green or both.</p><p>Even coverage wins. Sugar on the mat does not.</p></div>';
      return;
    }
    const pic = baked('thumbs', d.id);
    const head = pic ? `<img class="ref" src="${pic}" alt="The finished ${esc(d.name)} cookie">` : '';
    if (kind === 'free') {
      r.innerHTML = `${head}<div class="free"><b>Freestyle</b><p>Outline an area, let it seal, then flood it. Layer colors, add dots and lines.</p><p>Turn on Stencil for a guide to follow.</p></div>`;
      return;
    }
    r.innerHTML = `${head}<ol>${d.steps.map((s, i) => `<li><button data-i="${i}"><span class="dot" style="--c:${hexOf(s.color)}"></span><span class="t">${s.label}</span><span class="pct"></span></button></li>`).join('')}</ol>`;
    this.rows = [...r.querySelectorAll('li')].map((li) => ({ li, pct: li.querySelector('.pct'), was: '' }));
    r.onclick = (e) => {
      const b = e.target.closest('button');
      if (b) cb(+b.dataset.i);
    };
  }
  updateRecipe(st, prog) {
    this.rows?.forEach((r, i) => {
      const p = st[i] === 'done' ? '' : prog[i] > 0.02 ? Math.round(prog[i] * 100) + '%' : '';
      const k = st[i] + p;
      if (k === r.was) return;
      const moved = !r.was.startsWith('active') && st[i] === 'active';
      r.was = k;
      r.li.className = st[i];
      r.pct.textContent = p;
      if (moved && this.recipe.scrollHeight > this.recipe.clientHeight) this.recipe.scrollTop = r.li.offsetTop - this.recipe.clientHeight / 2;
    });
  }

  /* screens -------------------------------------------------------------- */
  confirm({ title, body, yes, no }) {
    return new Promise((res) => {
      const c = $('#confirm');
      c.innerHTML = `<div class="sheet small" role="dialog" aria-modal="true"><h2>${title}</h2><p>${body}</p><div class="btns"><button class="cta ghost" id="cNo">${no}</button><button class="cta" id="cYes">${yes}</button></div></div>`;
      c.classList.remove('hidden');
      const end = (v) => (c.classList.add('hidden'), res(v));
      $('#cYes').onclick = () => end(true);
      $('#cNo').onclick = () => end(false);
      $('#cNo').focus();
    });
  }
  showHome({ designs, selected, stencil, easy, canResume, onSelect, onStencil, onEasy, onStart, onResume }) {
    const h = $('#home');
    clearTimeout(this.homeT);
    h.className = '';
    h.innerHTML = `
<div class="pitch">
  <h1>Holiday <br>Cookie <br>Designer</h1>
  <p>Outline it. Flood it. Don\u2019t let Gingerbread Gordon see the gaps.</p>
  <div class="go"><button class="cta" id="goBtn">Start decorating</button>${canResume ? '<button class="cta ghost" id="resumeBtn">Back to my cookie</button>' : ''}</div>
  <div class="opts" role="group" aria-label="Guide"><button data-s="1">Follow a stencil</button><button data-s="0">Freestyle</button></div>
</div>
<nav class="picker" aria-label="Choose a cookie">${designs
      .map((d) => `<button data-id="${d.id}"><img src="${baked('thumbs', d.id)}" alt=""><b>${d.name}</b><small>${BLURB[d.id]}</small></button>`)
      .join('')}<button data-id="easy"><img src="${baked('thumbs', 'easy')}" alt=""><b>Easy mode</b><small>Just shake on sugar</small></button></nav>`;
    const mark = () => {
      for (const b of h.querySelectorAll('.picker button')) {
        const on = easy ? b.dataset.id === 'easy' : b.dataset.id === selected;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on);
      }
      for (const b of h.querySelectorAll('.opts button')) {
        const on = (b.dataset.s === '1') === stencil;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on);
      }
      h.querySelector('.opts').classList.toggle('dim', easy);
    };
    mark();
    h.querySelector('.picker').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b || b.classList.contains('on')) return;
      easy = b.dataset.id === 'easy';
      if (!easy) selected = b.dataset.id;
      mark();
      b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      easy ? onEasy(true) : onSelect(selected);
    };
    h.querySelector('.opts').onclick = (e) => {
      const b = e.target.closest('button');
      if (b) ((stencil = b.dataset.s === '1'), mark(), onStencil(stencil));
    };
    $('#goBtn').onclick = onStart;
    if (canResume) $('#resumeBtn').onclick = onResume;
  }
  hideHome() {
    const h = $('#home');
    h.classList.add('leave');
    this.homeT = setTimeout(() => h.classList.add('hidden'), 320);
  }
  showResult(r, { photo, sound, onCard, onBack, onNew }) {
    const e = $('#result'),
      tone = r.total < 40 ? 'bad' : r.total < 75 ? 'mid' : 'good';
    e.innerHTML = `<div class="sheet judge ${tone}" role="dialog" aria-modal="true">
  <div class="photo"></div>
  <div class="notes">
    <div class="score"><span id="scoreN">0</span><div><h2>${r.title}</h2><small>out of 100, judged by Gingerbread Gordon${r.missing?.length ? `. Skipped: ${r.missing.slice(0, 3).join(', ')}` : ''}</small></div></div>
    <p class="verdict">${r.verdict}</p>
    <div class="cats">${r.parts
      .map((p, i) => `<div class="cat"><b>${p.name}<span>${p.pts.toFixed(1)} / ${p.max}</span></b><div class="gauge"><i style="--to:${p.val.toFixed(3)};animation-delay:${0.25 + i * 0.08}s"></i></div><p>${p.comment}</p><small>${p.extra}</small></div>`)
      .join('')}</div>
    <p class="zinger">${r.zinger}</p>
    <div class="btns"><button class="cta" id="rCard">Make my Christmas card</button><button class="cta ghost" id="rBack">Keep decorating</button><button class="cta ghost" id="rNew">New cookie</button></div>
  </div></div>`;
    e.querySelector('.photo').append(photo, Object.assign(document.createElement('span'), { className: 'stamp', textContent: r.stamp }));
    e.classList.remove('hidden');
    e.scrollTop = 0;
    $('#rCard').onclick = onCard;
    $('#rBack').onclick = onBack;
    $('#rNew').onclick = onNew;
    const t0 = performance.now(),
      n = $('#scoreN');
    let last = -1;
    const run = () => {
      const p = Math.min(1, (performance.now() - t0) / 1300),
        v = Math.round(r.total * (1 - Math.pow(1 - p, 3)));
      if (v !== last) {
        n.textContent = v;
        if (v % 5 === 0) sound?.tick();
        last = v;
      }
      if (p < 1 && n.isConnected) requestAnimationFrame(run);
    };
    run();
  }
  hideResult() {
    $('#result').classList.add('hidden');
  }
  showCard({ canvas, name, onName, onCopy, onDownload, onBack, onNew }) {
    const e = $('#cardm');
    e.innerHTML = `<div class="sheet desk" role="dialog" aria-modal="true"><div id="cvHolder"></div><div class="btns">
      <input id="signIn" maxlength="28" placeholder="Sign your name" aria-label="Sign your name" value="${esc(name || '')}" autocomplete="off">
      <button class="cta" id="cCopy">Copy card</button><button class="cta ghost" id="cDl">Download PNG</button><button class="cta ghost" id="cBack">Back to judging</button><button class="cta ghost" id="cNew">New cookie</button></div></div>`;
    $('#cvHolder').appendChild(canvas);
    e.classList.remove('hidden');
    let t = 0;
    const inp = $('#signIn');
    inp.oninput = () => (clearTimeout(t), (t = setTimeout(() => onName(inp.value), 120)));
    inp.onkeydown = (k) => k.stopPropagation();
    $('#cCopy').onclick = onCopy;
    $('#cDl').onclick = onDownload;
    $('#cBack').onclick = onBack;
    $('#cNew').onclick = onNew;
  }
  hideCard() {
    $('#cardm').classList.add('hidden');
  }
  isModalOpen() {
    return ['#result', '#cardm', '#confirm'].some((s) => !$(s).classList.contains('hidden'));
  }
}
