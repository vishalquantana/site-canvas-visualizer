import React from 'react';
import './Sidebar.css';

export default function Sidebar({ node, graph, onClose }) {
  const inboundEdges = graph.edges.filter((e) => e.target === node.id);
  const outboundEdges = graph.edges.filter((e) => e.source === node.id);

  const getNodeTitle = (id) => {
    const n = graph.nodes.find((n) => n.id === id);
    return n ? n.title : id;
  };

  return (
    <div className="sidebar">
      <div className="sidebar__header">
        <div className="sidebar__title">{node.title}</div>
        <button className="sidebar__close" onClick={onClose}>X</button>
      </div>

      <div className="sidebar__screenshot">
        <img src={`/data/${node.screenshot}`} alt={node.title} />
      </div>

      <div className="sidebar__section">
        <div className="sidebar__section-title">URL</div>
        <a className="sidebar__url" href={node.url} target="_blank" rel="noopener noreferrer">
          {node.url}
        </a>
      </div>

      <div className="sidebar__section">
        <div className="sidebar__section-title">Group</div>
        <span
          className="sidebar__group-badge"
          style={{
            background: `color-mix(in srgb, ${node.color} 20%, transparent)`,
            color: node.color,
          }}
        >
          {node.group}
        </span>
      </div>

      <button className="sidebar__open-btn" onClick={() => window.open(node.url, '_blank')}>
        Open page in new tab
      </button>

      <div className="sidebar__section">
        <div className="sidebar__section-title">Inbound Links ({inboundEdges.length})</div>
        <ul className="sidebar__link-list">
          {inboundEdges.map((e, i) => (
            <li key={i} className="sidebar__link-item">
              <span>{getNodeTitle(e.source)}</span>
              <span className="sidebar__link-item-path">{e.linkText || e.source}</span>
            </li>
          ))}
          {inboundEdges.length === 0 && (
            <li className="sidebar__link-item" style={{ color: '#555' }}>No inbound links</li>
          )}
        </ul>
      </div>

      <div className="sidebar__section">
        <div className="sidebar__section-title">Outbound Links ({outboundEdges.length})</div>
        <ul className="sidebar__link-list">
          {outboundEdges.map((e, i) => (
            <li key={i} className="sidebar__link-item">
              <span>{getNodeTitle(e.target)}</span>
              <span className="sidebar__link-item-path">{e.linkText || e.target}</span>
            </li>
          ))}
          {outboundEdges.length === 0 && (
            <li className="sidebar__link-item" style={{ color: '#555' }}>No outbound links</li>
          )}
        </ul>
      </div>
    </div>
  );
}
