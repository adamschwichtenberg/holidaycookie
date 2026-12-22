import { toCell, CELL, gz, gx } from "./design.js";

let TILE = 32;
let NT = 768 / TILE;
let NTILES = NT * NT;
let WET_MIN = 0.012;
let Hl = 0.0045;
let Tv = 5.5;
let zl = 0.17;
let Gl = 0.085;
let Hn = 0.82;
function Ev(n, t) {
  let { W: e, tileWet: i, bx0: s, bx1: r, by0: o, by1: a } = n;
  if (!i[t]) {
    ((s[t] = 1), (r[t] = 0), (o[t] = 1), (a[t] = 0));
    return;
  }
  let l = (t % NT) * TILE,
    c = ((t / NT) | 0) * TILE,
    h = TILE,
    d = -1,
    u = TILE,
    f = -1;
  for (let p = 0; p < TILE; p++) {
    let x = (c + p) * 768 + l;
    for (let g = 0; g < TILE; g++) e[x + g] > 0 && (g < h && (h = g), g > d && (d = g), p < u && (u = p), p > f && (f = p));
  }
  d < 0 ? ((s[t] = 1), (r[t] = 0), (o[t] = 1), (a[t] = 0)) : ((s[t] = l + h), (r[t] = l + d), (o[t] = c + u), (a[t] = c + f));
}
function Av(n, t, e, i) {
  let { bx0: s, bx1: r, by0: o, by1: a, rx0: l, rx1: c, ry0: h, ry1: d } = n,
    u = e % NT,
    f = (e / NT) | 0,
    p = 1e9,
    x = -1,
    g = 1e9,
    m = -1;
  for (let v = -1; v <= 1; v++)
    for (let M = -1; M <= 1; M++) {
      let _ = u + M,
        w = f + v;
      if (_ < 0 || w < 0 || _ >= NT || w >= NT) continue;
      let b = w * NT + _;
      !t[b] || r[b] < s[b] || (s[b] < p && (p = s[b]), r[b] > x && (x = r[b]), o[b] < g && (g = o[b]), a[b] > m && (m = a[b]));
    }
  return x < 0
    ? !1
    : ((l[e] = Math.max(1, u * TILE, p - i)),
      (c[e] = Math.min(766, u * TILE + TILE - 1, x + i)),
      (h[e] = Math.max(1, f * TILE, g - i)),
      (d[e] = Math.min(766, f * TILE + TILE - 1, m + i)),
      c[e] >= l[e] && d[e] >= h[e]);
}
function Cv(n, t, e) {
  let { base: i, T0: s, Bh: r, reach: o, rx0: a, rx1: l, ry0: c, ry1: h } = n,
    { TB: d, G: u, blk: f } = t,
    p = n.stepMax,
    x = a[e],
    g = l[e],
    m = c[e],
    v = h[e];
  for (let M = Math.max(0, m - 1); M <= Math.min(767, v + 1); M++) {
    let _ = M * 768;
    for (let w = Math.max(0, x - 1); w <= Math.min(767, g + 1); w++) {
      let b = _ + w,
        y = s[b] + r[b];
      ((d[b] = y), (u[b] = i[b] + y));
    }
  }
  for (let M = m; M <= v; M++) {
    let _ = M * 768;
    for (let w = x; w <= g; w++) {
      let b = _ + w,
        y = d[b],
        S = 0;
      (o[b - 1] !== 0 && Math.abs(d[b - 1] - y) <= p && (S |= 1),
        o[b + 1] !== 0 && Math.abs(d[b + 1] - y) <= p && (S |= 2),
        o[b - 768] !== 0 && Math.abs(d[b - 768] - y) <= p && (S |= 4),
        o[b + 768] !== 0 && Math.abs(d[b + 768] - y) <= p && (S |= 8),
        o[b - 768 - 1] !== 0 && Math.abs(d[b - 768 - 1] - y) <= p && (S |= 16),
        o[b - 768 + 1] !== 0 && Math.abs(d[b - 768 + 1] - y) <= p && (S |= 32),
        o[b + 768 - 1] !== 0 && Math.abs(d[b + 768 - 1] - y) <= p && (S |= 64),
        o[b + 768 + 1] !== 0 && Math.abs(d[b + 768 + 1] - y) <= p && (S |= 128),
        (f[b] = S));
    }
  }
}
function Rv(n, t, e) {
  let {
      W: i,
      G: s,
      blk: r,
      src: o,
      fL: a,
      fR: l,
      fU: c,
      fD: h,
      fUL: d,
      fUR: u,
      fDL: f,
      fDR: p,
      rx0: x,
      rx1: g,
      ry0: m,
      ry1: v,
      tileFlux: M,
      YA: _,
      YD: w,
    } = n,
    b = x[t],
    y = g[t],
    S = m[t],
    E = v[t],
    C = 0;
  for (let I = S; I <= E; I++) {
    let L = I * 768;
    for (let F = b; F <= y; F++) {
      let R = L + F,
        k = i[R];
      if (k <= 0) continue;
      let V = s[R] + k,
        D = V - _,
        B = V - w,
        O = r[R],
        W = i[R - 1],
        K = i[R + 1],
        rt = i[R - 768],
        lt = i[R + 768],
        $ = i[R - 768 - 1],
        nt = i[R - 768 + 1],
        ut = i[R + 768 - 1],
        It = i[R + 768 + 1],
        st = 0,
        pt = 0,
        Et = 0,
        Pt = 0,
        Ht = 0,
        Wt = 0,
        J = 0,
        at = 0;
      (O & 1 && ((st = a[R] * Hn + zl * (D - (s[R - 1] + W))), st < 0 && (st = 0)),
        O & 2 && ((pt = l[R] * Hn + zl * (D - (s[R + 1] + K))), pt < 0 && (pt = 0)),
        O & 4 && ((Et = c[R] * Hn + zl * (D - (s[R - 768] + rt))), Et < 0 && (Et = 0)),
        O & 8 && ((Pt = h[R] * Hn + zl * (D - (s[R + 768] + lt))), Pt < 0 && (Pt = 0)),
        O & 16 && ((Ht = d[R] * Hn + Gl * (B - (s[R - 768 - 1] + $))), Ht < 0 && (Ht = 0)),
        O & 32 && ((Wt = u[R] * Hn + Gl * (B - (s[R - 768 + 1] + nt))), Wt < 0 && (Wt = 0)),
        O & 64 && ((J = f[R] * Hn + Gl * (B - (s[R + 768 - 1] + ut))), J < 0 && (J = 0)),
        O & 128 && ((at = p[R] * Hn + Gl * (B - (s[R + 768 + 1] + It))), at < 0 && (at = 0)),
        k < WET_MIN &&
          (W <= 5e-4 && (st = 0),
          K <= 5e-4 && (pt = 0),
          rt <= 5e-4 && (Et = 0),
          lt <= 5e-4 && (Pt = 0),
          $ <= 5e-4 && (Ht = 0),
          nt <= 5e-4 && (Wt = 0),
          ut <= 5e-4 && (J = 0),
          It <= 5e-4 && (at = 0)));
      let dt = st + pt + Et + Pt + Ht + Wt + J + at;
      if (dt < 6e-6) ((st = pt = Et = Pt = Ht = Wt = J = at = 0), (dt = 0));
      else if (dt > k) {
        let Tt = k / dt;
        ((st *= Tt), (pt *= Tt), (Et *= Tt), (Pt *= Tt), (Ht *= Tt), (Wt *= Tt), (J *= Tt), (at *= Tt), (dt = k));
      }
      ((a[R] = st),
        (l[R] = pt),
        (c[R] = Et),
        (h[R] = Pt),
        (d[R] = Ht),
        (u[R] = Wt),
        (f[R] = J),
        (p[R] = at),
        dt > 0 && ((o[e++] = R), (C += dt)));
    }
  }
  return ((M[t] += C), C > 0 && (n.cur[t] = 1), e);
}
function Iv(n, t) {
  if (n[t] > 0) return !0;
  let e = t % NT,
    i = (t / NT) | 0;
  for (let s = -1; s <= 1; s++) {
    let r = i + s;
    if (!(r < 0 || r >= NT))
      for (let o = -1; o <= 1; o++) {
        let a = e + o;
        if (!(a < 0 || a >= NT) && n[r * NT + a] > 0) return !0;
      }
  }
  return !1;
}
function Pv(n, t) {
  let {
      W: e,
      src: i,
      fL: s,
      fR: r,
      fU: o,
      fD: a,
      fUL: l,
      fUR: c,
      fDL: h,
      fDR: d,
      Cw: u,
      Ow: f,
      inSum: p,
      bestM: x,
      bestC: g,
      bestO: m,
      tflag: v,
      touched: M,
    } = n,
    _ = 0;
  for (let w = 0; w < t; w++) {
    let b = i[w],
      y = s[b],
      S = r[b],
      E = o[b],
      C = a[b],
      I = l[b],
      L = c[b],
      F = h[b],
      R = d[b];
    e[b] -= y + S + E + C + I + L + F + R;
    let k = u[b],
      V = f[b],
      D,
      B;
    ((B = y) > 0 &&
      ((D = b - 1),
      (e[D] += B),
      (p[D] += B),
      B > x[D] && ((x[D] = B), (g[D] = k), (m[D] = V)),
      v[D] || ((v[D] = 1), (M[_++] = D))),
      (B = S) > 0 &&
        ((D = b + 1),
        (e[D] += B),
        (p[D] += B),
        B > x[D] && ((x[D] = B), (g[D] = k), (m[D] = V)),
        v[D] || ((v[D] = 1), (M[_++] = D))),
      (B = E) > 0 &&
        ((D = b - 768),
        (e[D] += B),
        (p[D] += B),
        B > x[D] && ((x[D] = B), (g[D] = k), (m[D] = V)),
        v[D] || ((v[D] = 1), (M[_++] = D))),
      (B = C) > 0 &&
        ((D = b + 768),
        (e[D] += B),
        (p[D] += B),
        B > x[D] && ((x[D] = B), (g[D] = k), (m[D] = V)),
        v[D] || ((v[D] = 1), (M[_++] = D))),
      (B = I) > 0 &&
        ((D = b - 768 - 1),
        (e[D] += B),
        (p[D] += B),
        B > x[D] && ((x[D] = B), (g[D] = k), (m[D] = V)),
        v[D] || ((v[D] = 1), (M[_++] = D))),
      (B = L) > 0 &&
        ((D = b - 768 + 1),
        (e[D] += B),
        (p[D] += B),
        B > x[D] && ((x[D] = B), (g[D] = k), (m[D] = V)),
        v[D] || ((v[D] = 1), (M[_++] = D))),
      (B = F) > 0 &&
        ((D = b + 768 - 1),
        (e[D] += B),
        (p[D] += B),
        B > x[D] && ((x[D] = B), (g[D] = k), (m[D] = V)),
        v[D] || ((v[D] = 1), (M[_++] = D))),
      (B = R) > 0 &&
        ((D = b + 768 + 1),
        (e[D] += B),
        (p[D] += B),
        B > x[D] && ((x[D] = B), (g[D] = k), (m[D] = V)),
        v[D] || ((v[D] = 1), (M[_++] = D))));
  }
  return _;
}
function Lv(n, t) {
  let {
    W: e,
    Cw: i,
    Ow: s,
    inSum: r,
    bestM: o,
    bestC: a,
    bestO: l,
    tflag: c,
    touched: h,
    tileWet: d,
    tileAge: u,
    act: f,
    dirtyT: p,
    recv: x,
    calm: g,
    cur: m,
  } = n;
  for (let v = 0; v < t; v++) {
    let M = h[v];
    c[M] = 0;
    let _ = r[M],
      w = e[M],
      b = w - _;
    ((_ > 1e-5 || b <= 1e-6) && o[M] > (b > 0 ? b : 0) && ((i[M] = a[M]), (s[M] = l[M])), (r[M] = 0), (o[M] = 0));
    let y = (M / 768) | 0,
      S = (y >> 5) * NT + ((M - y * 768) >> 5);
    ((p[S] = 1), (x[S] = 1), (m[S] = 1), (g[S] = 0), w > 0 && !d[S] && ((d[S] = 1), (u[S] = 0), f[S] < 0.5 && (f[S] = 0.5)));
  }
}
function Dv(n, t) {
  let { W: e, src: i, fL: s, fR: r, fU: o, fD: a, fUL: l, fUR: c, fDL: h, fDR: d } = n;
  for (let u = 0; u < t; u++) {
    let f = i[u];
    e[f] <= 0 && ((e[f] = 0), (s[f] = r[f] = o[f] = a[f] = l[f] = c[f] = h[f] = d[f] = 0));
  }
}
function Nv(n, t, e, i) {
  let { tileAct: s, tileFlux: r, tileWet: o, tileAge: a } = n,
    l = 0;
  for (let c = 0; c < t.length; c++) {
    let h = t[c],
      d = h % NT,
      u = (h / NT) | 0,
      f = d * TILE,
      p = u * TILE;
    ((s[h] > 0 || r[h] > 0) && n.touch(f, p, f + TILE - 1, p + TILE - 1),
      r[h] > 0 && n.markTileDirty(h),
      (l += r[h]),
      (a[h] += i),
      r[h] > 0.02 * e && a[h] < n.actTime + 1
        ? (s[h] < 0.5 && (s[h] = 0.5), (o[h] = 1))
        : s[h] > 0 && (s[h] = Math.max(0, s[h] - i)));
  }
  return l;
}
function Fv(n, t) {
  let { W: e, tileWet: i } = n,
    s = 0;
  for (let r = 0; r < t.length; r++) {
    let o = t[r];
    if (!i[o]) continue;
    let a = (o % NT) * TILE,
      l = ((o / NT) | 0) * TILE;
    for (let c = l; c < l + TILE; c++) for (let h = a; h < a + TILE; h++) e[c * 768 + h] > s && (s = e[c * 768 + h]);
  }
  return s;
}
function ep(n, t, e, i) {
  let s = typeof performance < "u" ? performance.now() : 0,
    r = n.procMark,
    o = Math.max(2, Math.min(4, Math.round(Math.min(t, 1 / 45) * 240 * n.stepScale)));
  for (let M = 0; M < e.length; M++) Ev(n, e[M]);
  let a = i.live;
  a.length = 0;
  for (let M = 0; M < e.length; M++) Av(n, r, e[M], o) && a.push(e[M]);
  (n.tileFlux.fill(0), i.recv.fill(0));
  let l = i.prepFrame,
    c = ++i.frameNo,
    h = {
      W: n.W,
      G: i.G,
      blk: i.blk,
      src: i.src,
      fL: n.fL,
      fR: n.fR,
      fU: n.fU,
      fD: n.fD,
      fUL: n.fUL,
      fUR: n.fUR,
      fDL: n.fDL,
      fDR: n.fDR,
      Cw: n.Cw,
      Ow: n.Ow,
      inSum: i.inSum,
      bestM: i.bestM,
      bestC: i.bestC,
      bestO: i.bestO,
      tflag: i.tflag,
      touched: i.touched,
      rx0: n.rx0,
      rx1: n.rx1,
      ry0: n.ry0,
      ry1: n.ry1,
      tileFlux: n.tileFlux,
      cur: null,
      recv: i.recv,
      tileWet: n.tileWet,
      tileAge: n.tileAge,
      act: n.tileAct,
      dirtyT: n.dirtyTiles,
      YA: n.yield,
      YD: n.yield * 1.4142,
      calm: n.calm,
    },
    d = n.solveBudgetMs ?? Tv,
    u = n.calm,
    f = n.noSkip === !0,
    p = i.stirA,
    x = i.stirB;
  p.fill(0);
  let g = 0;
  for (let M = 0; M < o && !(M >= 1 && s && performance.now() - s > d); M++) {
    (g++, x.fill(0), (h.cur = x));
    let _ = 0;
    for (let b = 0; b < a.length; b++) {
      let y = a[b];
      (!f && (M === 0 ? u[y] === 1 : !Iv(p, y))) || (l[y] !== c && (Cv(n, i, y), (l[y] = c)), (_ = Rv(h, y, _)));
    }
    if (_) {
      let b = Pv(h, _);
      (Lv(h, b), Dv(h, _));
    }
    let w = p;
    ((p = x), (x = w));
  }
  let m = Nv(n, e, g, t),
    v = i.near;
  v.fill(0);
  for (let M = 0; M < NTILES; M++) {
    if (n.tileFlux[M] === 0 && i.recv[M] === 0) continue;
    let _ = M % NT,
      w = (M / NT) | 0;
    for (let b = -1; b <= 1; b++)
      for (let y = -1; y <= 1; y++) _ + y >= 0 && _ + y < NT && w + b >= 0 && w + b < NT && (v[(w + b) * NT + _ + y] = 1);
  }
  for (let M = 0; M < NTILES; M++) v[M] && (u[M] = 0);
  for (let M = 0; M < a.length; M++) v[a[M]] || (u[a[M]] = 1);
  ((n.maxW = Fv(n, e)), (n.lastFlux = m / Math.max(1, g)), (n.lastSteps = g));
}
let Co = 0.002;
let Vl = 0.006;
let Ro = 6;
let ip = 0.92;
let Uv = 40;
let Ov = 8;
let kv = 14;
let Bv = 3;
let Wl = null;
function sp() {
  if (Wl) return Wl;
  let n = 768 * 768;
  return (
    (Wl = {
      TB: new Float32Array(n),
      G: new Float32Array(n),
      blk: new Uint8Array(n),
      src: new Int32Array(n),
      inSum: new Float32Array(n),
      bestM: new Float32Array(n),
      bestC: new Uint32Array(n),
      bestO: new Uint16Array(n),
      tflag: new Uint8Array(n),
      touched: new Int32Array(n),
      stamp: new Uint32Array(n),
      dist: new Uint8Array(n),
      q: new Int32Array(n),
      q2: new Int32Array(n),
      id: 0,
      tileSeen: new Uint32Array(NTILES),
      stirA: new Uint8Array(NTILES),
      stirB: new Uint8Array(NTILES),
      near: new Uint8Array(NTILES),
      recv: new Uint8Array(NTILES),
      prepFrame: new Uint32Array(NTILES),
      frameNo: 0,
      tilePool: new Uint32Array(NTILES),
      tileHold: new Uint32Array(NTILES),
      hot: new Int16Array(NTILES),
      procs: [],
      live: [],
    }),
    Wl
  );
}
function rp(n, t) {
  let e = sp();
  n.settledEvent = !1;
  let i = n.tileAct,
    s = n.procMark;
  s.fill(0);
  let r = e.procs;
  r.length = 0;
  let o = Math.max(8, Math.round(kv * n.stepScale)),
    a = e.hot,
    l = 0;
  for (let d = 0; d < NTILES; d++) i[d] > 0 && (a[l++] = d);
  l > o && a.subarray(0, l).sort((d, u) => i[u] - i[d] || n.tileAge[d] - n.tileAge[u] || d - u);
  for (let d = 0; d < l; d++) {
    let u = a[d];
    if (d >= o) {
      ((i[u] = Math.max(0, i[u] - t)), (n.tileAge[u] += t));
      continue;
    }
    let f = u % NT,
      p = (u / NT) | 0;
    ((s[u] = 1), f > 0 && (s[u - 1] = 1), f < NT - 1 && (s[u + 1] = 1), p > 0 && (s[u - NT] = 1), p < NT - 1 && (s[u + NT] = 1));
  }
  for (let d = 0; d < NTILES; d++) s[d] && r.push(d);
  let c = n.profile;
  if (c) {
    ((c.hot = l), (c.proc = r.length), (c.wet = 0));
    for (let d = 0; d < NTILES; d++) n.tileWet[d] && c.wet++;
  }
  if (!r.length) ((n.lastFlux = 0), (n.maxW = 0));
  else {
    let d = c ? performance.now() : 0;
    (ep(n, t, r, e), c && (c.solve = performance.now() - d));
  }
  let h = c ? performance.now() : 0;
  (iu(n, t, !1), c && (c.pool = performance.now() - h));
}
function iu(n, t, e) {
  let i = sp();
  if (((n.clock += t), (n.poolT += t), np(n, e ? 1e9 : Ov), !e && n.poolT < 0.3)) return;
  n.poolT = 0;
  let { tileWet: s, tileAct: r, tileQ: o, W: a, Cw: l, T0: c, Bh: h } = n,
    d = 0,
    u = 0;
  for (let F = 0; F < NTILES; F++) s[F] && !o[F] && (d++, r[F] <= 0 && u++);
  if (!d || (!u && !e)) return;
  let { TB: f, stamp: p, q: x, tileSeen: g, tilePool: m, tileHold: v } = i,
    M = ++i.id,
    _ = !1,
    w = () => {
      _ = !0;
      for (let F = 0; F < NTILES; F++) {
        if (!s[F] || o[F]) continue;
        let R = (F % NT) * TILE,
          k = ((F / NT) | 0) * TILE;
        for (let V = k; V < k + TILE; V++)
          for (let D = R; D < R + TILE; D++) {
            let B = V * 768 + D;
            f[B] = c[B] + h[B];
          }
      }
    },
    b = (F) => (((F / 768) | 0) >> 5) * NT + ((F % 768) >> 5),
    y = n.poolHold ?? Bv,
    S = !e && !n.poolRef,
    E = -1,
    C = !1,
    I = !1,
    L = [];
  for (let F = 0; F < NTILES; F++) {
    if (!s[F] || o[F]) continue;
    let R = (F % NT) * TILE,
      k = ((F / NT) | 0) * TILE;
    for (let V = k; V < k + TILE; V++)
      for (let D = R; D < R + TILE; D++) {
        let B = V * 768 + D;
        if (a[B] <= Co || p[B] > M) continue;
        let O = l[B];
        if (S && (O !== E && ((E = O), (C = n.clock - (n.lastDep.get(O) ?? -1e9) < y)), C)) {
          ((m[F] = M), (v[F] = M));
          continue;
        }
        _ || w();
        let W = ++i.id,
          K = 0,
          rt = 0;
        ((x[rt++] = B), (p[B] = W));
        let lt = !1,
          $ = [];
        for (; K < rt; ) {
          let nt = x[K++],
            ut = nt % 768,
            It = (nt / 768) | 0,
            st = (It >> 5) * NT + (ut >> 5);
          g[st] !== W && ((g[st] = W), $.push(st), r[st] > 0 && (lt = !0));
          let pt = f[nt],
            Et;
          (ut > 0 &&
            p[(Et = nt - 1)] <= M &&
            a[Et] > Co &&
            l[Et] === O &&
            Math.abs(f[Et] - pt) <= Vl &&
            !o[b(Et)] &&
            ((p[Et] = W), (x[rt++] = Et)),
            ut < 767 &&
              p[(Et = nt + 1)] <= M &&
              a[Et] > Co &&
              l[Et] === O &&
              Math.abs(f[Et] - pt) <= Vl &&
              !o[b(Et)] &&
              ((p[Et] = W), (x[rt++] = Et)),
            It > 0 &&
              p[(Et = nt - 768)] <= M &&
              a[Et] > Co &&
              l[Et] === O &&
              Math.abs(f[Et] - pt) <= Vl &&
              !o[b(Et)] &&
              ((p[Et] = W), (x[rt++] = Et)),
            It < 767 &&
              p[(Et = nt + 768)] <= M &&
              a[Et] > Co &&
              l[Et] === O &&
              Math.abs(f[Et] - pt) <= Vl &&
              !o[b(Et)] &&
              ((p[Et] = W), (x[rt++] = Et)));
        }
        for (let nt of $) m[nt] = M;
        if (!e && (lt || n.clock - (n.lastDep.get(O) ?? -1e9) < y)) {
          for (let nt of $) v[nt] = M;
          continue;
        }
        ((I = !0), rt >= Uv && Gv(n, i, W, rt));
        for (let nt of $) L.push(nt);
      }
  }
  for (let F of L) !o[F] && v[F] !== M && ((o[F] = 1), n.settleQ.push(F));
  for (let F = 0; F < NTILES; F++) !s[F] || o[F] || m[F] === M || r[F] > 0 || (!e && !zv(n, F)) || (n.settleTile(F), (I = !0));
  (!I && !e && (n.poolT = -0.5), e && np(n, 1e9));
}
function zv(n, t) {
  let e = t % NT,
    i = (t / NT) | 0;
  for (let s = -1; s <= 1; s++)
    for (let r = -1; r <= 1; r++) {
      let o = e + r,
        a = i + s;
      if (!(o < 0 || a < 0 || o >= NT || a >= NT) && n.tileAct[a * NT + o] > 0) return !1;
    }
  return !0;
}
function np(n, t) {
  let e = n.settleQ,
    i = 0;
  for (; e.length && i < t; ) {
    let s = e.shift();
    n.tileQ[s] && ((n.tileQ[s] = 0), !(n.tileAct[s] > 0 || !n.tileWet[s]) && (n.settleTile(s), i++));
  }
}
function Gv(n, t, e, i) {
  let { W: s, T0: r, Bh: o } = n,
    { stamp: a, dist: l, q: c, q2: h } = t,
    d = 768,
    u = 0,
    f = 768,
    p = 0,
    x = 0;
  for (let _ = 0; _ < i; _++) {
    let w = c[_];
    l[w] = 255;
    let b = w % 768,
      y = (w / 768) | 0;
    (b < d && (d = b), b > u && (u = b), y < f && (f = y), y > p && (p = y));
  }
  for (let _ = 0; _ < i; _++) {
    let w = c[_],
      b = w % 768;
    (b === 0 || b === 767 || a[w - 1] !== e || a[w + 1] !== e || a[w - 768] !== e || a[w + 768] !== e) &&
      ((l[w] = 0), (h[x++] = w));
  }
  let g = 0;
  for (; g < x; ) {
    let _ = h[g++],
      w = l[_] + 1;
    if (w >= Ro) continue;
    let b;
    (a[(b = _ - 1)] === e && l[b] === 255 && ((l[b] = w), (h[x++] = b)),
      a[(b = _ + 1)] === e && l[b] === 255 && ((l[b] = w), (h[x++] = b)),
      a[(b = _ - 768)] === e && l[b] === 255 && ((l[b] = w), (h[x++] = b)),
      a[(b = _ + 768)] === e && l[b] === 255 && ((l[b] = w), (h[x++] = b)));
  }
  let m = 0,
    v = 0;
  for (let _ = 0; _ < i; _++) {
    let w = c[_],
      b = l[w],
      y = b >= Ro ? 1 : b / Ro,
      S = ip * (y * y * (3 - 2 * y));
    ((m += S), (v += S * s[w]));
  }
  if (m <= 1e-6) return;
  let M = v / m;
  n.touch(d - 1, f - 1, u + 1, p + 1);
  for (let _ = 0; _ < i; _++) {
    let w = c[_],
      b = l[w],
      y = b >= Ro ? 1 : b / Ro,
      S = ip * (y * y * (3 - 2 * y));
    s[w] += S * (M - s[w]);
  }
  n.markDirty(d, f, u, p);
}
let op = 0.24;
let pack = (n, t, e) => (255 << 24) | (e << 16) | (t << 8) | n;
let unR = (n) => n & 255;
let unG = (n) => (n >> 8) & 255;
let unB = (n) => (n >> 16) & 255;
let IcingSim = class {
  constructor() {
    let t = 768 * 768;
    ((this.base = new Float32Array(t)),
      (this.T0 = new Float32Array(t)),
      (this.Fh = new Float32Array(t)),
      (this.Fc = new Uint32Array(t)),
      (this.Fwet = new Uint8Array(t)),
      (this.Bh = new Float32Array(t)),
      (this.W = new Float32Array(t)),
      (this.C0 = new Uint32Array(t)),
      (this.Cb = new Uint32Array(t)),
      (this.Cw = new Uint32Array(t)),
      (this.sid = new Uint16Array(t)),
      (this.strokeColors = new Map()),
      (this.Ow = new Uint16Array(t)),
      (this.fL = new Float32Array(t)),
      (this.fR = new Float32Array(t)),
      (this.fU = new Float32Array(t)),
      (this.fD = new Float32Array(t)),
      (this.fUL = new Float32Array(t)),
      (this.fUR = new Float32Array(t)),
      (this.fDL = new Float32Array(t)),
      (this.fDR = new Float32Array(t)),
      (this.inside = new Uint8Array(t)),
      (this.tileAct = new Float32Array(NTILES)),
      (this.tileAge = new Float32Array(NTILES)),
      (this.tileWet = new Uint8Array(NTILES)),
      (this.tileQ = new Uint8Array(NTILES)),
      (this.settleQ = []),
      (this.poolT = 0),
      (this.clock = 0),
      (this.lastDep = new Map()),
      (this.tileFlux = new Float32Array(NTILES)),
      (this.procMark = new Uint8Array(NTILES)),
      (this.bx0 = new Int16Array(NTILES)),
      (this.bx1 = new Int16Array(NTILES)),
      (this.by0 = new Int16Array(NTILES)),
      (this.by1 = new Int16Array(NTILES)),
      (this.rx0 = new Int16Array(NTILES)),
      (this.rx1 = new Int16Array(NTILES)),
      (this.ry0 = new Int16Array(NTILES)),
      (this.ry1 = new Int16Array(NTILES)),
      (this.bx0 = new Int16Array(NTILES)),
      (this.bx1 = new Int16Array(NTILES)),
      (this.by0 = new Int16Array(NTILES)),
      (this.by1 = new Int16Array(NTILES)),
      (this.rx0 = new Int16Array(NTILES)),
      (this.rx1 = new Int16Array(NTILES)),
      (this.ry0 = new Int16Array(NTILES)),
      (this.ry1 = new Int16Array(NTILES)),
      (this.dirty = null),
      (this.rev = 0),
      (this.dirtyTiles = new Uint8Array(NTILES)),
      (this.calm = new Uint8Array(NTILES)),
      (this.time = 0),
      (this.lastFlux = 0),
      (this.maxW = 0),
      (this.undoStack = []),
      (this.action = null),
      (this.strokeSeq = 0),
      (this.offVol = 0),
      (this.settledEvent = !1),
      (this.hcap = 0.1),
      (this.reach = new Uint8Array(t)),
      (this.actTime = 1.2),
      (this.yield = 5e-4),
      (this.relaxIters = 24),
      (this.relaxK = 0.5),
      (this.stepMax = 0.006),
      (this.stepScale = 1),
      (this.flowMsAvg = 0));
  }
  reset(t) {
    this.inside = t;
    for (let e = 0; e < 768 * 768; e++) this.base[e] = t[e] ? 0 : -op;
    for (let e of [this.T0, this.Fh, this.Bh, this.W, this.fL, this.fR, this.fU, this.fD, this.fUL, this.fUR, this.fDL, this.fDR])
      e.fill(0);
    for (let e of [this.C0, this.Fc, this.Cb, this.Cw]) e.fill(0);
    (this.Fwet.fill(0),
      this.sid.fill(0),
      this.strokeColors.clear(),
      this.Ow.fill(0),
      this.reach.fill(0),
      this.tileAct.fill(0),
      this.tileWet.fill(0),
      this.tileQ.fill(0),
      (this.settleQ.length = 0),
      (this.poolT = 0),
      this.lastDep.clear(),
      (this.undoStack.length = 0),
      (this.action = null),
      (this.offVol = 0),
      (this.strokeSeq = 0),
      this.markDirty(0, 0, 767, 767));
  }
  markDirty(t, e, i, s) {
    this.rev++;
    let r = this.dirty;
    r
      ? (t < r.i0 && (r.i0 = t), e < r.j0 && (r.j0 = e), i > r.i1 && (r.i1 = i), s > r.j1 && (r.j1 = s))
      : (this.dirty = {
          i0: t,
          j0: e,
          i1: i,
          j1: s,
        });
    let o = this.dirtyTiles,
      a = Math.max(0, t >> 5),
      l = Math.min(NT - 1, i >> 5),
      c = Math.max(0, e >> 5),
      h = Math.min(NT - 1, s >> 5);
    for (let u = c; u <= h; u++) for (let f = a; f <= l; f++) o[u * NT + f] = 1;
    let d = this.calm;
    for (let u = Math.max(0, c - 1); u <= Math.min(NT - 1, h + 1); u++)
      for (let f = Math.max(0, a - 1); f <= Math.min(NT - 1, l + 1); f++) d[u * NT + f] = 0;
  }
  markTileDirty(t) {
    (this.rev++,
      (this.dirtyTiles[t] = 1),
      this.dirty ||
        (this.dirty = {
          i0: 0,
          j0: 0,
          i1: 767,
          j1: 767,
        }));
  }
  beginAction() {
    this.action = {
      tiles: new Map(),
      offVol: this.offVol,
    };
  }
  touch(t, e, i, s) {
    let r = this.action;
    if (!r) return;
    let o = Math.max(0, t >> 5),
      a = Math.min(NT - 1, i >> 5),
      l = Math.max(0, e >> 5),
      c = Math.min(NT - 1, s >> 5);
    for (let h = l; h <= c; h++)
      for (let d = o; d <= a; d++) {
        let u = h * NT + d;
        if (r.tiles.has(u)) continue;
        let f = TILE * TILE,
          p = {
            T0: new Float32Array(f),
            Fh: new Float32Array(f),
            Fwet: new Uint8Array(f),
            Bh: new Float32Array(f),
            W: new Float32Array(f),
            C0: new Uint32Array(f),
            Fc: new Uint32Array(f),
            Cb: new Uint32Array(f),
            Cw: new Uint32Array(f),
            Ow: new Uint16Array(f),
            sid: new Uint16Array(f),
          };
        for (let x = 0; x < TILE; x++) {
          let g = (h * TILE + x) * 768 + d * TILE,
            m = x * TILE;
          (p.T0.set(this.T0.subarray(g, g + TILE), m),
            p.Fh.set(this.Fh.subarray(g, g + TILE), m),
            p.Fwet.set(this.Fwet.subarray(g, g + TILE), m),
            p.Bh.set(this.Bh.subarray(g, g + TILE), m),
            p.W.set(this.W.subarray(g, g + TILE), m),
            p.C0.set(this.C0.subarray(g, g + TILE), m),
            p.Fc.set(this.Fc.subarray(g, g + TILE), m),
            p.Cb.set(this.Cb.subarray(g, g + TILE), m),
            p.Cw.set(this.Cw.subarray(g, g + TILE), m),
            p.Ow.set(this.Ow.subarray(g, g + TILE), m),
            p.sid.set(this.sid.subarray(g, g + TILE), m));
        }
        r.tiles.set(u, p);
      }
  }
  endAction() {
    let t = this.action;
    ((this.action = null), t && t.tiles.size && (this.undoStack.push(t), this.undoStack.length > 40 && this.undoStack.shift()));
  }
  canUndo() {
    return this.undoStack.length > 0 || (this.action && this.action.tiles.size > 0);
  }
  undo() {
    this.action && this.action.tiles.size ? this.endAction() : (this.action = null);
    let t = this.undoStack.pop();
    if (!t) return !1;
    for (let [e, i] of t.tiles) {
      let s = e % NT,
        r = (e / NT) | 0,
        o = 0;
      for (let a = 0; a < TILE; a++) {
        let l = (r * TILE + a) * 768 + s * TILE,
          c = a * TILE;
        (this.T0.set(i.T0.subarray(c, c + TILE), l),
          this.Fh.set(i.Fh.subarray(c, c + TILE), l),
          this.Fwet.set(i.Fwet.subarray(c, c + TILE), l),
          this.Bh.set(i.Bh.subarray(c, c + TILE), l),
          this.W.set(i.W.subarray(c, c + TILE), l),
          this.C0.set(i.C0.subarray(c, c + TILE), l),
          this.Fc.set(i.Fc.subarray(c, c + TILE), l),
          this.Cb.set(i.Cb.subarray(c, c + TILE), l),
          this.Cw.set(i.Cw.subarray(c, c + TILE), l),
          this.Ow.set(i.Ow.subarray(c, c + TILE), l),
          this.sid.set(i.sid.subarray(c, c + TILE), l));
        for (let h of [this.fL, this.fR, this.fU, this.fD, this.fUL, this.fUR, this.fDL, this.fDR, this.reach])
          h.fill(0, l, l + TILE);
        for (let h = c; h < c + TILE; h++) i.W[h] > 0 && (o = 1);
      }
      ((this.tileWet[e] = o),
        (this.tileQ[e] = 0),
        (this.tileAct[e] = o ? 0.5 : 0),
        this.markDirty(s * TILE, r * TILE, s * TILE + TILE - 1, r * TILE + TILE - 1));
    }
    return ((this.offVol = t.offVol), !0);
  }
  idxAt(t, e) {
    let i = Math.floor(toCell(t)),
      s = Math.floor(toCell(e));
    return i < 0 || s < 0 || i >= 768 || s >= 768 ? -1 : s * 768 + i;
  }
  surfaceAt(t, e) {
    let i = this.idxAt(t, e);
    return i < 0 ? -op : this.base[i] + this.T0[i] + this.Bh[i] + this.W[i];
  }
  heightAt(t, e) {
    let i = this.idxAt(t, e);
    return i < 0 ? 0 : this.T0[i] + this.Bh[i] + this.W[i];
  }
  stampBead(t, e, i, s, r, o, a) {
    let l = toCell(t),
      c = toCell(e),
      h = s / CELL,
      d = Math.max(3, Math.floor(l - h - 1)),
      u = Math.min(764, Math.ceil(l + h + 1)),
      f = Math.max(3, Math.floor(c - h - 1)),
      p = Math.min(764, Math.ceil(c + h + 1));
    this.touch(d - 12, f - 12, u + 12, p + 12);
    let x = (i * (r + 1)) / (Math.PI * s * s),
      g = s * s,
      m = 0;
    a && i > 0 && this.strokeColors.set(a, o >>> 0);
    for (let v = f; v <= p; v++) {
      let M = gz(v) - e;
      for (let _ = d; _ <= u; _++) {
        let w = gx(_) - t,
          b = w * w + M * M;
        if (b >= g) continue;
        let y = v * 768 + _,
          S = x * (r === 1 ? 1 - b / g : Math.pow(1 - b / g, r)),
          E = this.Bh[y] + S;
        // stiff icing slumps instead of stacking
        (S > 0 && E > 0.15 && E > this.Bh[y] && (E = Math.max(this.Bh[y], 0.15) + (E - Math.max(this.Bh[y], 0.15)) * 0.12),
          E < 0 && (E = 0),
          (this.Bh[y] = E),
          S > 0.0012 && ((this.Cb[y] = o), (this.sid[y] = a), this.W[y] > 5e-4 && ((this.Cw[y] = o), (this.Ow[y] = a))),
          this.inside[y] || (m += S));
      }
    }
    ((this.offVol += m * CELL * CELL), this.markDirty(d, f, u, p));
  }
  addGrain(t, e, i, s = 0.01, r = 0) {
    if (r <= CELL * 0.7) {
      let x = this.idxAt(t, e);
      if (x < 0) return !1;
      let g = x % 768,
        m = (x / 768) | 0;
      return (
        this.touch(g, m, g, m),
        (this.Bh[x] = Math.min(0.04, this.Bh[x] + s)),
        (this.Cb[x] = i),
        this.markDirty(g, m, g, m),
        this.inside[x] || (this.offVol += 2e-5),
        !0
      );
    }
    let o = toCell(t),
      a = toCell(e),
      l = r / CELL,
      c = Math.max(3, Math.floor(o - l - 1)),
      h = Math.min(764, Math.ceil(o + l + 1)),
      d = Math.max(3, Math.floor(a - l - 1)),
      u = Math.min(764, Math.ceil(a + l + 1));
    if (h < c || u < d) return !1;
    this.touch(c, d, h, u);
    let f = r * r,
      p = 0;
    for (let x = d; x <= u; x++) {
      let g = gz(x) - e;
      for (let m = c; m <= h; m++) {
        let v = gx(m) - t,
          M = v * v + g * g;
        if (M >= f) continue;
        let _ = x * 768 + m,
          w = s * Math.pow(1 - M / f, 0.45),
          b = Math.min(0.06, this.Bh[_] + w);
        ((this.Bh[_] = b), w > 0.004 && (this.Cb[_] = i), this.inside[_] || (p += w));
      }
    }
    return ((this.offVol += p * CELL * CELL), this.markDirty(c, d, h, u), !0);
  }
  markTiles(t, e, i, s, r) {
    for (let o = Math.max(0, (e >> 5) - 0); o <= Math.min(NT - 1, s >> 5); o++)
      for (let a = Math.max(0, (t >> 5) - 0); a <= Math.min(NT - 1, i >> 5); a++) {
        let l = o * NT + a;
        ((this.tileWet[l] = 1), (this.tileAge[l] = 0), (this.tileQ[l] = 0), this.tileAct[l] < r && (this.tileAct[l] = r));
      }
  }
  depositFlood(t, e, i, s, r, o, a = 1.3, l = 0) {
    let c = toCell(t),
      h = toCell(e),
      d = s * a,
      u = d / CELL,
      f = Math.max(3, Math.floor(c - u - 1)),
      p = Math.min(764, Math.ceil(c + u + 1)),
      x = Math.max(3, Math.floor(h - u - 1)),
      g = Math.min(764, Math.ceil(h + u + 1));
    this.touch(f - 2, x - 2, p + 2, g + 2);
    let m = (i * (r + 1)) / (Math.PI * s * s),
      v = s * s,
      M = d * d,
      _ = i > 0,
      w = o >>> 0;
    _ && this.lastDep.set(o >>> 0, this.clock);
    let b = 0;
    for (let y = x; y <= g; y++) {
      let S = gz(y) - e;
      for (let E = f; E <= p; E++) {
        let C = gx(E) - t,
          I = C * C + S * S;
        if (I >= M) continue;
        let L = y * 768 + E;
        if ((_ && (this.reach[L] = 1), I >= v)) continue;
        let F = m * Math.pow(1 - I / v, r),
          R = _ && F > 0.0025 && this.Fh[L] > 0 && this.Fc[L] === w && (this.W[L] <= Hl || this.Cw[L] === w);
        if (R && !this.Fwet[L]) {
          let V = this.Fh[L];
          ((this.T0[L] = Math.max(0, this.T0[L] - V)), (this.W[L] += V), (this.Fwet[L] = 1));
        }
        _ &&
          (F > 0.0025 || this.W[L] <= 1e-6) &&
          ((this.Cw[L] = o), (this.Ow[L] = l), this.Bh[L] > 0.002 && (this.Cb[L] = o), this.T0[L] > 0.002 && (this.C0[L] = o));
        let k = this.W[L] + F;
        (R && (k = Math.min(k, this.Fh[L])), (this.W[L] = k > 0 ? k : 0), this.inside[L] || (b += F));
      }
    }
    ((this.offVol += b * CELL * CELL), this.markTiles(f - 2, x - 2, p + 2, g + 2, this.actTime), this.markDirty(f, x, p, g));
  }
  hasWet() {
    for (let t = 0; t < NTILES; t++) if (this.tileWet[t]) return !0;
    return !1;
  }
  flow(t) {
    let e = typeof performance < "u" ? performance.now() : 0;
    if ((this.flowInner(t), e && this.adaptive !== !1)) {
      let i = Math.min(14, performance.now() - e);
      ((this.flowMsAvg += (i - this.flowMsAvg) * 0.04),
        this.flowMsAvg > 12
          ? (this.stepScale = Math.max(0.5, this.stepScale - 0.01))
          : this.flowMsAvg < 8 && (this.stepScale = Math.min(1, this.stepScale + 0.01)));
    }
  }
  flowInner(t) {
    rp(this, t);
  }
  relaxTile(t) {
    let e = t % NT,
      i = (t / NT) | 0,
      { W: s, T0: r, Bh: o } = this,
      a = Math.max(3, e * TILE - 3),
      l = Math.min(764, e * TILE + TILE + 2),
      c = Math.max(3, i * TILE - 3),
      h = Math.min(764, i * TILE + TILE + 2);
    for (let d = 0; d < this.relaxIters; d++)
      for (let u = c; u <= h; u++)
        for (let f = a; f <= l; f++) {
          let p = u * 768 + f,
            x = s[p];
          if (x <= 0.002) continue;
          let g = o[p] + r[p],
            m = 0,
            v = 0,
            M = p - 1;
          (s[M] > 0.002 && Math.abs(o[M] + r[M] - g) < 0.012 && ((m += s[M]), v++),
            (M = p + 1),
            s[M] > 0.002 && Math.abs(o[M] + r[M] - g) < 0.012 && ((m += s[M]), v++),
            (M = p - 768),
            s[M] > 0.002 && Math.abs(o[M] + r[M] - g) < 0.012 && ((m += s[M]), v++),
            (M = p + 768),
            s[M] > 0.002 && Math.abs(o[M] + r[M] - g) < 0.012 && ((m += s[M]), v++),
            v && (s[p] = x + this.relaxK * (m / v - x)));
        }
  }
  settleTile(t) {
    this.relaxTile(t);
    let e = t % NT,
      i = (t / NT) | 0,
      { W: s, T0: r, Fh: o, Fc: a, Fwet: l, Bh: c, C0: h, Cw: d, Cb: u } = this;
    let flood = 0;
    this.touch(e * TILE, i * TILE, e * TILE + TILE - 1, i * TILE + TILE - 1);
    for (let f = i * TILE; f < i * TILE + TILE; f++)
      for (let p = e * TILE; p < e * TILE + TILE; p++) {
        let x = f * 768 + p,
          g = s[x];
        if (((this.reach[x] = 0), g <= 0)) continue;
        if (g > 0.012) flood = d[x];
        let m = c[x] > 0.004;
        (m && c[x] >= g * 0.9
          ? ((r[x] += g), (h[x] = d[x]), (o[x] = a[x] === d[x] && !l[x] ? o[x] + g : g), (a[x] = d[x]), (l[x] = 0))
          : (g > WET_MIN || (g > Hl && !m)) &&
            ((r[x] += g + c[x]),
            (c[x] = 0),
            (h[x] = d[x]),
            (u[x] = 0),
            (o[x] = a[x] === d[x] && !l[x] ? o[x] + g : g),
            (a[x] = d[x]),
            (l[x] = 0)),
          (s[x] = 0),
          (this.fL[x] = this.fR[x] = this.fU[x] = this.fD[x] = this.fUL[x] = this.fUR[x] = this.fDL[x] = this.fDR[x] = 0));
      }
    this.meniscus(e * TILE, i * TILE, flood);
    ((this.tileWet[t] = 0),
      (this.tileAct[t] = 0),
      this.markDirty(e * TILE, i * TILE, e * TILE + TILE - 1, i * TILE + TILE - 1),
      (this.settledEvent = !0));
  }
  /** Surface tension: flood icing that meets an outline closes the hairline gutter between them. */
  meniscus(x0, y0, flood) {
    if (!flood) return;
    const { T0, Bh, W, Cw, Fh, Fc, C0, inside } = this,
      reach = 5;
    const a0 = Math.max(reach, x0),
      a1 = Math.min(767 - reach, x0 + TILE - 1),
      b0 = Math.max(reach, y0),
      b1 = Math.min(767 - reach, y0 + TILE - 1);
    const todo = (this._men ??= []);
    todo.length = 0;
    for (let y = b0; y <= b1; y++)
      for (let x = a0; x <= a1; x++) {
        const c = y * 768 + x,
          h = T0[c] + Bh[c];
        if (!inside[c]) continue;
        let best = 0;
        for (let k = 0; k < 4; k++) {
          const st = k === 0 ? 1 : k === 1 ? 768 : k === 2 ? 769 : 767;
          for (let sg = -1; sg <= 1; sg += 2) {
            let lv = 0;
            for (let n = 1; n <= reach; n++) {
              const q = c + st * n * sg;
              if ((Fh[q] > 0.012 && Fc[q] === flood) || (W[q] > 0.012 && Cw[q] === flood)) {
                lv = T0[q] + Bh[q] + W[q];
                break;
              }
            }
            if (lv <= h + 0.002 || lv <= best) continue;
            for (let n = 1; n <= reach; n++)
              if (T0[c - st * n * sg] + Bh[c - st * n * sg] >= lv * 0.96) {
                best = lv;
                break;
              }
          }
        }
        if (best) todo.push(c, best * 0.985);
      }
    for (let k = 0; k < todo.length; k += 2) {
      const c = todo[k];
      T0[c] = todo[k + 1];
      Bh[c] = 0;
      C0[c] = Fc[c] = flood;
      Fh[c] = 0.011;
      this.Fwet[c] = 0;
    }
    // and pulls the new join smooth
    for (let n = 0; n < 8; n++)
      for (let k = 0; k < todo.length; k += 2) {
        const c = todo[k],
          h = T0[c];
        let s = 0;
        for (const q of [c - 1, c + 1, c - 768, c + 768]) {
          const d = T0[q] + Bh[q] + W[q] - h;
          s += d > 0.02 ? 0.004 : d < -0.02 ? -0.004 : d;
        }
        T0[c] = h + s * 0.2;
      }
  }
  settleAll() {
    iu(this, 0, !0);
    for (let t = 0; t < NTILES; t++) this.tileWet[t] && this.settleTile(t);
  }
  analyze(t, e, i = 16e4) {
    let s = this.idxAt(t, e);
    if (s < 0 || !this.inside[s])
      return {
        sealed: !1,
        area: 0,
        cells: null,
        leak: null,
        off: !0,
      };
    let r = this.T0[s] + this.Bh[s],
      o = 0.022,
      a = (this._seen ??= new Uint8Array(768 * 768)).fill(0),
      l = (this._queue ??= new Int32Array(i + 8)),
      c = 0,
      h = 0;
    ((l[h++] = s), (a[s] = 1));
    let d = null,
      u = !1,
      f = this.T0,
      p = this.Bh,
      x = this.inside,
      g = [0, 0, 0, 0];
    for (; c < h; ) {
      let m = l[c++],
        v = m % 768,
        M = f[m] + p[m];
      ((g[0] = v > 0 ? m - 1 : -1), (g[1] = v < 767 ? m + 1 : -1), (g[2] = m - 768), (g[3] = m + 768));
      for (let _ = 0; _ < 4; _++) {
        let w = g[_];
        if (w < 0 || w >= 768 * 768 || a[w]) continue;
        let b = f[w] + p[w];
        if (!(b - r > o && b - M > 0.006)) {
          if (!x[w]) {
            u || ((u = !0), (d = [gx(w % 768), gz((w / 768) | 0)]));
            continue;
          }
          ((a[w] = 1), h < i ? (l[h++] = w) : (u = !0));
        }
      }
      if (u && h >= i) break;
    }
    return {
      sealed: !u,
      area: h * CELL * CELL,
      cells: l.subarray(0, h),
      leak: d,
      off: !1,
    };
  }
  topColorAt(t) {
    return this.W[t] > WET_MIN * 0.22 ? this.Cw[t] : this.Bh[t] > 0.004 ? this.Cb[t] : this.T0[t] > 0.004 ? this.C0[t] : 0;
  }
  outlineColorAt(t) {
    return this.T0[t] + this.Bh[t] + this.W[t] <= 0.004 ? 0 : this.strokeColors.get(this.sid[t]) || 0;
  }
  totals() {
    let t = 0,
      e = 0,
      i = 0;
    for (let s = 0; s < 768 * 768; s++) {
      let r = this.T0[s] + this.Bh[s] + this.W[s];
      r < 0.004 || (this.inside[s] ? t++ : e++, (i += r));
    }
    return {
      on: t,
      off: e,
      vol: i,
    };
  }
};
let NOZZLES = {
  fine: {
    id: "fine",
    kind: "pipe",
    label: "Fine tip",
    R: 0.034,
    p: 0.75,
    hcap: 0.075,
    flow: 0.0046,
    nomSpeed: 2.2,
    tipH: 0.15,
    fall: 0.018,
    dome: 0.052,
    fallP: 11,
  },
  std: {
    id: "std",
    kind: "pipe",
    label: "Standard tip",
    R: 0.054,
    p: 0.75,
    hcap: 0.095,
    flow: 0.0105,
    nomSpeed: 2.2,
    tipH: 0.17,
    fall: 0.018,
    dome: 0.075,
    fallP: 11,
  },
  flood: {
    id: "flood",
    kind: "flood",
    label: "Flood tip",
    R: 0.08,
    p: 0.75,
    hcap: 0,
    flow: 0.017,
    nomSpeed: 2.4,
    tipH: 0.19,
    fall: 0.018,
    dome: 0.075,
    spread: 1.1,
    fallP: 10,
  },
};
let FLOOD_MIN = 0.06;
let FLOOD_MAX = 0.2;
let Hv = 0.017 / 0.08;
function setFloodRadius(n) {
  let t = NOZZLES.flood;
  return ((t.R = Math.min(FLOOD_MAX, Math.max(FLOOD_MIN, n))), (t.flow = Hv * t.R), t.R);
}
let ap = 0.62;
let Vv = (n, t, e) => {
  let i = Math.min(1, Math.max(0, (e - n) / (t - n)));
  return i * i * (3 - 2 * i);
};
let pressureCurve = (n) => Vv(0.08, 0.45, n);
let widthOf = (n) => Math.min(2, Math.max(0.66, Math.pow(Math.max(n, 0.01), 0.4)));
let SUGAR = {
  grains: 8e4,
  emit: 2800,
  g: 20,
  maxEnergy: 1.4,
};
let cp = () => ({
  strokes: 0,
  holdTime: 0,
  lengthIn: 0,
  cvLen: 0,
  devLen: 0,
  volume: 0,
});
let Dispenser = class {
  constructor(t) {
    ((this.sim = t),
      (this.tool = NOZZLES.std),
      (this.color = 0),
      (this.P = 0),
      (this.m = 0),
      (this.parcels = []),
      (this.t = 0),
      (this.chainId = 0),
      (this.lastEmitT = -9),
      (this.chains = new Map()),
      (this.activeChain = null),
      (this.wasDown = !1),
      (this.stats = cp()),
      (this.landed = 0),
      (this.prevPos = null),
      (this.vel = 0));
  }
  setTool(t, e) {
    let i = this.activeChain;
    (i && (i.tool.id !== t || i.color !== e) && (this.activeChain = null), (this.tool = NOZZLES[t]), (this.color = e));
  }
  setFloodTip(t) {
    let e = this.activeChain;
    e?.tool.kind === "flood" && e.tool.R !== t && (this.activeChain = null);
  }
  reset() {
    ((this.parcels.length = 0),
      this.chains.clear(),
      (this.activeChain = null),
      (this.prevPos = null),
      (this.P = 0),
      (this.m = 0),
      (this.stats = cp()));
  }
  get emitting() {
    return this.t - this.lastEmitT < 0.06;
  }
  update(t, e) {
    this.t += t;
    let i = this.tool,
      s = e.down;
    (s && !this.wasDown && (this.sim.beginAction(), (this.justPressed = !0)),
      !s && this.wasDown && (this.actionEndAt = this.t),
      (this.wasDown = s),
      s ? (this.P = Math.min(ap, this.P + 20 * t)) : (this.P = Math.max(0, this.P - i.fallP * t)),
      (this.m = pressureCurve(this.P)),
      s && (this.stats.holdTime += t),
      (this.sim.hcap = i.hcap));
    let r = e.x,
      o = e.z,
      a = 0;
    if (
      (this.prevPos && !this.justPressed && (a = Math.hypot(r - this.prevPos[0], o - this.prevPos[1]) / Math.max(t, 0.001)),
      (this.vel += (a - this.vel) * 0.35),
      (this.justPressed = !1),
      (this.prevPos = [r, o]),
      this.m > 0)
    ) {
      let c = i.flow * this.m * t;
      if (c > 0) {
        ((this.t - this.lastEmitT > 0.1 || !this.activeChain) && this.newChain(), (this.lastEmitT = this.t));
        let h = i.flow / i.nomSpeed,
          d = c / t / Math.max(this.vel, 0.45),
          u = widthOf(d / h);
        (this.parcels.push({
          x: r,
          z: o,
          h: i.tipH,
          t: this.t,
          vol: c,
          rad: u,
          chain: this.activeChain,
          ph: 0,
        }),
          this.activeChain.pending++,
          (this.stats.volume += c));
      }
    }
    let l = 0;
    for (; this.parcels.length; ) {
      let c = this.parcels[0];
      if (this.t - c.t >= c.chain.tool.fall) (this.parcels.shift(), this.land(c), l++);
      else break;
    }
    for (let c of this.parcels) {
      let h = c.chain.tool,
        d = (this.t - c.t) / h.fall;
      c.h = h.tipH * (1 - Math.pow(Math.min(1, d), 1.7));
    }
    this.landed = l;
    for (let c of this.chains.values())
      c.pending === 0 && !c.finished && (c !== this.activeChain || !this.emitting) && this.finishChain(c);
    (this.activeChain && !this.emitting && this.activeChain.pending === 0 && (this.activeChain = null),
      !s && !this.parcels.length && this.sim.action && this.t - (this.actionEndAt || 0) > 0.05 && this.sim.endAction());
  }
  newChain() {
    let t = this.tool,
      e = {
        id: ++this.chainId,
        sid: (++this.sim.strokeSeq % 65535) + 1,
        pending: 0,
        last: null,
        start: null,
        length: 0,
        finished: !1,
        tool: {
          ...t,
        },
        color: this.color,
        count: 0,
        R: t.R,
        lp: null,
        dome: null,
        accV: 0,
      };
    (this.chains.set(e.id, e), (this.activeChain = e), this.stats.strokes++);
  }
  stampLine(t, e, i, s, r, o, a) {
    let l = t.tool,
      c = Math.hypot(s - e, r - i),
      h = a || l.R,
      d = l.kind === "flood" ? h * 0.4 : Math.max(h * 0.3, CELL * 0.5),
      u = Math.max(1, Math.ceil(c / d)),
      f = o / u;
    this.sim.hcap = l.hcap;
    for (let p = 1; p <= u; p++) {
      let x = u === 1 ? 1 : p / u,
        g = e + (s - e) * x,
        m = i + (r - i) * x;
      l.kind === "flood"
        ? this.sim.depositFlood(g, m, f, h, l.p, t.color, l.spread, t.sid)
        : this.sim.stampBead(g, m, f, h, l.p, t.color, t.sid);
    }
  }
  growDome(t, e, i, s) {
    let r = t.tool,
      o = t.dome,
      a = r.kind === "flood",
      l = (u, f, p, x) =>
        a ? this.sim.depositFlood(u, f, p, x, 1, t.color, r.spread, t.sid) : this.sim.stampBead(u, f, p, x, 1, t.color, t.sid);
    o && l(o.x, o.z, -o.V, o.R);
    let c = (o ? o.V : 0) + s * (a ? 0.7 : 0.45),
      h = a ? Math.max(0.8, r.R * 6) : 0.26;
    a && (c = Math.min(c, (Math.PI * h * h * 0.16) / 2));
    let d = Math.min(h, Math.max(r.R * 0.75, Math.sqrt((2 * c) / (Math.PI * r.dome))));
    ((this.sim.hcap = r.hcap),
      l(e, i, c, d),
      (t.dome = {
        x: e,
        z: i,
        V: c,
        R: d,
      }));
  }
  land(t) {
    let e = t.chain;
    (e.pending--, e.count++);
    let i = e.tool;
    if (!e.lp) e.lp = [t.x, t.z];
    else {
      // light hand-steadying, measured in real time so it feels the same at 60 and 144 Hz
      let g = 1 - Math.exp(-Math.max(0.001, t.t - (e.lt ?? t.t - 1 / 60)) / (i.kind === "flood" ? 0.012 : 0.009));
      ((e.lp[0] += (t.x - e.lp[0]) * g), (e.lp[1] += (t.z - e.lp[1]) * g));
    }
    e.lt = t.t;
    let s = e.lp[0],
      r = e.lp[1],
      o = i.flow / i.nomSpeed;
    if (!e.last) {
      ((e.start = [s, r]), this.growDome(e, s, r, t.vol), (e.last = [s, r]));
      return;
    }
    e.accV += t.vol;
    let a = Math.hypot(s - e.last[0], r - e.last[1]);
    // Pausing mid-line swells into a blob; it must never save up and land as a spike.
    if (a < i.R * 0.3 && (e.dome || e.accV > o * i.R * 0.45)) {
      (this.growDome(e, e.last[0], e.last[1], e.accV), (e.accV = 0));
      return;
    }
    if (a < i.R * 0.12) return;
    e.dome = null;
    let l = e.accV;
    e.accV = 0;
    let c = l / Math.max(a, i.R * 0.3),
      h = widthOf(c / o),
      d = i.R * h;
    ((e.R += (d - e.R) * (1 - Math.exp(-a / (i.R * (i.kind === "flood" ? 1.2 : 2.8))))),
      (e.wl = (e.wl || 0) + a),
      (e.wR = (e.wR || 0) + e.R * a),
      (e.wR2 = (e.wR2 || 0) + e.R * e.R * a));
    let u = e.R,
      f = i.kind === "pipe" ? Math.max(l, o * 0.5 * a) : l;
    (this.stampLine(e, e.last[0], e.last[1], s, r, f, u), (e.length += a));
    let p = (s - e.last[0]) / a,
      x = (r - e.last[1]) / a;
    ((e.dx = (e.dx ?? p) * 0.6 + p * 0.4),
      (e.dz = (e.dz ?? x) * 0.6 + x * 0.4),
      (this.stats.lengthIn += a),
      (e.last = [s, r]),
      (e.lastT = this.t));
  }
  finishChain(t) {
    if (((t.finished = !0), t.wl > 0.4)) {
      let i = t.wR / t.wl,
        s = Math.sqrt(Math.max(0, t.wR2 / t.wl - i * i));
      ((this.stats.devLen += (s / i) * t.wl), (this.stats.cvLen += t.wl));
    }
    let e = t.tool;
    if (e.kind === "pipe" && t.length > 0.8 && t.last && t.start && t.dx !== void 0) {
      let i = t.start[0] - t.last[0],
        s = t.start[1] - t.last[1],
        r = Math.hypot(i, s),
        o = Math.hypot(t.dx, t.dz) || 1;
      r > e.R * 0.5 &&
        r < 0.16 &&
        (i * t.dx + s * t.dz) / (r * o) > 0.2 &&
        (this.stampLine(t, t.last[0], t.last[1], t.start[0], t.start[1], (e.flow / e.nomSpeed) * r * 1.05), (t.snapped = !0));
    }
    (this.chains.delete(t.id), this.onChain && this.onChain(t));
  }
};

export {
  TILE,
  NT,
  NTILES,
  WET_MIN,
  Hl,
  Tv,
  zl,
  Gl,
  Hn,
  Ev,
  Av,
  Cv,
  Rv,
  Iv,
  Pv,
  Lv,
  Dv,
  Nv,
  Fv,
  ep,
  Co,
  Vl,
  Ro,
  ip,
  Uv,
  Ov,
  kv,
  Bv,
  Wl,
  sp,
  rp,
  iu,
  zv,
  np,
  Gv,
  op,
  pack,
  unR,
  unG,
  unB,
  IcingSim,
  NOZZLES,
  FLOOD_MIN,
  FLOOD_MAX,
  Hv,
  setFloodRadius,
  ap,
  Vv,
  pressureCurve,
  widthOf,
  SUGAR,
  cp,
  Dispenser,
};
