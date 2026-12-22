// The opening picture. It is a photograph of the finished scene, so the menu costs nothing to show:
// one background, plus a small patch for whichever cookie is chosen. Runs before anything else loads.
window.HERO = (() => {
  const { images, at } = window.BAKED.hero;
  const root = document.getElementById('hero'),
    upright = matchMedia('(max-aspect-ratio: 21/20)');
  let id = 'clippy',
    frame = null,
    front = null;
  const shape = () => (upright.matches ? 'tall' : 'wide');
  const picture = (key) => {
    const i = new Image();
    i.src = images[key];
    i.alt = '';
    return i;
  };
  const patch = (fade) => {
    const key = `${shape()}-${id}`,
      i = picture(key),
      [x, y, w, h] = at[key];
    i.style.cssText = `left:${x}%;top:${y}%;width:${w}%;height:${h}%`;
    const old = front;
    front = i;
    if (!fade) return (old?.remove(), frame.append(i));
    i.className = 'in';
    // swap only once the new one is decoded, so nothing ever flashes
    i.decode()
      .catch(() => {})
      .then(() => {
        if (front !== i) return;
        for (const e of [...frame.children].slice(1)) (e.classList.add('gone'), setTimeout(() => e.remove(), 260));
        frame.append(i);
      });
  };
  const build = () => {
    frame = document.createElement('div');
    frame.className = 'frame ' + shape();
    const back = picture(shape());
    frame.append(back);
    root.replaceChildren(frame);
    front = null;
    patch(false);
  };
  upright.addEventListener('change', build);
  build();
  return {
    show(next, instant) {
      const same = next === id;
      id = next;
      if (!same) patch(!instant && !root.classList.contains('off'));
      root.classList.remove('off');
    },
    hide: () => root.classList.add('off'),
    get hidden() {
      return root.classList.contains('off');
    },
  };
})();
