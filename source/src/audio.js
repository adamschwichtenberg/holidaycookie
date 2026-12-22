// Sound effects are synthesised live; the music is a set of recorded tracks.
// Each song ends on chords that lead into the next one; `cue` is the second where the next song's first bar belongs.
const TRACKS = [
  { id: 'tree', title: 'O Christmas Tree', credit: 'German traditional', cue: 110.48 },
  { id: 'noel', title: 'The First Noel', credit: 'English traditional', cue: 141.246 },
  { id: 'jingle', title: 'Jingle Bells', credit: 'James Lord Pierpont, 1857', cue: 163.113 },
  { id: 'faithful', title: 'O Come, All Ye Faithful', credit: 'John Francis Wade, 18th century', cue: 174.223 },
  { id: 'silent', title: 'Silent Night', credit: 'Franz Xaver Gruber, 1818', cue: 145.482 },
  { id: 'child', title: 'What Child Is This', credit: 'Greensleeves, English traditional', cue: 153.282 },
];
const PLAYERS = 'Grand piano, upright bass and brushed drums. Piano: Salamander Grand by Alexander Holm (CC BY 3.0). Plate reverb: EMT 140 by Greg Hopkins (CC BY)';
const KEY = 'hcd.music.trio';

/**
 * Six slow jazz waltzes, embedded as MP3. Two plain <audio> elements take turns, so one song can ring out
 * while the next begins and the set plays as a continuous medley, at no cost to the game.
 */
