import puppeteer from 'puppeteer';
import { readFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { join, dirname, resolve } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

function findHtmlFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory() && !['wp-content', 'node_modules', 'screenshots', '.superpowers', 'public', 'src', 'scripts', 'docs', 'sites', 'dist'].includes(entry.name)) {
      results.push(...findHtmlFiles(full));
    } else if (entry.name === 'index.html') {
      results.push(full);
    }
  }
  return results;
}

function pathToSlug(filePath, siteDir) {
  const rel = dirname(filePath).replace(siteDir, '');
  if (!rel || rel === '/' || rel === '.') return 'home';
  return rel.replace(/^\/|\/$/g, '').replace(/\//g, '--');
}

async function main() {
  const siteDir = resolve(process.argv[2] || '.');
  const force = process.argv.includes('--force');
  const screenshotDir = join(siteDir, 'screenshots');
  mkdirSync(screenshotDir, { recursive: true });

  let viewportWidth = 1280;
  let viewportHeight = 800;

  const htmlFiles = findHtmlFiles(siteDir);
  console.log('Found ' + htmlFiles.length + ' pages to screenshot');

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  let done = 0;
  let skipped = 0;

  for (const file of htmlFiles) {
    const slug = pathToSlug(file, siteDir);
    const outPath = join(screenshotDir, slug + '.png');

    if (!force && existsSync(outPath)) {
      skipped++;
      continue;
    }

    try {
      const page = await browser.newPage();
      await page.setViewport({ width: viewportWidth, height: viewportHeight });
      const fileUrl = pathToFileURL(resolve(file)).href;
      await page.goto(fileUrl, { waitUntil: 'load', timeout: 15000 });
      await new Promise(r => setTimeout(r, 500));
      await page.screenshot({ path: outPath, type: 'png' });
      await page.close();
      done++;
      process.stdout.write('\rScreenshots: ' + done + '/' + (htmlFiles.length - skipped) + ' (skipped: ' + skipped + ')');
    } catch (err) {
      console.error('\nFailed: ' + slug + ' — ' + err.message);
    }
  }

  await browser.close();
  console.log('\nDone. ' + done + ' screenshots saved to ' + screenshotDir);
}

main();
