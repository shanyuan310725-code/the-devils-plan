import React, { useEffect, useRef, useState } from 'react';
import { Check, Eraser, Lock, Trash2, Trophy, Undo2 } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import type { GameViewProps } from './BrainMassGames.tsx';

interface FenceSolveRecord {
  playerId: string;
  rank: number;
  elapsedMs: number;
  points: number;
}

interface FenceLoopPublicView {
  round: number;
  maxRounds: number;
  subPhase: 'PLAY' | 'REVEAL';
  phaseStartedAt?: number;
  phaseEndsAt: number;
  size: number;
  seedCode?: string;
  clues: (number | null)[][];
  solvedIds: string[];
  solvedOrder?: FenceSolveRecord[];
  scores: Record<string, number>;
  solutionH: boolean[][] | null;
  solutionV: boolean[][] | null;
  suddenDeath: boolean;
}

interface FenceLoopPrivateView {
  solved?: boolean;
  myRank?: number | null;
  myElapsedMs?: number | null;
  lockedUntil?: number;
  lastError?: string | null;
}

// 0 = empty, 1 = fence, 2 = X mark
type EdgeVal = 0 | 1 | 2;

interface EdgeRef {
  kind: 'h' | 'v';
  r: number;
  c: number;
}

interface UndoEntry {
  changes: Array<{ kind: 'h' | 'v'; r: number; c: number; prev: EdgeVal }>;
}

interface BoardDrawState {
  key: string;
  h: EdgeVal[][];
  v: EdgeVal[][];
  undo: UndoEntry[];
}

const PLAYER_DOTS = ['#ef4444', '#f97316', '#3b82f6', '#22c55e', '#a855f7', '#eab308', '#ec4899', '#14b8a6'];
const SVG_PAD = 24;
const SVG_CELL = 60;

function makeEdgeMatrix(rows: number, cols: number): EdgeVal[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => 0 as EdgeVal));
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
}

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, ms) / 1000;
  const m = Math.floor(totalSec / 60);
  const s = (totalSec % 60).toFixed(1).padStart(4, '0');
  return `${m}:${s}`;
}

function edgeId(e: EdgeRef): string {
  return `${e.kind}:${e.r}:${e.c}`;
}

/** Find the closest horizontal or vertical grid edge to viewBox coordinate (vx, vy) */
function hitTestEdge(vx: number, vy: number, size: number): EdgeRef | null {
  const maxDist = 20;
  let best: EdgeRef | null = null;
  let bestDist = maxDist;

  // Horizontal edges: (r: 0..size, c: 0..size-1)
  for (let r = 0; r <= size; r++) {
    const ey = SVG_PAD + r * SVG_CELL;
    const dy = Math.abs(vy - ey);
    if (dy > bestDist) continue;
    for (let c = 0; c < size; c++) {
      const x1 = SVG_PAD + c * SVG_CELL;
      const x2 = x1 + SVG_CELL;
      if (vx < x1 + 6 || vx > x2 - 6) continue;
      if (dy < bestDist) {
        bestDist = dy;
        best = { kind: 'h', r, c };
      }
    }
  }

  // Vertical edges: (r: 0..size-1, c: 0..size)
  for (let c = 0; c <= size; c++) {
    const ex = SVG_PAD + c * SVG_CELL;
    const dx = Math.abs(vx - ex);
    if (dx > bestDist) continue;
    for (let r = 0; r < size; r++) {
      const y1 = SVG_PAD + r * SVG_CELL;
      const y2 = y1 + SVG_CELL;
      if (vy < y1 + 6 || vy > y2 - 6) continue;
      if (dx < bestDist) {
        bestDist = dx;
        best = { kind: 'v', r, c };
      }
    }
  }

  return best;
}

