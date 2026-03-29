#!/usr/bin/env node
/**
 * scrape-site.js — Generic website scraper for Site Canvas Visualizer
 *
 * Usage:
 *   node scripts/scrape-site.js https://example.com
 *   node scripts/scrape-site.js https://example.com --max-depth 5 --max-pages 200
 *   node scripts/scrape-site.js --local ./path/to/site --domain example.com
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// ---------------------------------------------------------------------------
// CLI argument parsing
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    url: null,
    localPath: null,
    domain: null,
    maxDepth: 10,
    maxPages: 500,
    include: null,
    exclude: null,
    assets: true,
  };

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--local') { opts.localPath = args[++i]; }
    else if (a === '--domain') { opts.domain = args[++i]; }
    else if (a === '--max-depth') { opts.maxDepth = parseInt(args[++i], 10); }
    else if (a === '--max-pages') { opts.maxPages = parseInt(args[++i], 10); }
    else if (a === '--include') { opts.include = args[++i]; }
    else if (a === '--exclude') { opts.exclude = args[++i]; }
    else if (a === '--assets') { opts.assets = true; }
    else if (a === '--no-assets') { opts.assets = false; }
    else if (!a.startsWith('--')) { opts.url = a; }
  }

  return opts;
}

// ---------------------------------------------------------------------------
// URL utilities
// ---------------------------------------------------------------------------
function normalizeUrl(rawUrl, base) {
  try {
    const u = new URL(rawUrl, base);
    // Strip hash fragments and query strings for page dedup
    u.hash = '';
    // Normalize trailing slash: treat /foo and /foo/ as the same
    if (u.pathname !== '/' && u.pathname.endsWith('/')) {
      u.pathname = u.pathname.slice(0, -1);
    }
    return u.href;
  } catch {
    return null;
  }
}

function urlToFilePath(u, siteDir) {
  const parsed = new URL(u);
  let p = parsed.pathname;
  // Remove leading slash
  if (p.startsWith('/')) p = p.slice(1);
  // If it looks like a file with extension, use as-is
  const ext = path.extname(p);
  if (ext && ext !== '.html') {
    return path.join(siteDir, p);
  }
  // Otherwise treat as a page → <path>/index.html
  if (p === '') p = 'index.html';
  else if (!p.endsWith('.html')) p = p + '/index.html';
  return path.join(siteDir, p);
}

function isAssetUrl(u) {
  const ext = path.extname(new URL(u).pathname).toLowerCase();
  return ['.css', '.js', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp',
          '.woff', '.woff2', '.ttf', '.eot', '.ico', '.pdf'].includes(ext);
}

function matchesGlob(url, pattern) {
  if (!pattern) return false;
  // Simple glob: * matches anything except /,  ** matches anything
  const regex = pattern
    .replace(/\./g, '\\.')
    .replace(/\*\*/g, '<<<DOUBLESTAR>>>')
    .replace(/\*/g, '[^/]*')
    .replace(/<<<DOUBLESTAR>>>/g, '.*');
  return new RegExp(regex).test(url);
}

// ---------------------------------------------------------------------------
// HTML parsing (no external deps — regex based)
// ---------------------------------------------------------------------------
function extractLinks(html, baseUrl) {
  const links = new Set();

  // <a href="...">
  const hrefRe = /<a\s[^>]*href\s*=\s*["']([^"'#][^"']*)["']/gi;
  let m;
  while ((m = hrefRe.exec(html)) !== null) {
    const norm = normalizeUrl(m[1], baseUrl);
    if (norm) links.add(norm);
  }

  return links;
}

function extractAssets(html, baseUrl) {
  const assets = new Set();

  // <link rel="stylesheet" href="...">
  const linkRe = /<link\s[^>]*href\s*=\s*["']([^"']+)["']/gi;
  // <script src="...">
  const scriptRe = /<script\s[^>]*src\s*=\s*["']([^"']+)["']/gi;
  // <img src="...">
  const imgRe = /<img\s[^>]*src\s*=\s*["']([^"']+)["']/gi;
  // url(...) in style attributes / inline styles
  const cssUrlRe = /url\(['"]?([^'")\s]+)['"]?\)/gi;

  for (const re of [linkRe, scriptRe, imgRe, cssUrlRe]) {
    let m;
    while ((m = re.exec(html)) !== null) {
      const norm = normalizeUrl(m[1], baseUrl);
      if (norm) assets.add(norm);
    }
  }

  return assets;
}

// ---------------------------------------------------------------------------
// Fetch with retry + polite delay
// ---------------------------------------------------------------------------
const DELAY_MS = 100;
const USER_AGENT = 'SiteCanvasVisualizer/1.0 (+https://github.com/site-canvas-visualizer)';

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function fetchUrl(url, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT },
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
      });
      return res;
    } catch (err) {
      if (attempt === retries) throw err;
      await sleep(500 * (attempt + 1));
    }
  }
}

// ---------------------------------------------------------------------------
// File system helpers
// ---------------------------------------------------------------------------
function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function saveFile(filePath, content) {
  ensureDir(filePath);
  if (typeof content === 'string') {
    fs.writeFileSync(filePath, content, 'utf8');
  } else {
    fs.writeFileSync(filePath, Buffer.from(content));
  }
}

