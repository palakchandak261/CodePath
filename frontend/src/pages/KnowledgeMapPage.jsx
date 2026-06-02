import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { motion } from 'framer-motion';
import Layout from '../components/Layout';
import api from '../lib/api';

const MASTERY_COLORS = {
  mastered: '#10B981',
  proficient: '#3B82F6',
  learning: '#F59E0B',
  introduced: '#F97316',
  not_started: '#374151',
};

export default function KnowledgeMapPage() {
  const svgRef = useRef();
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [userConcepts, setUserConcepts] = useState({});

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const [graphRes, knowledgeRes] = await Promise.all([
        api.get('/concepts/graph/full'),
        api.get('/progress/knowledge-map'),
      ]);

      // Build mastery lookup
      const masteryMap = {};
      for (const c of knowledgeRes.data.concepts || []) {
        masteryMap[c.conceptId] = c;
      }
      setUserConcepts(masteryMap);

      renderGraph(graphRes.data.nodes, graphRes.data.edges, masteryMap);
    } catch (err) {
      console.error('Graph load error:', err);
    } finally {
      setLoading(false);
    }
  }

  function renderGraph(nodes, edges, masteryMap) {
    const width = svgRef.current.clientWidth;
    const height = svgRef.current.clientHeight;

    d3.select(svgRef.current).selectAll('*').remove();

    const svg = d3.select(svgRef.current)
      .attr('width', width)
      .attr('height', height);

    // Zoom behavior
    const g = svg.append('g');
    svg.call(d3.zoom()
      .scaleExtent([0.3, 3])
      .on('zoom', (event) => g.attr('transform', event.transform))
    );

    // Arrow marker
    svg.append('defs').append('marker')
      .attr('id', 'arrow')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 20)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#4B5563');

    // Force simulation
    const simulation = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(edges)
        .id(d => d.id)
        .distance(80)
        .strength(0.5)
      )
      .force('charge', d3.forceManyBody().strength(-200))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(30));

    // Links
    const link = g.append('g')
      .selectAll('line')
      .data(edges)
      .join('line')
      .attr('stroke', '#374151')
      .attr('stroke-width', 1.5)
      .attr('marker-end', 'url(#arrow)');

    // Node groups
    const node = g.append('g')
      .selectAll('g')
      .data(nodes)
      .join('g')
      .call(d3.drag()
        .on('start', (event, d) => {
          if (!event.active) simulation.alphaTarget(0.3).restart();
          d.fx = d.x; d.fy = d.y;
        })
        .on('drag', (event, d) => { d.fx = event.x; d.fy = event.y; })
        .on('end', (event, d) => {
          if (!event.active) simulation.alphaTarget(0);
          d.fx = null; d.fy = null;
        })
      );

    // Node circles
    node.append('circle')
      .attr('r', d => 8 + (d.difficulty || 1) * 2)
      .attr('fill', d => {
        const m = masteryMap[d.id];
        return MASTERY_COLORS[m?.masteryLevel || 'not_started'];
      })
      .attr('fill-opacity', 0.8)
      .attr('stroke', d => {
        const m = masteryMap[d.id];
        return MASTERY_COLORS[m?.masteryLevel || 'not_started'];
      })
      .attr('stroke-width', 2)
      .style('cursor', 'pointer')
      .on('click', (event, d) => setSelected(d));

    // Node labels
    node.append('text')
      .text(d => d.name.length > 16 ? d.name.substring(0, 14) + '…' : d.name)
      .attr('x', 0)
      .attr('y', d => -(8 + (d.difficulty || 1) * 2) - 4)
      .attr('text-anchor', 'middle')
      .attr('font-size', '10px')
      .attr('fill', '#9CA3AF')
      .style('pointer-events', 'none');

    simulation.on('tick', () => {
      link
        .attr('x1', d => d.source.x)
        .attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x)
        .attr('y2', d => d.target.y);

      node.attr('transform', d => `translate(${d.x},${d.y})`);
    });
  }

  return (
    <Layout>
      <div className="flex h-full">
        <div className="flex-1 relative">
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-950/80 z-10">
              <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
            </div>
          )}

          {/* Legend */}
          <div className="absolute top-4 left-4 z-10 card p-3 text-xs space-y-1.5">
            <p className="text-gray-400 font-medium mb-2">Mastery Level</p>
            {Object.entries(MASTERY_COLORS).map(([level, color]) => (
              <div key={level} className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ background: color }} />
                <span className="text-gray-300 capitalize">{level.replace('_', ' ')}</span>
              </div>
            ))}
          </div>

          <svg ref={svgRef} className="w-full h-full" />
        </div>

        {/* Selected concept panel */}
        {selected && (
          <motion.div
            initial={{ x: 300 }}
            animate={{ x: 0 }}
            className="w-72 bg-gray-900 border-l border-gray-800 p-5 overflow-y-auto"
          >
            <button
              onClick={() => setSelected(null)}
              className="text-gray-400 hover:text-white text-sm mb-4"
            >
              ✕ Close
            </button>
            <h3 className="font-bold text-white text-lg mb-1">{selected.name}</h3>
            <p className="text-xs text-gray-400 mb-4">{selected.topic}</p>

            {userConcepts[selected.id] && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Mastery</span>
                  <span
                    className="text-sm font-bold capitalize"
                    style={{ color: MASTERY_COLORS[userConcepts[selected.id].masteryLevel] }}
                  >
                    {userConcepts[selected.id].masteryLevel?.replace('_', ' ')}
                  </span>
                </div>
                <div>
                  <div className="flex justify-between text-xs text-gray-400 mb-1">
                    <span>Score</span>
                    <span>{Math.round((userConcepts[selected.id].masteryScore || 0) * 100)}%</span>
                  </div>
                  <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${(userConcepts[selected.id].masteryScore || 0) * 100}%`,
                        background: MASTERY_COLORS[userConcepts[selected.id].masteryLevel],
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {!userConcepts[selected.id] && (
              <p className="text-sm text-gray-500">Run the diagnostic to assess this concept.</p>
            )}

            <div className="mt-4 pt-4 border-t border-gray-700">
              <p className="text-xs text-gray-400">Difficulty: {'⭐'.repeat(selected.difficulty || 1)}</p>
            </div>
          </motion.div>
        )}
      </div>
    </Layout>
  );
}
