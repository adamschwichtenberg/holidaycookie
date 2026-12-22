// The game: turns hand movement into piping, tracks the recipe, runs the screens.
import * as THREE from 'three';
import { DESIGNS, buildDesign, buildEasyDesign, hexOf, rgbOf } from './design.js';
import { IcingSim, Dispenser, NOZZLES, FLOOD_MIN, FLOOD_MAX, SUGAR, setFloodRadius, pack } from './sim.js';
import { SugarSim, SUGAR_COLORS } from './sugar.js';
import { ProgressScan, scoreSteps, judgeSugar, judgeStencil, judgeFree } from './judge.js';
import { drawCard } from './card.js';
import { Sound } from './audio.js';
import { IcingLayer } from './icing.js';
import { HeldTools, IcingString, Crystals } from './tools3d.js';
import { Overlay } from './overlay.js';
import { field, TOP_Y, SPAN } from './field.js';
import { loadFinished } from './finished.js';

const q = (s) => document.querySelector(s);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const EDGE = SPAN / 2 - 0.2;
const DONE_AT = { outline: 0.72, flood: 0.8, line: 0.62, dots: 0.62, text: 0.55 };
const TIP_KEY = 'hcd.floodR';
const FLOW_DT = 1 / 60;
const paint = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const savedTip = () => {
  try {
    const v = parseFloat(localStorage.getItem(TIP_KEY));
    if (v >= FLOOD_MIN && v <= FLOOD_MAX) return v;
  } catch {}
  return NOZZLES.flood.R;
};
const isSugar = (t) => t === 'red' || t === 'green';

const HINTS = {
  fine: 'Tap for a dot, hold for a line. Pause on a dot to grow it.',
  std: 'Trace the edge, then <b>close the loop</b> so the flood has walls.',
  flood: 'Fill inside the outline with side-by-side passes. They melt together.',
  sugar: 'Hold and <b>shake</b> back and forth. Gentle drags get you nothing.',
};

