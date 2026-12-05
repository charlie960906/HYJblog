'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CanvasEdge, CanvasNode } from '@/lib/vault';

type Side = 'top' | 'right' | 'bottom' | 'left';

interface CanvasViewerProps {
  title: string;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}

// Obsidian 預設色票 1~6
const PRESET_COLORS: Record<string, string> = {
  '1': '#fb464c',
  '2': '#e9973f',
  '3': '#e0de71',
  '4': '#44cf6e',
  '5': '#53dfdd',
  '6': '#a882ff',
};
const DEFAULT_COLOR = '#8a8a8a';
const MIN_SCALE = 0.05;
const MAX_SCALE = 3;

function resolveColor(color?: string) {
  if (!color) return undefined;
  return PRESET_COLORS[color] ?? color;
}

const SIDE_NORMAL: Record<Side, [number, number]> = {
  top: [0, -1],
  right: [1, 0],
  bottom: [0, 1],
  left: [-1, 0],
};

function anchor(node: CanvasNode, side: Side): [number, number] {
  switch (side) {
    case 'top': return [node.x + node.width / 2, node.y];
    case 'bottom': return [node.x + node.width / 2, node.y + node.height];
    case 'left': return [node.x, node.y + node.height / 2];
    default: return [node.x + node.width, node.y + node.height / 2];
  }
}

function guessSide(from: CanvasNode, to: CanvasNode): Side {
  const dx = (to.x + to.width / 2) - (from.x + from.width / 2);
  const dy = (to.y + to.height / 2) - (from.y + from.height / 2);
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'bottom' : 'top';
}

function clampScale(scale: number) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

