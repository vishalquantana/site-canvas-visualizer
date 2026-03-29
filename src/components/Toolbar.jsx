import React from 'react';

const toolbarStyle = {
  position: 'absolute',
  top: 12,
  left: 12,
  zIndex: 10,
  display: 'flex',
  gap: 8,
  alignItems: 'center',
  flexWrap: 'wrap',
};

const pillStyle = {
  background: '#1a1a2e',
  border: '1px solid #2a2a4e',
  borderRadius: 8,
  padding: '6px 10px',
  display: 'flex',
  alignItems: 'center',
  gap: 6,
};

const buttonStyle = (active) => ({
  background: active ? '#2a2a4e' : 'transparent',
  border: '1px solid',
  borderColor: active ? '#4a4a6e' : '#333',
  borderRadius: 4,
  color: active ? '#e0e0e0' : '#888',
  fontSize: 11,
  padding: '3px 8px',
  cursor: 'pointer',
  transition: 'all 0.15s',
});

const inputStyle = {
  background: '#12121a',
  border: '1px solid #2a2a4e',
  borderRadius: 4,
  color: '#e0e0e0',
  fontSize: 12,
  padding: '4px 8px',
  width: 160,
  outline: 'none',
};

const groupChipStyle = (color, active) => ({
  background: active ? `color-mix(in srgb, ${color} 25%, transparent)` : 'transparent',
  border: `1px solid ${active ? color : '#333'}`,
  borderRadius: 4,
  color: active ? color : '#666',
  fontSize: 10,
  padding: '2px 6px',
  cursor: 'pointer',
  textTransform: 'uppercase',
  letterSpacing: '0.3px',
  transition: 'all 0.15s',
});

const labelStyle = {
  fontSize: 10,
  color: '#555',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
};

export default function Toolbar({
  edgeFilter,
  onEdgeFilterChange,
  searchTerm,
  onSearchChange,
  groups,
  colorMap,
  highlightedGroup,
  onGroupHighlight,
  graph,
}) {
  return (
    <div style={toolbarStyle}>
      <div style={pillStyle}>
        <input
          type="text"
          placeholder="Search pages..."
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          style={inputStyle}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onSearchChange('');
          }}
        />
      </div>

      <div style={pillStyle}>
        <span style={labelStyle}>Edges:</span>
        {['all', 'hierarchy', 'navigation'].map((f) => (
          <button
            key={f}
            style={buttonStyle(edgeFilter === f)}
            onClick={() => onEdgeFilterChange(f)}
          >
            {f}
          </button>
        ))}
      </div>

      <div style={pillStyle}>
        <span style={labelStyle}>Groups:</span>
        {groups.map((g) => (
          <button
            key={g}
            style={groupChipStyle(colorMap[g] || '#888', highlightedGroup === g)}
            onClick={() => onGroupHighlight(highlightedGroup === g ? null : g)}
          >
            {g}
          </button>
        ))}
      </div>

      {graph && (
        <div style={{ ...pillStyle, color: '#555', fontSize: 11 }}>
          {graph.meta.pageCount} pages · {graph.meta.edgeCount} links
        </div>
      )}
    </div>
  );
}
