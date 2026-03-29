# Site Canvas Visualizer

An infinite canvas that visualizes any website as a Figma-like prototype map — pages as screenshot thumbnails, connection lines showing navigation structure.

---

## Quick Start

```bash
git clone https://github.com/your-username/site-canvas-visualizer.git
cd site-canvas-visualizer
npm install
npm run prepare-data -- https://example.com
npm run dev
```

Open `http://localhost:5173` and explore your site.

---

## Features

- **Infinite canvas** — pan and zoom across your entire site at once
- **Screenshot thumbnails** — every page rendered as a visual tile
- **Live iframe toggle** — switch any node from screenshot to live preview
- **Connection lines** — solid lines for parent/child hierarchy, dashed for cross-navigation
- **Click any page** — sidebar shows URL, group, all inbound and outbound links
- **Search** — filter pages by URL or title in real time
- **Edge filters** — show/hide hierarchical or cross-nav edges independently
- **Group highlights** — color-coded groups with one-click isolation
- **Works with any website** — public or local, static or dynamic

---

## Pipeline

Each step can be run individually or all at once with `prepare-data`.

### All-in-one

```bash
npm run prepare-data -- https://example.com
```

Runs all four steps below and copies output to `public/data/`.

### Step by step

```bash
# 1. Download the site to sites/<domain>/
npm run scrape -- https://example.com

# 2. Crawl HTML files and extract the link graph → graph.json
npm run extract -- ./sites/example.com

# 3. Generate page screenshots with Puppeteer
npm run screenshots -- ./sites/example.com

# 4. Copy processed data to public/data/ for the dev server
npm run prepare-data -- ./sites/example.com
```

### Start the canvas

```bash
npm run dev
```

---

## Configuration

Place `site.config.json` at the project root to override group colors or set a display name.

```json
{
  "name": "My Site",
  "groups": {
    "blog": "#f97316",
    "docs": "#3b82f6",
    "marketing": "#8b5cf6"
  }
}
```

Groups are auto-detected from URL path segments. This file is optional.

---

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `/` | Focus search bar |
| `Escape` | Clear search / close sidebar |
| Scroll | Zoom canvas |
| Click + drag | Pan canvas |

---

## How It Works

1. **Scraper** (`scripts/scrape-site.js`) — fetches pages recursively and saves HTML to `sites/<domain>/`
2. **Extractor** (`scripts/extract-links.js`) — parses HTML files, builds a node/edge graph, writes `graph.json`
3. **Screenshots** (`scripts/take-screenshots.js`) — opens each page URL in a headless Chromium instance via Puppeteer and saves a PNG
4. **Layout** (`src/lib/layout.js`) — arranges nodes into hierarchical groups using a top-down algorithm; groups are colored via `src/lib/colors.js`
5. **Canvas** (`src/App.jsx`) — renders nodes and edges with `@xyflow/react`; `PageNode.jsx` handles the screenshot/iframe toggle; `Sidebar.jsx` shows page details on click

---

## Project Structure

```
├── scripts/
│   ├── scrape-site.js        # Website scraper
│   ├── extract-links.js      # Link graph extractor
│   ├── take-screenshots.js   # Puppeteer screenshot generator
│   └── prepare.js            # Pipeline orchestrator
├── src/
│   ├── App.jsx               # Main canvas application
│   ├── components/
│   │   ├── PageNode.jsx      # Screenshot / iframe node
│   │   ├── Sidebar.jsx       # Page detail panel
│   │   └── Toolbar.jsx       # Search, filters, group chips
│   └── lib/
│       ├── layout.js         # Hierarchical grouped layout
│       └── colors.js         # Group color palette
├── site.config.json          # Optional per-site configuration
├── vite.config.js
└── index.html
```

---

## Tech Stack

- [React 18](https://react.dev) + [Vite 6](https://vitejs.dev)
- [@xyflow/react v12](https://reactflow.dev) (React Flow)
- [Puppeteer](https://pptr.dev) (headless screenshots)

No other runtime dependencies.

---

## License

MIT
