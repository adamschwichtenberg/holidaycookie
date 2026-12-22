import { UI } from './ui.js';
import { World } from './world.js';
import { Game } from './game.js';
import { makeAutoplayer } from './auto.js';
import { COLORS, rgbOf } from './design.js';
import { pack } from './sim.js';

const painted = () => new Promise((d) => requestAnimationFrame(() => setTimeout(d, 0)));

(async () => {
  // The menu is a picture and some buttons: it is up before any 3D exists.
  const ui = new UI();
  const game = new Game(ui);
  game.openHome(false);
  await painted();
  await painted();
  // The stage is then set quietly behind it. Pressing Start early simply waits for this.
  let world;
  try {
    world = new World(document.getElementById('c'));
  } catch {
    game.fail('This needs WebGL 2. Turn on hardware acceleration in your browser settings, then reload.');
    return;
  }
  const progress = (p, label) => ui.progress(p, label);
  await world.init(progress);
  await game.attach(world, progress);
  // Test and baking hook
  window.__hcd = {
    game,
    ui,
    w: world,
    sim: game.sim,
    disp: game.disp,
    layer: game.layer,
    get design() {
      return game.design;
    },
    tick: (e, dt = 1 / 60) => game.step(dt, e),
    autoplay: (o) => makeAutoplayer(window.__hcd, o),
    palIds: Object.entries(COLORS).map(([k, v]) => [k, pack(...rgbOf(v[1])) >>> 0]),
    ready: true,
  };
})();
