const DEFAULT_PALETTE = [
  '#6366f1', '#10b981', '#f59e0b', '#ef4444', '#ec4899',
  '#a855f7', '#14b8a6', '#f97316', '#84cc16', '#6b7280',
  '#3b82f6', '#e11d48',
];

export function assignGroupColors(nodes, configGroups) {
  const groups = [...new Set(nodes.map((n) => n.group))];
  const colorMap = {};
  if (configGroups) {
    for (const [group, config] of Object.entries(configGroups)) {
      colorMap[group] = config.color;
    }
  }
  let paletteIdx = 0;
  for (const group of groups) {
    if (!colorMap[group]) {
      colorMap[group] = DEFAULT_PALETTE[paletteIdx % DEFAULT_PALETTE.length];
      paletteIdx++;
    }
  }
  return colorMap;
}
