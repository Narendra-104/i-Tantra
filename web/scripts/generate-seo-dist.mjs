import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(__dirname, '..');
const distDir = resolve(webRoot, 'dist');

function resolveSiteOrigin() {
  const raw =
    process.env.VITE_SITE_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    '';
  const clean = raw.trim().replace(/\/+$/, '');
  if (!clean) return '';
  return clean.startsWith('http://') || clean.startsWith('https://') ? clean : `https://${clean}`;
}

const origin = resolveSiteOrigin();

const PUBLIC_ROUTES = [
  {
    route: 'language',
    title: 'Select Language — i-Tantra Hybrid Emergency Communication',
    description:
      'Choose from 11 Indian and English voice/UI languages to launch i-Tantra Hybrid offline Bluetooth, Wi-Fi Direct, LAN mesh, and WebSocket emergency alerts.',
    heading: 'Welcome to iTantra — Select Language',
    body: 'Choose your preferred language across Hindi, English, Marathi, Bengali, Tamil, Telugu, Gujarati, Kannada, Malayalam, Punjabi, and Odia.',
  },
  {
    route: 'overview',
    title: 'Platform Overview — i-Tantra Hybrid Mesh & SOS System',
    description:
      'Explore i-Tantra Hybrid Ecosystem architecture: offline Android Bluetooth/Wi-Fi Direct mesh, real-time WebSocket sync, GPS radar, and 6-department SOS coordination.',
    heading: 'Unified Offline Mesh + Internet Emergency Communication',
    body: 'Connect Android field devices (Bluetooth SPP/BLE, Wi-Fi Direct, LAN UDP, 11-language STT/TTS) and Web responders for NDRF, Medical, Fire, Police, Railway, and Civil Defence.',
  },
  {
    route: 'login',
    title: 'Responder Sign In — i-Tantra Hybrid Ecosystem',
    description:
      'Sign in to i-Tantra Hybrid Ecosystem using cloud FastAPI authentication or offline IndexedDB emergency mode for cross-device SOS and responder dispatch.',
    heading: 'Responder Sign In — i-Tantra Hybrid Ecosystem',
    body: 'Access emergency radio dispatch, voice calls, SOS alerts, GPS radar tracking, and responder messaging online or in local offline mode.',
  },
  {
    route: 'register',
    title: 'Create Account — i-Tantra Hybrid Emergency Network',
    description:
      'Register a citizen or department responder account (NDRF, Medical, Fire, Police, Railway, Civil Defence) with offline fallback on i-Tantra Hybrid Ecosystem.',
    heading: 'Create i-Tantra Account',
    body: 'Register as a citizen user or emergency department member across NDRF, Medical, Fire, Police, Railway, and Civil Defence.',
  },
];

const baseHtml = readFileSync(resolve(distDir, 'index.html'), 'utf-8');

function escapeAttr(str) {
  return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function patchHtml(html, meta) {
  const canonicalHref = origin ? `${origin}/${meta.route}` : '';
  const ogImg = origin ? `${origin}/og-image.png` : '/og-image.png';

  let out = html
    .replace(/<title>[^<]*<\/title>/i, `<title>${escapeAttr(meta.title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/i,
      `<meta name="description" content="${escapeAttr(meta.description)}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/i,
      `<meta property="og:title" content="${escapeAttr(meta.title)}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/i,
      `<meta property="og:description" content="${escapeAttr(meta.description)}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/i,
      `<meta name="twitter:title" content="${escapeAttr(meta.title)}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/i,
      `<meta name="twitter:description" content="${escapeAttr(meta.description)}" />`
    )
    .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/>/i, `<meta property="og:image" content="${escapeAttr(ogImg)}" />`)
    .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/>/i, `<meta name="twitter:image" content="${escapeAttr(ogImg)}" />`);

  if (canonicalHref) {
    out = out.replace(
      '</head>',
      `    <link rel="canonical" href="${escapeAttr(canonicalHref)}" />\n    <meta property="og:url" content="${escapeAttr(canonicalHref)}" />\n  </head>`
    );
  }

  out = out.replace(
    /<noscript>[\s\S]*?<\/noscript>/i,
    `<noscript><main style="font-family:system-ui,sans-serif;padding:2rem;max-width:720px;margin:0 auto;"><h1>${escapeAttr(meta.heading)}</h1><p>${escapeAttr(meta.body)}</p><nav><a href="/overview">Platform Overview</a> | <a href="/language">Select Language</a> | <a href="/login">Responder Sign In</a> | <a href="/register">Create Account</a></nav></main></noscript>`
  );
  return out;
}

// Enhance root dist/index.html when origin env is available
if (origin) {
  let rootOut = baseHtml
    .replace(/content="\/og-image\.png"/g, `content="${escapeAttr(`${origin}/og-image.png`)}"`)
    .replace(
      '</head>',
      `    <link rel="canonical" href="${escapeAttr(origin)}/" />\n    <meta property="og:url" content="${escapeAttr(origin)}/" />\n  </head>`
    );
  writeFileSync(resolve(distDir, 'index.html'), rootOut, 'utf-8');
}

// Prerender static route HTML files so public routes serve accurate metadata + noscript content pre-JS
for (const meta of PUBLIC_ROUTES) {
  const dir = resolve(distDir, meta.route);
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, 'index.html'), patchHtml(baseHtml, meta), 'utf-8');
}

// Generate valid sitemap.xml & robots.txt using deployed origin when known
if (origin) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = ['', '/overview', '/language', '/login', '/register']
    .map(
      (suffix) =>
        `  <url>\n    <loc>${escapeAttr(`${origin}${suffix || '/'}`)}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`
    )
    .join('\n');
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  writeFileSync(resolve(distDir, 'sitemap.xml'), sitemapXml, 'utf-8');
  writeFileSync(resolve(distDir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`, 'utf-8');
}

console.log(`SEO dist generation complete (origin=${origin || 'relative'}, prerendered=${PUBLIC_ROUTES.length} routes)`);
