// Packs src/, assets/ and music/ into one self-contained page: ../index.html
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';import {build} from 'esbuild';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const SRC='src',OUT='../index.html';
const faces=[fs.readFileSync('assets/parisienne.css','utf8').trim()];
const face=(fam,w,pkg,file,adj)=>faces.push(`@font-face{font-family:'${fam}';font-weight:${w};font-display:block;size-adjust:${adj};src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/${pkg}/files/${pkg}-latin-${file}-normal.woff2`).toString('base64')}) format('woff2')}`);
face('Oleo Script','400','oleo-script',700,'112%');       // titles, names, big buttons (its bold cut)
for(const w of [400,500,600,700])face('Rosario',w,'rosario',w,'102%'); // everything you read
// three.js: minified, tree-shaken to what the app uses. App code: left readable.
const app=await build({entryPoints:[SRC+'/main.js'],bundle:true,format:'iife',write:false,external:['three','three/addons/*'],target:'es2021',
 plugins:[{name:'t',setup(b){b.onResolve({filter:/^three/},a=>({path:a.path,namespace:'g'}));b.onLoad({filter:/.*/,namespace:'g'},a=>({contents:a.path==='three'?'module.exports=window.THREE':'module.exports=window.THREE',loader:'js'}))}}]});
const code=app.outputFiles[0].text;
const srcs=fs.readdirSync(SRC).filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync(SRC+'/'+f,'utf8')).join('\n');
const used=[...new Set([...srcs.matchAll(/\bTHREE\.([A-Za-z0-9_]+)/g)].map(m=>m[1]))].sort();
const lib=await build({stdin:{contents:`export {${used.join(',')}} from 'three';export {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';`,resolveDir:process.cwd()},bundle:true,format:'iife',globalName:'THREE',minify:true,write:false,target:'es2021',legalComments:'none'});
const css=fs.readFileSync(SRC+'/style.css','utf8');
const uri=f=>'data:image/webp;base64,'+fs.readFileSync(f).toString('base64');
const pics=(dir,pre,cut=0)=>Object.fromEntries(fs.readdirSync(dir).filter(f=>f.startsWith(pre)&&f.endsWith('.webp')).map(f=>[f.slice(cut,-5),uri(`${dir}/${f}`)]));
const baked=JSON.stringify({finished:pics('assets/finished',''),thumbs:pics('assets/thumbs','c-',2),tools:pics('assets/thumbs','t-',2),
  hero:{at:JSON.parse(fs.readFileSync('assets/hero/meta.json','utf8')),images:pics('assets/hero','')}});
const ids=[...fs.readFileSync('src/audio.js','utf8').matchAll(/id: '(\w+)', title/g)].map(m=>m[1]);
const tunes=ids.map(i=>`<script type="text/plain" id="tune-${i}">${fs.readFileSync(`music/${i}.mp3`).toString('base64')}</script>`).join('\n');
const esc=s=>s.replace(/<\/script/g,'<\\/script');
const html=`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Holiday Cookie Designer</title>
<meta name="claude:search" content="A 3D holiday cookie decorating game. Pick one of six cut-out cookies, pipe outlines, flood them with royal icing, add dots and lines, or shake on sanding sugar, then have Gingerbread Gordon judge it and turn it into a Christmas card. Set on a walnut kitchen table with piping bags, evergreen and fairy lights. Also: cookie decorator, royal icing simulator, Christmas game.">
<style>
${css}
</style>
<style>/* embedded fonts */
${faces.join('\n')}
</style>
</head>
<body>
<canvas id="c"></canvas><div id="hero"></div>
<script>/* Finished cookies and tool pictures, rendered by this app */
window.BAKED=${baked};</script>
<script>
${esc(fs.readFileSync('src/hero.js','utf8'))}</script>
<script>/* three.js r187, MIT, https://threejs.org */
${esc(lib.outputFiles[0].text)}
window.THREE=THREE;</script>
<script>
${esc(code)}
</script>
<!-- Music: carols in the public domain, arranged for this app. Recorded instruments:
     Piano: Salamander Grand Piano V3 (Yamaha C5) by Alexander Holm (CC BY 3.0), retuned. Drum reverb: EMT 140 plate impulse response by Greg Hopkins (CC BY). Brush: Swirly Drums (CC0). Bass from MuseScore General (MIT) by S. Christian Collins, after FluidR3 by Frank Wen. -->
${tunes}
</body>
</html>`;
fs.writeFileSync(OUT,html);console.log((html.length/1e6).toFixed(2)+' MB',used.length,'three exports');
