import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const wikiRoot = fileURLToPath(new URL('..', import.meta.url));
const faviconPath = join(wikiRoot, 'public/favicon.svg');
const iconsDir = join(wikiRoot, 'public/icons');

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  process.env.CHROME_BIN,
  process.env.PUPPETEER_EXECUTABLE_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/opt/google/chrome/chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

function chromeExecutable() {
  const found = CHROME_CANDIDATES.find((candidate) => candidate && existsSync(candidate));
  if (!found) {
    throw new Error('Icon rendering needs Chrome. Set CHROME_PATH to the executable.');
  }
  return found;
}

function innerMarkup(svg) {
  return svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
}

function maskableSvg(inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#07080B"/>
  <svg x="128" y="128" width="256" height="256" viewBox="0 0 32 32">
    ${inner}
  </svg>
</svg>`;
}

function appleSvg(inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 32 32">
  <rect width="32" height="32" fill="#07080B"/>
  ${inner}
</svg>`;
}

function pngSize(bytes) {
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

async function raster(page, svg, size) {
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  await page.setContent(
    `<!doctype html><html><head><style>
      html,body{margin:0;padding:0;width:${size}px;height:${size}px;overflow:hidden;background:transparent;}
      body > svg{display:block;width:${size}px;height:${size}px;}
    </style></head><body>${svg}</body></html>`,
    { waitUntil: 'load' },
  );
  const bytes = await page.screenshot({
    type: 'png',
    omitBackground: true,
    clip: { x: 0, y: 0, width: size, height: size },
  });
  const actual = pngSize(bytes);
  if (actual.width !== size || actual.height !== size) {
    throw new Error(`Expected ${size}x${size}, got ${actual.width}x${actual.height}`);
  }
  return bytes;
}

const favicon = await readFile(faviconPath, 'utf8');
const inner = innerMarkup(favicon);
await mkdir(iconsDir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: chromeExecutable(),
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
});

try {
  const page = await browser.newPage();
  const outputs = [
    ['icon-192.png', favicon, 192],
    ['icon-512.png', favicon, 512],
    ['icon-maskable-512.png', maskableSvg(inner), 512],
    ['apple-touch-icon.png', appleSvg(inner), 180],
  ];
  for (const [name, svg, size] of outputs) {
    const bytes = await raster(page, svg, size);
    const file = join(iconsDir, name);
    await writeFile(file, bytes);
    console.log(`${name} ${size}x${size} ${dirname(file)}`);
  }
} finally {
  await browser.close();
}
