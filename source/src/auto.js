import { pack, NOZZLES } from "./sim.js";
import { rgbOf, hexOf, distField, CELL, contours, resample, gz, toCell, gx } from "./design.js";

let vn = 1 / 60;
let Wp = Math.random;
function makeAutoplayer(n, t = {}) {
  let e = Object.assign(
      {
        speed: 2.2,
        wobble: 0.012,
        pulseOn: 1.5,
        floodThick: 0.03,
        speedVar: 0.2,
        close: 0.28,
      },
      t,
    ),
    i = (_) => n.tick(_, vn),
    s = [0, 0],
    r = [0, 0],
    o = (_) => pack(...rgbOf(hexOf(_))),
    a = () => {
      ((r[0] += (Wp() - 0.5) * 0.08 - r[0] * 0.1 - s[0] * 0.02),
        (r[1] += (Wp() - 0.5) * 0.08 - r[1] * 0.1 - s[1] * 0.02),
        (s[0] += r[0] * e.wobble * 6),
        (s[1] += r[1] * e.wobble * 6));
      let _ = Math.hypot(s[0], s[1]);
      _ > e.wobble && ((s[0] *= e.wobble / _), (s[1] *= e.wobble / _));
    },
    l = 0,
    c = 0,
    h = !1,
    d = !1,
    u = () => {
      (a(),
        (h = d),
        i({
          down: h,
          x: l + s[0],
          z: c + s[1],
          hw: null,
        }));
    },
    f = (_) => {
      d = !1;
      for (let w = 0; w < _; w += vn) u();
    },
    p = (_, w, b = 6) => {
      d = !1;
      let y = Math.hypot(_ - l, w - c);
      for (; y > 1e-6; ) {
        let S = Math.min(y, b * vn);
        ((l += ((_ - l) / y) * S), (c += ((w - c) / y) * S), (y -= S), u());
      }
    };
  function x(_, { speed: w = e.speed, lead: b = 0.28 } = {}) {
    (p(_[0][0], _[0][1]), (d = !0), (h = !0));
    for (let S = 0; S < b; S += vn) u();
    let y = 0;
    for (let S = 1; S < _.length; S++) {
      let [E, C] = _[S],
        I = Math.hypot(E - l, C - c);
      for (; I > 1e-6; ) {
        let L = w * (1 + Math.sin(y * 2.3) * e.speedVar),
          F = Math.min(I, L * vn);
        ((l += ((E - l) / I) * F), (c += ((C - c) / I) * F), (I -= F), (y += vn), u());
      }
    }
    ((d = !1), (h = !1));
    for (let S = 0; S < 0.35; S += vn) u();
  }
  function g(_, w, b, y) {
    (p(_, w, 8), (d = !0), (h = !0));
    for (let S = 0; S < 1.4; S += vn) {
      u();
      let E = n.disp.activeChain;
      if (E && E.dome && E.dome.R >= b * 0.93) break;
    }
    ((d = !1), (h = !1));
    for (let S = 0; S < 0.25; S += vn) u();
  }
  function m(_) {
    let w = _.mask,
      b = distField(w),
      y = 0;
    for (let O = 0; O < 768 * 768; O++) w[O] && b[O] < 1e5 && b[O] > y && (y = b[O]);
    let S = y * CELL > 0.2,
      E = _.tool === "flood",
      C = NOZZLES.flood.R,
      I = E ? C + 0.025 : 0.105,
      L = E ? (S ? 0.18 : 0.04) : 0,
      F = E ? (S ? 1.5 * C : 0.1) : _.tool === "std" ? 0.075 : 0.05,
      R = new Uint8Array(768 * 768),
      k = new Float32Array(768 * 768),
      V = !1;
    for (let O = 0; O < 768 * 768; O++) {
      let W = b[O] * CELL;
      ((E ? W > L : w[O] && W > 0) && (R[O] = 1), (k[O] = w[O] ? I - W : 1), w[O] && (V = !0));
    }
    if (!V) return;
    if (E && !S) {
      for (let O of v(w, 0.04))
        x(O, {
          speed: e.speed * 0.95,
          lead: 0.12,
        });
      f(2.4);
      return;
    }
    if (E && S)
      for (let O of contours(k, 0, 12)) {
        let W = resample([...O, O[0]], 0.03),
          K = 0,
          rt = 1;
        for (; K < 0.3 && rt < W.length; ) (W.push(W[rt]), (K += 0.03), rt++);
        x(W, {
          speed: e.speed * 1,
          lead: 0.15,
        });
      }
    let D = 768,
      B = 0;
    for (let O = 0; O < 768; O++) for (let W = 0; W < 768; W++) R[O * 768 + W] && (O < D && (D = O), O > B && (B = O));
    if (B >= D) {
      let O = 1;
      for (let W = gz(D) + 0.03; W <= gz(B) + 0.01; W += F) {
        let K = Math.floor(toCell(W)),
          rt = [],
          lt = -1;
        for (let nt = 0; nt <= 768; nt++) {
          let ut = nt < 768 && R[K * 768 + nt];
          (ut && lt < 0 && (lt = nt), !ut && lt >= 0 && (rt.push([gx(lt), gx(nt - 1)]), (lt = -1)));
        }
        let $ = O > 0 ? rt : rt.slice().reverse();
        for (let [nt, ut] of $) {
          if (ut - nt < 0.03) continue;
          let It =
            O > 0
              ? [
                  [nt, W],
                  [ut, W],
                ]
              : [
                  [ut, W],
                  [nt, W],
                ];
          x(resample(It, 0.03), {
            speed: e.speed * (E ? 1.05 : 0.8),
            lead: E ? 0.1 : 0.2,
          });
        }
        O = -O;
      }
    }
    f(E ? 2.4 : 0.6);
  }
  function v(_, w = 0.045) {
    let b = 768,
      y = 0,
      S = 768,
      E = 0;
    for (let B = 0; B < 768; B++)
      for (let O = 0; O < 768; O++)
        _[B * 768 + O] && ((b = Math.min(b, O)), (y = Math.max(y, O)), (S = Math.min(S, B)), (E = Math.max(E, B)));
    let C = y - b + 3,
      I = E - S + 3,
      L = new Uint8Array(C * I);
    for (let B = S; B <= E; B++) for (let O = b; O <= y; O++) L[(B - S + 1) * C + (O - b + 1)] = _[B * 768 + O];
    let F = (B) => [L[B - C], L[B - C + 1], L[B + 1], L[B + C + 1], L[B + C], L[B + C - 1], L[B - 1], L[B - C - 1]],
      R = !0;
    for (; R; ) {
      R = !1;
      for (let B = 0; B < 2; B++) {
        let O = [];
        for (let W = 1; W < I - 1; W++)
          for (let K = 1; K < C - 1; K++) {
            let rt = W * C + K;
            if (!L[rt]) continue;
            let lt = F(rt),
              $ = lt.reduce((ut, It) => ut + It, 0);
            if ($ < 2 || $ > 6) continue;
            let nt = 0;
            for (let ut = 0; ut < 8; ut++) !lt[ut] && lt[(ut + 1) % 8] && nt++;
            nt === 1 &&
              (B === 0
                ? lt[0] * lt[2] * lt[4] === 0 && lt[2] * lt[4] * lt[6] === 0
                : lt[0] * lt[2] * lt[6] === 0 && lt[0] * lt[4] * lt[6] === 0) &&
              O.push(rt);
          }
        if (O.length) {
          R = !0;
          for (let W of O) L[W] = 0;
        }
      }
    }
    let k = [];
    for (let B = 1; B < I - 1; B++) for (let O = 1; O < C - 1; O++) L[B * C + O] && k.push([gx(O - 1 + b), gz(B - 1 + S)]);
    let V = new Uint8Array(k.length),
      D = [];
    for (let B = 0; B < k.length; B++) {
      if (V[B]) continue;
      let O = B,
        W = [k[B]];
      for (V[B] = 1; ; ) {
        let K = -1,
          rt = (CELL * 2.2) ** 2;
        for (let lt = 0; lt < k.length; lt++)
          if (!V[lt]) {
            let $ = (k[lt][0] - k[O][0]) ** 2 + (k[lt][1] - k[O][1]) ** 2;
            $ < rt && ((rt = $), (K = lt));
          }
        if (K < 0) break;
        ((V[K] = 1), W.push(k[K]), (O = K));
      }
      W.length > 6 && D.push(resample(W, w));
    }
    return D;
  }
  function M(_) {
    (n.disp.setTool(_.tool, o(_.color)), n.setToolHint && n.setToolHint(_));
    let w = _.guide;
    if (_.kind === "outline") {
      for (let b of w.loops) {
        let y = resample([...b, b[0]], 0.02),
          S = 0,
          E = 1;
        for (; S < e.close && E < y.length; ) (y.push(y[E]), (S += 0.02), E++);
        x(y);
      }
      f(0.5);
    } else if (_.kind === "flood") m(_);
    else if (_.kind === "line")
      for (let b of w.lines)
        x(resample(b, 0.02), {
          speed: e.speed * 0.75,
        });
    else if (_.kind === "dots") for (let [b, y, S] of w.dots) g(b, y, S, _.tool);
    else if (_.kind === "text")
      for (let b of v(_.mask))
        x(b, {
          speed: e.speed * 0.5,
        });
  }
  return {
    runStep: M,
    trace: x,
    tap: g,
    pour: m,
    wait: f,
    moveTo: p,
    skill: e,
    skeleton: v,
  };
}

export { vn, Wp, makeAutoplayer };
