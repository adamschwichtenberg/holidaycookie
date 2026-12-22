let _n = new Uint8Array(512);
let Eo = new Float32Array(256);
(() => {
  let n = 1337,
    t = () => (n = (n * 1664525 + 1013904223) >>> 0) / 4294967296,
    e = Array.from(
      {
        length: 256,
      },
      (i, s) => s,
    );
  for (let i = 255; i > 0; i--) {
    let s = Math.floor(t() * (i + 1));
    [e[i], e[s]] = [e[s], e[i]];
  }
  for (let i = 0; i < 512; i++) _n[i] = e[i & 255];
  for (let i = 0; i < 256; i++) Eo[i] = t();
})();
let Hf = (n) => n * n * n * (n * (n * 6 - 15) + 10);
function vnoise(n, t) {
  let e = Math.floor(n),
    i = Math.floor(t),
    s = n - e,
    r = t - i,
    o = e & 255,
    a = i & 255,
    l = Eo[_n[_n[o] + a]],
    c = Eo[_n[_n[o + 1] + a]],
    h = Eo[_n[_n[o] + a + 1]],
    d = Eo[_n[_n[o + 1] + a + 1]],
    u = Hf(s),
    f = Hf(r);
  return l + (c - l) * u + (h - l) * f + (l - c - h + d) * u * f;
}
function fbm(n, t, e = 4) {
  let i = 0,
    s = 0.5,
    r = 1;
  for (let o = 0; o < e; o++) ((i += s * vnoise(n * r, t * r)), (r *= 2.03), (s *= 0.5));
  return i / (1 - Math.pow(0.5, e));
}

export { _n, Eo, Hf, vnoise, fbm };
