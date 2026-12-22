import { rgbOf, hexOf, CELL, distField } from "./design.js";

let clamp01 = (n, t = 0, e = 1) => (n < t ? t : n > e ? e : n);
let smooth = (n, t, e) => {
  let i = clamp01((e - n) / (t - n));
  return i * i * (3 - 2 * i);
};
let pick = (n) => n[Math.floor(Math.random() * n.length)];
function topColors(n) {
  let t = new Uint32Array(768 * 768);
  for (let e = 0; e < 768 * 768; e++) t[e] = n.topColorAt(e);
  return t;
}
let dp = 35;
let $v = dp * 3 * (dp * 3);
function pp(n) {
  if (n._owned) return n._owned;
  let t = n.owner,
    e = 0;
  for (let o = 0; o < t.length; o++) t[o] && e++;
  let i = new Int32Array(e),
    s = new Uint8Array(e),
    r = new Float64Array(n.steps.length);
  for (let o = 0, a = 0; o < t.length; o++) t[o] && ((i[a] = o), (s[a++] = t[o] - 1), r[t[o] - 1]++);
  return (n._owned = {
    idx: i,
    st: s,
    own: r,
  });
}
let hu = (n) => {
  let t = new Int16Array(n.steps.length * 3);
  return (
    n.steps.forEach((e, i) => {
      let [s, r, o] = rgbOf(hexOf(e.color));
      ((t[i * 3] = s), (t[i * 3 + 1] = r), (t[i * 3 + 2] = o));
    }),
    t
  );
};
function mp(n) {
  if (n._pairs) return n._pairs;
  let t = new Int16Array(n.steps.length).fill(-1);
  return (
    n.steps.forEach((e, i) => {
      if (e.kind !== "outline") return;
      let s = n.steps.findIndex((r, o) => o > i && r.kind === "flood" && r.group === e.group);
      s >= 0 && (t[i] = s);
    }),
    (n._pairs = t)
  );
}
let lu = (n, t, e) => {
  let i = (n & 255) - t[e],
    s = ((n >> 8) & 255) - t[e + 1],
    r = ((n >> 16) & 255) - t[e + 2];
  return 2 * i * i + 4 * s * s + 3 * r * r < $v;
};
function gp(n, t, e, i, s, r) {
  if (i && lu(i, s, e * 3)) return !0;
  let o = r[e];
  if (o < 0 || !i || !lu(i, s, o * 3)) return !1;
  let a = n.outlineColorAt?.(t);
  return !!a && lu(a, s, e * 3);
}
function scoreSteps(n, t, e) {
  let { idx: i, st: s, own: r } = pp(t),
    o = new Float64Array(t.steps.length),
    a = hu(t),
    l = mp(t);
  for (let c = 0; c < i.length; c++) {
    let h = i[c],
      d = e ? e[h] : n.topColorAt(h);
    gp(n, h, s[c], d, a, l) && o[s[c]]++;
  }
  return Array.from(r, (c, h) => (c ? o[h] / c : 0));
}
let ProgressScan = class {
  constructor(t, e) {
    ((this.sim = t),
      (this.design = e),
      (this.pos = 0),
      (this.running = !1),
      (this.lastRev = -1),
      (this.startRev = -1),
      (this.hit = new Float64Array(e.steps.length)),
      (this.rgb = hu(e)),
      (this.pairs = mp(e)));
  }
  restart() {
    ((this.running = !1), (this.pos = 0), (this.lastRev = -1));
  }
  pump(t) {
    let e = this.sim;
    if (!this.running) {
      if (e.rev === this.lastRev) return null;
      ((this.running = !0), (this.pos = 0), (this.startRev = e.rev), this.hit.fill(0), (this.rgb = hu(this.design)));
    }
    let { idx: i, st: s, own: r } = pp(this.design),
      { hit: o, rgb: a, pairs: l } = this,
      c = performance.now(),
      h = this.pos;
    for (; h < i.length; ) {
      let d = Math.min(i.length, h + 1024);
      for (; h < d; h++) {
        let u = e.topColorAt(i[h]);
        gp(e, i[h], s[h], u, a, l) && o[s[h]]++;
      }
      if (performance.now() - c > t) break;
    }
    return (
      (this.pos = h),
      h < i.length ? null : ((this.running = !1), (this.lastRev = this.startRev), Array.from(r, (d, u) => (d ? o[u] / d : 0)))
    );
  }
};
function xp(n, t, e, i) {
  let s = {
      inside: 0,
      covered: 0,
      off: 0,
      stray: 0,
      strayCells: 0,
      globs: 0,
    },
    r = (u) => n.T0[u] + n.Bh[u] + n.W[u] > 0.005,
    o = t.cookieCells,
    a = 0,
    l = 0,
    c = 0,
    h = 0,
    d = 0;
  for (let u = 0; u < 768 * 768; u++)
    (t.owner[u] && d++, r(u) && (n.inside[u] ? (a++, t.steps.length && !t.owner[u] && c++) : l++, n.Bh[u] > 0.15 && h++));
  return (
    (s.coveredIn = a),
    (s.coverFrac = a / o),
    (s.offCells = l),
    (s.offArea = l * CELL * CELL),
    (s.stray = c),
    (s.strayFrac = d ? c / d : 0),
    (s.globs = h),
    (s.targetCells = d),
    s
  );
}
function yp(n, t) {
  let e = distField(t),
    i = 0.05 / CELL,
    s = 0.1 / CELL,
    r = 0,
    o = 0,
    a = 0,
    l = 0,
    c = 0,
    h = 0,
    d = 0;
  for (let p = 2; p < 766; p++)
    for (let x = 2; x < 766; x++) {
      let g = p * 768 + x;
      if (!t[g] || e[g] < i) continue;
      d++;
      let m = n.T0[g];
      if (m < 0.006 && n.Bh[g] < 0.01) {
        o++;
        continue;
      }
      (t[g + 1] && t[g + 768] && ((c += Math.abs(n.T0[g + 1] - m) + Math.abs(n.T0[g + 768] - m)), h++),
        e[g] > s && (r++, (a += m), (l += m * m)));
    }
  if (!r)
    return {
      holes: d ? o / d : 1,
      cv: 1,
      rough: 1,
      n: d - o,
      mean: 0,
    };
  let u = a / r,
    f = Math.sqrt(Math.max(0, l / r - u * u));
  return {
    holes: o / d,
    cv: u ? f / u : 1,
    rough: h ? c / h / 2 : 0,
    n: d - o,
    mean: u,
  };
}
function _p(n) {
  let t = n.cvLen > 0.5 ? n.devLen / n.cvLen : 0;
  return {
    wob: t,
    val: clamp01(1 - smooth(0.03, 0.11, t) * 0.9),
  };
}
let Hi = (n, t, e, i, s) => [n, t, e, i, s];
let Zv = {
  cover: Hi(
    [
      "That is not a decorated cookie. That is a naked cookie with a rumor of icing.",
      "I have seen more frosting on a Hallmark movie's sad uncle. Did you run out of ambition or buttercream?",
      "Bestie. The cookie is basically still naked. Santa is looking away.",
    ],
    [
      "Patches of color, patches of cookie. It looks like the icing lost a custody battle.",
      "Whole continents of bare cookie. Did the frosting flee the scene on foot?",
      "I've seen snowmen cover more ground in July.",
    ],
    [
      "Decent coverage, if you ignore the bald spots. And I never ignore bald spots.",
      'Mostly covered. "Mostly" is also what we say about your cooking.',
      "Half the cookie is dressed, half is a cry for help. Pick a side.",
    ],
    [
      "Nearly there. Nearly is also what Santa says about your name on the nice list.",
      "Good coverage, a few sad gaps. I will be thinking about them tonight.",
      "Pretty full. Fine. I am not clapping, but I am nodding.",
    ],
    [
      "Wall-to-wall icing. Annoyingly competent. I hate it.",
      "Perfect coverage. Who are you and what did you do with my friend?",
      "Fully dressed, no gaps. Okay show-off.",
    ],
  ),
  lines: Hi(
    [
      "The design is somewhere in there, hiding. Possibly in witness protection.",
      "This looks like the stencil and the cookie had a disagreement and neither was invited back.",
      "If this was the plan, the plan was chaos. Merry Chaos-mas.",
    ],
    [
      "Your colors went where they wanted to. Free-spirited. Wrong, but free-spirited.",
      "I can see what you were going for. I just can't see how you got here.",
      "The stencil was a suggestion, I see. A suggestion you thoroughly ignored.",
    ],
    [
      "Recognizable, if I squint, tilt my head, and have had two eggnogs.",
      "Some lines hit, some lines missed. Like your Secret Santa gifts.",
      "Close enough to count, far enough to hurt.",
    ],
    [
      "Pretty faithful to the design. A few wobbles that I will mention at the holiday party.",
      'Mostly in the lines. The operative word being "mostly".',
      "Nice. I only found four things to complain about.",
    ],
    [
      "You stayed in the lines like a kindergartner who actually wanted the sticker. Impressive.",
      "Surgical precision. Are you secretly an elf?",
      "That is genuinely clean. I am suspicious and a little proud.",
    ],
  ),
  flood: Hi(
    [
      "Lumpy, ridged, cratered. It looks like the surface of a very sad moon.",
      "This isn't flooding, it's a gravel driveway in a snowstorm.",
      "Did you flood the cookie or just spill the bag on it and walk away?",
    ],
    [
      "I can see every single pass you made. Like tire tracks in the snow, but less magical.",
      "Streaky and uneven. It looks like it was iced in a moving sleigh.",
      "The thickness is all over the place. Some spots a whisper, some spots a snowdrift.",
    ],
    [
      "Smooth-ish. Smooth-ish is not a word we use for royal icing.",
      `A few ridges, a few holes, a lot of "I'll just leave it".`,
      "It's fine. It's a participation trophy kind of fine.",
    ],
    [
      "Pretty smooth. I found only a couple of tracks and a pothole. I'm a monster for noticing.",
      "Good flood! Mostly glassy. The ridges are tiny, like your attention span.",
      "Nice and even, apart from a bump I will never let go.",
    ],
    [
      "Glassy, even, bakery-case smooth. I wanted to find flaws and I am furious.",
      "That finish is silky. Have you been practicing in secret?",
      "Flawless flood. Frosty himself would be jealous.",
    ],
  ),
  pipe: Hi(
    [
      "Your piping speed is the opposite of control. You steered that bag like a shopping cart with one bad wheel.",
      "Garden hose, spaghetti, garden hose, spaghetti. Pick a width and commit.",
      "Puddles everywhere. You paused so often I thought you were praying to the frosting gods.",
    ],
    [
      'The line goes from "thread" to "sausage" and back. Like your emotions at a family dinner.',
      "Every time you slowed down, the icing piled up. It's a stream, not a hostage situation. Keep moving!",
      "You stopped to think about it mid-line. The cookie noticed. The cookie has the receipts.",
    ],
    [
      "Okay line work. Some thick, some thin, all slightly emotional.",
      "Not a terrible hand, not a good one either. Very Switzerland.",
      "You found a rhythm sometimes. Sometimes!",
    ],
    [
      "Steady hands, mostly. The bag and you are on speaking terms.",
      "Good pace. Glide, glide, lift. You almost look trained.",
      "Nice consistency. I may have to like you today.",
    ],
    [
      "Perfectly even lines. Are you a robot? Blink twice if you're a robot.",
      "Textbook piping. Gordon Ramsay just got a little teary.",
      "Smooth, steady, consistent. Disgusting. I love it.",
    ],
  ),
  detail: Hi(
    [
      "The details: missing. Not a dot, not a line. Just vibes.",
      "You skipped the fun part. The fun part! That's the whole point!",
      "Zero finishing touches. This cookie has no personality, like a fruitcake.",
    ],
    [
      "The little details are bigger, smaller, and further away than they should be. Impressive in a bad way.",
      "The eyes look like they're seeing something they shouldn't. Santa should call someone.",
      "Dots that are definitely not where the dots go.",
    ],
    [
      "Some details landed. Some are in the wrong zip code.",
      'Cute-ish. In a "my niece did this" kind of way. I mean that as a compliment. Mostly.',
      "Half of the details are great and half are... courageous.",
    ],
    [
      "The details are sharp. I'm annoyed at how much I like the little dots.",
      "Tiny but mighty. A few strays, but the charm is real.",
      "Nice touches. That snowman has a face and a personality, unlike you at 7am.",
    ],
    [
      "Every dot, every line, exactly where it should be. Frosty is blushing.",
      "Meticulous little details. I would put this in a bakery window.",
      "Pixel perfect. Elves would hire you tomorrow.",
    ],
  ),
  tidy: Hi(
    [
      "Frosting on the mat, frosting on the counter, frosting on your soul. Clean as you go, goblin.",
      "It looks like a snowman exploded near the cookie. In a bad way.",
      "This is why we can't have nice things. Or white countertops.",
    ],
    [
      "Stray frosting everywhere. Did you pipe with your elbows?",
      "Lots of drips and blobs. Who hurt you? Was it the bag?",
      "A real mess. The mat is filing a complaint.",
    ],
    [
      "A little messy. I'm not saying you're a chaos goblin, but the mat is.",
      "Some drips, some globs. Cute. Chaotic. Very you.",
      "Not spotless, not a crime scene. Right in the middle, like most of your opinions.",
    ],
    [
      "Pretty clean. A drip or two I'll be bringing up at dinner.",
      "Tidy! Only a smudge. Someone has been watching baking shows.",
      "Nice and neat. Mom would be so proud and then find one tiny smear.",
    ],
    [
      "Spotless. You could eat off that mat. In fact, please do not.",
      "Immaculate. Do you also alphabetize your sprinkles?",
      "No mess at all. I'm suspicious, but impressed.",
    ],
  ),
  neat: Hi(
    [
      "Icing over the edge, down the side, onto the mat. This is a crime scene with sprinkles.",
      "Your icing wandered off the cookie like it had somewhere better to be.",
      "The edge is a suggestion you didn't take.",
    ],
    [
      "Wobbly edges and spill-overs. Looks like the icing was in a hurry to leave the party.",
      "Lots of icing off the cookie. The mat got a free snack.",
      "You hit the edge like a sleigh landing without a runway.",
    ],
    [
      "Some edges are crisp, some are... emotional.",
      "The edge work is okay if you're the kind of person who hangs pictures crooked.",
      "Passable edges. I'll allow it with a sigh.",
    ],
    [
      "Crisp edges with only a couple of runaways.",
      "Nice outline work. A tiny spill I forgive. This time.",
      "Clean edge. You pay attention to the borders. Unlike your lawn.",
    ],
    [
      "Razor-sharp edges. Someone has done this before.",
      "Beautifully clean borders. The cookie is basically wearing a tuxedo.",
      "Perfect edges. I see you, perfectionist.",
    ],
  ),
  design: Hi(
    [
      "One color, no outline, no ideas. This is not a design, it's a beige apology.",
      "You made a cookie with the creative energy of a Monday meeting.",
      "I've seen more imagination in a fruit basket.",
    ],
    [
      "Some color, no plan. It reads like abstract art. Bad abstract art. Mine, probably.",
      "The palette is fighting itself. Somebody call a decorator.",
      'Interesting. By "interesting" I mean "why".',
    ],
    [
      "A real attempt at a design! The bones are there. Some of the bones are broken.",
      "A couple of colors, a couple of ideas. It's a start.",
      "Cute concept. Execution needs a nap.",
    ],
    [
      "Nice color story and decent layering. I might actually post this.",
      "The palette works. The layers work. I'm shocked.",
      "This is genuinely nice. Who taught you? Do not tell me it was a YouTube short.",
    ],
    [
      "Layered, colorful, intentional. That is a bakery-window cookie.",
      "Gorgeous palette and layering. Santa wants to commission one.",
      "Absolute holiday magazine cover. I'm framing it.",
    ],
  ),
  even: Hi(
    [
      "Sugar in one pile and a desert everywhere else. Two continents, zero harmony.",
      "It looks like a snowball fight happened on only one side of the cookie.",
      'A very bold approach to "evenly".',
    ],
    [
      "Lumpy sugar, big bald patches. It's like frost on a windshield, but worse.",
      "Some spots are a blizzard, some spots are Arizona.",
      "You shook like you were scared of the cookie.",
    ],
    [
      "Reasonably spread, with a couple of bare spots I couldn't stop staring at.",
      "Mostly even. The empty patches are judging you.",
      "It's fine. Like a gas station fruitcake. It's fine.",
    ],
    [
      "Nicely spread, a few thin bits. Good shaking rhythm!",
      "Pretty even coverage. Your wrist has been to the gym.",
      "Almost uniformly sparkly. I'm nodding.",
    ],
    [
      "A perfect even dusting of sugar. It's like a snow globe had a baby with a cookie.",
      "Immaculate, even sparkle. Texture goals.",
      "Flawless sugar blanket. I'd like to see your CV.",
    ],
  ),
  aim: Hi(
    [
      "More sugar on the mat than the cookie. The mat is thrilled. The cookie is not.",
      "You aimed like a drunk elf with a nail gun. So much sugar, so little cookie.",
      "Counter: sugared. Cookie: confused.",
    ],
    [
      "A lot of sugar missed. The cleanup crew has been notified.",
      "Your sugar went everywhere except where it was told. Rebellious. Very you.",
      "The mat has a nice dusting now. The cookie is jealous.",
    ],
    [
      "Some stray sugar. The edges of the mat look like a small snowstorm.",
      "Okay aim. Not great. Some sugar went on a vacation.",
      "Decent aim. If the target was the entire kitchen.",
    ],
    [
      "Good aim, only a little overshoot.",
      "Pretty on target! A few strays that I will be mentioning in my memoir.",
      "Nicely contained sugar. Somebody has control.",
    ],
    [
      "Every grain on the cookie. You are legitimately frightening.",
      "Zero waste. You are a sugar sniper.",
      "Perfect aim. Santa is putting you on the list. The good list.",
    ],
  ),
  sparkle: Hi(
    [
      "Barely a dusting. A cookie that's afraid of its own shadow.",
      "Not enough sugar. This is a naked cookie in a cold room.",
      "Did you run out of sugar or just courage?",
    ],
    [
      "A thin sprinkle. It looks like someone breathed on it.",
      "I've seen more sugar on a morning cereal bowl.",
      "Light. Very light. Like your commitment to bake.",
    ],
    [
      "A decent sparkle, could be more crunchy.",
      "Okay sugar crust. I would eat it. Not brag about it.",
      'Somewhere between "dusting" and "snow day".',
    ],
    [
      "Lovely sparkle, plenty of crunch.",
      "That's a proper sugar crust. Mm.",
      "Sparkly! The cookie looks like it's ready for a snow party.",
    ],
    [
      "Maximum sparkle. That cookie belongs on a Christmas card.",
      "A glorious, glittering crust. I'm jealous of a cookie.",
      "Dense, even, sparkly. The cookie is wearing a tiara.",
    ],
  ),
};
let Jv = [
  [
    25,
    [
      'Santa has reviewed your work and has added you to a special list. Not the nice one. Not even the naughty one. A new list titled "Please Stop".',
      "I love you. I do. But this is the kind of cookie you leave out for a reindeer you hate.",
      "Seen from a distance, this cookie looks like a mistake. Up close, it looks like a cry for help.",
    ],
  ],
  [
    45,
    [
      "It's... a cookie. It has icing. It exists. Bold of you to call it Christmas.",
      "This is the cookie equivalent of a participation ribbon and a pitying smile.",
      "The elves are whispering. Never a good sign. Not even in the workshop.",
    ],
  ],
  [
    62,
    [
      "Not bad! Not good! A cookie that would survive a school bake sale, barely.",
      `Cute effort. I would eat it, I would not frame it. Let's say you're on the "Nice-ish" list.`,
      "There is potential. There is also a pile of frosting that looks like a mistake.",
    ],
  ],
  [
    78,
    [
      "Okay, now we're talking. A few crimes against icing, but overall: festive and respectable.",
      "Solid work. I'm pretending not to be impressed, but I'm impressed.",
      "Nice list! A few smudges, but the vibe is immaculate. I'd buy this at a bakery. Mostly.",
    ],
  ],
  [
    90,
    [
      "That is a very good cookie. Who are you? What have you done with my friend who ate the frosting straight from the bag?",
      "Professional-grade. Gingerbread Gordon is smiling. In secret. Don't tell him I said that.",
      "Bakery-window worthy. The elves are taking notes.",
    ],
  ],
  [
    101,
    [
      'Santa just texted: "Who made this? I need them at the workshop." Flawless. Obnoxious. Perfect.',
      "I have no notes. I looked for flaws. I got nothing. I'm a little scared of you now.",
      "Elite. Legendary. The Mrs. Claus Test passed with a bow on top.",
    ],
  ],
];
let Kv = [
  [25, "Grinch in Training"],
  [45, "Elf on a Bad Day"],
  [62, "Nice-ish Baker"],
  [78, "Cookie Cadet"],
  [90, "Head Elf"],
  [101, "Santa's Pastry Chef"],
];
let jv = [
  [30, "NAUGHTY LIST"],
  [50, "COAL FOR YOU"],
  [65, "NICE-ISH"],
  [80, "NICE LIST"],
  [92, "GOLD STAR"],
  [101, "WORKSHOP WORTHY"],
];
let Qv = [
  [30, ["Next year, Santa is leaving you a gift card for a bakery.", "Your cookie has been returned to sender. Postage due."]],
  [50, ["The reindeer would eat it. Reluctantly. After sniffing it for a minute.", "Honestly? I'd re-gift it."]],
  [65, ["I'd eat it at 2 a.m. and tell nobody.", "Good enough for the office cookie swap, where nobody looks closely."]],
  [
    80,
    [
      "Put this one on the cookie plate and watch it disappear first.",
      "You're getting one marshmallow in your cocoa. A whole one.",
    ],
  ],
  [
    92,
    [
      "Add this to your holiday card. You've earned the bragging rights.",
      "Two marshmallows in your cocoa tonight. Don't tell anyone.",
    ],
  ],
  [
    101,
    [
      "Your cocoa has three marshmallows. And a candy cane. And my respect.",
      "I'm putting this in a frame. Nobody is allowed to eat it. Nobody.",
    ],
  ],
];
let tM = (n) => (n < 0.15 ? 0 : n < 0.4 ? 1 : n < 0.65 ? 2 : n < 0.85 ? 3 : 4);
let eM = (n, t) => pick(Zv[n][tM(t)]);
function du(n, t, e, i) {
  let s = n.reduce((a, l) => a + l.pts, 0),
    r = 100 * Math.pow(clamp01(s / 100), 1.4);
  (t != null && (r = Math.min(r, t)), (r = Math.round(clamp01(r, 1, 100))));
  let o = (a) => a.find(([l]) => r <= l) || a[a.length - 1];
  return {
    parts: n,
    total: r,
    raw: Math.round(s),
    missing: e,
    mode: i,
    title: o(Kv)[1],
    stamp: o(jv)[1],
    verdict: pick(o(Jv)[1]),
    zinger: pick(o(Qv)[1]),
  };
}
let ni = (n, t, e, i, s, r) => {
  let o = clamp01(i);
  return {
    key: n,
    name: t,
    max: e,
    val: o,
    pts: o * e,
    extra: s,
    comment: r || eM(n, o),
  };
};
function judgeStencil(n, t, e) {
  n.settleAll();
  let i = topColors(n),
    s = scoreSteps(n, t, i),
    r = xp(n, t, i, e),
    o = t.steps,
    a = 0,
    l = 0,
    c = 0,
    h = 0,
    d = [];
  o.forEach((b, y) => {
    let S = Math.sqrt(b.cells),
      E = b.kind === "line" || b.kind === "dots" || b.kind === "text";
    ((a += S),
      (l += S * s[y]),
      E && ((c += S), (h += S * s[y])),
      s[y] < 0.35 && b.kind !== "outline" && d.push(b.label.toLowerCase()));
  });
  let u = a ? l / a : 0,
    f = c ? h / c : 1,
    p = clamp01(1 - r.strayFrac * 6.5) * (0.4 + 0.6 * smooth(0.05, 0.5, u)),
    x = {
      n: 0,
      cv: 0,
      rough: 0,
      holes: 0,
    };
  {
    let b = 0,
      y = 0;
    (o.forEach((S, E) => {
      if (!(S.kind === "flood" && S.tool === "flood")) return;
      let C = new Uint8Array(768 * 768);
      for (let L = 0; L < C.length; L++) C[L] = S.mask[L] && t.owner[L] === E + 1 ? 1 : 0;
      let I = yp(n, C);
      I.n < 150 || ((x.n += I.n), (b += I.n), (x.cv += I.cv * I.n), (x.rough += I.rough * I.n), (x.holes += I.holes * I.n));
    }),
      b ? ((x.cv /= b), (x.rough /= b), (x.holes /= b)) : ((x.cv = 1), (x.rough = 1), (x.holes = 1)));
  }
  let g =
      x.n < 800
        ? u * 0.2
        : clamp01(1 - smooth(0.05, 0.4, x.cv) * 0.55 - smooth(0.0012, 0.008, x.rough) * 0.4 - smooth(0.01, 0.2, x.holes) * 0.5),
    m = _p(e),
    v = smooth(0.01, 0.12, u),
    M = clamp01(1 - smooth(0.02, 1.2, r.offArea) * 0.8 - smooth(0, 140, r.globs) * 0.3) * v,
    _ = [
      ni("cover", "Color & coverage", 30, u, `${Math.round(u * 100)}% of the design matches`),
      ni("lines", "Staying in the lines", 20, p, `${Math.round(r.strayFrac * 100)}% stray icing`),
      ni(
        "flood",
        "Flood finish",
        15,
        g,
        x.n < 800 ? "barely any flooding" : `variation ${Math.round(x.cv * 100)}%, ${Math.round(x.holes * 100)}% bald`,
      ),
      ni(
        "pipe",
        "Piping control",
        10,
        m.val * v,
        v < 0.3 ? "not enough icing to judge" : `line width wobbles ${Math.round(m.wob * 100)}%`,
      ),
      ni("detail", "Details & finishing", 15, f * smooth(0.02, 0.2, u), `${Math.round(f * 100)}% of details`),
      ni(
        "tidy",
        "Tidiness",
        10,
        M,
        v < 0.3
          ? "clean because nothing happened"
          : r.offArea > 0.02
            ? `${r.offArea.toFixed(2)} sq in off the cookie`
            : "spotless",
        v < 0.3 ? "Clean because you did nothing. That is not tidiness, that is laziness." : null,
      ),
    ],
    w = d.length >= 4 ? 52 : d.length >= 2 ? 68 : d.length >= 1 ? 86 : null;
  return du(_, w, d, "stencil");
}
function judgeFree(n, t, e) {
  n.settleAll();
  let i = topColors(n),
    s = xp(n, t, i, e),
    r = t.cookieCells,
    o = new Map(),
    a = 0,
    l = 0;
  for (let E = 0; E < 768 * 768; E++) {
    let C = i[E];
    if (!C || !n.inside[E]) continue;
    let I = ((C & 255) >> 5) + "." + (((C >> 8) & 255) >> 5) + "." + (((C >> 16) & 255) >> 5);
    (o.set(I, (o.get(I) || 0) + 1), n.Bh[E] > 0.02 && a++, n.T0[E] > 0.01 && l++);
  }
  let c = [...o.values()].filter((E) => E > r * 0.01).length,
    h = new Uint8Array(768 * 768);
  for (let E = 0; E < 768 * 768; E++) h[E] = n.T0[E] > 0.006 && n.inside[E] ? 1 : 0;
  let d = yp(n, h),
    u = smooth(0.12, 0.88, s.coverFrac),
    f = s.coveredIn / Math.max(1, s.coveredIn + s.offCells),
    p = clamp01(f * 1.6 - 0.6) * (0.3 + 0.7 * smooth(0.05, 0.4, s.coverFrac)),
    x =
      d.n < 800
        ? 0.1
        : clamp01(1 - smooth(0.05, 0.4, d.cv) * 0.55 - smooth(0.0012, 0.008, d.rough) * 0.4 - smooth(0.01, 0.2, d.holes) * 0.5),
    g = _p(e),
    m = clamp01((c - 1) / 3),
    v = (a > r * 0.003 ? 0.4 : 0) + (l > r * 0.2 ? 0.35 : 0) + (c >= 3 ? 0.25 : 0),
    M = clamp01(m * 0.55 + v * 0.6),
    _ = smooth(0.01, 0.12, s.coverFrac),
    w = clamp01(1 - smooth(0.02, 1.2, s.offArea) * 0.8 - smooth(0, 140, s.globs) * 0.3) * _,
    b = _ < 0.3,
    y = [
      ni("cover", "Coverage", 25, u, `${Math.round(s.coverFrac * 100)}% of the cookie is iced`),
      ni(
        "neat",
        "Neat edges",
        20,
        p,
        b ? "nothing to judge" : `${Math.round((1 - f) * 100)}% off the cookie`,
        b ? "No icing, no edges. A blank cookie has nothing to be neat about." : null,
      ),
      ni("flood", "Flood finish", 15, x, d.n < 800 ? "no flood to speak of" : `variation ${Math.round(d.cv * 100)}%`),
      ni(
        "pipe",
        "Piping control",
        15,
        g.val * _,
        b ? "not enough icing to judge" : `line width wobbles ${Math.round(g.wob * 100)}%`,
      ),
      ni("design", "Color & design", 15, M, `${c} colors, ${a > r * 0.003 ? "outlined" : "no outlines"}`),
      ni(
        "tidy",
        "Tidiness",
        10,
        w,
        b ? "clean because nothing happened" : s.offArea > 0.02 ? `${s.offArea.toFixed(2)} sq in on the mat` : "spotless",
        b ? "Clean because you did nothing. That is not tidiness, that is laziness." : null,
      ),
    ],
    S = s.coverFrac < 0.05 ? 20 : null;
  return du(y, S, [], "free");
}
function judgeSugar(n, t, e) {
  let i = t.cookieCells,
    s = 10,
    r = new Float64Array(s * s),
    o = 0,
    a = 0,
    l = 0,
    c = {
      red: 0,
      green: 0,
    },
    h = 768,
    d = 0,
    u = 768,
    f = 0;
  for (let F = 0; F < 768; F++)
    for (let R = 0; R < 768; R++) {
      let k = F * 768 + R;
      if (!(n.Bh[k] < 0.004))
        if (n.inside[k]) {
          (o++, (l += n.Bh[k]), r[Math.min(s - 1, ((F / 768) * s) | 0) * s + Math.min(s - 1, ((R / 768) * s) | 0)]++);
          let V = n.Cb[k];
          ((V & 255) > ((V >> 8) & 255) ? c.red++ : c.green++,
            R < h && (h = R),
            R > d && (d = R),
            F < u && (u = F),
            F > f && (f = F));
        } else a++;
    }
  let p = o / i,
    x = 0,
    g = 0,
    m = 0,
    v = 0;
  for (let F = 0; F < r.length; F++) {
    let R = F % s,
      k = (F / s) | 0,
      V = 0;
    for (let D = 0; D < 40; D++) {
      let B = Math.floor(((R + Math.random()) / s) * 768),
        O = Math.floor(((k + Math.random()) / s) * 768);
      n.inside[O * 768 + B] && V++;
    }
    V < 24 || (x++, (g += r[F]), (m += r[F] * r[F]), r[F] < (768 / s) * (768 / s) * 0.35 * (V / 40) * 0.5 && v++);
  }
  let M = x ? g / x : 0,
    _ = x ? Math.sqrt(Math.max(0, m / x - M * M)) : 0,
    w = M ? _ / M : 1,
    b = clamp01(1 - smooth(0.1, 0.7, w)) * clamp01(1 - (v / Math.max(1, x)) * 1.4) * smooth(0.1, 0.5, p),
    y = smooth(0.1, 0.9, p),
    S = e.total || 1,
    E = clamp01((o * 0.9) / (o * 0.9 + a + 1)),
    C = smooth(0.5, 1.6, o ? l / o / 0.016 : 0) * smooth(0.2, 0.7, p),
    I = [
      ni("cover", "Coverage", 40, y, `${Math.round(p * 100)}% of the cookie is sugared`),
      ni("even", "Even sprinkle", 30, b, `${v} bare patches`),
      ni("aim", "Aim", 20, E, a ? `${Math.round((a / Math.max(1, o + a)) * 100)}% fell on the mat` : "every grain on the cookie"),
      ni("sparkle", "Sparkle", 10, C, `${Math.round((l / Math.max(1, o) / 0.016) * 100)}% crunch`),
    ],
    L = du(I, p < 0.05 ? 15 : null, [], "sugar");
  return ((L.colors = c), L);
}

export {
  clamp01,
  smooth,
  pick,
  topColors,
  dp,
  $v,
  pp,
  hu,
  mp,
  lu,
  gp,
  scoreSteps,
  ProgressScan,
  xp,
  yp,
  _p,
  Hi,
  Zv,
  Jv,
  Kv,
  jv,
  Qv,
  tM,
  eM,
  du,
  ni,
  judgeStencil,
  judgeFree,
  judgeSugar,
};
