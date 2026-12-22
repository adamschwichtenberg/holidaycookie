import { SUGAR, pack } from "./sim.js";

let rnd = (n, t) => (t === void 0 ? Math.random() * n : n + Math.random() * (t - n));
let SUGAR_COLORS = {
  red: [
    [205, 38, 42],
    [220, 52, 50],
    [188, 28, 36],
    [232, 74, 68],
    [172, 22, 30],
    [214, 44, 52],
    [244, 120, 110],
  ],
  green: [
    [36, 150, 68],
    [52, 168, 78],
    [24, 128, 58],
    [74, 186, 96],
    [18, 110, 50],
    [40, 158, 72],
    [140, 214, 150],
  ],
};
let SugarSim = class {
  constructor(t, e = 2600) {
    ((this.sim = t),
      (this.cap = e),
      (this.color = "red"),
      (this.left = {
        red: SUGAR.grains,
        green: SUGAR.grains,
      }),
      (this.energy = 0),
      (this.pvx = 0),
      (this.pvz = 0),
      (this.lastX = null),
      (this.lastZ = null),
      (this.cool = 0),
      (this.acc = 0),
      (this.n = 0),
      (this.x = new Float32Array(e)),
      (this.y = new Float32Array(e)),
      (this.z = new Float32Array(e)),
      (this.vx = new Float32Array(e)),
      (this.vy = new Float32Array(e)),
      (this.vz = new Float32Array(e)),
      (this.col = new Uint8Array(e)),
      (this.sz = new Float32Array(e)),
      (this.landedThisFrame = 0),
      (this.total = 0),
      (this.shakeFlag = !1));
  }
  reset() {
    ((this.left = {
      red: SUGAR.grains,
      green: SUGAR.grains,
    }),
      (this.n = 0),
      (this.energy = 0),
      (this.total = 0),
      (this.lastX = null));
  }
  setColor(t) {
    this.color = t;
  }
  release() {
    ((this.lastX = null), (this.lastZ = null), (this.pvx = this.pvz = 0));
  }
  feed(t, e, i) {
    let s = 0;
    if (this.lastX !== null && i > 0) {
      let r = (t - this.lastX) / i,
        o = (e - this.lastZ) / i,
        a = Math.hypot(r, o),
        l = Math.hypot(this.pvx, this.pvz);
      (l > 1.4 &&
        a > 0.4 &&
        r * this.pvx + o * this.pvz < -0.25 * a * l &&
        this.cool <= 0 &&
        ((this.energy = Math.min(SUGAR.maxEnergy, this.energy + Math.min(0.75, l * 0.12))), (s = 1), (this.cool = 0.06)),
        (this.pvx += (r - this.pvx) * 0.5),
        (this.pvz += (o - this.pvz) * 0.5));
    }
    return ((this.cool -= i), (this.lastX = t), (this.lastZ = e), s);
  }
  update(t, e, i) {
    this.energy = Math.max(0, this.energy - t * 1.35);
    let s = this.left[this.color];
    if (((this.landedThisFrame = 0), i && this.energy > 0.06 && s > 0))
      for (
        this.acc += t * SUGAR.emit * Math.pow(this.energy, 1.3);
        this.acc >= 1 && this.n < this.cap && this.left[this.color] > 0;
      ) {
        ((this.acc -= 1), this.left[this.color]--);
        let o = rnd(0, 6.283),
          a = Math.sqrt(Math.random()) * 0.3,
          l = this.n++;
        ((this.x[l] = e.x + Math.cos(o) * a),
          (this.y[l] = e.y),
          (this.z[l] = e.z + Math.sin(o) * a),
          (this.vx[l] = this.pvx * 0.28 + Math.cos(o) * rnd(0.2, 1.3)),
          (this.vy[l] = -rnd(0.4, 2.2)),
          (this.vz[l] = this.pvz * 0.28 + Math.sin(o) * rnd(0.2, 1.3)),
          (this.col[l] = (this.color === "red" ? 0 : 8) + Math.floor(Math.random() * Math.random() * 7)),
          (this.sz[l] = rnd(0.013, 0.023)));
      }
    else this.acc = Math.min(this.acc, 1);
    let r = SUGAR.g;
    for (let o = this.n - 1; o >= 0; o--) {
      ((this.vy[o] -= r * t),
        (this.vx[o] *= 1 - 0.8 * t),
        (this.vz[o] *= 1 - 0.8 * t),
        (this.x[o] += this.vx[o] * t),
        (this.y[o] += this.vy[o] * t),
        (this.z[o] += this.vz[o] * t));
      let a = this.sim.surfaceAt(this.x[o], this.z[o]);
      if (this.y[o] <= a + 0.004) {
        let l = this.col[o],
          c = l < 8 ? SUGAR_COLORS.red : SUGAR_COLORS.green,
          h = c[l % 8 < c.length ? l % 8 : 0];
        (this.sim.addGrain(this.x[o], this.z[o], pack(h[0], h[1], h[2]), rnd(0.012, 0.022), this.sz[o]),
          this.landedThisFrame++,
          this.total++);
        let d = --this.n;
        o !== d &&
          ((this.x[o] = this.x[d]),
          (this.y[o] = this.y[d]),
          (this.z[o] = this.z[d]),
          (this.vx[o] = this.vx[d]),
          (this.vy[o] = this.vy[d]),
          (this.vz[o] = this.vz[d]),
          (this.col[o] = this.col[d]),
          (this.sz[o] = this.sz[d]));
      }
    }
    return this.landedThisFrame;
  }
};

export { rnd, SUGAR_COLORS, SugarSim };
