function prng(n) {
  let t = n >>> 0;
  return () => {
    t = (t + 1831565813) >>> 0;
    let e = t;
    return (
      (e = Math.imul(e ^ (e >>> 15), e | 1)),
      (e ^= e + Math.imul(e ^ (e >>> 7), e | 61)),
      ((e ^ (e >>> 14)) >>> 0) / 4294967296
    );
  };
}
let Sp = ["#1f4a2e", "#2a5f3a", "#37724a", "#4a8758", "#6aa270", "#8cba8e"];
function cardGarland(n, t, e, { width: i = 44, density: s = 1, scale: r = 1 } = {}) {
  (n.save(),
    (n.lineCap = "round"),
    (n.strokeStyle = "#5b3f26"),
    (n.lineWidth = 3.5 * r),
    n.beginPath(),
    t.forEach(([a, l], c) => (c ? n.lineTo(a, l) : n.moveTo(a, l))),
    n.stroke());
  let o = t.length;
  for (let a = 0; a < o - 1; a++) {
    let [l, c] = t[a],
      [h, d] = t[a + 1],
      u = h - l,
      f = d - c,
      p = Math.hypot(u, f) || 1,
      x = u / p,
      g = f / p,
      m = Math.max(1, Math.round(p / (3.2 / s)));
    for (let v = 0; v < m; v++) {
      let M = v / m,
        _ = l + u * M,
        w = c + f * M,
        b = 0.45 + 0.55 * Math.sin(Math.min(1, (a + M) / (o - 1)) * Math.PI * 0.9 + 0.2);
      for (let y of [-1, 1]) {
        let S = Math.atan2(g, x) + y * (0.55 + e() * 0.75),
          E = (i * 0.5 + e() * i * 0.5) * b * r,
          C = _ + Math.cos(S) * E,
          I = w + Math.sin(S) * E;
        ((n.strokeStyle = Sp[Math.min(Sp.length - 1, Math.floor(e() * e() * 7))]),
          (n.globalAlpha = 0.88),
          (n.lineWidth = (1.7 + e() * 1.7) * r),
          n.beginPath(),
          n.moveTo(_, w),
          n.lineTo(C, I),
          n.stroke());
      }
    }
  }
  n.restore();
}
function cardBerry(n, t, e, i) {
  let s = n.createRadialGradient(t - i * 0.35, e - i * 0.4, i * 0.1, t, e, i);
  (s.addColorStop(0, "#ff6a63"),
    s.addColorStop(0.35, "#d3202b"),
    s.addColorStop(1, "#7c0a12"),
    (n.fillStyle = s),
    n.beginPath(),
    n.arc(t, e, i, 0, 7),
    n.fill(),
    (n.fillStyle = "rgba(255,255,255,.85)"),
    n.beginPath(),
    n.ellipse(t - i * 0.35, e - i * 0.4, i * 0.22, i * 0.14, -0.6, 0, 7),
    n.fill());
}
function cardLeaf(n, t, e, i, s = 1) {
  (n.save(), n.translate(t, e), n.rotate(i), n.scale(s, s));
  let r = () => {
    (n.beginPath(), n.moveTo(0, 0));
    for (let o = 0; o <= 8; o++) {
      let a = o / 8,
        l = Math.sin(a * Math.PI) * 15 * (1 + 0.28 * Math.sin(o * 2.4));
      n.lineTo(a * 54, -l);
    }
    for (let o = 8; o >= 0; o--) {
      let a = o / 8,
        l = Math.sin(a * Math.PI) * 15 * (1 + 0.28 * Math.sin(o * 2.4 + 1));
      n.lineTo(a * 54, l);
    }
    n.closePath();
  };
  for (let o of [-0.5, 0.5]) {
    (n.save(), n.rotate(o));
    let a = n.createLinearGradient(0, -14, 0, 14);
    (a.addColorStop(0, "#5aa064"),
      a.addColorStop(1, "#1b5230"),
      (n.fillStyle = a),
      r(),
      n.fill(),
      (n.strokeStyle = "rgba(15,50,30,.7)"),
      (n.lineWidth = 1.2),
      n.beginPath(),
      n.moveTo(2, 0),
      n.lineTo(48, 0),
      n.stroke(),
      n.restore());
  }
  n.restore();
}
function cardHolly(n, t, e, i, s = 1) {
  (cardLeaf(n, t, e, i() * 6.28, s), cardLeaf(n, t, e, i() * 6.28, s * 0.9));
  for (let r = 0; r < 4; r++) cardBerry(n, t + (i() - 0.5) * 30 * s, e + (i() - 0.5) * 30 * s, (8 + i() * 4) * s);
}
function cardBow(n, t, e, i = 1) {
  (n.save(), n.translate(t, e), n.scale(i, i));
  let s = (a, l, c, h) => {
      let d = n.createLinearGradient(a, l, c, h);
      return (d.addColorStop(0, "#f0414a"), d.addColorStop(0.45, "#c8202c"), d.addColorStop(1, "#7d0c15"), d);
    },
    r = "rgba(70,6,12,.55)";
  for (let a of [-1, 1])
    (n.save(),
      n.scale(a, 1),
      (n.fillStyle = s(0, 0, 90, 150)),
      (n.strokeStyle = r),
      (n.lineWidth = 2),
      n.beginPath(),
      n.moveTo(8, 10),
      n.bezierCurveTo(40, 60, 62, 100, 66, 168),
      n.lineTo(44, 148),
      n.lineTo(26, 176),
      n.bezierCurveTo(14, 110, 6, 60, -4, 20),
      n.closePath(),
      n.fill(),
      n.stroke(),
      n.restore());
  for (let a of [-1, 1])
    (n.save(),
      n.scale(a, 1),
      (n.fillStyle = s(0, -70, 150, 40)),
      (n.strokeStyle = r),
      (n.lineWidth = 2),
      n.beginPath(),
      n.moveTo(8, -6),
      n.bezierCurveTo(40, -92, 120, -118, 168, -78),
      n.bezierCurveTo(196, -40, 150, 38, 12, 8),
      n.closePath(),
      n.fill(),
      n.stroke(),
      (n.fillStyle = "rgba(80,5,10,.35)"),
      n.beginPath(),
      n.moveTo(26, -4),
      n.bezierCurveTo(60, -52, 110, -70, 140, -52),
      n.bezierCurveTo(110, -24, 70, -2, 26, 4),
      n.fill(),
      (n.strokeStyle = "rgba(255,200,200,.55)"),
      (n.lineWidth = 3),
      n.beginPath(),
      n.moveTo(40, -48),
      n.bezierCurveTo(80, -86, 124, -96, 156, -70),
      n.stroke(),
      n.restore());
  ((n.fillStyle = s(-24, -24, 24, 24)),
    (n.strokeStyle = r),
    n.beginPath(),
    n.ellipse(0, 0, 26, 30, 0, 0, 7),
    n.fill(),
    n.stroke());
  let o = n.createRadialGradient(-4, -6, 2, 0, 0, 14);
  (o.addColorStop(0, "#fff3b0"),
    o.addColorStop(1, "#c58a1a"),
    (n.fillStyle = o),
    n.beginPath(),
    n.arc(0, 2, 11, 0, 7),
    n.fill(),
    n.restore());
}
function cardFlake(n, t, e, i, s = 0.6, r = 0) {
  (n.save(),
    n.translate(t, e),
    n.rotate(r),
    (n.strokeStyle = `rgba(255,255,255,${s})`),
    (n.lineCap = "round"),
    (n.lineWidth = Math.max(1.2, i * 0.09)));
  for (let o = 0; o < 6; o++)
    (n.save(),
      n.rotate((o * Math.PI) / 3),
      n.beginPath(),
      n.moveTo(0, 0),
      n.lineTo(0, -i),
      n.moveTo(0, -i * 0.55),
      n.lineTo(i * 0.28, -i * 0.8),
      n.moveTo(0, -i * 0.55),
      n.lineTo(-i * 0.28, -i * 0.8),
      n.moveTo(0, -i * 0.3),
      n.lineTo(i * 0.18, -i * 0.46),
      n.moveTo(0, -i * 0.3),
      n.lineTo(-i * 0.18, -i * 0.46),
      n.stroke(),
      n.restore());
  n.restore();
}
function cardStar(n, t, e, i, s = 0) {
  (n.save(),
    n.translate(t, e),
    n.rotate(s),
    (n.fillStyle = "#f6c84a"),
    (n.shadowColor = "rgba(255,220,120,.9)"),
    (n.shadowBlur = i * 1.5),
    n.beginPath());
  for (let r = 0; r < 8; r++) {
    let o = (r * Math.PI) / 4,
      a = r % 2 ? i * 0.28 : i;
    n.lineTo(Math.cos(o) * a, Math.sin(o) * a);
  }
  (n.closePath(), n.fill(), n.restore());
}
function cardBauble(n, t, e, i, s, r, o) {
  ((n.strokeStyle = "rgba(190,150,60,.9)"), (n.lineWidth = 2), n.beginPath(), n.moveTo(t, e), n.lineTo(t, e + i), n.stroke());
  let a = n.createRadialGradient(t - s * 0.35, e + i + s * 0.8 - s * 0.4, s * 0.1, t, e + i + s, s * 1.1);
  (a.addColorStop(0, "#ffffffcc"),
    a.addColorStop(0.2, r),
    a.addColorStop(1, "#2a0508"),
    (n.fillStyle = "#d8b04a"),
    n.fillRect(t - s * 0.28, e + i - 2, s * 0.56, s * 0.32),
    (n.fillStyle = a),
    n.beginPath(),
    n.arc(t, e + i + s, s, 0, 7),
    n.fill(),
    (n.strokeStyle = "rgba(255,255,255,.35)"),
    (n.lineWidth = 2),
    n.beginPath(),
    n.arc(t, e + i + s, s * 0.72, 3.7, 5.2),
    n.stroke());
}
function cardPaper(n, t, e, i) {
  let s = n.createLinearGradient(0, 0, t, e);
  (s.addColorStop(0, "#fbf6ea"),
    s.addColorStop(0.5, "#f6efdc"),
    s.addColorStop(1, "#efe6cf"),
    (n.fillStyle = s),
    n.fillRect(0, 0, t, e));
  let r = n.getImageData(0, 0, t, e),
    o = r.data;
  for (let a = 0; a < o.length; a += 4) {
    let l = (i() - 0.5) * 9;
    ((o[a] += l), (o[a + 1] += l), (o[a + 2] += l * 0.9));
  }
  n.putImageData(r, 0, 0);
}
function paintCard(n, t) {
  let s = prng(20241225);
  cardPaper(n, 1600, 1200, s);
  let r = 940,
    o = 705,
    a = (1600 - r) / 2,
    l = 292,
    c = n.createRadialGradient(1600 / 2, 1200 / 2, 200, 1600 / 2, 1200 / 2, 900);
  (c.addColorStop(0, "rgba(226,236,208,.0)"),
    c.addColorStop(0.55, "rgba(214,228,196,.55)"),
    c.addColorStop(1, "rgba(188,208,170,.75)"),
    (n.fillStyle = c),
    n.fillRect(48, 48, 1504, 1104),
    (n.strokeStyle = "rgba(176,138,60,.55)"),
    (n.lineWidth = 3),
    n.strokeRect(48, 48, 1504, 1104),
    (n.strokeStyle = "rgba(176,138,60,.3)"),
    (n.lineWidth = 1.5),
    n.strokeRect(58, 58, 1484, 1084));
  for (let E = 0; E < 46; E++) cardFlake(n, s() * 1600, s() * 1200, 8 + s() * 20, 0.35 + s() * 0.4, s() * 3);
  (n.save(), (n.shadowColor = "rgba(40,30,10,.45)"), (n.shadowBlur = 34), (n.shadowOffsetY = 12), (n.fillStyle = "#ffffff"));
  let h = 16;
  if ((n.fillRect(a - h, l - h, r + h * 2, o + h * 2), n.restore(), n.save(), n.beginPath(), n.rect(a, l, r, o), n.clip(), t)) {
    let E = Math.max(r / t.width, o / t.height);
    n.drawImage(t, a + (r - t.width * E) / 2, l + (o - t.height * E) / 2, t.width * E, t.height * E);
  } else ((n.fillStyle = "#c9d8cf"), n.fillRect(a, l, r, o));
  let d = n.createRadialGradient(1600 / 2, l + o / 2, o * 0.35, 1600 / 2, l + o / 2, r * 0.65);
  (d.addColorStop(0, "rgba(0,0,0,0)"),
    d.addColorStop(1, "rgba(30,20,10,.28)"),
    (n.fillStyle = d),
    n.fillRect(a, l, r, o),
    n.restore(),
    (n.strokeStyle = "rgba(190,150,60,.9)"),
    (n.lineWidth = 3),
    n.strokeRect(a - h + 6, l - h + 6, r + h * 2 - 12, o + h * 2 - 12));
  let u = 54,
    f = a - u - 16,
    p = a + r + u + 16,
    x = l - u,
    g = l + o + u,
    m = (E, C, I, L = 14) => {
      let F = [];
      for (let R = 0; R <= L; R++) {
        let k = R / L;
        F.push([
          E[0] + (C[0] - E[0]) * k + I.x * Math.sin(k * 7 + I.p) * 6,
          E[1] + (C[1] - E[1]) * k + I.y * Math.sin(k * 6 + I.p) * 6,
        ]);
      }
      return F;
    },
    v = (E, C) => [(E[0] + C[0]) / 2, (E[1] + C[1]) / 2],
    M = {
      tl: [f, x],
      tr: [p, x],
      bl: [f, g],
      br: [p, g],
    },
    _ = [
      [M.tl, v(M.tl, M.tr), "x"],
      [M.tr, v(M.tl, M.tr), "x"],
      [M.bl, v(M.bl, M.br), "x"],
      [M.br, v(M.bl, M.br), "x"],
      [M.tl, v(M.tl, M.bl), "y"],
      [M.bl, v(M.tl, M.bl), "y"],
      [M.tr, v(M.tr, M.br), "y"],
      [M.br, v(M.tr, M.br), "y"],
    ];
  for (let E = 0; E < 3; E++)
    for (let [C, I, L] of _) {
      let F = {
          x: L === "y" ? 1 : 0,
          y: L === "x" ? 1 : 0,
          p: s() * 6,
        },
        R = [C[0] + (s() - 0.5) * 10, C[1] + (s() - 0.5) * 10],
        k = [I[0] + (s() - 0.5) * 30, I[1] + (s() - 0.5) * 30];
      cardGarland(n, m(R, k, F), s, {
        width: 40 + E * 6,
        density: 1.05,
        scale: 1,
      });
    }
  (n.save(), (n.strokeStyle = "rgba(160,120,50,.8)"), (n.lineWidth = 2), n.beginPath());
  let w = 82,
    b = 82,
    y = 1518,
    S = 1118;
  for (let E = 0; E <= 1; E += 0.004) {
    let C = (y - w) * 2 + (S - b) * 2,
      I = E * C,
      L,
      F;
    I < y - w
      ? ((L = w + I), (F = b))
      : (I -= y - w) < S - b
        ? ((L = y), (F = b + I))
        : (I -= S - b) < y - w
          ? ((L = y - I), (F = S))
          : ((I -= y - w), (L = w), (F = S - I));
    let R = Math.sin(E * 420) * 4;
    (E === 0 ? n.moveTo : n.lineTo).call(n, L + (F === b || F === S ? 0 : R), F + (L === w || L === y ? 0 : R));
  }
  (n.stroke(), n.restore());
  for (let E = 0; E < 60; E++) {
    let C = s(),
      I = (y - w) * 2 + (S - b) * 2,
      L = C * I,
      F,
      R;
    (L < y - w
      ? ((F = w + L), (R = b))
      : (L -= y - w) < S - b
        ? ((F = y), (R = b + L))
        : (L -= S - b) < y - w
          ? ((F = y - L), (R = S))
          : ((L -= y - w), (F = w), (R = S - L)),
      cardBerry(n, F + (s() - 0.5) * 10, R + (s() - 0.5) * 10, 4 + s() * 3));
  }
  for (let E of [M.tl, M.tr, M.bl, M.br])
    cardHolly(n, E[0] + (E[0] < 1600 / 2 ? 14 : -14), E[1] + (E[1] < 1200 / 2 ? 12 : -12), s, 1.25);
  for (let E of [v(M.tl, M.bl), v(M.tr, M.br)]) cardHolly(n, E[0], E[1], s, 0.9);
  (cardHolly(n, v(M.tl, M.tr)[0] - 330, x - 4, s, 0.8),
    cardHolly(n, v(M.tl, M.tr)[0] + 330, x - 4, s, 0.8),
    cardBauble(n, 1600 / 2 - 560, x + 10, 40, 26, "#c8202c", s),
    cardBauble(n, 1600 / 2 + 560, x + 10, 60, 30, "#e5a823", s),
    cardBauble(n, 1600 / 2 - 440, x + 14, 70, 22, "#2f7a4a", s),
    cardBauble(n, 1600 / 2 + 460, x + 14, 46, 22, "#c8202c", s));
  for (let [E, C, I] of [
    [130, 220, 16],
    [1450, 250, 12],
    [170, 950, 12],
    [1470, 970, 17],
    [1600 / 2 - 700, 520, 9],
    [1600 / 2 + 710, 680, 9],
  ])
    cardStar(n, E, C, I, s());
  cardBow(n, 1600 / 2, g - 2, 0.8);
}
let sc = {
  photo: null,
  canvas: null,
};
function drawCard(n, { photo: t, name: e = "", title: i = "Happy Holidays" } = {}) {
  if (!sc.canvas || sc.photo !== t) {
    let u = document.createElement("canvas");
    ((u.width = 1600),
      (u.height = 1200),
      paintCard(
        u.getContext("2d", {
          willReadFrequently: !0,
        }),
        t,
      ),
      (sc = {
        photo: t,
        canvas: u,
      }));
  }
  ((n.width = 1600), (n.height = 1200));
  let o = n.getContext("2d");
  o.drawImage(sc.canvas, 0, 0);
  let a = e.trim() ? `${i} from ${e.trim()}` : i;
  ((o.textAlign = "center"), (o.textBaseline = "middle"));
  let l = 104;
  for (o.font = `${l}px Parisienne, cursive`; o.measureText(a).width > 1060 && l > 44; )
    ((l -= 4), (o.font = `${l}px Parisienne, cursive`));
  let c = 160;
  (o.save(),
    (o.shadowColor = "rgba(255,255,255,.95)"),
    (o.shadowBlur = 14),
    (o.lineWidth = 9),
    (o.strokeStyle = "rgba(255,255,255,.9)"),
    (o.lineJoin = "round"),
    o.strokeText(a, 1600 / 2, c),
    o.restore());
  let h = o.createLinearGradient(0, c - l * 0.5, 0, c + l * 0.5);
  (h.addColorStop(0, "#c8202c"),
    h.addColorStop(1, "#8d1018"),
    (o.fillStyle = h),
    o.fillText(a, 1600 / 2, c),
    (o.strokeStyle = "rgba(176,138,60,.85)"),
    (o.lineWidth = 2.5));
  let d = o.measureText(a).width;
  for (let u of [-1, 1]) {
    let f = 800 + u * (d / 2 + 40);
    (o.beginPath(),
      o.moveTo(f, c + 6),
      o.bezierCurveTo(f + u * 60, c - 20, f + u * 120, c + 28, f + u * 190, c + 6),
      o.stroke(),
      cardStar(o, f + u * 208, c + 6, 9, 0.3));
  }
  return n;
}

export {
  prng,
  Sp,
  cardGarland,
  cardBerry,
  cardLeaf,
  cardHolly,
  cardBow,
  cardFlake,
  cardStar,
  cardBauble,
  cardPaper,
  paintCard,
  sc,
  drawCard,
};