export const FenceLoopBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  controllerOnly,
  onAction,
}) => {
  const pub = room.gamePublicView as FenceLoopPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as FenceLoopPrivateView;

  const size = pub?.size || 5;
  const boardKey = `${pub?.round ?? 0}-${pub?.seedCode ?? ''}-${size}`;

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [eraserOn, setEraserOn] = useState(false);
  const [boardState, setBoardState] = useState<BoardDrawState>(() => ({
    key: boardKey,
    h: makeEdgeMatrix(size + 1, size),
    v: makeEdgeMatrix(size, size + 1),
    undo: [],
  }));

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    mode: 'draw' | 'erase';
    startEdge: EdgeRef;
    startPrevVal: EdgeVal;
    movedOtherEdge: boolean;
    visited: Set<string>;
    strokeChanges: Array<{ kind: 'h' | 'v'; r: number; c: number; prev: EdgeVal }>;
  } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const curBoard =
    boardState.key === boardKey
      ? boardState
      : {
          key: boardKey,
          h: makeEdgeMatrix(size + 1, size),
          v: makeEdgeMatrix(size, size + 1),
          undo: [],
        };

  if (!pub) return null;

  const isPlay = pub.subPhase === 'PLAY';
  const isReveal = pub.subPhase === 'REVEAL';
  const remainSec = Math.max(0, Math.ceil((pub.phaseEndsAt - nowMs) / 1000));
  const lockSec = Math.max(0, Math.ceil(((priv.lockedUntil ?? 0) - nowMs) / 1000));
  const isLocked = lockSec > 0 && isPlay && !priv.solved;
  const interactive = Boolean(!isTv && canAct && isPlay && !priv.solved);

  const solvedOrder = pub.solvedOrder ?? [];
  const rankByPlayer = new Map<string, FenceSolveRecord>();
  for (const rec of solvedOrder) rankByPlayer.set(rec.playerId, rec);

  const hasAnyMark =
    curBoard.h.some((row) => row.some((v) => v !== 0)) ||
    curBoard.v.some((row) => row.some((v) => v !== 0));

  const getEdgeVal = (state: BoardDrawState, e: EdgeRef): EdgeVal =>
    e.kind === 'h' ? state.h[e.r]?.[e.c] ?? 0 : state.v[e.r]?.[e.c] ?? 0;

  const setSingleEdge = (
    target: EdgeRef,
    nextVal: EdgeVal,
    recordUndo: boolean
  ): EdgeVal => {
    let previous: EdgeVal = 0;
    setBoardState((prev) => {
      const base: BoardDrawState =
        prev.key === boardKey
          ? prev
          : {
              key: boardKey,
              h: makeEdgeMatrix(size + 1, size),
              v: makeEdgeMatrix(size, size + 1),
              undo: [],
            };
      previous = getEdgeVal(base, target);
      if (previous === nextVal) return base;
      const nextH =
        target.kind === 'h'
          ? base.h.map((row, ri) =>
              ri === target.r ? row.map((v, ci) => (ci === target.c ? nextVal : v)) : row
            )
          : base.h;
      const nextV =
        target.kind === 'v'
          ? base.v.map((row, ri) =>
              ri === target.r ? row.map((v, ci) => (ci === target.c ? nextVal : v)) : row
            )
          : base.v;
      return {
        key: boardKey,
        h: nextH,
        v: nextV,
        undo: recordUndo
          ? [...base.undo, { changes: [{ ...target, prev: previous }] }]
          : base.undo,
      };
    });
    return previous;
  };

  const clientToViewBox = (clientX: number, clientY: number): [number, number] | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const viewSize = SVG_PAD * 2 + size * SVG_CELL;
    const scale = Math.min(rect.width / viewSize, rect.height / viewSize);
    const renderedSize = viewSize * scale;
    const offsetX = rect.left + (rect.width - renderedSize) / 2;
    const offsetY = rect.top + (rect.height - renderedSize) / 2;
    return [(clientX - offsetX) / scale, (clientY - offsetY) / scale];
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!interactive) return;
    const pt = clientToViewBox(e.clientX, e.clientY);
    if (!pt) return;
    const edge = hitTestEdge(pt[0], pt[1], size);
    if (!edge) return;

    // Right click: directly toggle X mark (2)
    if (e.button === 2) {
      e.preventDefault();
      soundEngine.play('click');
      const curVal = getEdgeVal(curBoard, edge);
      setSingleEdge(edge, curVal === 2 ? 0 : 2, true);
      return;
    }
    if (e.button !== 0) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    const curVal = getEdgeVal(curBoard, edge);
    const visited = new Set<string>([edgeId(edge)]);
    const strokeChanges: Array<{ kind: 'h' | 'v'; r: number; c: number; prev: EdgeVal }> = [];

    if (eraserOn) {
      if (curVal !== 0) {
        soundEngine.play('click');
        setSingleEdge(edge, 0, false);
        strokeChanges.push({ ...edge, prev: curVal });
      }
      dragRef.current = {
        active: true,
        mode: 'erase',
        startEdge: edge,
        startPrevVal: curVal,
        movedOtherEdge: false,
        visited,
        strokeChanges,
      };
    } else {
      // If empty, immediately draw fence (1); if already 1 or 2, wait to see if click-cycle or drag-draw
      if (curVal === 0) {
        soundEngine.play('click');
        setSingleEdge(edge, 1, false);
        strokeChanges.push({ ...edge, prev: 0 });
      }
      dragRef.current = {
        active: true,
        mode: 'draw',
        startEdge: edge,
        startPrevVal: curVal,
        movedOtherEdge: false,
        visited,
        strokeChanges,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!interactive || !drag || !drag.active) return;
    const pt = clientToViewBox(e.clientX, e.clientY);
    if (!pt) return;
    const edge = hitTestEdge(pt[0], pt[1], size);
    if (!edge) return;
    const id = edgeId(edge);
    if (drag.visited.has(id)) return;

    drag.visited.add(id);
    drag.movedOtherEdge = true;

    const curVal = getEdgeVal(curBoard, edge);
    const targetVal: EdgeVal = drag.mode === 'erase' ? 0 : 1;
    if (curVal !== targetVal) {
      soundEngine.play('click');
      setSingleEdge(edge, targetVal, false);
      drag.strokeChanges.push({ ...edge, prev: curVal });
    }
  };

  const finishDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;

    if (!drag.movedOtherEdge && drag.mode === 'draw') {
      // Pure tap/click: 3-state cycle 0 -> 1 -> 2 -> 0
      if (drag.startPrevVal === 1) {
        soundEngine.play('click');
        setSingleEdge(drag.startEdge, 2, true);
        return;
      }
      if (drag.startPrevVal === 2) {
        soundEngine.play('click');
        setSingleEdge(drag.startEdge, 0, true);
        return;
      }
    }

    if (drag.strokeChanges.length > 0) {
      const changes = drag.strokeChanges;
      setBoardState((prev) => {
        if (prev.key !== boardKey) return prev;
        return {
          ...prev,
          undo: [...prev.undo, { changes }],
        };
      });
    }
  };

  const handleUndo = () => {
    if (!interactive || curBoard.undo.length === 0) return;
    soundEngine.play('click');
    setBoardState((prev) => {
      if (prev.key !== boardKey || prev.undo.length === 0) return prev;
      const last = prev.undo[prev.undo.length - 1];
      const nextH = prev.h.map((row) => [...row]);
      const nextV = prev.v.map((row) => [...row]);
      for (let i = last.changes.length - 1; i >= 0; i--) {
        const ch = last.changes[i];
        if (ch.kind === 'h') nextH[ch.r][ch.c] = ch.prev;
        else nextV[ch.r][ch.c] = ch.prev;
      }
      return {
        key: boardKey,
        h: nextH,
        v: nextV,
        undo: prev.undo.slice(0, -1),
      };
    });
  };

  const handleReset = () => {
    if (!interactive || !hasAnyMark) return;
    soundEngine.play('click');
    setBoardState({
      key: boardKey,
      h: makeEdgeMatrix(size + 1, size),
      v: makeEdgeMatrix(size, size + 1),
      undo: [],
    });
  };

  const handleSubmit = () => {
    if (!interactive || isLocked) return;
    soundEngine.play('lock');
    const hEdges = curBoard.h.map((row) => row.map((v) => v === 1));
    const vEdges = curBoard.v.map((row) => row.map((v) => v === 1));
    onAction({ type: 'SUBMIT_FENCE', hEdges, vEdges });
  };

  const viewSize = SVG_PAD * 2 + size * SVG_CELL;
  const dotDim = size + 1;

  const renderPlayerPills = () => (
    <div className="fl-player-pills" role="list" aria-label="玩家狀態">
      {room.players.map((pl, idx) => {
        const rec = rankByPlayer.get(pl.id);
        const isSelf = pl.id === room.selfId;
        const dotColor = PLAYER_DOTS[idx % PLAYER_DOTS.length];
        return (
          <div
            key={pl.id}
            role="listitem"
            className="fl-pill"
            data-self={isSelf ? 'true' : undefined}
            data-rank={rec ? (rec.rank === 1 ? 'first' : 'solved') : undefined}
          >
            <span className="fl-pill-dot" style={{ background: dotColor }} />
            <span className="fl-pill-name">{pl.name}</span>
            <span className="fl-pill-state">
              {rec ? `第 ${rec.rank} 名` : isReveal ? '未答出' : '解題中'}
            </span>
          </div>
        );
      })}
    </div>
  );

  const renderSvgBoard = (tvMode?: boolean) => (
    <div className="fl-board-wrap" data-tv={tvMode ? 'true' : undefined}>
      <svg
        ref={tvMode ? undefined : svgRef}
        viewBox={`0 0 ${viewSize} ${viewSize}`}
        className="fl-svg"
        data-interactive={interactive && !tvMode ? 'true' : undefined}
        role="img"
        aria-label={`圍籬笆 ${size} 乘 ${size} 盤面`}
        onPointerDown={tvMode ? undefined : handlePointerDown}
        onPointerMove={tvMode ? undefined : handlePointerMove}
        onPointerUp={tvMode ? undefined : finishDrag}
        onPointerCancel={tvMode ? undefined : finishDrag}
        onContextMenu={(e) => {
          if (!tvMode && interactive) e.preventDefault();
        }}
      >
        {/* Pure White Crisp Clue Digits (Zero Auto-Spoiler Highlighting, 1:1 devilsplan.jaehan.blog) */}
        {Array.from({ length: size }, (_, r) =>
          Array.from({ length: size }, (_, c) => {
            const clue = pub.clues[r]?.[c] ?? null;
            if (clue === null) return null;
            const cx = SVG_PAD + c * SVG_CELL + SVG_CELL / 2;
            const cy = SVG_PAD + r * SVG_CELL + SVG_CELL / 2;
            return (
              <text
                key={`clue-${r}-${c}`}
                x={cx}
                y={cy}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="26"
                fontWeight="600"
                fill="#ffffff"
                className="tabular"
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                {clue}
              </text>
            );
          })
        )}

        {/* Horizontal Fences & X Marks */}
        {Array.from({ length: size + 1 }, (_, r) =>
          Array.from({ length: size }, (_, c) => {
            const val: EdgeVal =
              isReveal && pub.solutionH
                ? pub.solutionH[r]?.[c]
                  ? 1
                  : 0
                : tvMode
                ? 0
                : curBoard.h[r]?.[c] ?? 0;
            if (val === 0) return null;
            const x1 = SVG_PAD + c * SVG_CELL;
            const x2 = x1 + SVG_CELL;
            const y = SVG_PAD + r * SVG_CELL;
            if (val === 1) {
              return (
                <g key={`hf-${r}-${c}`}>
                  <line
                    x1={x1}
                    y1={y}
                    x2={x2}
                    y2={y}
                    stroke={isReveal ? 'rgba(245, 200, 76, 0.3)' : 'rgba(147, 102, 255, 0.34)'}
                    strokeWidth="14"
                    strokeLinecap="round"
                  />
                  <line
                    x1={x1}
                    y1={y}
                    x2={x2}
                    y2={y}
                    stroke={isReveal ? '#f5c84c' : '#9366ff'}
                    strokeWidth="7"
                    strokeLinecap="round"
                  />
                </g>
              );
            }
            const mx = (x1 + x2) / 2;
            return (
              <path
                key={`hx-${r}-${c}`}
                d={`M ${mx - 6} ${y - 6} L ${mx + 6} ${y + 6} M ${mx + 6} ${y - 6} L ${mx - 6} ${y + 6}`}
                stroke="#6d6b82"
                strokeWidth="3"
                strokeLinecap="round"
                fill="none"
              />
            );
          })
        )}

        {/* Vertical Fences & X Marks */}
        {Array.from({ length: size }, (_, r) =>
          Array.from({ length: size + 1 }, (_, c) => {
            const val: EdgeVal =
              isReveal && pub.solutionV
                ? pub.solutionV[r]?.[c]
                  ? 1
                  : 0
                : tvMode
                ? 0
                : curBoard.v[r]?.[c] ?? 0;
            if (val === 0) return null;
            const x = SVG_PAD + c * SVG_CELL;
            const y1 = SVG_PAD + r * SVG_CELL;
            const y2 = y1 + SVG_CELL;
            if (val === 1) {
              return (
                <g key={`vf-${r}-${c}`}>
                  <line
                    x1={x}
                    y1={y1}
                    x2={x}
                    y2={y2}
                    stroke={isReveal ? 'rgba(245, 200, 76, 0.3)' : 'rgba(147, 102, 255, 0.34)'}
                    strokeWidth="14"
                    strokeLinecap="round"
                  />
                  <line
                    x1={x}
                    y1={y1}
                    x2={x}
                    y2={y2}
                    stroke={isReveal ? '#f5c84c' : '#9366ff'}
                    strokeWidth="7"
                    strokeLinecap="round"
                  />
                </g>
              );
            }
            const my = (y1 + y2) / 2;
            return (
              <path
                key={`vx-${r}-${c}`}
                d={`M ${x - 6} ${my - 6} L ${x + 6} ${my + 6} M ${x + 6} ${my - 6} L ${x - 6} ${my + 6}`}
                stroke="#6d6b82"
                strokeWidth="3"
                strokeLinecap="round"
                fill="none"
              />
            );
          })
        )}

        {/* 6x6 Luminous Violet Vertex Dots */}
        {Array.from({ length: dotDim }, (_, r) =>
          Array.from({ length: dotDim }, (_, c) => (
            <circle
              key={`dot-${r}-${c}`}
              cx={SVG_PAD + c * SVG_CELL}
              cy={SVG_PAD + r * SVG_CELL}
              r="4.5"
              fill={isReveal ? '#f5c84c' : '#9366ff'}
            />
          ))
        )}
      </svg>
    </div>
  );

  const renderRevealCard = () => (
    <div className="fl-reveal-card">
      <div className="fl-reveal-head">
        <span className="fl-reveal-title">標準封閉迴路公開</span>
        {pub.seedCode && (
          <span className="fl-reveal-seed font-mono">種子碼 {pub.seedCode}</span>
        )}
      </div>
      {solvedOrder.length > 0 ? (
        <div className="fl-reveal-ranks">
          {solvedOrder.map((rec) => {
            const pl = room.players.find((p) => p.id === rec.playerId);
            return (
              <div
                key={rec.playerId}
                className="fl-reveal-row"
                data-first={rec.rank === 1 ? 'true' : undefined}
              >
                <span className="fl-reveal-no font-mono">#{rec.rank}</span>
                <span className="fl-reveal-name">{pl?.name ?? '玩家'}</span>
                <span className="fl-reveal-time font-mono tabular">
                  {formatElapsed(rec.elapsedMs)}
                </span>
                <span className="fl-reveal-pts font-mono">+{rec.points}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="fl-reveal-empty">本回合無人於限時內完成迴路</div>
      )}
    </div>
  );

  const renderControlsBar = () => {
    if (!canAct || !isPlay) return null;
    if (priv.solved) {
      return (
        <div className="fl-solved-banner">
          <Check size={18} color="#4ade80" aria-hidden="true" />
          <span>
            第 {priv.myRank ?? 1} 名完成封閉迴路！
            {priv.myElapsedMs != null ? `（${formatElapsed(priv.myElapsedMs)}）` : ''}
            等待本回合結算…
          </span>
        </div>
      );
    }

    return (
      <div className="fl-bottom-wrap">
        {isLocked && (
          <div className="fl-lock-caption">
            {priv.lastError ? `${priv.lastError} ` : ''}鎖定 {lockSec} 秒
          </div>
        )}
        <div className="fl-action-bar">
          <button
            type="button"
            className="fl-tool-btn"
            disabled={!interactive || !hasAnyMark}
            onClick={handleReset}
          >
            <Trash2 size={18} aria-hidden="true" />
            <span>重設</span>
          </button>

          <button
            type="button"
            className="fl-tool-btn"
            disabled={!interactive || curBoard.undo.length === 0}
            onClick={handleUndo}
          >
            <Undo2 size={18} aria-hidden="true" />
            <span>復原</span>
          </button>

          <button
            type="button"
            className="fl-tool-btn"
            aria-pressed={eraserOn}
            disabled={!interactive}
            onClick={() => {
              soundEngine.play('click');
              setEraserOn((v) => !v);
            }}
          >
            <Eraser size={18} aria-hidden="true" />
            <span>橡皮擦</span>
          </button>

          <button
            type="button"
            className="fl-buzz-btn font-display"
            disabled={!interactive || isLocked}
            onClick={handleSubmit}
          >
            {isLocked ? (
              <>
                <Lock size={18} aria-hidden="true" />
                <span>鎖定 {lockSec}</span>
              </>
            ) : (
              <span>搶答</span>
            )}
          </button>
        </div>
      </div>
    );
  };

  // ==================== 1. TV PROJECTOR BROADCAST VIEW (/tv/:code 1440x900) ====================
  if (isTv) {
    return (
      <div
        className="fl-stage fl-tv-stage"
        data-tv="true"
        data-sd={pub.suddenDeath && isPlay ? 'true' : undefined}
      >
        <div className="fl-header-bar">
          <div className="fl-mode-tag" data-alert={pub.suddenDeath && isPlay ? 'true' : undefined}>
            {pub.suddenDeath && isPlay
              ? '驟死倒數！'
              : `第 ${pub.round} / ${pub.maxRounds} 回合 · 競速賽`}
          </div>
          <div
            className="fl-timer font-display tabular"
            data-alert={pub.suddenDeath && isPlay ? 'true' : undefined}
          >
            {isReveal ? '公開' : formatClock(remainSec)}
          </div>
          <div className="fl-header-right font-mono tabular">
            已解出 {pub.solvedIds.length} / {room.players.length}
          </div>
        </div>

        {renderPlayerPills()}

        <div className="fl-tv-body" data-reveal={isReveal ? 'true' : undefined}>
          {renderSvgBoard(true)}
          {isReveal && renderRevealCard()}
        </div>
      </div>
    );
  }

  // ==================== 2. HANDHELD CONTROLLER VIEW (TV_AND_MOBILE Phone 390x844) ====================
  if (controllerOnly) {
    return (
      <div
        className="fl-controller"
        data-locked={isLocked ? 'true' : undefined}
        data-sd={pub.suddenDeath && isPlay ? 'true' : undefined}
      >
        {/* Ultra-slim top strip so private scratchpad grid fills mobile viewport cleanly */}
        <div className="fl-ctrl-head">
          <div className="fl-ctrl-meta">
            <span
              className="fl-mode-tag"
              data-alert={isLocked || (pub.suddenDeath && isPlay) ? 'true' : undefined}
            >
              {isLocked
                ? `答錯 · 鎖定 ${lockSec} 秒`
                : pub.suddenDeath && isPlay
                ? '驟死倒數！'
                : `第 ${pub.round} / ${pub.maxRounds} 回合 · 私人繪圖板`}
            </span>
            <span className="fl-ctrl-sub">
              已解出 {pub.solvedIds.length}/{room.players.length} · 累計 {pub.scores[room.selfId ?? ''] ?? 0} 分
            </span>
          </div>
          <span
            className="fl-timer font-display tabular"
            data-alert={pub.suddenDeath && isPlay ? 'true' : undefined}
          >
            {isReveal ? '公開' : formatClock(remainSec)}
          </span>
        </div>

        {priv.solved && isPlay ? (
          <div className="fl-ctrl-solved-card">
            <Trophy size={26} color="#d6b46a" aria-hidden="true" />
            <strong>第 {priv.myRank ?? 1} 名完成！</strong>
            {priv.myElapsedMs != null && (
              <span className="font-mono tabular">
                用時 {formatElapsed(priv.myElapsedMs)}
              </span>
            )}
            <p>請觀看大螢幕等待其餘玩家或進入下一回合。</p>
          </div>
        ) : (
          <>
            {renderSvgBoard(false)}
            {isReveal ? renderRevealCard() : renderControlsBar()}
          </>
        )}
      </div>
    );
  }

  // ==================== 3. FULL 1:1 ALL_MOBILE VIEW (Desktop 1440x900 + Mobile 390x844) ====================
  return (
    <div
      className="fl-stage"
      data-locked={isLocked ? 'true' : undefined}
      data-sd={pub.suddenDeath && isPlay ? 'true' : undefined}
    >
      {/* Top Mode / Timer / Solved Header */}
      <div className="fl-header-bar">
        <div
          className="fl-mode-tag"
          data-alert={isLocked || (pub.suddenDeath && isPlay) ? 'true' : undefined}
        >
          {isLocked
            ? `答錯 · 鎖定 ${lockSec} 秒`
            : pub.suddenDeath && isPlay
            ? '驟死倒數！'
            : `第 ${pub.round} / ${pub.maxRounds} 回合`}
        </div>
        <div
          className="fl-timer font-display tabular"
          data-alert={pub.suddenDeath && isPlay ? 'true' : undefined}
        >
          {isReveal ? '公開' : formatClock(remainSec)}
        </div>
        <div className="fl-header-right font-mono tabular">
          {size}×{size} · {pub.solvedIds.length}/{room.players.length}
        </div>
      </div>

      {/* Player Status Pills */}
      {renderPlayerPills()}

      {/* Center Minimalist Dot-Grid Slitherlink Board */}
      <div className="fl-arena-body">
        {renderSvgBoard(false)}
        {isReveal && renderRevealCard()}
      </div>

      {/* Iconic 4-Button Bottom Control Bar (重設 / 復原 / 橡皮擦 / 搶答) */}
      {renderControlsBar()}
    </div>
  );
};
