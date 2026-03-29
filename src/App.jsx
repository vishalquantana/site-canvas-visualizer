import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import PageNode from './components/PageNode';
import Sidebar from './components/Sidebar';
import Toolbar from './components/Toolbar';
import { computeLayout, NODE_WIDTH, NODE_HEIGHT } from './lib/layout';
import { assignGroupColors } from './lib/colors';

const nodeTypes = { pageNode: PageNode };

export default function App() {
  const [graph, setGraph] = useState(null);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [colorMap, setColorMap] = useState({});
  const [selectedNode, setSelectedNode] = useState(null);
  const [hoveredNode, setHoveredNode] = useState(null);
  const [edgeFilter, setEdgeFilter] = useState('all');
  const [highlightedGroup, setHighlightedGroup] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetch('/data/graph.json')
      .then((r) => r.json())
      .then((data) => setGraph(data))
      .catch((err) => console.error('Failed to load graph.json:', err));
  }, []);

  useEffect(() => {
    if (!graph) return;

    const colors = assignGroupColors(graph.nodes);
    setColorMap(colors);

    const positions = computeLayout(graph);

    const flowNodes = graph.nodes.map((n) => ({
      id: n.id,
      type: 'pageNode',
      position: positions[n.id] || { x: 0, y: 0 },
      data: {
        ...n,
        color: colors[n.group] || '#6b7280',
        inboundCount: graph.edges.filter((e) => e.target === n.id).length,
        outboundCount: graph.edges.filter((e) => e.source === n.id).length,
      },
    }));

    const flowEdges = graph.edges.map((e, i) => ({
      id: `edge-${i}`,
      source: e.source,
      target: e.target,
      type: 'default',
      className: e.type,
      data: { linkText: e.linkText, edgeType: e.type },
      style: {
        stroke: e.type === 'hierarchy' ? (colors[graph.nodes.find((n) => n.id === e.source)?.group] || '#6b7280') : '#444',
      },
      animated: false,
    }));

    setNodes(flowNodes);
    setEdges(flowEdges);
  }, [graph]);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setSelectedNode(null);
        setHighlightedGroup(null);
        setSearchTerm('');
      }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
        const input = document.querySelector('input[placeholder="Search pages..."]');
        if (input && document.activeElement !== input) {
          e.preventDefault();
          input.focus();
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const filteredEdges = useMemo(() => {
    let result = edges;
    if (edgeFilter !== 'all') {
      result = result.filter((e) => e.data?.edgeType === edgeFilter);
    }
    if (hoveredNode) {
      result = result.map((e) => {
        const connected = e.source === hoveredNode || e.target === hoveredNode;
        return {
          ...e,
          className: `${e.data?.edgeType || ''} ${connected ? 'highlighted' : 'dimmed'}`,
          animated: connected,
        };
      });
    }
    return result;
  }, [edges, edgeFilter, hoveredNode]);

  const filteredNodes = useMemo(() => {
    return nodes.map((n) => {
      let dimmed = false;
      if (highlightedGroup && n.data.group !== highlightedGroup) dimmed = true;
      if (searchTerm && !n.data.title.toLowerCase().includes(searchTerm.toLowerCase())) dimmed = true;
      return { ...n, data: { ...n.data, dimmed } };
    });
  }, [nodes, highlightedGroup, searchTerm]);

  const onNodeClick = useCallback((_, node) => {
    setSelectedNode(node.data);
  }, []);

  const onNodeMouseEnter = useCallback((_, node) => {
    setHoveredNode(node.id);
  }, []);

  const onNodeMouseLeave = useCallback(() => {
    setHoveredNode(null);
  }, []);

  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
  }, []);

  const groups = useMemo(() => {
    if (!graph) return [];
    return [...new Set(graph.nodes.map((n) => n.group))].sort();
  }, [graph]);

  if (!graph) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: '#888' }}>
        Loading graph data...
      </div>
    );
  }

  return (
    <div className="app-container">
      <div className="canvas-wrapper">
        <Toolbar
          edgeFilter={edgeFilter}
          onEdgeFilterChange={setEdgeFilter}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          groups={groups}
          colorMap={colorMap}
          highlightedGroup={highlightedGroup}
          onGroupHighlight={setHighlightedGroup}
          graph={graph}
        />
        <ReactFlow
          nodes={filteredNodes}
          edges={filteredEdges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          onNodeClick={onNodeClick}
          onNodeMouseEnter={onNodeMouseEnter}
          onNodeMouseLeave={onNodeMouseLeave}
          onPaneClick={onPaneClick}
          fitView
          fitViewOptions={{ padding: 0.1 }}
          minZoom={0.05}
          maxZoom={2}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#1a1a2e" gap={20} size={1} />
          <Controls position="bottom-left" />
          <MiniMap
            nodeColor={(n) => n.data?.color || '#6b7280'}
            maskColor="rgba(0,0,0,0.7)"
            position="bottom-right"
          />
        </ReactFlow>
      </div>
      {selectedNode && (
        <Sidebar
          node={selectedNode}
          graph={graph}
          onClose={() => setSelectedNode(null)}
        />
      )}
    </div>
  );
}