export class Game {
  constructor(ui) {
    this.ui = ui;
    this.sound = new Sound();
    this.settings = { designId: 'clippy', stencil: true, easy: false };
    this.designs = new Map();
    this.held = { pointer: false, key: false };
    this.mode = 'boot';
    this.t = 0;
    this.live = false; // true once the 3D stage is ready
    this.awake = 0; // frames still owed to a screen where nothing moves
    this.primed = null; // which cookie is already on the stage
    this.ready = new Promise((ok) => (this.goLive = ok));
    this.bindMenu();
  }
  /** Give the game its stage. */
  async attach(world, progress = () => {}) {
    this.w = world;
    this.progress = progress;
    this.sim = new IcingSim();
    this.sim.solveBudgetMs = 4;
    this.disp = new Dispenser(this.sim);
    this.layer = new IcingLayer(this.sim, world.renderer);
    this.overlay = new Overlay();
    this.tools3d = new HeldTools(world.front);
    this.stream = new IcingString(world.front);
    this.shaker = new SugarSim(this.sim);
    this.grains = new Crystals(world.front);
    this.stage = new THREE.Group();
    this.stage.add(this.layer.group, this.overlay.group, world.cookieGroup);
    world.back.add(this.stage);

    const flat = (geo, color, opacity, order) => {
      const m = new THREE.Mesh(
        geo.rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false })
      );
      m.renderOrder = order;
      m.visible = false;
      world.front.add(m);
      return m;
    };
    this.reticle = flat(new THREE.RingGeometry(0.8, 1, 56), 0xffffff, 0.9, 20);
    this.reticleRim = flat(new THREE.RingGeometry(1, 1.16, 56), 0x241208, 0.55, 20);
    this.leak = flat(new THREE.RingGeometry(0.72, 1, 40), 0xff4a2a, 0.95, 22);

    this.floodR = setFloodRadius(savedTip());
    this.design = null;
    this.tool = 'std';
    this.colorId = 'white';
    this.customHex = null;
    this.cursor = { x: 0, z: 0, on: false };
    this.cursorMoved = -10;
    this.tipY = 1;
    this.path = []; // every hand sample since last frame, coalesced events included
    this.minHold = 0;
    this.touches = new Map();
    this.flowAcc = 0;
    this.prog = [];
    this.states = [];
    this.scan = null;
    this.hudT = 0;
    this.preview = { x: 1e9, z: 1e9 };
    this.activeStep = -1;
    this.dirtyWork = false;
    this.overlayPending = false;
    this.wasDown = false;
    this.stepNotified = new Set();
    this.melt = null;
    this.saved = null;
    this.frameNo = 0;
    this.activeT = 0;
    await this.boot();
  }

  fail(why) {
    this.broken = why;
    this.goLive();
  }
  async boot() {
    await document.fonts.load('64px Parisienne');
    this.w.resize(innerWidth, innerHeight);
    this.bind();
    this.ui.buildWheel((c) => this.pickCustom(c));
    this.progress(0.64, 'Baking your cookie');
    await paint();
    await this.prime();
    this.progress(0.72, 'Baking your cookie');
    await paint();
    this.sound.prepare();
    await this.warm();
    this.last = performance.now();
    this.busy = 0;
    const loop = (now) => {
      requestAnimationFrame(loop);
      const ms = now - this.last;
      if (ms < 1) return;
      this.last = now;
      // if the opening swing stutters on this machine, stop it and go straight to work
      if (this.melt && ms > 80 && ++this.stutter > 2) {
        this.swing = 0;
        this.melt.t = 1;
        this.w.aim('work', true);
      }
      const a = performance.now();
      const drew = this.frame(Math.min(0.05, ms / 1000));
      const b = performance.now() - a;
      if (this.mode === 'home' && !drew) this.w.sync(ms);
      if (this.meter) this.measure(ms, b);
      this.busy += (b - this.busy) * 0.1;
      if (drew && this.mode === 'play' && !document.hidden && this.t - this.activeT < 0.3 && !this.w.travelling) this.w.pace(ms, this.busy);
    };
    requestAnimationFrame(loop);
    this.live = true;
    this.goLive();
    this.prefetch();
  }
  /** Press F: frame rate, resolution and which graphics chip is really doing the work. */
  toggleMeter() {
    if (this.meter) return (this.meter.remove(), (this.meter = null));
    this.meter = Object.assign(document.createElement('div'), { id: 'fps' });
    document.body.append(this.meter);
    this.beatLog = [];
  }
  measure(ms, js) {
    const l = this.beatLog;
    l.push([ms, js]);
    if (l.length < 30) return;
    const mean = l.reduce((a, v) => a + v[0], 0) / l.length,
      worst = Math.max(...l.map((v) => v[0])),
      cpu = l.reduce((a, v) => a + v[1], 0) / l.length;
    l.length = 0;
    const w = this.w;
    this.meter.textContent = `${Math.round(1000 / mean)} fps, slowest ${worst.toFixed(0)} ms, code ${cpu.toFixed(1)} ms\n${w.canvas.width} x ${w.canvas.height} (${Math.round((w.ratio / w.dprCap) * 100)}% sharpness)\n${w.gpuName().replace(/^ANGLE \(|\)$/g, '')}`;
  }
  /** Cut the other cookies while the visitor reads the menu. */
  prefetch() {
    const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 4000 }) : (f) => setTimeout(f, 700);
    const next = () => {
      const d = DESIGNS.find((x) => !this.designs.has(x.id));
      if (!d) return;
      if (this.mode === 'home') {
        this.getDesign(false, d.id);
        idle(() => loadFinished(d.id).then(() => idle(next)));
      } else setTimeout(() => idle(next), 1500);
    };
    idle(next);
  }
  /** Compile every shader and upload every buffer before the first real frame. */
  async warm() {
    const all = [];
    this.w.scene.traverse((o) => (all.push([o, o.visible]), (o.visible = true)));
    const g = this.stream.geo;
    g.setDrawRange(0, 6);
    this.grains.mesh.count = 1;
    try {
      this.progress(0.74, 'Mixing the icing');
      await paint();
      if (this.w.renderer.compileAsync) await this.w.renderer.compileAsync(this.w.scene, this.w.camera);
      this.w.markShadow();
      this.w.aim('work', true);
      this.progress(0.8, 'Filling the piping bags');
      await this.w.firstCoat((k) => this.progress(0.8 + 0.12 * k, 'Filling the piping bags'));
      this.w.render(0.016, 0);
    } catch {
    } finally {
      g.setDrawRange(0, 0);
      this.grains.mesh.count = 0;
      for (const [o, v] of all) o.visible = v;
    }
    // then a normal frame with one bag in hand, to see how fast this machine really is
    this.tools3d.select('std');
    this.tools3d.root.visible = true;
    this.tools3d.place(0, TOP_Y + 0.2, 0);
    await this.w.calibrate(this.tools3d.visibleModel.position, (k) => this.progress(0.93 + 0.06 * k, 'Wiping down the counter'));
    this.tools3d.root.visible = false;
  }

  /* cookies ------------------------------------------------------------ */
  getDesign(easy = this.settings.easy, id = this.settings.designId) {
    const key = easy ? 'easy' : id;
    let d = this.designs.get(key);
    if (!d) this.designs.set(key, (d = easy ? buildEasyDesign() : buildDesign(id)));
    d.easy = easy;
    return d;
  }
  setCookie(d) {
    this.design = d;
    this.primed = null;
    this.sim.reset(d.cookieMask);
    this.disp.reset();
    this.shaker.reset();
    this.path.length = 0;
    this.w.setCookie(d, d.id === 'gingerbread' ? 'ginger' : 'sugar');
    this.layer.setSugar(!!d.easy);
    this.overlay.setDesign(d);
    this.overlay.show(false);
    this.overlay.setPreview(null);
    this.leak.visible = false;
    this.preview = { x: 1e9, z: 1e9 };
  }
  /** Put the chosen cookie on the stage, finished, ready to melt back to bare dough. */
  async prime() {
    const easy = this.settings.easy,
      key = easy ? 'easy' : this.settings.designId;
    if (this.primed === key) return;
    const token = (this.primeToken = {});
    const d = this.getDesign();
    const art = easy ? null : await loadFinished(d.id);
    if (this.primeToken !== token) return;
    this.setCookie(d);
    if (easy) this.sprinkleHero();
    else if (art) {
      this.sim.T0.set(art.height);
      this.sim.C0.set(art.color);
    }
    this.layer.setDesign(d);
    this.w.markShadow();
    this.primed = key;
  }
  /** After a menu choice settles, get that cookie ready in the background. */
  primeSoon() {
    clearTimeout(this.primeT);
    this.primeT = setTimeout(() => this.live && this.mode === 'home' && this.prime(), 350);
  }
  choose() {
    window.HERO.show(this.settings.easy ? 'easy' : this.settings.designId);
    this.primeSoon();
  }
  sprinkleHero() {
    const rnd = (n) => Math.random() * n;
    for (let i = 0; i < 15000; i++) {
      const a = rnd(6.283),
        r = 1.8 * Math.sqrt(Math.random());
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      const set = x + Math.sin(z * 2.2) * 0.22 < 0 ? SUGAR_COLORS.red : SUGAR_COLORS.green;
      const c = set[Math.floor(rnd(1) * rnd(1) * set.length)];
      this.sim.addGrain(x, z, pack(...c), 0.012 + rnd(0.01), 0.013 + rnd(0.01));
    }
  }
  stash() {
    // keep the cookie in progress while the visitor browses the menu
    this.sim.settleAll();
    const s = this.sim;
    this.saved = {
      design: this.design,
      arrays: ['T0', 'Fh', 'Fc', 'Fwet', 'Bh', 'C0', 'Cb', 'Cw', 'Ow', 'sid'].map((k) => [k, s[k].slice()]),
      strokes: new Map(s.strokeColors),
      undo: s.undoStack.slice(),
      off: s.offVol,
      seq: s.strokeSeq,
      disp: this.disp.stats,
      shaker: { left: { ...this.shaker.left }, total: this.shaker.total },
      notified: new Set(this.stepNotified),
      settings: { ...this.settings },
    };
  }
  unstash() {
    const v = this.saved;
    this.settings = { ...v.settings };
    this.setCookie(v.design);
    const s = this.sim;
    for (const [k, a] of v.arrays) s[k].set(a);
    s.strokeColors = new Map(v.strokes);
    s.undoStack = v.undo.slice();
    s.offVol = v.off;
    s.strokeSeq = v.seq;
    this.disp.stats = v.disp;
    Object.assign(this.shaker, v.shaker);
    this.layer.setDesign(v.design);
    this.stepNotified = v.notified;
  }

  /* screens ------------------------------------------------------------ */
  openHome(resume) {
    if (resume) this.stash();
    else this.saved = null;
    this.mode = 'home';
    this.held.pointer = this.held.key = false;
    this.ui.hud.classList.add('hidden');
    if (this.live) {
      this.hideHand();
      this.overlay.show(false);
      this.stream.clear();
    }
    // coming back mid-cookie shows that cookie; otherwise the opening picture
    if (resume) (this.w.aim('hero'), (this.awake = 4));
    else this.choose();
    this.lastResult = null;
    this.ui.showHome({
      designs: DESIGNS,
      selected: this.settings.designId,
      stencil: this.settings.stencil,
      easy: this.settings.easy,
      canResume: resume,
      onSelect: (id) => {
        if (this.mode !== 'home') return;
        this.sound.ensure();
        this.sound.select();
        this.settings.designId = id;
        this.settings.easy = false;
        this.choose();
      },
      onStencil: (v) => {
        this.sound.ensure();
        this.sound.click();
        this.settings.stencil = v;
      },
      onEasy: (v) => {
        if (this.mode !== 'home') return;
        this.sound.ensure();
        this.sound.select();
        this.settings.easy = v;
        this.choose();
      },
      onStart: () => this.start(),
      onResume: () => {
        this.sound.ensure();
        this.sound.select();
        clearTimeout(this.primeT);
        this.primeToken = {};
        this.unstash();
        this.saved = null;
        this.ui.hideHome();
        this.w.aim('work', !window.HERO.hidden);
        this.enterPlay(true);
        this.reveal();
      },
    });
  }
  async start() {
    if (this.starting) return;
    this.starting = true;
    this.sound.ensure();
    this.sound.select();
    clearTimeout(this.primeT);
    const fromPicture = !window.HERO.hidden,
      wanted = this.settings.easy ? 'easy' : this.settings.designId,
      wait = !this.live || (fromPicture && this.primed !== wanted);
    if (wait) {
      if (this.live) this.ui.progress(0.4, 'Baking your cookie');
      this.ui.loading(true, this.settings.easy);
      await paint();
      await paint(); // the loader is on screen before any more work starts
    }
    if (!this.live) {
      await this.ready;
      if (this.broken) return ((this.starting = false), this.ui.loading(false, false, true), this.ui.flashHome(this.broken));
    }
    if (fromPicture && this.primed !== wanted) {
      this.ui.progress(0.99, 'Baking your cookie');
      await paint();
    }
    const d = this.getDesign();
    if (fromPicture) {
      await this.prime();
      this.melt = { t: -0.75 }; // the picture turns into the real scene, then the icing sinks as the camera swings overhead
    } else this.melt = { t: 1 };
    this.starting = false;
    this.saved = null;
    this.ui.hideHome();
    // slow machines cut straight to the worktop instead
    const swing = fromPicture && this.w.canSwing;
    this.w.aim(swing ? 'hero' : 'work', fromPicture);
    this.swing = swing ? 0.22 : 0;
    this.stutter = 0;
    if (!swing) this.melt.t = 1;
    this.dirtyWork = false;
    this.stepNotified.clear();
    this.activeStep = 0;
    this.prog = d.steps.map(() => 0);
    this.states = d.steps.map(() => 'todo');
    if (!fromPicture) (this.setCookie(d), this.layer.setDesign(d));
    this.enterPlay(false);
    this.reveal();
    if (wait) this.ui.loading(false);
    if (!this.told && /SwiftShader|llvmpipe|Basic Render/i.test(this.w.gpuName())) {
      this.told = true;
      setTimeout(() => this.ui.flash('Your browser is not using your graphics card, so this will feel slow. Turn on <b>hardware acceleration</b> in its settings.', 9000), 1200);
    }
  }
  /** Draw the live scene once underneath, then let the picture go. */
  reveal() {
    this.poke();
    this.draw(0.016);
    window.HERO.hide();
  }
  bareCookie() {
    this.melt = null;
    field.uMelt.value = 1;
    this.setCookie(this.design);
    this.layer.setDesign(this.design);
    this.refreshStates(true);
    this.overlay.show(this.settings.stencil && !this.settings.easy);
  }
  enterPlay(resumed) {
    this.mode = 'play';
    const ui = this.ui,
      easy = this.settings.easy;
    ui.hud.classList.remove('hidden');
    ui.setTitle(easy ? 'Sugar Cookie' : this.design.name);
    ui.setStencilChip(this.settings.stencil, easy);
    ui.setTools(easy ? ['red', 'green'] : ['fine', 'std', 'flood'], this.tool, (t) => this.selectTool(t));
    const pal = easy ? [] : this.design.palette;
    if (!pal.includes(this.colorId) && this.colorId !== 'custom') this.colorId = pal[0] || 'white';
    this.rebuildPalette();
    ui.showPalette(!easy);
    this.syncRecipe();
    const step = this.design.steps[resumed ? Math.max(0, this.activeStep) : 0];
    this.selectTool(easy ? 'red' : step?.tool || 'std', true);
    if (!easy && step) this.setColor(step.color, true);
    if (resumed) {
      this.overlay.show(this.settings.stencil && !easy);
      this.refreshStates(true);
    }
  }
  async toggleEasy() {
    const v = !this.settings.easy;
    const ok = await this.ui.confirm(
      v
        ? { title: 'Switch to easy mode?', body: 'You get one plain sugar cookie and a jar of red or green sugar. The cookie you are working on will be cleared.', yes: 'Switch to easy', no: 'Keep decorating' }
        : { title: 'Back to the full kitchen?', body: 'This brings back outlines, flooding and stencils. The cookie you are working on will be cleared.', yes: 'Bring it on', no: 'Stay in easy mode' }
    );
    if (!ok) return;
    this.settings.easy = v;
    this.start();
  }

  /* tools -------------------------------------------------------------- */
  hexNow() {
    return this.colorId === 'custom' ? this.customHex || '#ffffff' : hexOf(this.colorId);
  }
  packedColor() {
    return pack(...rgbOf(this.hexNow()));
  }
  rebuildPalette() {
    const ui = this.ui;
    ui.customColor = this.customHex;
    ui.setPalette(this.design.palette, this.colorId, (c) => this.setColor(c), () => ui.toggleWheel());
    ui.markColor(this.colorId, this.pulseColor());
  }
  setFloodTip(r, save = true) {
    r = setFloodRadius(Math.round(r * 200) / 200);
    this.floodR = r;
    this.disp.setFloodTip(r);
    this.ui.setTipSize((r - FLOOD_MIN) / (FLOOD_MAX - FLOOD_MIN), r * 2);
    this.tools3d.setFloodTip(r);
    if (save)
      try {
        localStorage.setItem(TIP_KEY, r.toFixed(3));
      } catch {}
  }
  selectTool(t, quiet) {
    this.tool = t;
    this.poke();
    if (!quiet) (this.sound.ensure(), this.sound.select());
    this.ui.selectTool(t);
    const s = isSugar(t);
    this.tools3d.select(s ? 'shaker' : t);
    if (s) {
      this.shaker.setColor(t);
      this.tools3d.setColor('shaker', t === 'red' ? '#c4202e' : '#1f8a42');
    } else {
      this.disp.setTool(t, this.packedColor());
      this.stream.setColor(this.hexNow());
      this.tools3d.setColor(t, this.hexNow());
    }
    this.ui.showMeters(s ? 'sugar' : t);
    this.ui.setHint(HINTS[s ? 'sugar' : t]);
    if (t !== 'flood') (this.overlay.setPreview(null), (this.leak.visible = false));
    this.preview = { x: 1e9, z: 1e9 };
  }
  setColor(c, quiet) {
    this.colorId = c;
    this.poke();
    if (!quiet) (this.sound.ensure(), this.sound.pop());
    if (!isSugar(this.tool)) {
      this.disp.setTool(this.tool, this.packedColor());
      this.stream.setColor(this.hexNow());
      this.tools3d.setColor(this.tool, this.hexNow());
    }
    this.ui.markColor(c, this.pulseColor());
    this.preview = { x: 1e9, z: 1e9 };
  }
  pickCustom(c) {
    this.customHex = hexOf(c);
    this.rebuildPalette();
    this.setColor('custom');
  }
  pulseColor() {
    const s = this.design?.steps[this.activeStep];
    return this.settings.stencil && s ? s.color : null;
  }
  cycleColor(k) {
    const p = this.design.palette;
    if (p.length) this.setColor(p[(p.indexOf(this.colorId) + k + p.length) % p.length]);
  }
  syncRecipe() {
    const kind = this.settings.easy ? 'sugar' : this.settings.stencil ? 'stencil' : 'free';
    this.ui.setRecipe(this.design, kind, (i) => this.pickStep(i));
    if (kind === 'stencil') this.ui.updateRecipe(this.states, this.prog);
  }
  pickStep(i) {
    const s = this.design.steps[i];
    if (!s) return;
    this.activeStep = i;
    this.setColor(s.color, true);
    this.selectTool(s.tool, true);
    this.sound.select();
    this.ui.flash(s.hint, 4200);
    this.refreshStates(true);
  }
  nextStep() {
    const i = this.states.findIndex((s) => s !== 'done');
    if (i >= 0) this.pickStep(i);
  }
  setStencil(v) {
    this.settings.stencil = v;
    this.poke();
    this.ui.setStencilChip(v, this.settings.easy);
    this.overlay.show(v && !this.settings.easy && !this.melt);
    this.syncRecipe();
    this.refreshStates(true);
    this.sound.click();
  }
  resetView() {
    this.w.zoom = 1;
    this.w.pan.set(0, 0, 0);
    this.sound.click();
  }
  undo() {
    if (this.sim.undo()) {
      this.sound.undo();
      this.shaker.n = 0;
      this.refreshStates(true);
    } else {
      this.sound.err();
      this.ui.flash('Nothing left to undo.', 1200);
    }
  }

  /* input -------------------------------------------------------------- */
  /** Music and keys work from the first moment, stage or no stage. */
  bindMenu() {
    const m = this.sound.music;
    m.onChange((s) => this.ui.setMusic(s));
    const wake = (e) => {
      if (e.target.closest?.('#music') || (e.type === 'keydown' && e.key.toLowerCase() === 'm')) return;
      this.sound.ensure();
    };
    for (const k of ['pointerdown', 'keydown', 'click']) window.addEventListener(k, wake, { capture: true });
    window.addEventListener('keydown', (e) => this.key(e));
    q('#mPlay').onclick = () => m.userToggle();
    q('#mNext').onclick = () => m.userNext();
    const vol = q('#mVol');
    vol.oninput = () => m.setVolume(vol.value / 100);
    vol.addEventListener('pointerup', () => vol.blur());
  }
  bind() {
    const c = this.w.canvas,
      ui = this.ui;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointermove', (e) => {
      if (this.touches.has(e.pointerId)) this.touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.touches.size > 1) return this.pinch();
      if (this.panning) return this.doPan(e);
      // sample the whole hand path, not just where it was at the last frame
      const list = this.held.pointer && e.getCoalescedEvents ? e.getCoalescedEvents() : null;
      if (list && list.length > 1) for (const s of list) this.track(s.clientX, s.clientY);
      else this.track(e.clientX, e.clientY);
    });
    c.addEventListener('pointerdown', (e) => {
      this.sound.ensure();
      if (this.mode !== 'play') return;
      if (e.pointerType === 'touch') {
        this.touches.set(e.pointerId, [e.clientX, e.clientY]);
        if (this.touches.size > 1) {
          this.held.pointer = false;
          this.path.length = 0;
          this.pinched = null;
          return;
        }
      }
      try {
        c.setPointerCapture(e.pointerId);
      } catch {}
      if (e.button === 1 || e.button === 2) {
        this.panning = { x: e.clientX, y: e.clientY };
        return;
      }
      if (e.button !== 0) return;
      ui.toggleWheel(false);
      this.held.pointer = true;
      this.minHold = this.t + 0.06; // the quickest tap still leaves a dot
      this.track(e.clientX, e.clientY);
    });
    c.addEventListener('pointerleave', () => {
      if (!this.held.pointer) this.cursor.on = false;
    });
    const up = (e) => {
      this.touches.delete(e.pointerId);
      if (!this.touches.size) this.pinched = null;
      this.held.pointer = false;
      this.panning = null;
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', () => {
      this.held.pointer = this.held.key = false;
      this.panning = null;
    });
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (this.mode === 'play') this.zoomAt(e.clientX, e.clientY, Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * 0.0016));
      },
      { passive: false }
    );
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') this.held.key = false;
    });
    document.addEventListener('pointerup', (e) => {
      const b = e.target.closest?.('button');
      if (b) setTimeout(() => b.blur(), 0);
    });
    q('#bUndo').onclick = () => this.undo();
    q('#bView').onclick = () => this.resetView();
    q('#bHome').onclick = () => (this.sound.click(), this.openHome(true));
    q('#bMute').onclick = () => {
      this.sound.ensure();
      this.sound.setMuted(!this.sound.muted);
      ui.setMuted(this.sound.muted);
    };
    const tip = q('#tipSize');
    tip.oninput = () => this.setFloodTip(FLOOD_MIN + (tip.value / 100) * (FLOOD_MAX - FLOOD_MIN));
    tip.addEventListener('pointerup', () => tip.blur());
    this.setFloodTip(this.floodR, false);
    q('#chipStencil').onclick = () => this.setStencil(!this.settings.stencil);
    q('#chipEasy').onclick = () => this.toggleEasy();
    q('#finish').onclick = () => this.finish();
    window.addEventListener('resize', () => (this.w.resize(innerWidth, innerHeight), (this.awake = 4), this.poke()));
  }
  key(e) {
    const tag = (e.target.tagName || '').toLowerCase();
    if ((tag === 'input' && e.target.type !== 'range') || tag === 'textarea') return;
    const play = this.mode === 'play' && !this.ui.isModalOpen();
    if (e.code === 'Space') {
      if (!play) return;
      e.preventDefault();
      if (!e.repeat) {
        this.sound.ensure();
        this.held.key = true;
        this.minHold = this.t + 0.06;
      }
      return;
    }
    const k = e.key.toLowerCase(),
      cmd = e.ctrlKey || e.metaKey;
    if (k === 'f' && !cmd && !e.altKey && !e.repeat && this.live) return this.toggleMeter();
    if (k === 'm' && !cmd && !e.altKey && !e.repeat) return this.sound.music.userToggle();
    if (!play) return;
    if (k === 'z') return (e.preventDefault(), this.undo());
    if (cmd || e.altKey) return;
    const easy = this.settings.easy;
    if (k >= '1' && k <= '3') {
      const t = (easy ? ['red', 'green'] : ['fine', 'std', 'flood'])[+k - 1];
      if (t) this.selectTool(t);
    } else if (k === 'v') this.resetView();
    else if (k === 's' && !easy) this.setStencil(!this.settings.stencil);
    else if (k === 'n' && !easy && this.settings.stencil) this.nextStep();
    else if (k === '[' || k === ']') this.cycleColor(k === ']' ? 1 : -1);
    else if ('-_=+'.includes(k)) {
      if (this.tool === 'flood') this.setFloodTip(this.floodR + (k === '-' || k === '_' ? -0.01 : 0.01));
      else this.ui.flash('Pick the flood bag (<kbd>3</kbd>) to change its size.', 1600);
    } else if (k === 'escape') this.ui.toggleWheel(false);
  }
  track(x, y) {
    const p = this.w.pick(x, y);
    if (!p) return;
    const c = this.cursor;
    c.x = clamp(p.x, -EDGE, EDGE);
    c.z = clamp(p.z, -EDGE, EDGE);
    c.on = true;
    this.cursorMoved = this.t;
    if (this.mode === 'play' && this.path.length < 64) this.path.push({ x: c.x, z: c.z, down: this.held.pointer || this.held.key });
  }
  zoomAt(x, y, k) {
    const w = this.w,
      before = w.zoom,
      p = w.pick(x, y);
    w.zoom = clamp(w.zoom * k, 0.8, 4);
    if (p && w.zoom > 1.01) {
      // keep the point under the pointer where it is
      const f = 1 - before / w.zoom;
      w.pan.x = clamp(w.pan.x + (p.x - (w.goal.tx + w.pan.x)) * f, -3.6, 3.6);
      w.pan.z = clamp(w.pan.z + (p.z - (w.goal.tz + w.pan.z)) * f, -3.6, 3.6);
    } else if (w.zoom <= 1.01) w.pan.multiplyScalar(0.6);
  }
  pinch() {
    const [a, b] = [...this.touches.values()];
    const mx = (a[0] + b[0]) / 2,
      my = (a[1] + b[1]) / 2,
      d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    if (this.pinched) {
      this.zoomAt(mx, my, d / this.pinched.d);
      this.panning = { x: this.pinched.x, y: this.pinched.y };
      this.doPan({ clientX: mx, clientY: my });
      this.panning = null;
    }
    this.pinched = { x: mx, y: my, d };
  }
  doPan(e) {
    const w = this.w,
      k = (2 * Math.tan(THREE.MathUtils.degToRad(w.camera.fov / 2)) * w.cam.dist) / w.height;
    w.pan.x = clamp(w.pan.x - (e.clientX - this.panning.x) * k, -4, 4);
    w.pan.z = clamp(w.pan.z - (e.clientY - this.panning.y) * k * 1.03, -4, 4);
    this.panning.x = e.clientX;
    this.panning.y = e.clientY;
  }

  /* loop --------------------------------------------------------------- */
  /** One fixed simulation tick; also what the automated baker drives. */
  step(dt, e) {
    if (isSugar(this.tool)) this.sugarStep(dt, e);
    else this.disp.update(dt, e);
    this.wasDown = e.down;
    this.sim.flow(dt);
    if (e.down) this.dirtyWork = true;
  }
  sugarStep(dt, e) {
    if (e.down && !this.wasDown) this.sim.beginAction();
    if (e.down) this.shaker.feed(e.x, e.z, dt);
    else this.shaker.release();
    this.shaker.update(dt, { x: e.x, y: 0.55, z: e.z }, e.down);
    if (!e.down && this.wasDown) this.sim.endAction();
  }
  /** Something changed that the hand did not do: draw at full rate for a moment. */
  poke() {
    this.activeT = this.t;
  }
  /** One tick. Returns true when it drew: a scene that is not changing is not redrawn. */
  frame(dt) {
    this.t += dt;
    this.frameNo++;
    if (this.mode !== 'play') {
      // behind the menu, the judging and the card nothing moves, so the GPU rests
      if (this.mode === 'home' && this.saved && window.HERO.hidden && this.w.moving) this.awake = 2;
      if (this.awake <= 0) return false;
      this.awake--;
      this.draw(dt);
      return true;
    }
    if (this.swing > 0 && (this.swing -= dt) <= 0) this.w.aim('work');
    if (this.melt) {
      this.melt.t += dt / 0.5;
      const u = clamp(this.melt.t, 0, 1);
      field.uMelt.value = 1 - u * u;
      if (u >= 1) this.bareCookie();
    }
    this.updatePlay(dt);
    if (this.melt || this.wasDown || this.disp.parcels.length || this.sim.dirty || this.shaker.n || this.w.moving || this.swing > 0 || this.t - this.cursorMoved < 0.4) this.activeT = this.t;
    this.draw(dt);
    return true;
  }
  draw(dt) {
    const w = this.w;
    this.layer.refresh();
    if (this.overlayPending && !this.held.pointer && !this.held.key && !this.disp.parcels.length) {
      if (this.mode === 'play' && this.settings.stencil && !this.settings.easy) this.overlay.draw(this.design, this.states, hexOf);
      this.overlayPending = false;
    }
    const high = w.cam.tilt > 0.27;
    this.layer.relief(high);
    this.overlay.relief(high);
    if (this.layer.area) (w.touch(...this.layer.area), (this.layer.area = null));
    if (this.overlay.changed || this.melt) {
      const b = w.bounds;
      w.touch(b.cx - b.w / 2, b.cy - b.h / 2, b.cx + b.w / 2, b.cy + b.h / 2);
      this.overlay.changed = false;
    }
    const tool = this.tools3d.root.visible && this.tools3d.visibleModel,
      o = tool && tool.quaternion;
    w.render(dt, this.t, tool ? tool.position : null, tool ? `${this.tools3d.current}${o.x.toFixed(3)}${o.y.toFixed(3)}${o.z.toFixed(3)}${this.tools3d.sq.toFixed(2)}` : '');
  }
  updatePlay(dt) {
    const sugar = isSugar(this.tool),
      cur = this.cursor,
      sim = this.sim;
    const holding =
      this.held.pointer || this.held.key || ((this.wasDown || this.path.some((p) => p.down)) && this.t < this.minHold);
    const down = holding && cur.on && !this.melt;
    const was = this.wasDown;
    if (this.melt) this.path.length = 0;
    else if (sugar) {
      this.sugarStep(dt, { down, x: cur.x, z: cur.z });
      this.path.length = 0;
    } else {
      // replay the hand's real path in sub-steps, so quick curves stay curves
      let pts = this.path;
      if (pts.length > 8) {
        const keep = [];
        for (let i = 1; i <= 8; i++) keep.push(pts[Math.round((i * (pts.length - 1)) / 8)]);
        pts = keep;
      }
      if (pts.length) for (const p of pts) this.disp.update(dt / pts.length, { down: p.down || down, x: p.x, z: p.z });
      else this.disp.update(dt, { down, x: cur.x, z: cur.z });
      this.path.length = 0;
    }
    this.wasDown = down;
    if (down) this.dirtyWork = true;
    this.flowAcc = Math.min(this.flowAcc + dt, FLOW_DT * 2);
    while (this.flowAcc >= FLOW_DT * 0.98) {
      sim.flow(FLOW_DT);
      this.flowAcc -= FLOW_DT;
    }

    const x = cur.x,
      z = cur.z,
      ground = TOP_Y + sim.surfaceAt(x, z);
    const n = NOZZLES[this.tool] || NOZZLES.std;
    const tools = this.tools3d;
    tools.root.visible = cur.on && !this.melt;
    if (sugar) {
      const s = this.shaker,
        wob = Math.sin(this.t * 55) * 0.1 * s.energy;
      tools.place(x + wob * 0.25, TOP_Y + 0.62 + (down ? 0 : 0.16), z, { dt, shake: wob, fill: s.left[this.tool] / SUGAR.grains });
      this.grains.update(s, TOP_Y, this.t);
      this.stream.clear();
      const pan = clamp(x / 3, -1, 1);
      if (s.landedThisFrame > 0 && this.t - (this.sprinkleT || 0) > 0.05) ((this.sprinkleT = this.t), this.sound.sprinkle(s.landedThisFrame, pan));
      if (down && s.cool > 0.04 && s.energy > 0.2) this.sound.shake(s.energy, pan);
      if (s.total > 0) this.dirtyWork = true;
    } else {
      this.grains.mesh.count = 0;
      const d = this.disp,
        goal = ground + n.tipH + (down ? 0 : 0.1);
      this.tipY += (goal - this.tipY) * (1 - Math.exp(-dt * (down ? 45 : 22)));
      tools.place(x, this.tipY, z, { dt, squeeze: clamp(d.P / 0.62, 0, 1) });
      this.stream.update(d.parcels, { x, y: this.tipY, z, r: tools.bore }, d.emitting && down, n, (a, b) => TOP_Y + sim.surfaceAt(a, b), d.t);
      const pan = clamp(x / 3, -1, 1);
      this.sound.icingSet(d.P, d.m, this.tool, down && d.m > 0.05, pan);
      if (down !== was) this.sound.squeak(down, d.P);
      if (d.landed > 0) this.sound.land(pan);
    }

    const r = sugar ? 0.42 : Math.max(0.045, n.R * 1.2);
    this.reticle.visible = this.reticleRim.visible = cur.on && !down && !this.melt;
    this.reticle.position.set(x, ground + 0.03, z);
    this.reticleRim.position.copy(this.reticle.position);
    this.reticle.scale.setScalar(r);
    this.reticleRim.scale.setScalar(r);

    if ((this.hudT += dt) > 0.08) ((this.hudT = 0), this.syncMeters());
    if (this.dirtyWork && !this.settings.easy) {
      if (this.scan?.design !== this.design) this.scan = new ProgressScan(sim, this.design);
      const p = this.scan.pump(0.6);
      if (p) this.refreshStates(false, p);
    }
    // the seal check is a full flood-fill: only run it once the hand has paused
    if (this.tool === 'flood' && !down && cur.on && this.t - this.cursorMoved > 0.14) this.updatePreview();
    if (this.leak.visible) this.leak.scale.setScalar(0.15 + 0.035 * Math.sin(this.t * 7));
  }
  syncMeters() {
    const ui = this.ui;
    if (isSugar(this.tool)) {
      const s = this.shaker;
      ui.setShake(s.energy, s.left[this.tool] / SUGAR.grains);
      if (this.wasDown && s.energy < 0.05) {
        this.nag = (this.nag || 0) + 0.08;
        if (this.nag > 1.4) ((this.nag = -2.5), ui.flash('Shake it! Back and forth, <b>fast</b>.', 1800));
      } else this.nag = 0;
      return;
    }
    if (this.tool !== 'flood') return;
    const w = this.sim.maxW,
      f = w / 0.16;
    ui.setFillDepth(f, w < 0.004 ? '' : f < 0.35 ? 'thin' : f < 0.8 ? 'good' : f < 1 ? 'deep' : 'spilling');
    if (f > 1 && this.t - (this.spillT || 0) > 3) ((this.spillT = this.t), ui.flash('The flood is spilling over the outline. Keep moving!', 2400));
  }
  updatePreview() {
    const c = this.cursor,
      p = this.preview;
    if (Math.hypot(c.x - p.x, c.z - p.z) < 0.06 && p.col === this.colorId && p.rev === this.sim.rev) return;
    this.preview = { x: c.x, z: c.z, col: this.colorId, rev: this.sim.rev };
    const r = this.sim.analyze(c.x, c.z),
      ui = this.ui,
      s = this.sim;
    this.leak.visible = false;
    if (r.off || !r.cells) return (this.overlay.setPreview(null), ui.setSeal('neu', 'Aim at the cookie'));
    if (r.cells.length / this.design.cookieCells > 0.88) return (this.overlay.setPreview(null), ui.setSeal('neu', 'Outline an area first, so the flood has walls'));
    const bare = r.cells.filter((i) => s.T0[i] + s.Bh[i] + s.W[i] < 0.004);
    this.overlay.setPreview(bare, rgbOf(this.hexNow()), 84);
    if (r.sealed) return ui.setSeal('ok', `Sealed. About ${r.area.toFixed(1)} sq in to fill`);
    if (r.leak) ((this.leak.visible = true), this.leak.position.set(r.leak[0], TOP_Y + 0.08, r.leak[1]));
    ui.setSeal('bad', 'There is a gap in this outline. Close it or the flood runs out');
  }
  refreshStates(force, prog) {
    const d = this.design;
    this.poke();
    if (!d?.steps.length) return;
    if (prog) this.prog = prog;
    else if (this.mode === 'play' || force) ((this.prog = scoreSteps(this.sim, d)), this.scan?.restart());
    const before = this.states.join();
    const st = d.steps.map((s, i) => (this.prog[i] >= DONE_AT[s.kind] ? 'done' : 'todo'));
    let on = st.findIndex((s) => s !== 'done');
    if (this.activeStep >= 0 && st[this.activeStep] && st[this.activeStep] !== 'done') on = this.activeStep;
    if (on >= 0) st[on] = 'active';
    if (this.mode === 'play' && this.settings.stencil)
      d.steps.forEach((s, i) => {
        if (st[i] !== 'done' || this.stepNotified.has(i)) return;
        this.stepNotified.add(i);
        if (!this.dirtyWork) return;
        this.sound.pop();
        const nx = st.findIndex((v) => v !== 'done');
        this.ui.flash(nx >= 0 ? `${s.label}, done. Next: <b>${d.steps[nx].label}</b> <kbd>N</kbd>` : 'That is every step. <b>Judge my cookie</b> when you are ready.', 3400);
      });
    this.activeStep = on;
    this.states = st;
    if (st.join() !== before || force) {
      if (this.settings.stencil && !this.settings.easy) this.overlayPending = true;
      this.ui.markColor(this.colorId, this.pulseColor());
    }
    if (this.settings.stencil && !this.settings.easy) this.ui.updateRecipe(st, this.prog);
  }

  /* judging and the card ------------------------------------------------ */
  finish() {
    if (this.mode !== 'play' || this.melt) return;
    this.sound.ensure();
    this.sound.click();
    this.held.pointer = this.held.key = false;
    this.disp.update(0.2, { down: false, x: this.cursor.x, z: this.cursor.z });
    this.sound.icingStop();
    this.stream.clear();
    this.sim.settleAll();
    this.layer.refresh();
    const kind = this.settings.easy ? 'sugar' : this.settings.stencil ? 'stencil' : 'free',
      st = this.disp.stats;
    const res = kind === 'sugar' ? judgeSugar(this.sim, this.design, this.shaker) : kind === 'stencil' ? judgeStencil(this.sim, this.design, st) : judgeFree(this.sim, this.design, st);
    this.lastResult = res;
    this.hideHand();
    this.overlay.show(false);
    this.sound.chime(res.total);
    this.showResult(kind);
  }
  hideHand() {
    this.tools3d.root.visible = this.reticle.visible = this.reticleRim.visible = this.leak.visible = false;
    this.overlay.setPreview(null);
  }
  showResult(kind) {
    this.mode = 'result';
    this.awake = 3;
    this.ui.hud.classList.add('hidden');
    const photo = (this.photo = this.photo?.rev === this.sim.rev ? this.photo : Object.assign(this.shoot(1600, 1200), { rev: this.sim.rev }));
    this.ui.showResult(this.lastResult, {
      mode: kind,
      photo,
      sound: this.sound,
      onCard: () => this.openCard(kind),
      onBack: () => {
        this.ui.hideResult();
        this.mode = 'play';
        this.poke();
        this.ui.hud.classList.remove('hidden');
        this.overlay.show(this.settings.stencil && !this.settings.easy);
      },
      onNew: () => {
        this.ui.hideResult();
        this.openHome(false);
      },
    });
  }
  shoot(w, h, opt) {
    this.layer.relief(true);
    return this.w.snapshot(w, h, [this.tools3d.root, this.overlay.group, this.reticle, this.reticleRim, this.leak, this.stream.mesh, this.grains.mesh], opt);
  }
  openCard(kind) {
    this.sound.ensure();
    this.sound.bells(5, 0.07);
    this.ui.hideResult();
    this.mode = 'card';
    const c = document.createElement('canvas'),
      draw = () => drawCard(c, { photo: this.photo, name: this.cardName || '' });
    draw();
    this.ui.showCard({
      canvas: c,
      name: this.cardName,
      onName: (s) => ((this.cardName = s), draw()),
      onCopy: async () => {
        const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          this.ui.toast('Card copied. Paste it to somebody who needs a cookie.');
          this.sound.bells(4, 0.06);
        } catch {
          this.download(c);
          this.ui.toast('Your browser blocked copying, so the card was downloaded instead.');
        }
      },
      onDownload: () => this.download(c),
      onBack: () => (this.ui.hideCard(), this.showResult(kind)),
      onNew: () => (this.ui.hideCard(), this.openHome(false)),
    });
  }
  download(c) {
    const a = document.createElement('a');
    a.download = `holiday-cookie-card${this.cardName ? '-' + this.cardName.replace(/\W+/g, '-').toLowerCase() : ''}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
  }
}
