let CELL = 0.011197916666666667;
let Qp = 1e3;
let gx = (n) => (n + 0.5) * CELL - 8.6 / 2;
let gz = (n) => (n + 0.5) * CELL - 8.6 / 2;
let toCell = (n) => (n + 8.6 / 2) / CELL;
let tm = (n, t, e) => {
  if (e <= 0) return n < t ? n : t;
  let i = Math.max(e - Math.abs(n - t), 0) / e;
  return Math.min(n, t) - i * i * e * 0.25;
};
let Sdf = class {
  constructor() {
    this.d = new Float32Array(768 * 768).fill(Qp);
  }
  stamp(t, e, i = 0, s = "union") {
    let r = i + 0.06,
      o = Math.max(0, Math.floor(toCell(t[0] - r))),
      a = Math.min(767, Math.ceil(toCell(t[2] + r))),
      l = Math.max(0, Math.floor(toCell(t[1] - r))),
      c = Math.min(767, Math.ceil(toCell(t[3] + r))),
      h = this.d;
    for (let d = l; d <= c; d++) {
      let u = gz(d),
        f = d * 768 + o;
      for (let p = o; p <= a; p++, f++) {
        let x = e(gx(p), u),
          g = h[f];
        s === "union" ? (h[f] = tm(g, x, i)) : s === "sub" ? (h[f] = Math.max(g, -x)) : s === "int" && (h[f] = Math.max(g, x));
      }
    }
    return this;
  }
};
let segDist = (n, t, e, i, s, r) => {
  let o = s - e,
    a = r - i,
    l = o * o + a * a,
    c = l > 0 ? ((n - e) * o + (t - i) * a) / l : 0;
  c = c < 0 ? 0 : c > 1 ? 1 : c;
  let h = e + o * c - n,
    d = i + a * c - t;
  return Math.sqrt(h * h + d * d);
};
let circle = (n, t, e) => ({
  bbox: [n - e, t - e, n + e, t + e],
  fn: (i, s) => Math.hypot(i - n, s - t) - e,
});
let ellipse = (n, t, e, i, s = 0) => {
  let r = Math.cos(s),
    o = Math.sin(s),
    a = Math.max(e, i),
    l = Math.min(e, i);
  return {
    bbox: [n - a, t - a, n + a, t + a],
    fn: (c, h) => {
      let d = c - n,
        u = h - t,
        f = (d * r + u * o) / e,
        p = (-d * o + u * r) / i;
      return (Math.hypot(f, p) - 1) * l;
    },
  };
};
let capsule = (n, t, e, i, s, r = s) => {
  let o = Math.max(s, r),
    a = e - n,
    l = i - t,
    c = a * a + l * l;
  return {
    bbox: [Math.min(n, e) - o, Math.min(t, i) - o, Math.max(n, e) + o, Math.max(t, i) + o],
    fn: (h, d) => {
      let u = c > 0 ? ((h - n) * a + (d - t) * l) / c : 0;
      u = u < 0 ? 0 : u > 1 ? 1 : u;
      let f = n + a * u - h,
        p = t + l * u - d;
      return Math.sqrt(f * f + p * p) - (s + (r - s) * u);
    },
  };
};
let rbox = (n, t, e, i, s = 0, r = 0) => {
  let o = Math.cos(r),
    a = Math.sin(r),
    l = e / 2 - s,
    c = i / 2 - s,
    h = Math.hypot(e, i) / 2;
  return {
    bbox: [n - h, t - h, n + h, t + h],
    fn: (d, u) => {
      let f = d - n,
        p = u - t,
        x = Math.abs(f * o + p * a) - l,
        g = Math.abs(-f * a + p * o) - c;
      return Math.hypot(Math.max(x, 0), Math.max(g, 0)) + Math.min(Math.max(x, g), 0) - s;
    },
  };
};
let polySdf = (n, t = 0) => {
  let e = 1 / 0,
    i = 1 / 0,
    s = -1 / 0,
    r = -1 / 0;
  for (let [a, l] of n) ((e = Math.min(e, a)), (i = Math.min(i, l)), (s = Math.max(s, a)), (r = Math.max(r, l)));
  let o = n.length;
  return {
    bbox: [e - t, i - t, s + t, r + t],
    fn: (a, l) => {
      let c = 1 / 0,
        h = !1;
      for (let d = 0, u = o - 1; d < o; u = d++) {
        let [f, p] = n[u],
          [x, g] = n[d],
          m = segDist(a, l, f, p, x, g);
        (m < c && (c = m), p > l != g > l && a < ((x - f) * (l - p)) / (g - p) + f && (h = !h));
      }
      return (h ? -c : c) - t;
    },
  };
};
let strokeSdf = (n, t, { closed: e = !1, smooth: i = !0, r2: s = t } = {}) => {
  let r = i ? catmull(n, e, 10) : e ? [...n, n[0]] : n,
    o = 1 / 0,
    a = 1 / 0,
    l = -1 / 0,
    c = -1 / 0;
  for (let [f, p] of r) ((o = Math.min(o, f)), (a = Math.min(a, p)), (l = Math.max(l, f)), (c = Math.max(c, p)));
  let h = Math.max(t, s),
    d = [],
    u = 0;
  for (let f = 0; f < r.length - 1; f++) {
    let p = Math.hypot(r[f + 1][0] - r[f][0], r[f + 1][1] - r[f][1]);
    (d.push({
      ax: r[f][0],
      ay: r[f][1],
      bx: r[f + 1][0],
      by: r[f + 1][1],
      s0: u,
      l: p,
    }),
      (u += p));
  }
  return {
    bbox: [o - h, a - h, l + h, c + h],
    fn: (f, p) => {
      let x = 1 / 0;
      for (let g = 0; g < d.length; g++) {
        let m = d[g],
          v = Math.min(m.ax, m.bx) - h,
          M = Math.max(m.ax, m.bx) + h;
        if (f < v || f > M) continue;
        let _ = Math.min(m.ay, m.by) - h,
          w = Math.max(m.ay, m.by) + h;
        if (p < _ || p > w) continue;
        let b = m.bx - m.ax,
          y = m.by - m.ay,
          S = b * b + y * y,
          E = S > 0 ? ((f - m.ax) * b + (p - m.ay) * y) / S : 0;
        E = E < 0 ? 0 : E > 1 ? 1 : E;
        let C = m.ax + b * E - f,
          I = m.ay + y * E - p,
          L = t + (s - t) * ((m.s0 + m.l * E) / (u || 1)),
          F = Math.sqrt(C * C + I * I) - L;
        F < x && (x = F);
      }
      return x;
    },
  };
};
function buildSdf(n, { k: t = 0, sub: e = [], subK: i = 0 } = {}) {
  let s = new Sdf();
  for (let r of n) s.stamp(r.bbox, r.fn, t, "union");
  for (let r of e) s.stamp(r.bbox, r.fn, i, "sub");
  return s;
}
let maskOf = (n, t = 0) => {
  let e = new Uint8Array(589824),
    i = n.d;
  for (let s = 0; s < i.length; s++) e[s] = i[s] < t ? 1 : 0;
  return e;
};
function catmull(n, t = !1, e = 8) {
  let i = n.length;
  if (i < 3) return n.slice();
  let s = [],
    r = (a) => (t ? n[((a % i) + i) % i] : n[Math.max(0, Math.min(i - 1, a))]),
    o = t ? i : i - 1;
  for (let a = 0; a < o; a++) {
    let l = r(a - 1),
      c = r(a),
      h = r(a + 1),
      d = r(a + 2);
    for (let u = 0; u < e; u++) {
      let f = u / e,
        p = f * f,
        x = p * f;
      s.push([
        0.5 *
          (2 * c[0] +
            (-l[0] + h[0]) * f +
            (2 * l[0] - 5 * c[0] + 4 * h[0] - d[0]) * p +
            (-l[0] + 3 * c[0] - 3 * h[0] + d[0]) * x),
        0.5 *
          (2 * c[1] +
            (-l[1] + h[1]) * f +
            (2 * l[1] - 5 * c[1] + 4 * h[1] - d[1]) * p +
            (-l[1] + 3 * c[1] - 3 * h[1] + d[1]) * x),
      ]);
    }
  }
  return (s.push(t ? s[0] : n[i - 1]), s);
}
function resample(n, t) {
  let e = [n[0]],
    i = 0;
  for (let r = 1; r < n.length; r++) {
    let [o, a] = n[r - 1],
      [l, c] = n[r],
      h = Math.hypot(l - o, c - a);
    for (; i + h >= t; ) {
      let d = (t - i) / h;
      ((o += (l - o) * d), (a += (c - a) * d), e.push([o, a]), (h = Math.hypot(l - o, c - a)), (i = 0));
    }
    i += h;
  }
  let s = n[n.length - 1];
  return (Math.hypot(s[0] - e[e.length - 1][0], s[1] - e[e.length - 1][1]) > t * 0.3 && e.push(s), e);
}
function maskLine(n, t, e, i = 1) {
  let s = e / 2;
  for (let r = 0; r < t.length - 1; r++) {
    let [o, a] = t[r],
      [l, c] = t[r + 1],
      h = Math.max(0, Math.floor(toCell(Math.min(o, l) - s))),
      d = Math.min(767, Math.ceil(toCell(Math.max(o, l) + s))),
      u = Math.max(0, Math.floor(toCell(Math.min(a, c) - s))),
      f = Math.min(767, Math.ceil(toCell(Math.max(a, c) + s)));
    for (let p = u; p <= f; p++) {
      let x = gz(p);
      for (let g = h; g <= d; g++) segDist(gx(g), x, o, a, l, c) <= s && (n[p * 768 + g] = i);
    }
  }
  return n;
}
function maskDot(n, t, e, i, s = 1) {
  let r = Math.max(0, Math.floor(toCell(t - i))),
    o = Math.min(767, Math.ceil(toCell(t + i))),
    a = Math.max(0, Math.floor(toCell(e - i))),
    l = Math.min(767, Math.ceil(toCell(e + i)));
  for (let c = a; c <= l; c++) {
    let h = gz(c);
    for (let d = r; d <= o; d++) {
      let u = gx(d) - t,
        f = h - e;
      u * u + f * f <= i * i && (n[c * 768 + d] = s);
    }
  }
  return n;
}
function contours(n, t = 0, e = 8) {
  let s = new Map(),
    r = (u, f) => `${Math.round(u * 64)},${Math.round(f * 64)}`,
    o = [],
    a = (u, f) => n[f * 768 + u] - t,
    l = (u, f) => u / (u - f);
  for (let u = 0; u < 767; u++)
    for (let f = 0; f < 767; f++) {
      let p = a(f, u),
        x = a(f + 1, u),
        g = a(f + 1, u + 1),
        m = a(f, u + 1),
        v = (p < 0 ? 1 : 0) | (x < 0 ? 2 : 0) | (g < 0 ? 4 : 0) | (m < 0 ? 8 : 0);
      if (v === 0 || v === 15) continue;
      let M = [f + l(p, x), u],
        _ = [f + 1, u + l(x, g)],
        w = [f + l(m, g), u + 1],
        b = [f, u + l(p, m)],
        y = (S, E) => o.push([S, E]);
      switch (v) {
        case 1:
          y(b, M);
          break;
        case 2:
          y(M, _);
          break;
        case 3:
          y(b, _);
          break;
        case 4:
          y(_, w);
          break;
        case 5:
          (y(b, M), y(_, w));
          break;
        case 6:
          y(M, w);
          break;
        case 7:
          y(b, w);
          break;
        case 8:
          y(w, b);
          break;
        case 9:
          y(w, M);
          break;
        case 10:
          (y(M, _), y(w, b));
          break;
        case 11:
          y(w, _);
          break;
        case 12:
          y(_, b);
          break;
        case 13:
          y(_, M);
          break;
        case 14:
          y(M, b);
          break;
      }
    }
  let c = new Map();
  o.forEach((u, f) => {
    let p = r(u[0][0], u[0][1]);
    (c.has(p) || c.set(p, []), c.get(p).push(f));
  });
  let h = new Uint8Array(o.length),
    d = [];
  for (let u = 0; u < o.length; u++) {
    if (h[u]) continue;
    let f = [],
      p = u;
    for (; p !== void 0 && !h[p]; ) {
      ((h[p] = 1), f.push(o[p][0]));
      let x = r(o[p][1][0], o[p][1][1]),
        g = c.get(x);
      if (((p = void 0), g)) {
        for (let m of g)
          if (!h[m]) {
            p = m;
            break;
          }
      }
    }
    f.length >= e && d.push(f.map(([x, g]) => [(x + 0.5) * CELL - 8.6 / 2, (g + 0.5) * CELL - 8.6 / 2]));
  }
  return d;
}
function signedArea(n) {
  let t = 0;
  for (let e = 0, i = n.length - 1; e < n.length; i = e++) t += (n[i][0] - n[e][0]) * (n[i][1] + n[e][1]);
  return t / 2;
}
function simplify(n, t) {
  if (n.length < 8) return n;
  let e = (o) => {
      if (o.length < 3) return o;
      let [a, l] = o[0],
        [c, h] = o[o.length - 1],
        d = 0,
        u = 0;
      for (let f = 1; f < o.length - 1; f++) {
        let p = segDist(o[f][0], o[f][1], a, l, c, h);
        p > d && ((d = p), (u = f));
      }
      if (d > t) {
        let f = e(o.slice(0, u + 1)),
          p = e(o.slice(u));
        return f.slice(0, -1).concat(p);
      }
      return [o[0], o[o.length - 1]];
    },
    i = Math.floor(n.length / 2),
    s = e(n.slice(0, i + 1)),
    r = e([...n.slice(i), n[0]]);
  return s.slice(0, -1).concat(r.slice(0, -1));
}
function distField(n) {
  let t = new Float32Array(589824),
    e = 1e6;
  for (let r = 0; r < 768 * 768; r++) t[r] = n[r] ? e : 0;
  let i = 1,
    s = 1.4142;
  for (let r = 0; r < 768; r++)
    for (let o = 0; o < 768; o++) {
      let a = r * 768 + o;
      if (!t[a]) continue;
      let l = t[a];
      (o > 0 && (l = Math.min(l, t[a - 1] + i)),
        r > 0 &&
          ((l = Math.min(l, t[a - 768] + i)),
          o > 0 && (l = Math.min(l, t[a - 768 - 1] + s)),
          o < 767 && (l = Math.min(l, t[a - 768 + 1] + s))),
        (t[a] = l));
    }
  for (let r = 767; r >= 0; r--)
    for (let o = 767; o >= 0; o--) {
      let a = r * 768 + o;
      if (!t[a]) continue;
      let l = t[a];
      (o < 767 && (l = Math.min(l, t[a + 1] + i)),
        r < 767 &&
          ((l = Math.min(l, t[a + 768] + i)),
          o < 767 && (l = Math.min(l, t[a + 768 + 1] + s)),
          o > 0 && (l = Math.min(l, t[a + 768 - 1] + s))),
        (t[a] = l));
    }
  return t;
}
let COLORS = {
  cherry: ["Cherry Red", "#c8202c"],
  coral: ["Coral", "#ee5f50"],
  orange: ["Tangerine", "#f08a1f"],
  gold: ["Gold", "#e8b02a"],
  lemon: ["Lemon", "#f6de5c"],
  lime: ["Lime", "#9ccb3b"],
  kelly: ["Kelly Green", "#2d9a46"],
  evergreen: ["Evergreen", "#17683a"],
  teal: ["Teal", "#169a8b"],
  sky: ["Sky Blue", "#63b6e6"],
  royal: ["Royal Blue", "#2a62b5"],
  violet: ["Violet", "#6c4bb0"],
  rose: ["Rose", "#f3a4b9"],
  hotpink: ["Hot Pink", "#e0457f"],
  blush: ["Blush", "#f8d3d0"],
  peach: ["Peach", "#f8c59d"],
  butter: ["Butter", "#fbeab0"],
  mint: ["Mint", "#b8e3c4"],
  seafoam: ["Seafoam", "#a5dcd4"],
  baby: ["Baby Blue", "#b6d8f2"],
  peri: ["Periwinkle", "#aab3e8"],
  lavender: ["Lavender", "#cdb8ea"],
  plum: ["Plum", "#7e2f66"],
  burgundy: ["Burgundy", "#7a1522"],
  white: ["Snow White", "#fbf8f1"],
  ivory: ["Ivory", "#f2e7cf"],
  silver: ["Silver", "#aab1ba"],
  charcoal: ["Charcoal", "#3a3d44"],
  black: ["Coal Black", "#1c1c20"],
  ginger: ["Gingerbread", "#8a4b2a"],
  steel: ["Steel Gray", "#7b838f"],
  cocoa: ["Cocoa", "#5c3520"],
  santa: ["Santa Red", "#c4151f"],
  clippy: ["Clippy Lavender", "#a7aad3"],
  clippyDk: ["Clippy Shadow", "#6c6e9c"],
};
let WHEEL = [
  ["cherry", "coral", "orange", "gold", "lemon", "lime", "kelly", "evergreen", "teal", "sky", "royal", "violet"],
  ["hotpink", "rose", "blush", "peach", "butter", "mint", "seafoam", "baby", "peri", "lavender", "plum", "burgundy"],
  ["white", "ivory", "silver", "charcoal", "black", "ginger"],
];
let hexOf = (n) => COLORS[n][1];
let rgbOf = (n) => [parseInt(n.slice(1, 3), 16), parseInt(n.slice(3, 5), 16), parseInt(n.slice(5, 7), 16)];
let TIPS = {
  fine: {
    name: "Fine tip",
    w: 0.06,
  },
  std: {
    name: "Standard tip",
    w: 0.095,
  },
};
let em = (n, t = 0, e = 0) => {
  let i = ([s, r]) => [s * n + t, r * n + e];
  return {
    s: n,
    pt: i,
    pts: (s) => s.map(i),
    c: (s, r, o) => circle(s * n + t, r * n + e, o * n),
    e: (s, r, o, a, l) => ellipse(s * n + t, r * n + e, o * n, a * n, l),
    cap: (s, r, o, a, l, c = l) => capsule(s * n + t, r * n + e, o * n + t, a * n + e, l * n, c * n),
    rb: (s, r, o, a, l, c) => rbox(s * n + t, r * n + e, o * n, a * n, l * n, c),
    poly: (s, r = 0) => polySdf(s.map(i), r * n),
    st: (s, r, o = {}) =>
      strokeSdf(s.map(i), r * n, {
        ...o,
        r2: (o.r2 ?? r) * n,
      }),
  };
};
let im = (n, t, e, i, s, r) => {
  let o = e - n,
    a = i - t,
    l = Math.hypot(o, a),
    c = n + o * s,
    h = t + a * s,
    d = -a / l,
    u = o / l;
  return [
    [c - d * r, h - u * r],
    [c + d * r, h + u * r],
  ];
};
let range = (n, t) =>
  Array.from(
    {
      length: t,
    },
    (e, i) => n(i),
  );
