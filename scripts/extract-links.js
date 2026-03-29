import { readFileSync, writeFileSync, readdirSync } from 'fs';
import { join, relative, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

function findHtmlFiles(dir, base) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory() && !['wp-content', 'node_modules', 'screenshots', '.superpowers', 'public', 'src', 'scripts', 'docs', 'sites', 'dist'].includes(entry.name)) {
      results.push(...findHtmlFiles(full, base));
    } else if (entry.name === 'index.html') {
      results.push(full);
    }
  }
  return results;
}

function extractTitle(html) {
  const match = html.match(/<title[^>]*>(.*?)<\/title>/i);
  if (!match) return 'Untitled';
  return match[1]
    .replace(/&raquo;/g, '»')
    .replace(/&amp;/g, '&')
    .replace(/&#038;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s*[-–|»]\s*Quantana\s*$/i, '')
    .trim() || 'Untitled';
}

function htmlPathToUrlPath(filePath, siteDir) {
  const rel = relative(siteDir, filePath);
  const dir = dirname(rel);
  if (dir === '.') return '/';
  return '/' + dir.replace(/\\/g, '/') + '/';
}

function extractInternalLinks(html, domain) {
  const links = [];
  const re = /href="(https?:\/\/[^"]*?)"/gi;
  let match;
  while ((match = re.exec(html)) !== null) {
    try {
      const url = new URL(match[1]);
      if (url.hostname === domain || url.hostname === 'www.' + domain) {
        let pathname = url.pathname;
        if (!pathname.endsWith('/')) pathname += '/';
        links.push({ path: pathname, raw: match[1] });
      }
    } catch {}
  }
  const relRe = /href="(\/[^"]*?)"/gi;
  while ((match = relRe.exec(html)) !== null) {
    let pathname = match[1].split('?')[0].split('#')[0];
    if (!pathname.endsWith('/')) pathname += '/';
    links.push({ path: pathname, raw: match[1] });
  }
  return links;
}

function extractLinkText(html, href) {
  const escaped = href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('<a[^>]*href=["\']' + escaped + '["\'][^>]*>(.*?)<\\/a>', 'gi');
  const match = re.exec(html);
  if (!match) return '';
  return match[1].replace(/<[^>]+>/g, '').trim();
}

function pathToSlug(urlPath) {
  if (urlPath === '/') return 'home';
  return urlPath.replace(/^\/|\/$/g, '').replace(/\//g, '--');
}

function detectGroup(urlPath) {
  if (urlPath === '/') return 'root';
  const segments = urlPath.replace(/^\/|\/$/g, '').split('/');
  const first = segments[0];
  if (first === 'services') return 'services';
  if (first === 'ai') return 'ai';
  if (first === 'case-studies') return 'case-studies';
  if (first === 'about') return 'about';
  if (first === 'blog') return 'blog';
  if (first === 'contact') return 'contact';
  if (first === 'careers') return 'careers';
  if (['privacy-policy', 'terms-and-conditions', 'return-refund-policy'].includes(first)) return 'legal';
  if (['bhavik', 'chris', 'donna', 'alice', 'qsquad'].includes(first)) return 'team';
  if (segments.length === 1 && first.length > 30) return 'blog';
  const servicePages = ['data-analytics', 'digital-marketing-and-seo', 'digital-transformation', 'machine-learning', 'mobile-app-development', 'mvp-development', 'product-strategy-and-development', 'ui-ux-design', 'web-app-development'];
  if (servicePages.includes(first)) return 'services';
  if (first === 'artificial-intelligence-quantana' || first === 'japanese-companies-choose-quantana') return 'about';
  return 'other';
}

function classifyEdge(sourcePath, targetPath) {
  const sourceSegments = sourcePath.replace(/^\/|\/$/g, '').split('/').filter(Boolean);
  const targetSegments = targetPath.replace(/^\/|\/$/g, '').split('/').filter(Boolean);
  if (targetSegments.length === sourceSegments.length + 1) {
    const parentPart = targetSegments.slice(0, sourceSegments.length).join('/');
    const sourcePart = sourceSegments.join('/');
    if (parentPart === sourcePart || sourceSegments.length === 0) return 'hierarchy';
  }
  if (sourceSegments.length === targetSegments.length + 1) {
    const parentPart = sourceSegments.slice(0, targetSegments.length).join('/');
    const targetPart = targetSegments.join('/');
    if (parentPart === targetPart || targetSegments.length === 0) return 'hierarchy';
  }
  return 'navigation';
}

// --- Main ---
const siteDir = process.argv[2] || '.';
let domain = 'quantana.com.au';
const htmlFiles = findHtmlFiles(siteDir, siteDir);
if (htmlFiles.length === 0) {
  console.error('No index.html files found in', siteDir);
  process.exit(1);
}
const firstHtml = readFileSync(htmlFiles[0], 'utf-8');
const canonicalMatch = firstHtml.match(/rel="canonical"\s+href="https?:\/\/([^/"]+)/i);
if (canonicalMatch) domain = canonicalMatch[1];

console.log('Extracting links from ' + htmlFiles.length + ' pages (domain: ' + domain + ')');

const nodes = [];
const nodeIds = new Set();
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf-8');
  const urlPath = htmlPathToUrlPath(file, siteDir);
  if (nodeIds.has(urlPath)) continue;
  nodeIds.add(urlPath);
  nodes.push({
    id: urlPath,
    title: extractTitle(html),
    group: detectGroup(urlPath),
    slug: pathToSlug(urlPath),
    screenshot: 'screenshots/' + pathToSlug(urlPath) + '.png',
    url: 'https://' + domain + urlPath,
  });
}

const edgeSet = new Set();
const edges = [];
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf-8');
  const sourcePath = htmlPathToUrlPath(file, siteDir);
  const links = extractInternalLinks(html, domain);
  for (const link of links) {
    if (link.path === sourcePath) continue;
    if (!nodeIds.has(link.path)) continue;
    const edgeKey = sourcePath + '|' + link.path;
    if (edgeSet.has(edgeKey)) continue;
    edgeSet.add(edgeKey);
    const linkText = extractLinkText(html, link.raw) || extractLinkText(html, 'https://' + domain + link.path);
    edges.push({ source: sourcePath, target: link.path, type: classifyEdge(sourcePath, link.path), linkText: linkText || '' });
  }
}

const graph = {
  meta: { domain, generatedAt: new Date().toISOString(), pageCount: nodes.length, edgeCount: edges.length },
  nodes,
  edges,
};
const outPath = join(siteDir, 'graph.json');
writeFileSync(outPath, JSON.stringify(graph, null, 2));
console.log('Graph written to ' + outPath);
console.log('  Nodes: ' + nodes.length);
console.log('  Edges: ' + edges.length);
console.log('  Groups: ' + [...new Set(nodes.map(n => n.group))].join(', '));
