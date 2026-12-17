// 将站点打包为单文件离线网页：dist/index.html + manifest + icons + Service Worker
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
mkdirSync(dist, { recursive: true });

const WEB_ICONS = ['favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];
mkdirSync(join(dist, 'icons'), { recursive: true });
for (const f of WEB_ICONS) copyFileSync(join(root, 'icons', f), join(dist, 'icons', f));
rmSync(join(dist, 'icon.svg'), { force: true });

let html = readFileSync(join(root, 'index.html'), 'utf8');

html = html.replace(/<link\s+rel="stylesheet"\s+href="([^"]+)"\s*\/?>/g, (m, href) => {
  if (/^(https?:)?\/\//.test(href)) return m;
  const file = join(root, href);
  if (!existsSync(file)) return m;
  const css = readFileSync(file, 'utf8').replace(/<\/style/gi, '<\\/style');
  return `<style>\n/* ${href} */\n${css}\n</style>`;
});

html = html.replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (m, src) => {
  if (/^(https?:)?\/\//.test(src)) return m;
  const file = join(root, src);
  if (!existsSync(file)) return m;
  const js = readFileSync(file, 'utf8').replace(/<\/script/gi, '<\\/script');
  return `<script>\n/* ${src} */\n${js}\n</script>`;
});

const headInject = `<link rel="manifest" href="manifest.webmanifest">
<meta name="apple-mobile-web-app-capable" content="yes">`;
html = html.replace('</head>', `  ${headInject}\n</head>`);

const swRegister = `<script>
(function () {
  if (!('serviceWorker' in navigator)) return;
  // 手机端（Capacitor WebView，https://localhost）不走 Service Worker，免得升级后读到旧缓存
  if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) return;
  if (location.hostname === 'localhost') return;
  var secure = location.protocol === 'https:' || location.hostname === '127.0.0.1';
  if (!secure) return;
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  });
})();
</script>`;
html = html.replace('</body>', `  ${swRegister}\n</body>`);

const copied = new Set(['manifest.webmanifest', ...WEB_ICONS.map((f) => 'icons/' + f)]);
const leftovers = [...html.matchAll(/(?:src|href)="((?!#|data:)[^"]+)"/g)]
  .map((m) => m[1])
  .filter((u) => !copied.has(u) && !/^(https?:)?\/\//.test(u));
if (leftovers.length) console.warn('⚠ 仍有外部引用:', leftovers.join(', '));

writeFileSync(join(dist, 'index.html'), html);

writeFileSync(join(dist, 'manifest.webmanifest'), JSON.stringify({
  name: '梅花心易 · 梅花易数起卦',
  short_name: '梅花心易',
  description: '默念所问，依时、依数或依字起卦：梅花易数本互变三卦与体用生克解读。',
  start_url: './',
  scope: './',
  display: 'standalone',
  background_color: '#f4eee4',
  theme_color: '#f4eee4',
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }
  ]
}, null, 2));

writeFileSync(join(dist, 'sw.js'), `const CACHE = 'meihua-site-v1';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icons/favicon-32.png', './icons/apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== location.origin) return;

  const cacheable = (res) => {
    if (res && res.ok && res.type === 'basic') {
      const copy = res.clone();
      caches.open(CACHE).then((cache) => cache.put(req, copy));
    }
    return res;
  };

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(cacheable).catch(() =>
        caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./index.html'))
      )
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then(cacheable))
  );
});
`);

const kb = (p) => (readFileSync(join(dist, p)).length / 1024).toFixed(1) + ' KB';
console.log('打包完成 dist/:');
for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', ...WEB_ICONS.map((f) => 'icons/' + f)]) console.log('  ' + f + '  ' + kb(f));
