import { cpSync, mkdirSync, existsSync } from 'fs';
import { join, resolve } from 'path';
import { execSync } from 'child_process';
import { dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');

const siteDir = resolve(process.argv[2] || '.');
const dataDir = join(projectRoot, 'public', 'data');

console.log('Preparing data from: ' + siteDir);

console.log('\n--- Extracting links ---');
execSync('node ' + join(projectRoot, 'scripts', 'extract-links.js') + ' ' + siteDir, { stdio: 'inherit' });

console.log('\n--- Taking screenshots ---');
execSync('node ' + join(projectRoot, 'scripts', 'take-screenshots.js') + ' ' + siteDir, { stdio: 'inherit' });

console.log('\n--- Copying to public/data ---');
mkdirSync(dataDir, { recursive: true });

const graphSrc = join(siteDir, 'graph.json');
const screenshotsSrc = join(siteDir, 'screenshots');

if (existsSync(graphSrc)) {
  cpSync(graphSrc, join(dataDir, 'graph.json'));
  console.log('Copied graph.json');
}

if (existsSync(screenshotsSrc)) {
  cpSync(screenshotsSrc, join(dataDir, 'screenshots'), { recursive: true });
  console.log('Copied screenshots/');
}

console.log('\nDone! Run `npm run dev` to start the visualizer.');
