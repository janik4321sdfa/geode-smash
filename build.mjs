// Build: bundles js/main.js (+ three.js) into one minified file per target.
// Usage: node build.mjs            -> dist/standalone, dist/crazygames, dist/playgama
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const targets = {
  standalone: { tag: '', sdk: 'sdk.js' },
  crazygames: { tag: '<script async src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>', sdk: 'sdk.js' },
  playgama: { tag: '<script src="https://bridge.playgama.com/v2/stable/playgama-bridge.js"></script>', sdk: 'sdk_playgama.js' },
};

const PG_CONFIG = {
  advertisement: {
    minimumDelayBetweenInterstitial: 90,
    interstitial: { disable: false, placementFallback: 'travel', placements: [{ id: 'travel' }] },
    rewarded: { disable: false, placementFallback: 'reward', placements: [{ id: 'reward' }] },
  },
};

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');

for (const [name, t] of Object.entries(targets)) {
  const out = path.join(root, 'dist', name);
  // remove contents (not the folder itself: it may be held open by an explorer/server cwd)
  if (fs.existsSync(out)) for (const f of fs.readdirSync(out)) fs.rmSync(path.join(out, f), { recursive: true, force: true });
  fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });
  const sdkFile = path.join(root, 'js', t.sdk);
  await esbuild.build({
    entryPoints: [path.join(root, 'js', 'main.js')],
    bundle: true,
    minify: true,
    format: 'esm',
    target: ['es2020'],
    outfile: path.join(out, 'game.js'),
    legalComments: 'none',
    logLevel: 'warning',
    plugins: [{
      name: 'sdk-swap',
      setup(b) {
        b.onResolve({ filter: /^\.\/sdk\.js$/ }, () => ({ path: sdkFile }));
      },
    }],
  });
  fs.writeFileSync(path.join(out, 'index.html'), html.replace('<!--SDK-->', t.tag));
  const minCss = (await esbuild.transform(css, { loader: 'css', minify: true })).code;
  fs.writeFileSync(path.join(out, 'style.css'), minCss);
  fs.copyFileSync(path.join(root, 'fonts', 'fredoka-latin.woff2'), path.join(out, 'fonts', 'fredoka-latin.woff2'));
  if (name === 'playgama') fs.writeFileSync(path.join(out, 'playgama-bridge-config.json'), JSON.stringify(PG_CONFIG, null, 2));
  let total = 0;
  for (const f of fs.readdirSync(out, { recursive: true })) {
    const p = path.join(out, f);
    if (fs.statSync(p).isFile()) total += fs.statSync(p).size;
  }
  console.log(name, 'game.js', fs.statSync(path.join(out, 'game.js')).size, 'total', total);
}