// ---------------------------------------------------------------------------
// BFS Crawler
// ---------------------------------------------------------------------------
async function crawl(startUrl, opts) {
  const base = new URL(startUrl);
  const origin = base.origin;
  const siteDir = path.join(ROOT, 'sites', base.hostname);

  fs.mkdirSync(siteDir, { recursive: true });

  console.log(`\nCrawling: ${startUrl}`);
  console.log(`Saving to: ${siteDir}`);
  console.log(`Max depth: ${opts.maxDepth} | Max pages: ${opts.maxPages}\n`);

  const visited = new Set();
  const assetsDownloaded = new Set();
  // Queue items: { url, depth }
  const queue = [{ url: normalizeUrl(startUrl, startUrl), depth: 0 }];
  let pageCount = 0;
  let assetCount = 0;

  while (queue.length > 0 && pageCount < opts.maxPages) {
    const { url, depth } = queue.shift();

    if (visited.has(url)) continue;
    visited.add(url);

    // Apply include/exclude filters (skip homepage from filtering)
    if (url !== normalizeUrl(startUrl, startUrl)) {
      if (opts.include && !matchesGlob(url, opts.include)) continue;
      if (opts.exclude && matchesGlob(url, opts.exclude)) continue;
    }

    // Only crawl same-origin
    try {
      if (new URL(url).origin !== origin) continue;
    } catch { continue; }

    // Skip asset URLs from the page queue
    if (isAssetUrl(url)) continue;

    console.log(`[${pageCount + 1}] Fetching (depth ${depth}): ${url}`);

    let html;
    try {
      const res = await fetchUrl(url);
      if (!res.ok) {
        console.log(`  → HTTP ${res.status}, skipping`);
        await sleep(DELAY_MS);
        continue;
      }
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('text/html')) {
        console.log(`  → Not HTML (${ct}), skipping`);
        await sleep(DELAY_MS);
        continue;
      }
      html = await res.text();
    } catch (err) {
      console.log(`  → Error: ${err.message}`);
      await sleep(DELAY_MS);
      continue;
    }

    // Save page
    const filePath = urlToFilePath(url, siteDir);
    saveFile(filePath, html);
    pageCount++;
    console.log(`  → Saved: ${path.relative(ROOT, filePath)}`);

    // Queue internal links
    if (depth < opts.maxDepth) {
      const links = extractLinks(html, url);
      for (const link of links) {
        try {
          if (new URL(link).origin === origin && !visited.has(link)) {
            queue.push({ url: link, depth: depth + 1 });
          }
        } catch { /* skip invalid */ }
      }
    }

    // Download assets
    if (opts.assets) {
      const assets = extractAssets(html, url);
      for (const asset of assets) {
        try {
          const assetOrigin = new URL(asset).origin;
          if (assetOrigin !== origin) continue;
          if (assetsDownloaded.has(asset)) continue;
          assetsDownloaded.add(asset);

          await sleep(DELAY_MS);
          const res = await fetchUrl(asset);
          if (!res.ok) continue;

          const buf = await res.arrayBuffer();
          const assetPath = urlToFilePath(asset, siteDir);
          saveFile(assetPath, buf);
          assetCount++;
          console.log(`  [asset] ${path.relative(ROOT, assetPath)}`);
        } catch { /* skip failed assets */ }
      }
    }

    await sleep(DELAY_MS);
  }

  console.log(`\nDone! Pages: ${pageCount} | Assets: ${assetCount}`);
  console.log(`Output: ${siteDir}\n`);
  return siteDir;
}

// ---------------------------------------------------------------------------
// --local mode: copy existing files to sites/<domain>/
// ---------------------------------------------------------------------------
async function registerLocal(localPath, domain) {
  const absLocal = path.resolve(process.cwd(), localPath);
  const siteDir = path.join(ROOT, 'sites', domain);

  console.log(`\nLocal mode: registering ${absLocal}`);
  console.log(`Target: ${siteDir}\n`);

  if (!fs.existsSync(absLocal)) {
    console.error(`Error: path does not exist: ${absLocal}`);
    process.exit(1);
  }

  // If siteDir already exists and points somewhere, remove it first
  if (fs.existsSync(siteDir)) {
    fs.rmSync(siteDir, { recursive: true, force: true });
  }

  // Directories to skip when copying from a project root
  const SKIP_DIRS = new Set(['node_modules', '.git', 'sites', 'screenshots', 'src', 'public', 'dist', '.vite']);

  // Copy files recursively
  function copyRecursive(src, dest, isRoot = false) {
    const stat = fs.statSync(src);
    if (stat.isDirectory()) {
      const base = path.basename(src);
      if (!isRoot && SKIP_DIRS.has(base)) return;
      fs.mkdirSync(dest, { recursive: true });
      for (const entry of fs.readdirSync(src)) {
        copyRecursive(path.join(src, entry), path.join(dest, entry));
      }
    } else {
      ensureDir(dest);
      fs.copyFileSync(src, dest);
    }
  }

  copyRecursive(absLocal, siteDir, true);

  // Count files
  let count = 0;
  function countFiles(dir) {
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (fs.statSync(full).isDirectory()) countFiles(full);
      else count++;
    }
  }
  countFiles(siteDir);

  console.log(`Done! Copied ${count} files to: ${siteDir}\n`);
  return siteDir;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const opts = parseArgs(process.argv);

  if (opts.localPath) {
    // --local mode
    if (!opts.domain) {
      console.error('Error: --local requires --domain <domain>');
      process.exit(1);
    }
    await registerLocal(opts.localPath, opts.domain);
    return;
  }

  if (!opts.url) {
    console.error('Usage: node scripts/scrape-site.js <url> [options]');
    console.error('       node scripts/scrape-site.js --local <path> --domain <domain>');
    process.exit(1);
  }

  // Validate URL
  let startUrl;
  try {
    startUrl = new URL(opts.url).href;
  } catch {
    console.error(`Error: invalid URL "${opts.url}"`);
    process.exit(1);
  }

  await crawl(startUrl, opts);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