class Music {
  constructor(sound) {
    this.sound = sound;
    this.songs = TRACKS;
    this.idx = 0;
    this.enabled = true;
    this.vol = 0.6;
    this.playing = false;
    this.starting = false;
    this.listeners = [];
    this.urls = new Map();
    try {
      const v = JSON.parse(localStorage.getItem(KEY));
      if (v) ((this.enabled = v.on !== false), Number.isFinite(v.vol) && (this.vol = Math.min(1, Math.max(0, v.vol))));
    } catch {}
    this.fade = 0; // eased 0..1, so nothing ever starts or stops with a click
    this.el = this.player();
    this.alt = this.player(); // holds the next song ready, or the last one while it rings out
    this.lead = 75; // ms a browser takes to start a song; measured at every join and corrected
    this.tail = 0; // level of `alt` while it rings out
  }
  player() {
    const el = new Audio();
    el.preload = 'auto';
    el.addEventListener('timeupdate', () => el === this.el && this.arm());
    el.addEventListener('ended', () => {
      if (el === this.el && this.playing) this.segue(); // only if the cue was missed
      else if (el === this.alt) this.tail = 0;
    });
    return el;
  }
  /** Watch for the hand-over point; load the next song well before it. */
  arm() {
    const left = TRACKS[this.idx].cue - this.el.currentTime;
    if (!this.playing) return;
    if (!this.tail && left < 20) this.load(this.alt, this.idx + 1);
    clearTimeout(this.gap);
    if (left < 1.5) this.gap = setTimeout(() => this.playing && this.segue(true), Math.max(0, left * 1000 - this.lead));
  }
  load(el, i) {
    const u = this.url((i + TRACKS.length) % TRACKS.length);
    if (u && el.src !== u) el.src = u;
  }
  /** The next song starts on the beat while this one rings out underneath. */
  segue(onCue = false) {
    clearTimeout(this.gap);
    const old = this.el;
    this.load(this.alt, this.idx + 1);
    this.el = this.alt;
    this.alt = old;
    this.tail = 1;
    const cue = TRACKS[this.idx].cue,
      el = this.el;
    this.play(this.idx + 1);
    if (onCue)
      setTimeout(() => {
        if (this.el !== el || this.alt !== old || el.paused || old.paused) return;
        const late = (old.currentTime - el.currentTime - cue) * 1000;
        if (Math.abs(late) < 400) this.lead = Math.min(300, Math.max(0, this.lead + late * 0.8));
      }, 900);
  }
  state() {
    const t = TRACKS[this.idx];
    return { on: this.enabled, playing: this.playing, idx: this.idx, count: TRACKS.length, title: t.title, credit: `${t.credit}. ${PLAYERS}`, vol: this.vol, waiting: this.enabled && !this.playing };
  }
  onChange(f) {
    this.listeners.push(f);
    f(this.state());
  }
  emit() {
    const s = this.state();
    for (const f of this.listeners) f(s);
  }
  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ on: this.enabled, vol: this.vol }));
    } catch {}
  }
  url(i) {
    const id = TRACKS[i].id;
    if (!this.urls.has(id)) {
      const tag = document.getElementById('tune-' + id);
      if (!tag) return null;
      const b = atob(tag.textContent.trim()),
        a = new Uint8Array(b.length);
      for (let k = 0; k < b.length; k++) a[k] = b.charCodeAt(k);
      this.urls.set(id, URL.createObjectURL(new Blob([a], { type: 'audio/mpeg' })));
      tag.remove(); // the blob has it now
    }
    return this.urls.get(id);
  }
  level() {
    const v = Math.pow(this.vol, 1.6) * this.fade;
    this.el.volume = Math.min(1, v);
    this.el.muted = this.sound.muted;
    if (this.tail) {
      this.alt.volume = Math.min(1, v * this.tail);
      this.alt.muted = this.sound.muted;
    }
  }
  /** Ease to `to`, then call `done`. */
  ease(to, ms, done) {
    clearInterval(this.fader);
    const from = this.fade,
      t0 = performance.now();
    this.fader = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      this.fade = from + (to - from) * k;
      this.level();
      if (k >= 1) (clearInterval(this.fader), done?.());
    }, 25);
  }
  /** Browsers only allow sound after a click or key press; every one is another chance to begin. */
  onGesture() {
    if (this.enabled && !this.playing && !this.starting) this.play(this.idx, true);
  }
  play(i, resume = false) {
    clearTimeout(this.gap);
    this.idx = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length;
    const u = this.url(this.idx);
    if (!u) return;
    if (this.el.src !== u) this.el.src = u;
    else if (!resume) this.el.currentTime = 0;
    clearInterval(this.fader);
    this.fade = resume ? 0 : 1;
    this.level();
    this.starting = true;
    if (!this.unlocked) {
      // phones only let an element play later if it was started once by a tap: do that, silently
      this.unlocked = true;
      const el = this.alt;
      el.muted = true;
      this.load(el, this.idx + 1);
      el.play().then(
        () => {
          if (el === this.alt && !this.tail) (el.pause(), (el.currentTime = 0));
        },
        () => {}
      );
    }
    this.el.play().then(
      () => {
        this.starting = false;
        this.playing = true;
        if (resume) this.ease(1, 700);
        this.emit();
      },
      () => {
        this.starting = false;
        this.playing = false;
        this.emit();
      }
    );
  }
  userToggle() {
    this.enabled = !(this.playing || this.starting);
    this.save();
    this.sound.ensure();
    if (!this.enabled) {
      this.playing = false;
      clearTimeout(this.gap);
      this.ease(0, 220, () => {
        this.el.pause();
        this.hush();
      });
    }
    this.emit();
  }
  userNext() {
    this.enabled = true;
    this.save();
    this.sound.ensure();
    if (this.playing) this.skip();
    else this.play(this.idx + 1);
    this.emit();
  }
  /** Skipping: the old song slips away under the new one instead of being cut off. */
  skip() {
    this.hush();
    this.segue();
    const t0 = performance.now(),
      el = this.alt;
    clearInterval(this.slip);
    this.slip = setInterval(() => {
      if (this.alt !== el) return clearInterval(this.slip);
      this.tail = Math.max(0.0001, 1 - (performance.now() - t0) / 600);
      this.level();
      if (this.tail < 0.001) (clearInterval(this.slip), this.hush());
    }, 25);
  }
  hush() {
    clearInterval(this.slip);
    if (this.tail) this.alt.pause();
    this.tail = 0;
  }
  setVolume(v) {
    this.vol = Math.min(1, Math.max(0, v));
    this.level();
    this.save();
    this.emit();
  }
}