export default function CanvasViewer({ title, nodes, edges }: CanvasViewerProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ x: 0, y: 0, scale: 1 });
  const [ready, setReady] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ moved: false, pinchDistance: 0 });

  const nodeMap = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);

  const bounds = useMemo(() => {
    if (nodes.length === 0) return { minX: 0, minY: 0, maxX: 1, maxY: 1 };
    return nodes.reduce((acc, node) => ({
      minX: Math.min(acc.minX, node.x),
      minY: Math.min(acc.minY, node.y),
      maxX: Math.max(acc.maxX, node.x + node.width),
      maxY: Math.max(acc.maxY, node.y + node.height),
    }), { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });
  }, [nodes]);

  const fitToView = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const { clientWidth: width, clientHeight: height } = viewport;
    const padding = 40;
    const contentWidth = bounds.maxX - bounds.minX;
    const contentHeight = bounds.maxY - bounds.minY;
    const scale = clampScale(Math.min(
      (width - padding * 2) / contentWidth,
      (height - padding * 2) / contentHeight,
    ));
    setView({
      scale,
      x: (width - contentWidth * scale) / 2 - bounds.minX * scale,
      y: (height - contentHeight * scale) / 2 - bounds.minY * scale,
    });
    setReady(true);
  }, [bounds]);

  useEffect(() => {
    fitToView();
  }, [fitToView]);

  const zoomAt = useCallback((factor: number, clientX?: number, clientY?: number) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const px = (clientX ?? rect.left + rect.width / 2) - rect.left;
    const py = (clientY ?? rect.top + rect.height / 2) - rect.top;
    setView((current) => {
      const scale = clampScale(current.scale * factor);
      const ratio = scale / current.scale;
      return {
        scale,
        x: px - (px - current.x) * ratio,
        y: py - (py - current.y) * ratio,
      };
    });
  }, []);

  // 滾輪縮放（需要 passive: false 才能阻止頁面捲動）
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const onWheel = (event: WheelEvent) => {
      // 卡片內容較長時，允許直接捲動卡片內文
      const content = (event.target as HTMLElement).closest<HTMLElement>('.canvas-node-content');
      if (content && !event.ctrlKey && content.scrollHeight > content.clientHeight) {
        const atTop = content.scrollTop <= 0 && event.deltaY < 0;
        const atBottom = content.scrollTop + content.clientHeight >= content.scrollHeight - 1 && event.deltaY > 0;
        if (!atTop && !atBottom) return;
      }
      event.preventDefault();
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      zoomAt(Math.exp(-delta * (event.ctrlKey ? 0.01 : 0.0015)), event.clientX, event.clientY);
    };

    viewport.addEventListener('wheel', onWheel, { passive: false });
    return () => viewport.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    if (event.isPrimary) {
      // 新的手勢開始：清掉可能殘留的指標，重設拖曳狀態
      pointers.current.clear();
      gesture.current.moved = false;
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = Array.from(pointers.current.values());
      gesture.current.pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const previous = pointers.current.get(event.pointerId);
      if (!previous) return;
      const next = { x: event.clientX, y: event.clientY };
      pointers.current.set(event.pointerId, next);

      if (pointers.current.size === 1) {
        const dx = next.x - previous.x;
        const dy = next.y - previous.y;
        if (Math.abs(dx) + Math.abs(dy) > 0) {
          if (!gesture.current.moved && Math.hypot(dx, dy) < 3) return;
          gesture.current.moved = true;
          setView((current) => ({ ...current, x: current.x + dx, y: current.y + dy }));
        }
      } else if (pointers.current.size === 2) {
        const [a, b] = Array.from(pointers.current.values());
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (gesture.current.pinchDistance > 0) {
          zoomAt(distance / gesture.current.pinchDistance, (a.x + b.x) / 2, (a.y + b.y) / 2);
        }
        gesture.current.pinchDistance = distance;
        gesture.current.moved = true;
      }
    };
    const onPointerUp = (event: PointerEvent) => {
      pointers.current.delete(event.pointerId);
      gesture.current.pinchDistance = 0;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [zoomAt]);

  // 拖曳畫布之後放開，不要誤觸卡片裡的連結
  const onClickCapture = (event: React.MouseEvent) => {
    if (gesture.current.moved) {
      event.preventDefault();
      event.stopPropagation();
      gesture.current.moved = false;
    }
  };

  const edgePaths = edges.flatMap((edge) => {
    const from = nodeMap.get(edge.fromNode);
    const to = nodeMap.get(edge.toNode);
    if (!from || !to) return [];
    const fromSide = edge.fromSide ?? guessSide(from, to);
    const toSide = edge.toSide ?? guessSide(to, from);
    const [x1, y1] = anchor(from, fromSide);
    const [x2, y2] = anchor(to, toSide);
    const offset = Math.min(150, Math.max(40, Math.hypot(x2 - x1, y2 - y1) / 2));
    const [n1x, n1y] = SIDE_NORMAL[fromSide];
    const [n2x, n2y] = SIDE_NORMAL[toSide];
    const color = resolveColor(edge.color) ?? DEFAULT_COLOR;

    const arrow = (x: number, y: number, nx: number, ny: number) => {
      const size = 12;
      const baseX = x + nx * size;
      const baseY = y + ny * size;
      return `${x},${y} ${baseX - ny * size * 0.55},${baseY + nx * size * 0.55} ${baseX + ny * size * 0.55},${baseY - nx * size * 0.55}`;
    };

    return [{
      id: edge.id,
      color,
      label: edge.label,
      d: `M ${x1} ${y1} C ${x1 + n1x * offset} ${y1 + n1y * offset}, ${x2 + n2x * offset} ${y2 + n2y * offset}, ${x2} ${y2}`,
      mid: [(x1 + x2) / 2, (y1 + y2) / 2] as const,
      arrows: [
        ...((edge.toEnd ?? 'arrow') === 'arrow' ? [arrow(x2, y2, n2x, n2y)] : []),
        ...(edge.fromEnd === 'arrow' ? [arrow(x1, y1, n1x, n1y)] : []),
      ],
    }];
  });

  const svgWidth = bounds.maxX - bounds.minX + 400;
  const svgHeight = bounds.maxY - bounds.minY + 400;
  const gridSize = 24 * view.scale;

  return (
    <div className="absolute inset-0">
      <div
        ref={viewportRef}
        role="application"
        aria-label={`${title} 心智圖，可拖曳移動、滾輪或雙指縮放`}
        className="relative h-full w-full overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing bg-[var(--vault-bg)] text-neutral-400/40 dark:text-neutral-500/30"
        style={{
          backgroundImage: 'radial-gradient(currentColor 1px, transparent 1px)',
          backgroundSize: `${gridSize}px ${gridSize}px`,
          backgroundPosition: `${view.x}px ${view.y}px`,
        }}
        onPointerDown={onPointerDown}
        onClickCapture={onClickCapture}
      >
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
            opacity: ready ? 1 : 0,
          }}
        >
          <svg
            className="absolute overflow-visible pointer-events-none"
            style={{ left: bounds.minX - 200, top: bounds.minY - 200 }}
            width={svgWidth}
            height={svgHeight}
            viewBox={`${bounds.minX - 200} ${bounds.minY - 200} ${svgWidth} ${svgHeight}`}
            aria-hidden="true"
          >
            {edgePaths.map((edge) => (
              <g key={edge.id}>
                <path d={edge.d} fill="none" stroke={edge.color} strokeWidth={3} strokeLinecap="round" />
                {edge.arrows.map((points) => (
                  <polygon key={points} points={points} fill={edge.color} />
                ))}
                {edge.label && (
                  <text x={edge.mid[0]} y={edge.mid[1]} textAnchor="middle" className="fill-neutral-600 dark:fill-neutral-300 text-sm">
                    {edge.label}
                  </text>
                )}
              </g>
            ))}
          </svg>

          {nodes.map((node) => {
            const color = resolveColor(node.color);
            const style: React.CSSProperties = {
              left: node.x,
              top: node.y,
              width: node.width,
              height: node.height,
              borderColor: color,
              backgroundColor: color ? `color-mix(in srgb, ${color} 10%, var(--canvas-card-bg))` : undefined,
            };

            if (node.type === 'group') {
              return (
                <div key={node.id} className="canvas-node canvas-node-group absolute rounded-xl border-2" style={{ ...style, backgroundColor: color ? `color-mix(in srgb, ${color} 6%, transparent)` : 'transparent' }}>
                  {node.label && (
                    <span className="absolute -top-8 left-0 rounded-md px-2 py-0.5 text-sm font-semibold text-neutral-700 dark:text-neutral-200" style={{ backgroundColor: color ? `color-mix(in srgb, ${color} 25%, transparent)` : undefined }}>
                      {node.label}
                    </span>
                  )}
                </div>
              );
            }

            return (
              <div key={node.id} className="canvas-node absolute rounded-xl border-2 shadow-sm overflow-hidden" style={style}>
                {node.type === 'text' ? (
                  <div className="canvas-node-content h-full overflow-auto px-5 py-3" dangerouslySetInnerHTML={{ __html: node.html ?? '' }} />
                ) : (
                  <div className="canvas-node-content flex h-full items-center justify-center p-4 text-center">
                    {node.href ? (
                      <a href={node.href} target={node.type === 'link' ? '_blank' : undefined} rel={node.type === 'link' ? 'noopener noreferrer' : undefined}>
                        {node.label}
                      </a>
                    ) : (
                      <span>{node.label}</span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="pointer-events-none absolute right-3 top-3 flex">
        <div className="pointer-events-auto flex shrink-0 items-center overflow-hidden rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white/90 dark:bg-neutral-800/90 text-sm text-neutral-700 dark:text-neutral-200 shadow-sm backdrop-blur">
          <button type="button" className="px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-700" onClick={() => zoomAt(1 / 1.25)} aria-label="縮小">−</button>
          <span className="w-14 text-center tabular-nums">{Math.round(view.scale * 100)}%</span>
          <button type="button" className="px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-700" onClick={() => zoomAt(1.25)} aria-label="放大">+</button>
          <button type="button" className="border-l border-neutral-200 dark:border-neutral-700 px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-700" onClick={fitToView}>
            全覽
          </button>
        </div>
      </div>
    </div>
  );
}
