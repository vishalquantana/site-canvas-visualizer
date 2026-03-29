const NODE_WIDTH = 220;
const NODE_HEIGHT = 180;
const GROUP_GAP = 120;
const NODE_GAP_X = 40;
const NODE_GAP_Y = 80;
const LEVEL_GAP_Y = 280;

export function computeLayout(graph) {
  const { nodes, edges } = graph;
  const positions = {};

  const hierarchyChildren = {};
  for (const edge of edges) {
    if (edge.type === 'hierarchy') {
      if (!hierarchyChildren[edge.source]) hierarchyChildren[edge.source] = [];
      hierarchyChildren[edge.source].push(edge.target);
    }
  }

  const depthMap = {};
  for (const node of nodes) {
    const segments = node.id.replace(/^\/|\/$/g, '').split('/').filter(Boolean);
    depthMap[node.id] = segments.length;
  }

  const groupedNodes = {};
  for (const node of nodes) {
    if (!groupedNodes[node.group]) groupedNodes[node.group] = [];
    groupedNodes[node.group].push(node);
  }

  const groupOrder = Object.keys(groupedNodes).sort((a, b) => {
    if (a === 'root') return -1;
    if (b === 'root') return 1;
    return a.localeCompare(b);
  });

  let groupOffsetX = 0;

  for (const group of groupOrder) {
    const groupNodes = groupedNodes[group];
    groupNodes.sort((a, b) => {
      const da = depthMap[a.id] || 0;
      const db = depthMap[b.id] || 0;
      if (da !== db) return da - db;
      return a.id.localeCompare(b.id);
    });

    const byDepth = {};
    for (const node of groupNodes) {
      const d = depthMap[node.id] || 0;
      if (!byDepth[d]) byDepth[d] = [];
      byDepth[d].push(node);
    }

    const depths = Object.keys(byDepth).map(Number).sort((a, b) => a - b);
    let maxRowWidth = 0;

    for (const depth of depths) {
      const row = byDepth[depth];
      maxRowWidth = Math.max(maxRowWidth, row.length * (NODE_WIDTH + NODE_GAP_X));
    }

    for (const depth of depths) {
      const row = byDepth[depth];
      const rowWidth = row.length * (NODE_WIDTH + NODE_GAP_X) - NODE_GAP_X;
      const startX = groupOffsetX + (maxRowWidth - rowWidth) / 2;

      for (let i = 0; i < row.length; i++) {
        const node = row[i];
        positions[node.id] = {
          x: startX + i * (NODE_WIDTH + NODE_GAP_X),
          y: depth * LEVEL_GAP_Y,
        };
      }
    }

    groupOffsetX += maxRowWidth + GROUP_GAP;
  }

  const rootNode = nodes.find((n) => n.id === '/');
  if (rootNode && positions[rootNode.id]) {
    const allX = Object.values(positions).map((p) => p.x);
    const minX = Math.min(...allX);
    const maxX = Math.max(...allX);
    positions[rootNode.id] = {
      x: (minX + maxX) / 2,
      y: -LEVEL_GAP_Y,
    };
  }

  return positions;
}

export { NODE_WIDTH, NODE_HEIGHT };
