import React, { useCallback, useEffect, useMemo, useRef } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  useNodesState,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "./flowAnimation.css";
import { useTheme } from "../../../../hooks/useTheme";
import { nodeTypes, edgeTypes } from "./flowElements";
import { stageError, timeShare } from "./stages";

const TERMINAL_WIDTH = 180;
const STAGE_WIDTH = 260;
const GAP = 90;
const STAGE_HEIGHT = 170;
const START = "start";
const END = "end";

const stageX = (index) => TERMINAL_WIDTH + GAP + index * (STAGE_WIDTH + GAP);

/**
 * The pipeline drawn as Start -> stages -> Done. Stages run one after another,
 * so the connectors always form a single chain: positions come from the order,
 * and dragging or reconnecting a node changes that order.
 */
const Canvas = ({
  stages,
  selectedKey,
  showErrors,
  personOf,
  onSelect,
  onInsert,
  onMoveTo,
  onDuplicate,
  onRemove,
}) => {
  const { isDark } = useTheme();
  const { setCenter, getViewport } = useReactFlow();
  const containerRef = useRef(null);

  const layout = useMemo(() => {
    const totalWeight = stages.reduce((sum, s) => sum + (Number(s.weightage) || 0), 0);
    const fixed = { draggable: false, position: { x: 0, y: 0 } };

    return [
      { ...fixed, id: START, type: "start", data: {} },
      ...stages.map((stage, index) => ({
        id: stage.key,
        type: "stage",
        position: { x: stageX(index), y: 0 },
        data: {
          stage,
          index,
          share: timeShare(stage, totalWeight),
          selected: stage.key === selectedKey,
          error: showErrors ? stageError(stage) : "",
          person: personOf(stage.assignee),
          canDelete: stages.length > 1,
          onDuplicate,
          onRemove,
        },
      })),
      { ...fixed, id: END, type: "end", position: { x: stageX(stages.length), y: 0 }, data: {} },
    ];
  }, [stages, selectedKey, showErrors, personOf, onDuplicate, onRemove]);

  const edges = useMemo(() => {
    const ids = [START, ...stages.map((s) => s.key), END];
    return ids.slice(0, -1).map((source, index) => ({
      id: `${source}-${ids[index + 1]}`,
      source,
      target: ids[index + 1],
      type: "insert",
      animated: true,
      data: { index, onInsert },
    }));
  }, [stages, onInsert]);

  const [nodes, setNodes, onNodesChange] = useNodesState(layout);

  // Keep the measured sizes React Flow has stored while replacing everything else
  const applyLayout = useCallback(() => {
    setNodes((previous) => {
      const byId = new Map(previous.map((node) => [node.id, node]));
      return layout.map((node) => ({ ...byId.get(node.id), ...node }));
    });
  }, [layout, setNodes]);

  useEffect(applyLayout, [applyLayout]);

  // Pan to the selected stage when it is out of sight (a new one, or hidden by the panel)
  const stagesRef = useRef(stages);
  stagesRef.current = stages;
  useEffect(() => {
    if (!selectedKey) return undefined;
    // Wait for the canvas to take its new size once the side panel has opened
    const timer = setTimeout(() => {
      const index = stagesRef.current.findIndex((s) => s.key === selectedKey);
      const { clientWidth: width, clientHeight: height } = containerRef.current || {};
      if (index === -1 || !width) return;

      const { x, y, zoom } = getViewport();
      const left = x + stageX(index) * zoom;
      const visible =
        left >= 0 &&
        left + STAGE_WIDTH * zoom <= width &&
        y >= 0 &&
        y + STAGE_HEIGHT * zoom <= height;
      if (!visible) {
        setCenter(stageX(index) + STAGE_WIDTH / 2, STAGE_HEIGHT / 2, { zoom, duration: 300 });
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [selectedKey, setCenter, getViewport]);

  // Where the moved stage lands, counted among the other stages
  const handleDragStop = (_event, node) => {
    const others = stages.filter((s) => s.key !== node.id);
    const target = others.filter((s) => stageX(stages.indexOf(s)) < node.position.x).length;
    if (target === stages.findIndex((s) => s.key === node.id)) {
      applyLayout();
    } else {
      onMoveTo(node.id, target);
    }
  };

  // Joining A to B means "B comes right after A"
  const connect = (source, target) => {
    if (!source || !target || source === target || source === END || target === START) return;

    const keys = stages.map((s) => s.key);
    if (target === END) {
      if (source !== START) onMoveTo(source, keys.length - 1);
      return;
    }
    const rest = keys.filter((key) => key !== target);
    onMoveTo(target, source === START ? 0 : rest.indexOf(source) + 1);
  };

  // A connector dropped on empty space makes a new stage there, wired to its origin
  const handleConnectEnd = (_event, state) => {
    if (state.isValid || !state.fromNode) return;

    const from = state.fromNode.id;
    const fromSource = state.fromHandle?.type === "source";
    const to = state.toNode?.id;

    if (to) {
      // Dropped on a node's body rather than exactly on its handle
      if (fromSource) connect(from, to);
      else connect(to, from);
      return;
    }

    const index = stages.findIndex((s) => s.key === from);
    if (fromSource) onInsert(from === START ? 0 : index + 1);
    else onInsert(from === END ? stages.length : index);
  };

  return (
    <div ref={containerRef} className="h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onNodeClick={(_event, node) => node.type === "stage" && onSelect(node.id)}
        onPaneClick={() => onSelect(null)}
        onNodeDragStop={handleDragStop}
        onConnect={({ source, target }) => connect(source, target)}
        onConnectEnd={handleConnectEnd}
        nodeDragThreshold={5}
        deleteKeyCode={null}
        colorMode={isDark ? "dark" : "light"}
        fitView
        fitViewOptions={{ padding: 0.15, maxZoom: 1, minZoom: 0.6 }}
        minZoom={0.3}
        maxZoom={1.5}
        style={{ background: "transparent" }}
      >
        <Background gap={22} size={1.5} bgColor="transparent" />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
};

const FlowCanvas = (props) => (
  <ReactFlowProvider>
    <Canvas {...props} />
  </ReactFlowProvider>
);

export default FlowCanvas;
