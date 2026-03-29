import React, { useState, memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import './PageNode.css';

const PageNode = memo(function PageNode({ data }) {
  const [isLive, setIsLive] = useState(false);

  const style = { '--node-color': data.color };

  return (
    <div className={`page-node ${data.dimmed ? 'dimmed' : ''}`} style={style}>
      <Handle type="target" position={Position.Top} style={{ opacity: 0 }} />

      <div className="page-node__screenshot">
        {isLive ? (
          <iframe
            src={data.url}
            title={data.title}
            className="interactive"
            sandbox="allow-same-origin allow-scripts"
          />
        ) : (
          <img
            src={`/data/${data.screenshot}`}
            alt={data.title}
            loading="lazy"
            onError={(e) => {
              e.target.style.display = 'none';
            }}
          />
        )}
        <button
          className="page-node__toggle"
          onClick={(e) => {
            e.stopPropagation();
            setIsLive(!isLive);
          }}
          title={isLive ? 'Show screenshot' : 'Show live page'}
        >
          {isLive ? 'IMG' : 'LIVE'}
        </button>
      </div>

      <div className="page-node__info">
        <div className="page-node__title" title={data.title}>
          {data.title}
        </div>
        <div className="page-node__meta">
          <span className="page-node__group">{data.group}</span>
          <div className="page-node__badges">
            <span className="page-node__badge">
              <span>{data.inboundCount}</span> in
            </span>
            <span className="page-node__badge">
              <span>{data.outboundCount}</span> out
            </span>
          </div>
        </div>
      </div>

      <Handle type="source" position={Position.Bottom} style={{ opacity: 0 }} />
    </div>
  );
});

export default PageNode;
