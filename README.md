# Holiday Cookie Designer

A 3D cookie decorating game. Pick a cookie, pipe the outlines, flood them with royal icing, then let Gingerbread Gordon judge it and turn it into a Christmas card.

`index.html` is the whole game in one file, with pictures, fonts and music built in. GitHub Pages serves it as is.

## Making changes

Edit the files in `source/`, not `index.html`, which is generated.

```
cd source
npm install
npm run build
```

That rewrites `index.html`.

| Folder | What is in it |
|---|---|
| `source/src` | The game: `game.js` runs it, `world.js` draws it, `kitchen.js` and `props.js` build the table, `sim.js` is the icing, `ui.js` and `style.css` are the menus |
| `source/assets` | Pictures made in advance: the opening scene, finished cookies and tool icons |
| `source/music` | The six songs. Adding or renaming one also means editing `TRACKS` in `source/src/audio.js` |

Press F while decorating to see the frame rate and which graphics chip the browser is using.

## Credits

- 3D: [three.js](https://threejs.org) (MIT)
- Fonts: Oleo Script, Rosario and Parisienne (SIL Open Font License)
- Songs: traditional carols in the public domain, arranged for this game
- Piano: Salamander Grand Piano V3 by Alexander Holm (CC BY 3.0), retuned
- Drum reverb: EMT 140 plate impulse response by Greg Hopkins (CC BY)
- Brushes: Swirly Drums (CC0)
- Bass: MuseScore General by S. Christian Collins (MIT), after FluidR3 by Frank Wen
