import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, RotateCw, Undo2 } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine.ts';
import { useColorblind } from '../../utils/colorVision.ts';
import type { GameViewProps } from './BrainMassGames.tsx';

type SymmetryColorId = 'red' | 'blue' | 'green';

interface Vec2 {
  x: number;
  y: number;
}

interface PublicPieceSpec {
  id: string;
  color: SymmetryColorId;
  dots: number;
  points: Vec2[];
  initX: number;
  initY: number;
  initAngle: number;
  solutionX?: number;
  solutionY?: number;
  solutionAngle?: number;
}

interface PiecePlacement {
  id: string;
  x: number;
  y: number;
  angle: number;
}

interface SymmetryPublicView {
  subPhase: 'PLAY' | 'REVEAL';
  boardWidth: number;
  boardHeight: number;
  phaseStartedAt: number;
  phaseEndsAt: number;
  suddenDeathTriggered: boolean;
  pieces: PublicPieceSpec[];
  shapeNames: Record<SymmetryColorId, string> | null;
  boards: Record<string, PiecePlacement[]>;
  finishOrder: Array<{ playerId: string; solvedAt: number; elapsedMs: number }>;
  lockoutUntil: Record<string, number>;
}

interface SymmetryPrivateView {
  myBoard?: PiecePlacement[];
  lockedUntil?: number;
  wrongCount?: number;
  solved?: boolean;
  solvedRank?: number | null;
  lastFeedback?: string | null;
}

const PALETTE_STD: Record<SymmetryColorId, { fill: string; bevel: string; dot: string }> = {
  red: { fill: '#e0483e', bevel: '#a12d25', dot: '#5c1410' },
  blue: { fill: '#3b82e6', bevel: '#2154a3', dot: '#102a54' },
  green: { fill: '#2ea86f', bevel: '#1c6e47', dot: '#0c3b25' },
};

const PALETTE_CB: Record<SymmetryColorId, { fill: string; bevel: string; dot: string }> = {
  red: { fill: '#e69f00', bevel: '#a36f00', dot: '#4d3300' },
  blue: { fill: '#56b4e9', bevel: '#2c79a6', dot: '#10354a' },
  green: { fill: '#cc79a7', bevel: '#8f4c72', dot: '#472037' },
};

function pointsToSvg(pts: Vec2[]): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

function normalizeDeg(d: number): number {
  return ((d % 360) + 360) % 360;
}

function snapAngleSoft(deg: number): number {
  const norm = normalizeDeg(deg);
  const nearest15 = Math.round(norm / 15) * 15;
  if (Math.abs(norm - nearest15) <= 3.5) {
    return normalizeDeg(nearest15);
  }
  return Math.round(norm * 10) / 10;
}