let polar = (n, t, e, i) => [n + Math.cos(i) * e, t + Math.sin(i) * e];
let rad = (n) => (n * Math.PI) / 180;
function nm(n, t, e, i, s, r) {
  let o = e - n,
    a = i - t,
    l = Math.hypot(o, a),
    c = -a / l,
    h = o / l,
    d = [];
  for (let u = 0; u <= s; u++) {
    let f = u / s,
      p = u % 2 === 0 ? -1 : 1;
    d.push([n + o * f + c * r * p, t + a * f + h * r * p]);
  }
  return d;
}
function sm(n, t, e) {
  let i = [];
  for (let s = 0; s < 6; s++) {
    let r = rad(s * 60 - 90);
    i.push([[n, t], polar(n, t, e, r)]);
    for (let [o, a] of [
      [0.5, 0.32],
      [0.78, 0.22],
    ]) {
      let [l, c] = polar(n, t, e * o, r);
      for (let h of [-1, 1]) i.push([[l, c], polar(l, c, e * a, r + h * rad(48))]);
    }
  }
  return i;
}
let inset = (n, t) => {
  let e = new Sdf(),
    i = n.d,
    s = e.d;
  for (let r = 0; r < i.length; r++) s[r] = i[r] + t;
  return e;
};
let StepBuilder = class {
  constructor() {
    ((this.steps = []), (this.cookie = null));
  }
  addRegion(
    t,
    e,
    i,
    { tip: s = "std", outlineColor: r = i, floodTool: o = null, hint: a = "", floodHint: l = "", group: c } = {},
  ) {
    let h = TIPS[s].w,
      d = Float32Array.from(e.d);
    if (this.cookie && this.cookie.d) {
      let M = this.cookie.d;
      for (let _ = 0; _ < d.length; _++) {
        let w = M[_] + 0.1;
        w > d[_] && (d[_] = w);
      }
    }
    let u = 0;
    for (let M = 0; M < d.length; M++) d[M] < 0 && u++;
    if (u < 40) return;
    let f = new Uint8Array(768 * 768),
      p = new Uint8Array(768 * 768);
    for (let M = 0; M < d.length; M++) {
      let _ = d[M];
      _ <= h * 0.5 && (_ >= -h * 0.5 ? (f[M] = 1) : (p[M] = 1));
    }
    let x = 0;
    {
      let M = distField(p);
      for (let _ = 0; _ < M.length; _++) M[_] < 1e5 && M[_] > x && (x = M[_]);
    }
    let g = x * CELL < 0.16,
      m = o || (g ? "std" : "flood"),
      v = contours(d, 0).map((M) => simplify(M, 0.004));
    (this.steps.push({
      id: `${this.steps.length}`,
      kind: "outline",
      tool: s,
      label: `Outline ${t}`,
      color: r,
      mask: f,
      guide: {
        loops: v,
      },
      hint: a || `Pipe a closed outline around the ${t.toLowerCase()} \u2014 no gaps!`,
      group: t,
    }),
      this.steps.push({
        id: `${this.steps.length}`,
        kind: "flood",
        tool: m,
        color: i,
        mask: p,
        label: `${m === "flood" ? "Flood" : "Fill"} ${t}`,
        guide: {
          loops: v,
          fill: !0,
        },
        hint:
          l ||
          (m === "flood"
            ? `Once it's sealed, flood the ${t.toLowerCase()}.`
            : `Too small for the flood tip \u2014 fill the ${t.toLowerCase()} with the standard tip, zig-zagging until it's covered.`),
        group: t,
      }));
  }
  addLines(t, e, i, { tip: s = "fine", smooth: r = !0, closed: o = !1, hint: a = "" } = {}) {
    let l = TIPS[s].w,
      c = new Uint8Array(768 * 768),
      h = [];
    for (let d of e) {
      let u = r ? catmull(d, o, 8) : d;
      (h.push(u), maskLine(c, resample(u, CELL), l * 1.1));
    }
    this.steps.push({
      id: `${this.steps.length}`,
      kind: "line",
      tool: s,
      label: t,
      color: i,
      mask: c,
      guide: {
        lines: h,
      },
      hint: a || `Pipe ${t.toLowerCase()} with the ${TIPS[s].name.toLowerCase()}.`,
      group: t,
    });
  }
  addDots(t, e, i, { tip: s = "fine", hint: r = "" } = {}) {
    let o = new Uint8Array(768 * 768);
    for (let [a, l, c] of e) maskDot(o, a, l, c);
    this.steps.push({
      id: `${this.steps.length}`,
      kind: "dots",
      tool: s,
      label: t,
      color: i,
      mask: o,
      guide: {
        dots: e,
      },
      hint: r || `Tap out ${t.toLowerCase()} \u2014 hold a little longer for bigger dots.`,
      group: t,
    });
  }
  addText(t, e, i, { font: s, size: r, x: o, y: a, tip: l = "fine", hint: c = "" }) {
    let h = {
      id: `${this.steps.length}`,
      kind: "text",
      tool: l,
      label: t,
      color: i,
      mask: new Uint8Array(768 * 768),
      guide: {
        text: {
          text: e,
          font: s,
          size: r,
          x: o,
          y: a,
        },
      },
      hint: c || "Trace the lettering with a steady, flowing line.",
      group: t,
    };
    if (typeof document < "u") {
      let d = document.createElement("canvas");
      d.width = d.height = 768;
      let u = d.getContext("2d", {
        willReadFrequently: !0,
      });
      ((u.fillStyle = u.strokeStyle = "#fff"),
        (u.textAlign = "center"),
        (u.textBaseline = "alphabetic"),
        (u.font = `${r / CELL}px ${s}`),
        (u.lineWidth = 0.03 / CELL),
        (u.lineJoin = "round"),
        u.fillText(e, toCell(o), toCell(a)),
        u.strokeText(e, toCell(o), toCell(a)));
      let f = u.getImageData(0, 0, 768, 768).data;
      for (let p = 0; p < 768 * 768; p++) h.mask[p] = f[p * 4 + 3] > 110 ? 1 : 0;
    }
    this.steps.push(h);
  }
};
let DESIGNS = [
  {
    id: "clippy",
    name: "Clippy Claus",
    blurb: "It looks like you're trying to decorate a cookie.",
    icon: "clippy",
  },
  {
    id: "ornament",
    name: "Snowflake Bauble",
    blurb: "A layered ornament with a piped snowflake.",
    icon: "ornament",
  },
  {
    id: "merry",
    name: "Merry Christmas",
    blurb: "Script lettering and holly on a round cookie.",
    icon: "merry",
  },
  {
    id: "gingerbread",
    name: "Gingerbread Pal",
    blurb: "Scarf, zig-zag cuffs and a cheeky grin.",
    icon: "ginger",
  },
  {
    id: "snowman",
    name: "Frosty",
    blurb: "Top hat, carrot nose and coal buttons.",
    icon: "snowman",
  },
  {
    id: "tree",
    name: "O Christmas Tree",
    blurb: "Garland, star and a blinging of ornaments.",
    icon: "tree",
  },
];
let RECIPES = {
  clippy(n) {
    let t = em(1, -0.06, 0.62),
      e = (m, [v, M]) => {
        let _ = m[m.length - 1];
        (!_ || Math.hypot(_[0] - v, _[1] - M) > 0.015) && m.push([v, M]);
      },
      i = (m, v, M, _, w) => {
        let b = Math.max(1, Math.ceil(Math.hypot(_ - v, w - M) / 0.25));
        for (let y = 0; y <= b; y++) e(m, [v + ((_ - v) * y) / b, M + ((w - M) * y) / b]);
      },
      s = (m, v, M, _, w, b) => {
        let y = Math.max(6, Math.ceil((Math.abs(b - w) * _) / 0.12));
        for (let S = 0; S <= y; S++) e(m, polar(v, M, _, w + ((b - w) * S) / y));
      },
      r = [];
    (i(r, -0.47, -0.06, -0.42, 0.1),
      i(r, -0.42, 0.1, -0.4, 0.3),
      i(r, -0.4, 0.3, -0.4, 0.95),
      s(r, 0.1, 0.95, 0.5, Math.PI, 0),
      i(r, 0.6, 0.95, 0.6, -1.35),
      s(r, -0.3, -1.35, 0.9, 0, -Math.PI),
      i(r, -1.2, -1.35, -1.2, 1.1),
      s(r, 0.1, 1.1, 1.3, Math.PI, 0),
      i(r, 1.4, 1.1, 1.4, 0.3),
      i(r, 1.4, 0.3, 1.43, 0.1),
      i(r, 1.43, 0.1, 1.52, -0.06));
    let o = [-1.15, -0.85],
      a = [0.55, -0.62],
      l = [
        t.st(r, 0.28, {
          smooth: !1,
        }),
        t.e(o[0], o[1], 0.68, 0.56, -0.1),
        t.e(a[0], a[1], 0.68, 0.56, 0.08),
      ],
      c = [
        [-1.7, -1.22],
        [-1.45, -1.55],
        [-1.05, -1.72],
        [-0.65, -1.62],
      ],
      h = [
        [0.05, -1.5],
        [0.45, -1.58],
        [0.85, -1.38],
        [1.15, -0.95],
      ],
      d = [t.st(c, 0.15), t.st(h, 0.15)],
      u = t.poly(
        [
          [-1.12, -2.2],
          [-1, -2.85],
          [-0.65, -3.35],
          [-0.1, -3.65],
          [0.55, -3.7],
          [1.2, -3.5],
          [1.68, -3.15],
          [1.55, -2.98],
          [1.1, -3.08],
          [0.72, -2.95],
          [0.5, -2.6],
          [0.5, -2.2],
        ],
        0.1,
      ),
      f = t.cap(-1.2, -2.2, 0.6, -2.2, 0.2),
      p = t.c(1.7, -3.08, 0.3),
      x = t.cap(-0.05, -0.8, 0.05, 1, 1.95),
      g = buildSdf([x, ...l, ...d, u, f, p], {
        k: 0.1,
      });
    ((n.cookie = g),
      n.addRegion("Background", buildSdf([x]), "kelly", {
        tip: "std",
        hint: "First the background: outline the whole cookie edge, then flood it right over the gaps between the paperclip wire.",
        floodHint: "Flood the whole background \u2014 fill the gaps, the paperclip goes on top later.",
      }),
      n.addRegion(
        "Clippy",
        inset(
          buildSdf(l, {
            k: 0.1,
          }),
          0.1,
        ),
        "clippy",
        {
          outlineColor: "clippyDk",
          tip: "std",
          hint: "Outline the paperclip \u2014 one smooth wire with two U-bends. Close every loop!",
        },
      ),
      n.addRegion("Santa hat", inset(buildSdf([u]), 0.02), "santa", {
        tip: "std",
      }),
      n.addRegion("Hat trim", buildSdf([f]), "white", {
        tip: "fine",
      }),
      n.addRegion("Pom-pom", buildSdf([p]), "white", {
        tip: "fine",
      }),
      n.addRegion("Left eye", buildSdf([t.e(o[0], o[1], 0.6, 0.48, -0.1)]), "white", {
        tip: "fine",
      }),
      n.addRegion("Right eye", buildSdf([t.e(a[0], a[1], 0.6, 0.48, 0.08)]), "white", {
        tip: "fine",
      }),
      n.addDots(
        "Pupils",
        [
          [...t.pt([o[0] - 0.03, o[1] + 0.05]), 0.16],
          [...t.pt([a[0] - 0.02, a[1] + 0.05]), 0.16],
        ],
        "black",
        {
          tip: "std",
          hint: "Big googly pupils \u2014 hold still a moment for a big dot.",
        },
      ),
      n.addLines("Eyebrows", [t.pts(c), t.pts(h)], "black", {
        tip: "fine",
        hint: "Pipe the arched eyebrows \u2014 Clippy is skeptical.",
      }));
  },
  ornament(n) {
    let t = buildSdf([circle(0, 0, 2.55)]);
    ((n.cookie = t),
      n.addRegion("Base coat", inset(t, 0.1), "white", {
        tip: "std",
      }),
      n.addRegion("Ornament", inset(buildSdf([circle(0, 0.35, 1.6)]), 0), "cherry", {
        tip: "std",
      }),
      n.addRegion("Gold cap", inset(buildSdf([rbox(0, -1.42, 0.95, 0.46, 0.1)]), 0), "gold", {
        tip: "fine",
      }),
      n.addLines("Hanging loop", [range((e) => polar(0, -1.95, 0.27, rad(e * 45)), 8)], "gold", {
        tip: "fine",
        closed: !0,
      }),
      n.addLines("Snowflake", sm(0, 0.38, 1), "white", {
        tip: "fine",
        smooth: !1,
      }),
      n.addDots(
        "Snowflake tips",
        [...range((e) => [...polar(0, 0.38, 1.2, rad(e * 60 - 90)), 0.08], 6), [0, 0.38, 0.13]],
        "white",
        {
          tip: "fine",
        },
      ),
      n.addDots(
        "Gold border dots",
        range((e) => [...polar(0, 0, 2.2, rad(e * 22.5 + 11)), 0.065], 16).filter(([e, i]) => !(i < -1.9 && Math.abs(e) < 0.6)),
        "gold",
        {
          tip: "fine",
        },
      ));
  },
  merry(n) {
    let t = buildSdf([circle(0, 0, 2.6)]);
    ((n.cookie = t),
      n.addRegion("Base coat", inset(t, 0.1), "ivory", {
        tip: "std",
      }),
      n.addLines("Red ring", [range((i) => polar(0, 0, 2.2, rad(i * 20)), 18)], "cherry", {
        tip: "fine",
        closed: !0,
      }),
      n.addText('"Merry"', "Merry", "cherry", {
        font: "Parisienne",
        size: 1.4,
        x: 0,
        y: -0.12,
      }),
      n.addText('"Christmas"', "Christmas", "evergreen", {
        font: "Parisienne",
        size: 1.02,
        x: 0,
        y: 1.05,
      }));
    let e = (i, s, r) => buildSdf([ellipse(i, s, 0.4, 0.17, r)]);
    (n.addRegion("Left holly leaf", e(-0.38, -1.52, rad(-28)), "evergreen", {
      tip: "fine",
    }),
      n.addRegion("Right holly leaf", e(0.38, -1.52, rad(28)), "evergreen", {
        tip: "fine",
      }),
      n.addDots(
        "Holly berries",
        [
          [0, -1.55, 0.11],
          [-0.13, -1.38, 0.1],
          [0.13, -1.38, 0.1],
        ],
        "cherry",
        {
          tip: "fine",
        },
      ));
  },
  gingerbread(n) {
    let t = [
        circle(0, -2.02, 0.9),
        capsule(0, -1.15, 0, 0.5, 0.86),
        capsule(-0.6, -0.95, -1.95, -0.3, 0.48),
        capsule(0.6, -0.95, 1.95, -0.3, 0.48),
        capsule(-0.42, 0.5, -1, 2.15, 0.52),
        capsule(0.42, 0.5, 1, 2.15, 0.52),
      ],
      e = buildSdf(t, {
        k: 0.34,
      });
    ((n.cookie = e),
      n.addRegion("Gingerbread", inset(e, 0.1), "ginger", {
        tip: "std",
      }));
    let i = (s, r, o, a, l) => {
      let [[c, h], [d, u]] = im(s, r, o, a, l, 0.4);
      return nm(c, h, d, u, 6, 0.075);
    };
    (n.addLines(
      "Cuffs & ankle zig-zags",
      [
        i(-0.6, -0.95, -1.95, -0.3, 0.82),
        i(0.6, -0.95, 1.95, -0.3, 0.82),
        i(-0.42, 0.5, -1, 2.15, 0.78),
        i(0.42, 0.5, 1, 2.15, 0.78),
      ],
      "white",
      {
        tip: "fine",
        smooth: !1,
      },
    ),
      n.addRegion(
        "Scarf",
        buildSdf([capsule(-0.95, -1.18, 0.85, -1.08, 0.2), capsule(0.4, -1.08, 0.72, -0.22, 0.17)], {
          k: 0.1,
        }),
        "kelly",
        {
          tip: "fine",
        },
      ),
      n.addLines(
        "Scarf stripes",
        [
          [
            [-0.5, -1.3],
            [-0.44, -1.04],
          ],
          [
            [-0.1, -1.28],
            [-0.04, -1.02],
          ],
          [
            [0.3, -1.26],
            [0.36, -1],
          ],
        ],
        "cherry",
        {
          tip: "fine",
          smooth: !1,
        },
      ),
      n.addDots(
        "Eyes",
        [
          [-0.3, -2.12, 0.08],
          [0.3, -2.12, 0.08],
        ],
        "black",
        {
          tip: "fine",
        },
      ),
      n.addLines(
        "Smile",
        [
          [
            [-0.42, -1.82],
            [-0.2, -1.69],
            [0, -1.65],
            [0.2, -1.69],
            [0.42, -1.82],
          ],
        ],
        "black",
        {
          tip: "fine",
        },
      ),
      n.addDots(
        "Rosy cheeks",
        [
          [-0.62, -1.88, 0.13],
          [0.62, -1.88, 0.13],
        ],
        "rose",
        {
          tip: "std",
        },
      ),
      n.addDots(
        "Buttons",
        [
          [0, -0.5, 0.1],
          [0, -0, 0.1],
          [0, 0.5, 0.1],
        ],
        "black",
        {
          tip: "fine",
        },
      ));
  },
  snowman(n) {
    let t = [circle(0, 1.55, 1.42), circle(0, -0.78, 1)],
      e = [rbox(0, -1.78, 2.3, 0.32, 0.12), rbox(0, -2.45, 1.4, 1.3, 0.12)],
      i = buildSdf([...t, ...e], {
        k: 0.4,
      });
    ((n.cookie = i),
      n.addRegion(
        "Snowman",
        inset(
          buildSdf(t, {
            k: 0.5,
          }),
          0.1,
        ),
        "white",
        {
          tip: "std",
        },
      ),
      n.addRegion(
        "Top hat",
        inset(
          buildSdf(e, {
            k: 0.05,
          }),
          0.04,
        ),
        "black",
        {
          tip: "std",
        },
      ),
      n.addRegion("Hat band", buildSdf([rbox(0, -1.95, 1.4, 0.3, 0.04)]), "cherry", {
        tip: "fine",
      }),
      n.addRegion(
        "Scarf",
        buildSdf([capsule(-0.5, 0.36, 0.5, 0.4, 0.17), capsule(0.28, 0.42, 0.5, 1.12, 0.16)], {
          k: 0.1,
        }),
        "kelly",
        {
          tip: "fine",
        },
      ),
      n.addRegion(
        "Carrot nose",
        buildSdf([
          polySdf(
            [
              [-0.05, -0.88],
              [0.62, -0.8],
              [-0.05, -0.72],
            ],
            0.05,
          ),
        ]),
        "orange",
        {
          tip: "fine",
        },
      ),
      n.addDots(
        "Eyes",
        [
          [-0.33, -1.02, 0.09],
          [0.3, -1.02, 0.09],
        ],
        "black",
        {
          tip: "fine",
        },
      ),
      n.addDots(
        "Coal smile",
        [
          [-0.48, -0.55, 0.05],
          [-0.24, -0.4, 0.05],
          [0, -0.35, 0.05],
          [0.24, -0.4, 0.05],
          [0.48, -0.55, 0.05],
        ],
        "black",
        {
          tip: "fine",
        },
      ),
      n.addDots(
        "Buttons",
        [
          [0, 0.95, 0.12],
          [0, 1.5, 0.12],
          [0, 2.05, 0.12],
        ],
        "black",
        {
          tip: "std",
        },
      ),
      n.addDots(
        "Rosy cheeks",
        [
          [-0.66, -0.58, 0.14],
          [0.66, -0.58, 0.14],
        ],
        "rose",
        {
          tip: "std",
        },
      ));
  },
  tree(n) {
    let t = [
        polySdf(
          [
            [0, -2.35],
            [-0.85, -1],
            [0.85, -1],
          ],
          0.28,
        ),
        polySdf(
          [
            [0, -1.55],
            [-1.5, 0.3],
            [1.5, 0.3],
          ],
          0.28,
        ),
        polySdf(
          [
            [0, -0.45],
            [-1.95, 1.7],
            [1.95, 1.7],
          ],
          0.28,
        ),
      ],
      e = rbox(0, 2.15, 0.75, 0.75, 0.06),
      i = polySdf(
        range((o) => polar(0, -3.15, o % 2 ? 0.28 : 0.62, rad(-90 + o * 36)), 10),
        0.06,
      ),
      s = buildSdf([...t, e, i], {
        k: 0.1,
      });
    ((n.cookie = s),
      n.addRegion(
        "Tree",
        inset(
          buildSdf(t, {
            k: 0.22,
          }),
          0.1,
        ),
        "kelly",
        {
          tip: "std",
        },
      ),
      n.addRegion("Trunk", buildSdf([rbox(0, 2.12, 0.62, 0.64, 0.05)]), "ginger", {
        tip: "fine",
      }),
      n.addRegion("Star", inset(buildSdf([i]), 0.04), "gold", {
        tip: "fine",
      }),
      n.addLines(
        "Garland",
        [
          [
            [-0.55, -1.55],
            [0, -1.35],
            [0.55, -1.55],
          ],
          [
            [-1.1, -0.45],
            [0, -0.1],
            [1.1, -0.45],
          ],
          [
            [-1.6, 0.85],
            [0, 1.3],
            [1.6, 0.85],
          ],
        ],
        "white",
        {
          tip: "fine",
        },
      ));
    let r = [
      [-0.2, -1.8, "cherry"],
      [0.3, -1.5, "gold"],
      [-0.7, -0.25, "white"],
      [0.75, -0.3, "cherry"],
      [0, 0.1, "gold"],
      [-1.2, 1, "cherry"],
      [-0.35, 0.9, "white"],
      [0.5, 1.2, "gold"],
      [1.2, 1.05, "white"],
      [-0.6, 1.5, "gold"],
      [0.1, 1.6, "cherry"],
      [1, 1.55, "cherry"],
    ];
    for (let o of ["cherry", "gold", "white"])
      n.addDots(
        `${COLORS[o][0]} ornaments`,
        r.filter((a) => a[2] === o).map(([a, l]) => [a, l, 0.12]),
        o,
        {
          tip: "std",
        },
      );
  },
};
function buildDesign(n) {
  let t = DESIGNS.find((m) => m.id === n),
    e = new StepBuilder();
  RECIPES[n](e);
  let i = e.cookie,
    s = contours(i.d, 0).map((m) => simplify(m, 0.004));
  s.sort((m, v) => Math.abs(signedArea(v)) - Math.abs(signedArea(m)));
  let r = Math.sign(signedArea(s[0])),
    o = s.filter((m) => Math.sign(signedArea(m)) === r && Math.abs(signedArea(m)) > 0.05),
    a = s.filter((m) => Math.sign(signedArea(m)) !== r && Math.abs(signedArea(m)) > 0.02),
    l = maskOf(i),
    c = new Uint8Array(768 * 768);
  e.steps.forEach((m, v) => {
    let M = m.mask;
    for (let _ = 0; _ < M.length; _++) M[_] && (c[_] = v + 1);
    m.cells = 0;
  });
  for (let m = 0; m < c.length; m++) c[m] && e.steps[c[m] - 1].cells++;
  let h = [],
    d = new Set();
  for (let m of e.steps) d.has(m.color) || (d.add(m.color), h.push(m.color));
  let u = 1 / 0,
    f = 1 / 0,
    p = -1 / 0,
    x = -1 / 0;
  for (let m of o) for (let [v, M] of m) ((u = Math.min(u, v)), (f = Math.min(f, M)), (p = Math.max(p, v)), (x = Math.max(x, M)));
  let g = {
    id: n,
    name: t.name,
    blurb: t.blurb,
    steps: e.steps,
    palette: h,
    cookieMask: l,
    owner: c,
    outers: o,
    holes: a,
    bounds: {
      x0: u,
      y0: f,
      x1: p,
      y1: x,
      cx: (u + p) / 2,
      cy: (f + x) / 2,
      w: p - u,
      h: x - f,
    },
    cookieCells: l.reduce((m, v) => m + v, 0),
  };
  return ((i.d = null), g);
}
function buildEasyDesign() {
  let n = buildSdf([circle(0, 0, 1.85)]),
    t = contours(n.d, 0).map((i) => simplify(i, 0.004)),
    e = maskOf(n);
  return {
    id: "easy",
    name: "Sugar Cookie",
    blurb: "Shake it like a snow globe.",
    steps: [],
    palette: [],
    cookieMask: e,
    owner: new Uint8Array(768 * 768),
    outers: t,
    holes: [],
    bounds: {
      x0: -1.85,
      y0: -1.85,
      x1: 1.85,
      y1: 1.85,
      cx: 0,
      cy: 0,
      w: 3.7,
      h: 3.7,
    },
    cookieCells: e.reduce((i, s) => i + s, 0),
  };
}

export {
  CELL,
  Qp,
  gx,
  gz,
  toCell,
  tm,
  Sdf,
  segDist,
  circle,
  ellipse,
  capsule,
  rbox,
  polySdf,
  strokeSdf,
  buildSdf,
  maskOf,
  catmull,
  resample,
  maskLine,
  maskDot,
  contours,
  signedArea,
  simplify,
  distField,
  COLORS,
  WHEEL,
  hexOf,
  rgbOf,
  TIPS,
  em,
  im,
  range,
  polar,
  rad,
  nm,
  sm,
  inset,
  StepBuilder,
  DESIGNS,
  RECIPES,
  buildDesign,
  buildEasyDesign,
};
