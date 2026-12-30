import { mkdir, copyFile, writeFile, readFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pagesCatalog } from './pages-catalog.mjs';

const staticGame = process.argv.includes('--pages');
// Shown on the /dev page, to tell which deploy is live.
const buildId=JSON.stringify((process.env.VERCEL_GIT_COMMIT_SHA||'local').slice(0,7)+' · built '+new Date().toISOString().slice(0,16).replace('T',' ')+' UTC');
const output = staticGame ? 'pages-dist' : 'dist';
let gameFile='game.js';
// Start clean so old hashed bundles do not pile up between builds.
await rm(output,{recursive:true,force:true});
const {build}=await import('esbuild');
// The bundle carries only prompts; each prompt's answers are a separate file, fetched when needed.
const catalog=pagesCatalog();
const promptOnly={name:'prompt-only-catalog',setup(b){
  b.onResolve({filter:/\/client-catalog\.js$/},()=>({path:'client-catalog',namespace:'pages-catalog'}));
  // The solo party is for /dev, which needs the server; it would pull every answer into this bundle.
  // The server build ships it as its own file, loaded only when a solo game starts.
  b.onResolve({filter:/\/party-solo\.js$/},()=>staticGame?{path:'party-solo',namespace:'pages-empty'}:{path:'./party-solo.js',external:true});
  b.onLoad({filter:/.*/,namespace:'pages-empty'},()=>({contents:'',loader:'js'}));
  b.onLoad({filter:/.*/,namespace:'pages-catalog'},()=>({contents:catalog.source,loader:'js'}));
}};
const common={bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true};
await mkdir(output+'/banks',{recursive:true});
for(const [file,json] of catalog.files)await writeFile(output+'/'+file,json);
// Changes with the file, so browsers can keep each version for good and still get the next one at once.
const stamp=async file=>'?v='+createHash('sha256').update(await readFile(file)).digest('hex').slice(0,10);
if(staticGame){
  // One immutable module owns the view, schedule, validator and catalog for the whole dive.
  const bundle=await build({...common,
    entryPoints:['game.js'],outdir:output,entryNames:'game-[hash]',metafile:true,plugins:[promptOnly],define:{__BUILD__:buildId},
  });
  gameFile=Object.keys(bundle.metafile.outputs).find(file=>file.endsWith('.js')).split('/').pop();
  await copyFile('catalog-data/SOURCES.md',output+'/catalog-sources.txt');
  // Old cached HTML still requests this entry point.
  await copyFile(output+'/'+gameFile,output+'/game.js');
}else{
  // Bundle game.js to include @vercel/analytics and other dependencies. Without a NODE_ENV the
  // analytics package assumes development and loads its debug script, which only logs to the
  // console and never sends page views, so Vercel builds (VERCEL is set there) say production.
  await Promise.all([
    build({...common,entryPoints:['game.js'],outfile:output+'/game.js',plugins:[promptOnly],
      define:{'process.env.NODE_ENV':JSON.stringify(process.env.VERCEL?'production':'development'),__BUILD__:buildId}}),
    build({...common,entryPoints:['party-solo.js'],outfile:output+'/party-solo.js'}),
  ]);
  // vercel.json lets browsers keep anything asked for with a ?v= for a year.
  gameFile+=await stamp(output+'/game.js');
}
// dev is the unlisted troubleshooting page (dev-tools.js); it is kept out of search engines.
const pages = ['', 'unlimited/classic', 'archive', 'packs', 'party', 'buffer-party', 'dev'];
let html = await readFile('index.html', 'utf8');
if (!staticGame) html = html.replace('src="/game.js"', 'src="/' + gameFile + '"').replace('href="/style.css"', 'href="/style.css' + await stamp('style.css') + '"');

for (const page of pages) {
  const dir = page ? output + '/' + page : output;
  await mkdir(dir, {recursive: true});
  let pageHtml = page === 'dev' ? html.replace('<title>ScioKrillion</title>', '<meta name="robots" content="noindex,nofollow"><title>ScioKrillion · dev</title>') : html;
  if (staticGame) {
    const root = page ? '../'.repeat(page.split('/').length) : './';
    pageHtml = html.replace('<html ', '<html data-static-game ')
      .replace('href="/style.css"', 'href="' + root + 'style.css"')
      .replace('href="/vt323.woff2"', 'href="' + root + 'vt323.woff2"')
      .replace('href="/icon.svg"', 'href="' + root + 'icon.svg"')
      .replace('href="/apple-touch-icon.png"', 'href="' + root + 'apple-touch-icon.png"')
      .replace('src="/game.js"', 'src="' + root + gameFile + '"');
  }
  await writeFile(dir + '/index.html', pageHtml);
}

const assets=['style.css','vt323.woff2','vt323.ttf','VT323-LICENSE.txt','icon.svg','apple-touch-icon.png'];
for(const file of assets) await copyFile(file,output+'/'+file);
