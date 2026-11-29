"use client";

import { useCallback, useEffect, useMemo } from "react";
import {
  ReactFlow, Background, Controls, MiniMap, Handle, Position,
  useNodesState, MarkerType,
  type Node, type Edge, type NodeProps, type Connection,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { Step } from "@/data/workflows";
import { useStore } from "@/lib/store";
import { kindMeta } from "./meta";
import { cn } from "@/lib/cn";

export type StepNodeData = Step & { index: number; run?: "active" | "done" | "paused" } & Record<string, unknown>;
export type StepNode = Node<StepNodeData, "step">;

function StepNodeView({ data, selected }: NodeProps<StepNode>) {
  const m = kindMeta[data.kind];
  const Icon = m.icon;
  return (
    <div className={cn(
      "w-56 overflow-hidden rounded-xl border bg-white shadow-sm transition",
      selected ? "border-brand ring-2 ring-brand/20" : "border-paper-line",
      data.run === "active" && "border-sky ring-4 ring-sky/25",
      data.run === "paused" && "border-amber ring-4 ring-amber/25",
      data.run === "done" && "opacity-70",
    )}>
      <Handle type="target" position={Position.Left} className="!h-2.5 !w-2.5 !border-2 !border-white !bg-ink-faint" />
      <div className={cn("h-1", m.bar)} />
      <div className="p-3">
        <div className="flex items-center gap-1.5">
          <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide", m.chip)}>
            <Icon size={11} /> {m.label}
          </span>
          <span className="ml-auto text-[10px] text-ink-faint">{data.run === "done" ? "✓" : `#${data.index + 1}`}</span>
        </div>
        <div className="mt-2 text-sm font-semibold leading-snug text-ink">{data.label}</div>
        <div className="mt-0.5 text-xs leading-snug text-ink-soft">{data.detail}</div>
      </div>
      <Handle type="source" position={Position.Right} className="!h-2.5 !w-2.5 !border-2 !border-white !bg-ink-faint" />
    </div>
  );
}

const nodeTypes = { step: StepNodeView };
const PER_ROW = 3, COL_W = 290, ROW_H = 190;
const edgeStyle = { type: "smoothstep" as const, markerEnd: { type: MarkerType.ArrowClosed, color: "#8a948f" }, style: { stroke: "#8a948f", strokeWidth: 1.5 } };
const gridPos = (i: number) => ({ x: (i % PER_ROW) * COL_W, y: Math.floor(i / PER_ROW) * ROW_H });

export default function FlowCanvas({
  wfId, selectedId, onSelect, runIndex, runPaused,
}: {
  wfId: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  runIndex: number | null;
  runPaused: boolean;
}) {
  const w = useStore((s) => s.wf[wfId]);
  const savePosition = useStore((s) => s.savePosition);
  const addEdge = useStore((s) => s.addEdge);

  const built = useMemo<StepNode[]>(
    () => w.steps.map((s, i) => ({
      id: s.id, type: "step",
      position: w.positions[s.id] ?? gridPos(i),
      data: {
        ...s, index: i,
        run: runIndex === null ? undefined : i < runIndex ? "done" : i === runIndex ? (runPaused ? "paused" : "active") : undefined,
      },
    })),
    [w.steps, w.positions, runIndex, runPaused],
  );
  const [nodes, setNodes, onNodesChange] = useNodesState<StepNode>(built);
  useEffect(() => setNodes(built), [built, setNodes]);

  const edges = useMemo<Edge[]>(
    () => [
      ...w.steps.slice(1).map((s, i) => ({ id: `seq-${w.steps[i].id}-${s.id}`, source: w.steps[i].id, target: s.id, ...edgeStyle })),
      ...w.extraEdges.map((e) => ({ id: `x-${e.source}-${e.target}`, source: e.source, target: e.target, ...edgeStyle, style: { ...edgeStyle.style, strokeDasharray: "5 4" } })),
    ],
    [w.steps, w.extraEdges],
  );

  const onConnect = useCallback((c: Connection) => { if (c.source && c.target) addEdge(wfId, c.source, c.target); }, [addEdge, wfId]);

  return (
    <ReactFlow
      nodes={nodes.map((n) => ({ ...n, selected: n.id === selectedId }))}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      onNodeDragStop={(_, n) => savePosition(wfId, n.id, n.position)}
      onConnect={onConnect}
      onNodeClick={(_, n) => onSelect(n.id)}
      onPaneClick={() => onSelect(null)}
      fitView
      fitViewOptions={{ padding: 0.15, maxZoom: 1.1 }}
      proOptions={{ hideAttribution: true }}
    >
      <Background gap={20} size={1} color="#dcd9d0" />
      <Controls showInteractive={false} position="bottom-left" />
      <MiniMap pannable zoomable position="bottom-right" style={{ width: 140, height: 90 }} nodeColor={() => "#cfe4dc"} maskColor="rgba(247,246,242,0.7)" />
    </ReactFlow>
  );
}