let _u = (n, t, e) => Math.min(e, Math.max(t, n));
let vi = (n, t) => (t === void 0 ? Math.random() * n : n + Math.random() * (t - n));
let Sound = class {
  constructor() {
    ((this.ctx = null), (this.muted = !1), (this.loops = {}), (this.lastLand = 0), (this.music = new Music(this)));
  }
  prepare() {
    if (this.ctx || this.pre) return;
    let t = window.AudioContext || window.webkitAudioContext;
    if (t)
      try {
        this.pre = new t();
      } catch {}
  }
  ensure() {
    if (this.ctx) {
      (this.ctx.state === "suspended" && this.ctx.resume(), this.music.onGesture());
      return;
    }
    let t = window.AudioContext || window.webkitAudioContext;
    if (!t) return;
    let e = (this.ctx = this.pre || new t());
    ((this.pre = null),
      (this.master = e.createGain()),
      (this.master.gain.value = this.muted ? 0 : 0.85),
      (this.comp = e.createDynamicsCompressor()),
      (this.comp.threshold.value = -18),
      (this.comp.ratio.value = 4),
      this.master.connect(this.comp),
      this.comp.connect(e.destination));
    let i = e.sampleRate * 2,
      s = e.createBuffer(1, i, e.sampleRate),
      r = s.getChannelData(0),
      o = 0;
    for (let c = 0; c < i; c++) {
      let h = Math.random() * 2 - 1;
      ((o = 0.97 * o + 0.03 * h), (r[c] = h * 0.7 + o * 2.2));
    }
    this.noiseBuf = s;
    let a = e.sampleRate * 0.9,
      l = e.createBuffer(2, a, e.sampleRate);
    for (let c = 0; c < 2; c++) {
      let h = l.getChannelData(c);
      for (let d = 0; d < a; d++) h[d] = (Math.random() * 2 - 1) * Math.pow(1 - d / a, 3.4);
    }
    ((this.verb = e.createConvolver()),
      (this.verb.buffer = l),
      (this.verbGain = e.createGain()),
      (this.verbGain.gain.value = 0.18),
      this.verb.connect(this.verbGain),
      this.verbGain.connect(this.master),
      this.music.emit(),
      this.music.onGesture());
  }
  setMuted(t) {
    ((this.muted = t), this.master && (this.master.gain.value = t ? 0 : 0.85), this.music.level());
  }
  out(t = 0, e = 0.15) {
    let i = this.ctx,
      s = i.createGain(),
      r = s;
    if (i.createStereoPanner) {
      let o = i.createStereoPanner();
      ((o.pan.value = _u(t, -1, 1)), s.connect(o), (r = o));
    }
    if ((r.connect(this.master), e > 0)) {
      let o = i.createGain();
      ((o.gain.value = e), r.connect(o), o.connect(this.verb));
    }
    return s;
  }
  noise(t) {
    if (!this.ctx) return;
    let e = this.ctx,
      i = e.currentTime + (t.delay || 0),
      s = t.dur || 0.1,
      r = e.createBufferSource();
    ((r.buffer = this.noiseBuf), (r.loop = !0), (r.playbackRate.value = t.rate || 1));
    let o = e.createBiquadFilter();
    ((o.type = t.type || "bandpass"),
      (o.Q.value = t.q || 1),
      o.frequency.setValueAtTime(t.f || 1e3, i),
      t.f2 && o.frequency.exponentialRampToValueAtTime(t.f2, i + s));
    let a = this.out(t.pan || 0, t.wet ?? 0.15);
    (a.gain.setValueAtTime(1e-4, i),
      a.gain.linearRampToValueAtTime(t.g || 0.3, i + (t.a || 0.003)),
      a.gain.exponentialRampToValueAtTime(1e-4, i + s),
      r.connect(o),
      o.connect(a),
      r.start(i, Math.random() * 1.5),
      r.stop(i + s + 0.05));
  }
  tone(t) {
    if (!this.ctx) return;
    let e = this.ctx,
      i = e.currentTime + (t.delay || 0),
      s = t.dur || 0.15,
      r = e.createOscillator();
    ((r.type = t.type || "sine"),
      r.frequency.setValueAtTime(t.f, i),
      t.f2 && r.frequency.exponentialRampToValueAtTime(t.f2, i + s));
    let o = this.out(t.pan || 0, t.wet ?? 0.25);
    (o.gain.setValueAtTime(1e-4, i),
      o.gain.linearRampToValueAtTime(t.g || 0.15, i + (t.a || 0.004)),
      o.gain.exponentialRampToValueAtTime(1e-4, i + s),
      r.connect(o),
      r.start(i),
      r.stop(i + s + 0.05));
  }
  loop(t, e) {
    if (!this.ctx) return null;
    if (this.loops[t]) return this.loops[t];
    let i = this.ctx,
      s = i.createBufferSource();
    ((s.buffer = this.noiseBuf), (s.loop = !0));
    let r = i.createBiquadFilter(),
      o = i.createGain();
    return (
      (o.gain.value = 0),
      s.connect(r),
      r.connect(o),
      e(i, r, o),
      o.connect(this.master),
      s.start(0, Math.random()),
      (this.loops[t] = {
        s,
        f: r,
        g: o,
      })
    );
  }
  icingSet(t, e, i, s, r = 0) {
    if (!this.ctx) return;
    let o = this.loop("icing", (c, h) => {
        ((h.type = "bandpass"), (h.Q.value = 4));
      }),
      a = this.ctx.currentTime,
      l = s && e > 0 ? _u(0.025 + e * 0.05, 0, 0.18) : 0;
    (o.g.gain.setTargetAtTime(this.muted ? 0 : l, a, 0.04),
      o.f.frequency.setTargetAtTime((i === "flood" ? 700 : 1100) + t * 1500, a, 0.05),
      o.f.Q.setTargetAtTime(i === "flood" ? 2.5 : 5, a, 0.05));
  }
  icingStop() {
    this.loops.icing && this.loops.icing.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
  }
  squeak(t, e = 0.5) {
    this.ctx &&
      this.tone({
        f: t ? 300 + e * 140 : 520,
        f2: t ? 520 + e * 200 : 220,
        dur: 0.08,
        g: 0.05,
        type: "triangle",
        wet: 0.05,
      });
  }
  land(t = 0) {
    if (!this.ctx) return;
    let e = performance.now();
    e - this.lastLand < 60 ||
      ((this.lastLand = e),
      this.noise({
        f: vi(900, 1500),
        f2: vi(400, 700),
        q: 2,
        dur: 0.05,
        g: 0.045,
        pan: t,
        wet: 0.05,
      }));
  }
  glug() {
    this.ctx &&
      this.tone({
        f: vi(140, 200),
        f2: vi(90, 130),
        dur: 0.1,
        g: 0.07,
        wet: 0.05,
      });
  }
  dot(t = 0.5, e = 0) {
    this.ctx &&
      (this.tone({
        f: 380 + (1 - t) * 400,
        f2: 160,
        dur: 0.07,
        g: 0.09,
        pan: e,
        wet: 0.08,
      }),
      this.noise({
        f: 1800,
        q: 1.5,
        dur: 0.04,
        g: 0.05,
        pan: e,
      }));
  }
  shake(t, e = 0) {
    this.ctx &&
      this.noise({
        f: vi(3800, 5200),
        f2: vi(2500, 3400),
        q: 0.9,
        dur: 0.09,
        g: 0.1 + t * 0.08,
        pan: e,
        wet: 0.1,
        type: "bandpass",
      });
  }
  sprinkle(t, e = 0) {
    if (!this.ctx) return;
    let i = _u(Math.floor(t / 25) + 1, 1, 4);
    for (let s = 0; s < i; s++)
      this.noise({
        f: vi(5500, 8800),
        q: 6,
        dur: 0.03,
        g: 0.025,
        delay: s * vi(0.01, 0.03),
        pan: e,
        wet: 0.2,
      });
  }
  click() {
    this.tone({
      f: 640,
      f2: 420,
      dur: 0.05,
      g: 0.07,
      wet: 0.05,
      type: "triangle",
    });
  }
  select() {
    (this.tone({
      f: 520,
      dur: 0.09,
      g: 0.07,
      type: "triangle",
    }),
      this.tone({
        f: 780,
        dur: 0.12,
        g: 0.06,
        delay: 0.05,
        type: "triangle",
      }));
  }
  err() {
    this.tone({
      f: 190,
      f2: 130,
      dur: 0.18,
      g: 0.1,
      type: "sawtooth",
      wet: 0.05,
    });
  }
  pop() {
    this.tone({
      f: 900,
      f2: 1400,
      dur: 0.07,
      g: 0.07,
      type: "triangle",
    });
  }
  undo() {
    this.tone({
      f: 520,
      f2: 260,
      dur: 0.12,
      g: 0.08,
      type: "triangle",
    });
  }
  bells(t = 8, e = 0.1) {
    if (this.ctx)
      for (let i = 0; i < t; i++) {
        let s = i * vi(0.04, 0.09);
        for (let r of [1, 2.76, 5.4])
          this.tone({
            f: 2400 * r * vi(0.97, 1.03),
            dur: vi(0.25, 0.5),
            g: e / r,
            delay: s,
            wet: 0.35,
            type: "sine",
            pan: vi(-0.4, 0.4),
          });
      }
  }
  chime(t) {
    if (!this.ctx) return;
    ((t > 80 ? [523, 659, 784, 1047] : t > 55 ? [440, 554, 659] : t > 30 ? [392, 440] : [262, 233, 196]).forEach((i, s) =>
      this.tone({
        f: i,
        dur: 0.6,
        g: 0.1,
        delay: s * 0.14,
        wet: 0.35,
        type: "triangle",
      }),
    ),
      t > 55 && this.bells(6, 0.05));
  }
  tick() {
    this.tone({
      f: 1500 + vi(0, 400),
      dur: 0.02,
      g: 0.04,
      type: "square",
      wet: 0,
    });
  }
};

export { Sound, TRACKS };