function getHandleOffset(pts: Vec2[]): number {
  let maxR = 46;
  for (const p of pts) {
    const r = Math.hypot(p.x, p.y);
    if (r > maxR) maxR = r;
  }
  return Math.min(126, Math.max(66, maxR + 28));
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const SymmetryPuzzleBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  onAction,
}) => {
  const pub = room.gamePublicView as SymmetryPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as SymmetryPrivateView;
  const [colorblind] = useColorblind();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [watchPlayerId, setWatchPlayerId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zOrder, setZOrder] = useState<string[]>([]);
  const [undoStack, setUndoStack] = useState<PiecePlacement[][]>([]);
  const [localBoard, setLocalBoard] = useState<PiecePlacement[] | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<
    | {
        mode: 'move';
        pieceId: string;
        pointerId: number;
        offsetX: number;
        offsetY: number;
        snapshot: PiecePlacement[];
        moved: boolean;
      }
    | {
        mode: 'rotate';
        pieceId: string;
        pointerId: number;
        centerX: number;
        centerY: number;
        startPointerAngle: number;
        startPieceAngle: number;
        snapshot: PiecePlacement[];
        moved: boolean;
      }
    | null
  >(null);
  const syncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

  const isPlayerInteractive = Boolean(
    !isTv && canAct && pub?.subPhase === 'PLAY' && !priv.solved
  );

  // Initialize local board once pieces arrive
  const initialBoardFromServer = useMemo<PiecePlacement[]>(() => {
    if (!pub) return [];
    if (priv.myBoard && priv.myBoard.length === pub.pieces.length) {
      return priv.myBoard;
    }
    return pub.pieces.map((p) => ({
      id: p.id,
      x: p.initX,
      y: p.initY,
      angle: p.initAngle,
    }));
  }, [pub, priv.myBoard]);

  const activeLocalBoard = localBoard ?? initialBoardFromServer;

  const scheduleBoardSync = useCallback(
    (nextBoard: PiecePlacement[]) => {
      if (!isPlayerInteractive) return;
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = window.setTimeout(() => {
        onAction({ type: 'SYNC_BOARD', placements: nextBoard });
      }, 360);
    },
    [isPlayerInteractive, onAction]
  );

  const bringToFront = useCallback((pieceId: string) => {
    setZOrder((prev) => [...prev.filter((id) => id !== pieceId), pieceId]);
  }, []);

  const rotateSelected = useCallback(
    (deltaDeg: number) => {
      if (!isPlayerInteractive || !selectedId) return;
      soundEngine.play('click');
      setUndoStack((u) => [...u.slice(-39), activeLocalBoard]);
      const next = activeLocalBoard.map((p) =>
        p.id === selectedId ? { ...p, angle: normalizeDeg(p.angle + deltaDeg) } : p
      );
      setLocalBoard(next);
      scheduleBoardSync(next);
    },
    [isPlayerInteractive, selectedId, activeLocalBoard, scheduleBoardSync]
  );

  const handleUndo = useCallback(() => {
    if (!isPlayerInteractive || undoStack.length === 0) return;
    soundEngine.play('click');
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setLocalBoard(prev);
    scheduleBoardSync(prev);
  }, [isPlayerInteractive, undoStack, scheduleBoardSync]);

  // Keyboard shortcuts: Q (-15°), E (+15°), Ctrl/Cmd+Z (Undo)
  useEffect(() => {
    if (!isPlayerInteractive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 'q') {
        e.preventDefault();
        rotateSelected(-15);
      } else if (k === 'e') {
        e.preventDefault();
        rotateSelected(15);
      } else if ((e.metaKey || e.ctrlKey) && k === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPlayerInteractive, rotateSelected, handleUndo]);

  if (!pub) return null;

  const palette = colorblind ? PALETTE_CB : PALETTE_STD;
  const remainMs = Math.max(0, pub.phaseEndsAt - nowMs);
  const lockoutRemainSec = Math.max(0, Math.ceil(((priv.lockedUntil ?? 0) - nowMs) / 1000));
  const isLocked = lockoutRemainSec > 0;

  // Determine which placements to render
  const effectiveWatchId =
    watchPlayerId && room.players.some((p) => p.id === watchPlayerId)
      ? watchPlayerId
      : room.players[0]?.id ?? null;

  let displayPlacements: PiecePlacement[];
  if (pub.subPhase === 'REVEAL') {
    displayPlacements = pub.pieces.map((p) => ({
      id: p.id,
      x: p.solutionX ?? p.initX,
      y: p.solutionY ?? p.initY,
      angle: p.solutionAngle ?? p.initAngle,
    }));
  } else if (isTv || !canAct) {
    displayPlacements =
      (effectiveWatchId ? pub.boards[effectiveWatchId] : null) ?? initialBoardFromServer;
  } else {
    displayPlacements = activeLocalBoard;
  }

  const placementMap = new Map(displayPlacements.map((p) => [p.id, p]));

  // Order pieces by zOrder so dragged/selected piece renders on top
  const orderedPieces = [...pub.pieces].sort((a, b) => {
    const ia = zOrder.indexOf(a.id);
    const ib = zOrder.indexOf(b.id);
    return ia - ib;
  });

  const clientToSvgPoint = (clientX: number, clientY: number): Vec2 | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * pub.boardWidth,
      y: ((clientY - rect.top) / rect.height) * pub.boardHeight,
    };
  };

  const handlePiecePointerDown = (e: React.PointerEvent, pieceId: string) => {
    if (!isPlayerInteractive) return;
    e.stopPropagation();
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    const cur = placementMap.get(pieceId);
    if (!pt || !cur) return;

    setSelectedId(pieceId);
    bringToFront(pieceId);
    (e.currentTarget as Element).setPointerCapture(e.pointerId);

    dragRef.current = {
      mode: 'move',
      pieceId,
      pointerId: e.pointerId,
      offsetX: cur.x - pt.x,
      offsetY: cur.y - pt.y,
      snapshot: activeLocalBoard,
      moved: false,
    };
  };

  const handleRotateKnobPointerDown = (e: React.PointerEvent, pieceId: string) => {
    if (!isPlayerInteractive) return;
    e.stopPropagation();
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    const cur = placementMap.get(pieceId);
    if (!pt || !cur) return;

    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const startPointerAngle = (Math.atan2(pt.y - cur.y, pt.x - cur.x) * 180) / Math.PI;
    dragRef.current = {
      mode: 'rotate',
      pieceId,
      pointerId: e.pointerId,
      centerX: cur.x,
      centerY: cur.y,
      startPointerAngle,
      startPieceAngle: cur.angle,
      snapshot: activeLocalBoard,
      moved: false,
    };
  };

  const handleSvgPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    if (!pt) return;

    if (drag.mode === 'move') {
      const nx = Math.max(40, Math.min(pub.boardWidth - 40, pt.x + drag.offsetX));
      const ny = Math.max(40, Math.min(pub.boardHeight - 40, pt.y + drag.offsetY));
      drag.moved = true;
      setLocalBoard((prev) => {
        const base = prev ?? activeLocalBoard;
        return base.map((p) =>
          p.id === drag.pieceId
            ? { ...p, x: Math.round(nx * 10) / 10, y: Math.round(ny * 10) / 10 }
            : p
        );
      });
    } else {
      const curAngle = (Math.atan2(pt.y - drag.centerY, pt.x - drag.centerX) * 180) / Math.PI;
      const delta = curAngle - drag.startPointerAngle;
      const nextAngle = snapAngleSoft(drag.startPieceAngle + delta);
      drag.moved = true;
      setLocalBoard((prev) => {
        const base = prev ?? activeLocalBoard;
        return base.map((p) => (p.id === drag.pieceId ? { ...p, angle: nextAngle } : p));
      });
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (drag.moved) {
      setUndoStack((u) => [...u.slice(-39), drag.snapshot]);
      setLocalBoard((latest) => {
        if (latest) scheduleBoardSync(latest);
        return latest;
      });
    }
  };

  const handleBuzzer = () => {
    if (!isPlayerInteractive || isLocked) return;
    soundEngine.play('lock');
    onAction({ type: 'SUBMIT_BUZZER', placements: activeLocalBoard });
  };

  const selectedSpec = selectedId ? pub.pieces.find((p) => p.id === selectedId) : null;
  const selectedPlace = selectedId ? placementMap.get(selectedId) : null;

  return (
    <div className="sp-shell" data-tv={isTv ? 'true' : undefined}>
      {/* Top Status Strip */}
      <div className="sp-top-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span
            className="font-mono tabular"
            style={{
              padding: '3px 10px',
              borderRadius: 999,
              background: pub.suddenDeathTriggered
                ? 'rgba(244, 63, 94, 0.22)'
                : 'rgba(214, 180, 106, 0.14)',
              border: `1px solid ${pub.suddenDeathTriggered ? 'rgba(244, 63, 94, 0.55)' : 'rgba(214, 180, 106, 0.4)'}`,
              color: pub.suddenDeathTriggered ? '#fda4af' : '#ebd089',
              fontSize: isTv ? '0.9rem' : '0.8rem',
              fontWeight: 800,
            }}
          >
            {pub.subPhase === 'REVEAL'
              ? '解答公開'
              : `${pub.suddenDeathTriggered ? '驟死倒數 ' : ''}${formatClock(remainMs)}`}
          </span>

          {priv.lastFeedback && !isTv && (
            <span
              style={{
                fontSize: '0.78rem',
                fontWeight: 700,
                color: priv.solved ? '#6ee7b7' : '#fda4af',
              }}
            >
              {priv.lastFeedback}
            </span>
          )}
        </div>

        {/* Player Progress Chips (clickable on TV/Spectator to switch watched board) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {room.players.map((p) => {
            const finishIdx = pub.finishOrder.findIndex((f) => f.playerId === p.id);
            const isWatched = (isTv || !canAct) && effectiveWatchId === p.id;
            const locked = (pub.lockoutUntil[p.id] ?? 0) > nowMs;
            return (
              <button
                key={p.id}
                type="button"
                disabled={!isTv && canAct}
                onClick={() => {
                  if (isTv || !canAct) setWatchPlayerId(p.id);
                }}
                className="font-mono tabular"
                style={{
                  padding: '3px 9px',
                  borderRadius: 999,
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  cursor: isTv || !canAct ? 'pointer' : 'default',
                  background:
                    finishIdx >= 0
                      ? 'rgba(16, 185, 129, 0.18)'
                      : isWatched
                        ? 'rgba(214, 180, 106, 0.22)'
                        : locked
                          ? 'rgba(244, 63, 94, 0.16)'
                          : 'rgba(255, 255, 255, 0.05)',
                  border:
                    finishIdx >= 0
                      ? '1px solid rgba(52, 211, 153, 0.55)'
                      : isWatched
                        ? '1px solid rgba(235, 208, 137, 0.65)'
                        : locked
                          ? '1px solid rgba(244, 63, 94, 0.45)'
                          : '1px solid rgba(255, 255, 255, 0.12)',
                  color:
                    finishIdx >= 0
                      ? '#6ee7b7'
                      : locked
                        ? '#fda4af'
                        : isWatched
                          ? '#fbf1d4'
                          : 'var(--text-secondary)',
                }}
              >
                {p.name}
                {finishIdx >= 0 ? ` #${finishIdx + 1}` : locked ? ' 鎖定' : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Dark Slate Tabletop Puzzle Tray */}
      <div className="sp-tray-frame">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${pub.boardWidth} ${pub.boardHeight}`}
          className="sp-svg"
          onPointerDown={() => setSelectedId(null)}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
        >
          <defs>
            <radialGradient id="spTrayBg" cx="50%" cy="46%" r="68%">
              <stop offset="0%" stopColor="#262d31" />
              <stop offset="65%" stopColor="#1b2124" />
              <stop offset="100%" stopColor="#14181b" />
            </radialGradient>
            <filter id="spPieceShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#000000" floodOpacity="0.52" />
            </filter>
          </defs>

          <rect
            x="0"
            y="0"
            width={pub.boardWidth}
            height={pub.boardHeight}
            rx="16"
            fill="url(#spTrayBg)"
          />

          {/* REVEAL Symmetry Axes & Shape Labels */}
          {pub.subPhase === 'REVEAL' && pub.shapeNames && (
            <g opacity="0.88">
              {[
                { x: 230, label: `紅 · ${pub.shapeNames.red}` },
                { x: 560, label: `藍 · ${pub.shapeNames.blue}` },
                { x: 890, label: `綠 · ${pub.shapeNames.green}` },
              ].map((axis) => (
                <g key={axis.x}>
                  <line
                    x1={axis.x}
                    y1={145}
                    x2={axis.x}
                    y2={495}
                    stroke="#ebd089"
                    strokeWidth="2.5"
                    strokeDasharray="8 6"
                  />
                  <text
                    x={axis.x}
                    y={542}
                    textAnchor="middle"
                    fill="#ebd089"
                    fontSize="20"
                    fontWeight="700"
                  >
                    {axis.label}
                  </text>
                </g>
              ))}
            </g>
          )}

          {/* Render Polygon Pieces */}
          {orderedPieces.map((spec) => {
            const place = placementMap.get(spec.id);
            if (!place) return null;
            const col = palette[spec.color];
            const isSelected = isPlayerInteractive && selectedId === spec.id;
            const ptsStr = pointsToSvg(spec.points);

            // Dot offsets (1, 2, or 3 dots near local centroid)
            const dotOffsets =
              spec.dots === 1
                ? [0]
                : spec.dots === 2
                  ? [-7, 7]
                  : [-12, 0, 12];

            return (
              <g
                key={spec.id}
                transform={`translate(${place.x}, ${place.y})`}
                filter="url(#spPieceShadow)"
                style={{ cursor: isPlayerInteractive ? 'grab' : 'default' }}
                onPointerDown={(e) => handlePiecePointerDown(e, spec.id)}
              >
                {/* 3D Extruded Bevel Bottom */}
                <g transform={`translate(0, 6) rotate(${place.angle})`}>
                  <polygon points={ptsStr} fill={col.bevel} />
                </g>

                {/* Top Face */}
                <g transform={`rotate(${place.angle})`}>
                  <polygon
                    points={ptsStr}
                    fill={col.fill}
                    stroke={isSelected ? '#ffffff' : 'rgba(255,255,255,0.16)'}
                    strokeWidth={isSelected ? 3 : 1.2}
                    strokeLinejoin="round"
                  />
                  {/* Front-face color/orientation dots (no flipping!) */}
                  {dotOffsets.map((dx, i) => (
                    <circle key={i} cx={dx} cy={0} r={4.2} fill={col.dot} opacity="0.72" />
                  ))}
                </g>
              </g>
            );
          })}

          {/* Rotation Handle Knob on Selected Piece (matches devilsplan.jaehan.blog) */}
          {isPlayerInteractive && selectedSpec && selectedPlace && (() => {
            const stemLen = getHandleOffset(selectedSpec.points);
            const rad = ((selectedPlace.angle - 90) * Math.PI) / 180;
            const hx = selectedPlace.x + Math.cos(rad) * stemLen;
            const hy = selectedPlace.y + Math.sin(rad) * stemLen;
            return (
              <g>
                <line
                  x1={selectedPlace.x}
                  y1={selectedPlace.y}
                  x2={hx}
                  y2={hy}
                  stroke="rgba(255,255,255,0.75)"
                  strokeWidth="2"
                />
                <g
                  transform={`translate(${hx}, ${hy})`}
                  style={{ cursor: 'grab' }}
                  onPointerDown={(e) => handleRotateKnobPointerDown(e, selectedSpec.id)}
                >
                  <circle
                    cx="0"
                    cy="0"
                    r="19"
                    fill="#f8fafc"
                    stroke="#0f172a"
                    strokeWidth="2"
                  />
                  <path
                    d="M -6 -2 A 6.5 6.5 0 1 1 2 6 M -6 -2 L -9 -6 M -6 -2 L -2 -5"
                    fill="none"
                    stroke="#0f172a"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              </g>
            );
          })()}
        </svg>
      </div>

      {/* Bottom Controls Bar (Left: Rotate Q / Rotate E / Undo; Right: Circular Gold Buzzer) */}
      {!isTv && canAct && pub.subPhase === 'PLAY' && (
        <div className="sp-bottom-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-dp-stone sp-ctrl-btn"
              disabled={!isPlayerInteractive || !selectedId}
              onClick={() => rotateSelected(-45)}
            >
              <RotateCcw size={15} />
              <span>向左轉</span>
              <kbd className="sp-kbd">Q</kbd>
            </button>
            <button
              type="button"
              className="btn-dp-stone sp-ctrl-btn"
              disabled={!isPlayerInteractive || !selectedId}
              onClick={() => rotateSelected(45)}
            >
              <RotateCw size={15} />
              <span>向右轉</span>
              <kbd className="sp-kbd">E</kbd>
            </button>
            <button
              type="button"
              className="btn-dp-stone sp-ctrl-btn"
              disabled={!isPlayerInteractive || undoStack.length === 0}
              onClick={handleUndo}
            >
              <Undo2 size={15} />
              <span>復原</span>
            </button>
          </div>

          <button
            id="btn-symmetry-buzzer"
            type="button"
            className="sp-buzzer-btn"
            data-locked={isLocked ? 'true' : undefined}
            data-solved={priv.solved ? 'true' : undefined}
            disabled={!isPlayerInteractive || isLocked}
            onClick={handleBuzzer}
          >
            {priv.solved
              ? `第 ${priv.solvedRank ?? 1} 名`
              : isLocked
                ? `${lockoutRemainSec}s`
                : '搶答'}
          </button>
        </div>
      )}
    </div>
  );
};
