import React, { useEffect, useState } from 'react';
import { Check, Eye, EyeOff, Lock, Maximize2, Minimize2, Minus, Plus, RotateCcw } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import type { GameViewProps } from './BrainMassGames.tsx';
import { CoinTossStage, type PublicCoinTossView } from './CoinTossStage.tsx';

interface GridPoint {
  x: number;
  y: number;
}

interface GomokuPlacement {
  x: number;
  y: number;
  winnerId: string;
}

interface GomokuWinningLine {
  playerId: string;
  cells: GridPoint[];
}

interface PointGomokuPublicView {
  round: number;
  size: number;
  subPhase: 'COIN_TOSS' | 'SELECT' | 'BID' | 'REVEAL';
  phaseStartedAt?: number;
  phaseDurationMs?: number;
  phaseEndsAt: number;
  seatIds: string[];
  chooserId: string;
  coinToss?: PublicCoinTossView | null;
  board: Array<string | null>;
  selectedCells: GridPoint[] | null;
  bidSubmittedIds: string[];
  lastPlacements: GomokuPlacement[] | null;
  winningLines: GomokuWinningLine[] | null;
  stoneCounts: Record<string, number>;
}

interface PointGomokuPrivateView {
  myPoints?: number;
  myCarryover?: number;
  hasBid?: boolean;
  myBids?: [number, number, number] | null;
}

const POINT_LABELS = ['A', 'B', 'C'] as const;
const HOSHI_COORDS = [3, 9, 15] as const;

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function isValidThreeLine(cells: GridPoint[]): boolean {
  if (cells.length !== 3) return false;
  const sorted = [...cells].sort((a, b) => a.x - b.x || a.y - b.y);
  const dx = sorted[1].x - sorted[0].x;
  const dy = sorted[1].y - sorted[0].y;
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || (dx === 0 && dy === 0)) return false;
  return sorted[2].x - sorted[1].x === dx && sorted[2].y - sorted[1].y === dy;
}

/** Mini 3D Glossy Black or White Stone Badge */
const MiniStoneIcon: React.FC<{ color: 'black' | 'white' }> = ({ color }) => (
  <span className="pg-mini-stone" data-stone={color} aria-hidden="true" />
);

export const PointGomokuBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  controllerOnly,
  onAction,
}) => {
  const pub = room.gamePublicView as PointGomokuPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as PointGomokuPrivateView;

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [fullBoardView, setFullBoardView] = useState(false);
  const [drawerExpanded, setDrawerExpanded] = useState(true);
  const [focusedIdx, setFocusedIdx] = useState<0 | 1 | 2>(1);
  const [peekMasked, setPeekMasked] = useState(false);

  // Round-keyed draft selection & bid allocation states (zero useEffect setState!)
  const selectKey = `sel-${pub?.round ?? 0}-${pub?.subPhase ?? ''}`;
  const [draftState, setDraftState] = useState<{ key: string; cells: GridPoint[] }>({
    key: '',
    cells: [],
  });

  const bidKey = `bid-${pub?.round ?? 0}`;
  const [bidState, setBidState] = useState<{ key: string; bids: [number, number, number] }>({
    key: '',
    bids: [1, 1, 1],
  });

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 200);
    return () => window.clearInterval(id);
  }, []);

  if (!pub) return null;

  if (pub.subPhase === 'COIN_TOSS' && pub.coinToss) {
    return (
      <CoinTossStage
        title="點數五子棋 · 先手擲幣"
        subtitle="正在擲硬幣決定第 1 回合選擇玩家（黑棋）…"
        mode="duel"
        winnerRoleLabel="先手 · 黑棋"
        loserRoleLabel="後手 · 白棋"
        coin={pub.coinToss}
        players={room.players}
        selfId={room.selfId}
        isTv={isTv}
        controllerOnly={controllerOnly}
      />
    );
  }

  const size = pub.size || 19;
  const blackId = pub.seatIds[0] ?? '';
  const whiteId = pub.seatIds[1] ?? '';
  const selfId = room.selfId ?? '';
  const isSeat = Boolean(selfId && pub.seatIds.includes(selfId));
  const isChooser = Boolean(selfId && pub.chooserId === selfId);

  const isSelect = pub.subPhase === 'SELECT';
  const isBid = pub.subPhase === 'BID';
  const isReveal = pub.subPhase === 'REVEAL';

  const canSelectNow = Boolean(!isTv && canAct && isSelect && isChooser);
  const canBidNow = Boolean(!isTv && canAct && isBid && isSeat && !priv.hasBid && pub.selectedCells);

  const draftCells = draftState.key === selectKey ? draftState.cells : [];
  const validDraft = isValidThreeLine(draftCells);

  const myPoints = priv.myPoints ?? 10;
  const myCarryover = priv.myCarryover ?? 0;
  const rawBids: [number, number, number] =
    priv.hasBid && priv.myBids
      ? priv.myBids
      : bidState.key === bidKey
      ? bidState.bids
      : [1, 1, 1];
  const totalSpent = rawBids[0] + rawBids[1] + rawBids[2];
  const remaining = Math.max(0, myPoints - totalSpent);
  const nextCarry = Math.floor(remaining / 2);

  const remainMs = Math.max(0, pub.phaseEndsAt - nowMs);
  const remainSec = Math.ceil(remainMs / 1000);
  const totalPhaseMs = pub.phaseDurationMs ?? (isReveal ? 4000 : 90000);
  const timerPct = Math.max(0, Math.min(100, (remainMs / totalPhaseMs) * 100));

  const getPlayer = (pid: string) => room.players.find((p) => p.id === pid);
  const chooserName = getPlayer(pub.chooserId)?.name ?? '玩家';

  // Left card = self (or Black on TV), Right card = opponent (or White on TV)
  const leftId = !isTv && isSeat ? selfId : blackId;
  const rightId = leftId === blackId ? whiteId : blackId;
  const leftColor: 'black' | 'white' = leftId === blackId ? 'black' : 'white';
  const rightColor: 'black' | 'white' = rightId === blackId ? 'black' : 'white';

  const handleIntersectionClick = (x: number, y: number) => {
    if (!canSelectNow) return;
    if (pub.board[y * size + x] !== null) return;
    soundEngine.play('click');
    setDraftState((prev) => {
      const base = prev.key === selectKey ? prev.cells : [];
      const existing = base.findIndex((c) => c.x === x && c.y === y);
      if (existing >= 0) {
        return { key: selectKey, cells: base.filter((_, i) => i !== existing) };
      }
      if (base.length >= 3) return { key: selectKey, cells: base };
      return { key: selectKey, cells: [...base, { x, y }] };
    });
  };

  const adjustBid = (idx: 0 | 1 | 2, delta: number) => {
    if (!canBidNow) return;
    setFocusedIdx(idx);
    soundEngine.play('click');
    setBidState((prev) => {
      const base: [number, number, number] =
        prev.key === bidKey ? [prev.bids[0], prev.bids[1], prev.bids[2]] : [1, 1, 1];
      const proposed = base[idx] + delta;
      if (proposed < 1) return { key: bidKey, bids: base };
      const otherSum = base[0] + base[1] + base[2] - base[idx];
      if (otherSum + proposed > myPoints) return { key: bidKey, bids: base };
      base[idx] = proposed;
      return { key: bidKey, bids: base };
    });
  };

  const confirmSelection = () => {
    if (!canSelectNow || !validDraft) return;
    soundEngine.play('lock');
    onAction({ type: 'SELECT_LINE', cells: draftCells });
    setDraftState({ key: selectKey, cells: [] });
  };

  const confirmBids = () => {
    if (!canBidNow || totalSpent > myPoints) return;
    soundEngine.play('lock');
    onAction({ type: 'SUBMIT_BIDS', bids: rawBids });
  };

  const winningKeySet = new Set<string>();
  for (const line of pub.winningLines ?? []) {
    for (const c of line.cells) winningKeySet.add(`${c.x},${c.y}`);
  }
  const lastPlacementKeySet = new Set<string>();
  for (const p of pub.lastPlacements ?? []) lastPlacementKeySet.add(`${p.x},${p.y}`);

  // Determine active highlighted 3-point set (draft during SELECT, selectedCells during BID)
  const activeCyanCells =
    isSelect && canSelectNow
      ? draftCells
      : isBid && pub.selectedCells
      ? pub.selectedCells
      : [];

  // Order connected cyan line cleanly when valid 3-line or 2 adjacent points
  const orderedCyanCells =
    activeCyanCells.length >= 2
      ? [...activeCyanCells].sort((a, b) => a.x - b.x || a.y - b.y)
      : activeCyanCells;

  // Compute centroid for 3D BID camera tilt focus
  const bidTiltActive = Boolean(!isTv && isBid && pub.selectedCells && !fullBoardView);
  const centroid =
    pub.selectedCells && pub.selectedCells.length === 3
      ? {
          x: (pub.selectedCells[0].x + pub.selectedCells[1].x + pub.selectedCells[2].x) / 3,
          y: (pub.selectedCells[0].y + pub.selectedCells[1].y + pub.selectedCells[2].y) / 3,
        }
      : { x: 9, y: 9 };

  // Map centroid grid coord (0..18) to percentage on board (lines at 1..19 in viewBox 0..20)
  const originXPct = ((centroid.x + 1) / 20) * 100;
  const originYPct = ((centroid.y + 1) / 20) * 100;

  const phaseLabel = isSelect
    ? isChooser && !isTv
      ? '我的選擇'
      : `${chooserName}的選擇`
    : isBid
    ? '下注時間'
    : '落子結算';

  const promptLine = isSelect
    ? canSelectNow
      ? validDraft
        ? '請確認選擇'
        : '請選擇連續的三個點'
      : `等待 ${chooserName} 選擇連續的三個點…`
    : isBid
    ? priv.hasBid
      ? '已完成下注，等待對手確認…'
      : '請在要落子的位置下注點數。'
    : pub.winningLines && pub.winningLines.length > 0
    ? '精準五連達成，正在結算勝負！'
    : '落子完成，即將進入下一回合。';

  const renderPhaseHeader = () => (
    <div className="pg-top-strip">
      <div className="pg-round-row">
        <span className="pg-round-title font-display">ROUND {pub.round}</span>
        <div className="pg-stepper" aria-label="回合階段">
          <span data-active={isSelect ? 'true' : undefined}>選擇</span>
          <span className="pg-step-sep">—</span>
          <span data-active={isBid ? 'true' : undefined}>下注</span>
          <span className="pg-step-sep">—</span>
          <span data-active={isReveal ? 'true' : undefined}>落子</span>
        </div>
      </div>

      {/* Symmetric 2-Player Cards */}
      <div className="pg-players-row">
        {[
          { pid: leftId, color: leftColor, isSelfCard: !isTv && leftId === selfId },
          { pid: rightId, color: rightColor, isSelfCard: !isTv && rightId === selfId },
        ].map(({ pid, color, isSelfCard }) => {
          const pl = getPlayer(pid);
          const chooser = pid === pub.chooserId;
          const hasBid = pub.bidSubmittedIds.includes(pid);
          const stones = pub.stoneCounts[pid] ?? 0;

          return (
            <div
              key={pid || color}
              className="pg-pcard"
              data-chooser={chooser ? 'true' : undefined}
              data-self={isSelfCard ? 'true' : undefined}
            >
              <div className="pg-pcard-line1">
                <MiniStoneIcon color={color} />
                <span className="pg-pname">{pl?.name ?? (color === 'black' ? '黑棋' : '白棋')}</span>
                {isSelfCard && <span className="pg-self-tag">我</span>}
                <span className="pg-points-pill font-mono tabular">
                  {isSelfCard
                    ? peekMasked
                      ? '• / •'
                      : `${isBid && !priv.hasBid ? remaining : myPoints} / ${myPoints}`
                    : '?'}
                </span>
              </div>
              <div className="pg-pcard-line2">
                {chooser ? (
                  <span className="pg-chooser-badge">選擇</span>
                ) : (
                  <span className="pg-tie-badge">平手勝</span>
                )}
                <span className="pg-pcard-status">
                  {isSelect
                    ? chooser
                      ? '選擇位置中'
                      : '等待中'
                    : isBid
                    ? hasBid
                      ? '✓ 已下注'
                      : '下注中'
                    : `${stones} 子`}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Slim White Countdown Progress Bar + Phase Label */}
      <div className="pg-timer-bar-row">
        <span className="pg-timer-label">{phaseLabel}</span>
        <div className="pg-timer-track">
          <div className="pg-timer-fill" style={{ width: `${timerPct}%` }} />
        </div>
        <span className="pg-timer-clock font-mono tabular">{formatClock(remainSec)}</span>
      </div>
    </div>
  );

  /** Warm Golden-Tan 19x19 Wooden Goban + Glossy Black/White Stones + Cyan Selection + Floating Chips */
  const renderWoodenGoban = (tvMode?: boolean) => {
    const showFloatingChips = Boolean(
      !tvMode && isBid && pub.selectedCells && pub.selectedCells.length === 3 && !fullBoardView
    );
    const chipAnchorY = Math.max(2.1, centroid.y + 1 - 2.6);

    return (
      <div className="pg-board-stage" data-tv={tvMode ? 'true' : undefined}>
        {/* Top-right full-board toggle during BID phase (1:1 devilsplan.jaehan.blog) */}
        {!tvMode && isBid && pub.selectedCells && (
          <div className="pg-board-toolbar">
            <span className="pg-prompt-text">{promptLine}</span>
            <button
              type="button"
              className="pg-view-toggle-btn"
              onClick={() => {
                soundEngine.play('click');
                setFullBoardView((v) => !v);
              }}
            >
              {fullBoardView ? (
                <>
                  <Minimize2 size={13} aria-hidden="true" />
                  <span>回到下注視角</span>
                </>
              ) : (
                <>
                  <Maximize2 size={13} aria-hidden="true" />
                  <span>查看整個棋盤</span>
                </>
              )}
            </button>
          </div>
        )}

        {(tvMode || !isBid) && <div className="pg-prompt-center">{promptLine}</div>}

        <div className="pg-goban-perspective" data-tilted={bidTiltActive ? 'true' : undefined}>
          <div
            className="pg-goban-frame"
            data-tilted={bidTiltActive ? 'true' : undefined}
            style={
              bidTiltActive
                ? {
                    transformOrigin: `${originXPct.toFixed(1)}% ${originYPct.toFixed(1)}%`,
                  }
                : undefined
            }
          >
            <svg
              viewBox="0 0 20 20"
              className="pg-goban-svg"
              role="group"
              aria-label="點數五子棋棋盤"
            >
              <defs>
                {/* Warm Golden-Tan Wood Surface */}
                <linearGradient id="pgWoodSurface" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#ddb97c" />
                  <stop offset="48%" stopColor="#cfa460" />
                  <stop offset="100%" stopColor="#bc8f4b" />
                </linearGradient>

                {/* Glossy 3D Black Obsidian Stone */}
                <radialGradient id="pgBlackStone" cx="34%" cy="28%" r="68%">
                  <stop offset="0%" stopColor="#585a68" />
                  <stop offset="28%" stopColor="#23242c" />
                  <stop offset="80%" stopColor="#0e0f14" />
                  <stop offset="100%" stopColor="#050508" />
                </radialGradient>

                {/* Glossy 3D White Pearl Stone */}
                <radialGradient id="pgWhiteStone" cx="34%" cy="28%" r="68%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="55%" stopColor="#eeece6" />
                  <stop offset="88%" stopColor="#cbc7bc" />
                  <stop offset="100%" stopColor="#aba598" />
                </radialGradient>
              </defs>

              {/* Wooden Board Surface */}
              <rect x="0" y="0" width="20" height="20" fill="url(#pgWoodSurface)" />

              {/* Subtle Wood Grain Lines */}
              {[1.5, 4.2, 7.1, 10.4, 13.8, 16.6, 18.9].map((gy) => (
                <line
                  key={`grain-${gy}`}
                  x1="0"
                  y1={gy}
                  x2="20"
                  y2={gy + 0.15}
                  stroke="rgba(120, 74, 24, 0.08)"
                  strokeWidth="0.16"
                />
              ))}

              {/* 19x19 Grid Lines (lines at 1..19) */}
              {Array.from({ length: size }, (_, i) => {
                const pos = i + 1;
                const isEdge = i === 0 || i === size - 1;
                return (
                  <g key={`grid-${i}`}>
                    <line
                      x1="1"
                      y1={pos}
                      x2={size}
                      y2={pos}
                      stroke="#3b230f"
                      strokeWidth={isEdge ? '0.075' : '0.042'}
                    />
                    <line
                      x1={pos}
                      y1="1"
                      x2={pos}
                      y2={size}
                      stroke="#3b230f"
                      strokeWidth={isEdge ? '0.075' : '0.042'}
                    />
                  </g>
                );
              })}

              {/* 9 Classic Star Points (Hoshi) */}
              {HOSHI_COORDS.map((hy) =>
                HOSHI_COORDS.map((hx) => (
                  <circle
                    key={`hoshi-${hx}-${hy}`}
                    cx={hx + 1}
                    cy={hy + 1}
                    r="0.135"
                    fill="#2c1909"
                  />
                ))
              )}

              {/* Cyan Connecting Line across Selected 3 Points (dual-stroke glow, zero filter clipping!) */}
              {orderedCyanCells.length >= 2 && (
                <g>
                  <line
                    x1={orderedCyanCells[0].x + 1}
                    y1={orderedCyanCells[0].y + 1}
                    x2={orderedCyanCells[orderedCyanCells.length - 1].x + 1}
                    y2={orderedCyanCells[orderedCyanCells.length - 1].y + 1}
                    stroke="rgba(56, 189, 248, 0.36)"
                    strokeWidth="0.34"
                    strokeLinecap="round"
                  />
                  <line
                    x1={orderedCyanCells[0].x + 1}
                    y1={orderedCyanCells[0].y + 1}
                    x2={orderedCyanCells[orderedCyanCells.length - 1].x + 1}
                    y2={orderedCyanCells[orderedCyanCells.length - 1].y + 1}
                    stroke="#38bdf8"
                    strokeWidth="0.14"
                    strokeLinecap="round"
                  />
                </g>
              )}

              {/* Golden Winning Exact-5 Line Connectors */}
              {(pub.winningLines ?? []).map((line, idx) => {
                const a = line.cells[0];
                const b = line.cells[line.cells.length - 1];
                if (!a || !b) return null;
                return (
                  <g key={`win-${idx}`}>
                    <line
                      x1={a.x + 1}
                      y1={a.y + 1}
                      x2={b.x + 1}
                      y2={b.y + 1}
                      stroke="rgba(248, 210, 100, 0.45)"
                      strokeWidth="0.46"
                      strokeLinecap="round"
                    />
                    <line
                      x1={a.x + 1}
                      y1={a.y + 1}
                      x2={b.x + 1}
                      y2={b.y + 1}
                      stroke="#f8d264"
                      strokeWidth="0.18"
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}

              {/* Leader Lines from Floating Dark-Glass Chips to A/B/C Intersections */}
              {showFloatingChips && pub.selectedCells && (
                <g>
                  {pub.selectedCells.map((pt, idx) => {
                    const chipX = Math.max(2.6, Math.min(17.4, centroid.x + 1 + (idx - 1) * 2.15));
                    const isFocused = focusedIdx === idx;
                    return (
                      <line
                        key={`leader-${idx}`}
                        x1={chipX}
                        y1={chipAnchorY + 0.85}
                        x2={pt.x + 1}
                        y2={pt.y + 1}
                        stroke={isFocused ? '#f5cc4c' : 'rgba(255, 255, 255, 0.72)'}
                        strokeWidth={isFocused ? '0.075' : '0.05'}
                      />
                    );
                  })}
                </g>
              )}

              {/* Intersections, 3D Stones & Cyan Selection Rings */}
              {Array.from({ length: size }, (_, y) =>
                Array.from({ length: size }, (_, x) => {
                  const owner = pub.board[y * size + x];
                  const cx = x + 1;
                  const cy = y + 1;
                  const key = `${x},${y}`;
                  const isWin = winningKeySet.has(key);
                  const isLast = lastPlacementKeySet.has(key);
                  const cyanIdx = activeCyanCells.findIndex((c) => c.x === x && c.y === y);
                  const isBlack = owner === blackId;

                  return (
                    <g
                      key={key}
                      role={canSelectNow && owner === null ? 'button' : undefined}
                      aria-label={canSelectNow ? `第${x + 1}欄第${y + 1}列` : undefined}
                      onClick={() => handleIntersectionClick(x, y)}
                      style={{
                        cursor: canSelectNow && owner === null ? 'pointer' : 'default',
                      }}
                    >
                      {/* Full 1x1 hit box */}
                      {canSelectNow && owner === null && (
                        <rect
                          x={cx - 0.5}
                          y={cy - 0.5}
                          width="1"
                          height="1"
                          fill="transparent"
                        />
                      )}

                      {/* Realistic 3D Glossy Black or White Stone */}
                      {owner !== null && (
                        <>
                          {/* Soft ground drop shadow */}
                          <circle
                            cx={cx + 0.06}
                            cy={cy + 0.08}
                            r="0.44"
                            fill="rgba(22, 12, 4, 0.42)"
                          />
                          <circle
                            cx={cx}
                            cy={cy}
                            r="0.44"
                            fill={isBlack ? 'url(#pgBlackStone)' : 'url(#pgWhiteStone)'}
                            stroke={
                              isWin
                                ? '#f8d264'
                                : isLast
                                ? '#38bdf8'
                                : isBlack
                                ? '#09090d'
                                : '#b7b2a6'
                            }
                            strokeWidth={isWin ? '0.11' : isLast ? '0.09' : '0.035'}
                          />
                        </>
                      )}

                      {/* Glowing Cyan Selection Circle (A / B / C) */}
                      {cyanIdx >= 0 && owner === null && (
                        <>
                          <circle
                            cx={cx}
                            cy={cy}
                            r={isBid && focusedIdx === cyanIdx ? '0.52' : '0.44'}
                            fill="rgba(56, 189, 248, 0.28)"
                            stroke={isBid && focusedIdx === cyanIdx ? '#f5cc4c' : '#38bdf8'}
                            strokeWidth="0.08"
                          />
                          <circle cx={cx} cy={cy} r="0.28" fill="#0ea5e9" />
                          <text
                            x={cx}
                            y={cy + 0.02}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize="0.34"
                            fontWeight="800"
                            fill="#ffffff"
                            style={{ pointerEvents: 'none', userSelect: 'none' }}
                          >
                            {POINT_LABELS[cyanIdx]}
                          </text>
                        </>
                      )}
                    </g>
                  );
                })
              )}

              {/* Floating Dark-Glass Interactive Point Chips (A / B / C, 1:1 final_step_109.png!) */}
              {showFloatingChips && pub.selectedCells && (
                <g>
                  {pub.selectedCells.map((_, idx) => {
                    const chipX = Math.max(2.6, Math.min(17.4, centroid.x + 1 + (idx - 1) * 2.15));
                    const isFocused = focusedIdx === idx;
                    const val = rawBids[idx as 0 | 1 | 2];
                    return (
                      <g
                        key={`chip-${idx}`}
                        onClick={() => {
                          soundEngine.play('click');
                          setFocusedIdx(idx as 0 | 1 | 2);
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        <rect
                          x={chipX - 0.85}
                          y={chipAnchorY - 0.85}
                          width="1.7"
                          height="1.7"
                          rx="0.22"
                          fill="#111118"
                          stroke={isFocused ? '#f5cc4c' : 'rgba(255, 255, 255, 0.28)'}
                          strokeWidth={isFocused ? '0.09' : '0.05'}
                        />
                        <text
                          x={chipX}
                          y={chipAnchorY - 0.42}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="0.34"
                          fontWeight="700"
                          fill={isFocused ? '#f5cc4c' : '#a8a6bc'}
                        >
                          {POINT_LABELS[idx]}
                        </text>
                        <text
                          x={chipX}
                          y={chipAnchorY + 0.24}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="0.72"
                          fontWeight="800"
                          fill={isFocused ? '#f5cc4c' : '#ffffff'}
                        >
                          {peekMasked ? '•' : val}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}
            </svg>
          </div>
        </div>
      </div>
    );
  };

  /** Bottom Betting Cards (POINT A / POINT B / POINT C + 確認下注) */
  const renderBettingCards = (isController?: boolean) => (
    <div className="pg-bet-inner">
      <div className="pg-bet-meta-row">
        <div className="pg-bet-meta-left">
          <span className="pg-bet-rem-label">剩餘</span>
          <span className="pg-bet-carry-hint">
            下回合結轉 +{peekMasked ? '•' : nextCarry}
            {myCarryover > 0 ? `（含上回合 +${peekMasked ? '•' : myCarryover}）` : ''}
          </span>
        </div>
        <div className="pg-bet-meta-right">
          {isController && (
            <button
              type="button"
              className="pg-peek-btn"
              onClick={() => {
                soundEngine.play('click');
                setPeekMasked((v) => !v);
              }}
            >
              {peekMasked ? <Eye size={14} /> : <EyeOff size={14} />}
              <span>{peekMasked ? '顯示點數' : '防窺遮蔽'}</span>
            </button>
          )}
          <span className="pg-bet-rem-val font-mono tabular">
            <strong>{peekMasked ? '•' : remaining}</strong> / {peekMasked ? '•' : myPoints}
          </span>
        </div>
      </div>

      <div className="pg-point-cards">
        {([0, 1, 2] as const).map((idx) => {
          const isFocused = focusedIdx === idx;
          const pt = pub.selectedCells?.[idx];
          return (
            <div
              key={idx}
              className="pg-point-card"
              data-focused={isFocused ? 'true' : undefined}
              onClick={() => setFocusedIdx(idx)}
            >
              <div className="pg-point-card-label">
                POINT {POINT_LABELS[idx]}
                {isController && pt ? ` (${pt.x + 1},${pt.y + 1})` : ''}
              </div>
              <div className="pg-point-card-val font-display tabular">
                {peekMasked ? '•' : rawBids[idx]}
              </div>
              <div className="pg-stepper-btns">
                <button
                  type="button"
                  className="pg-step-btn"
                  aria-label={`${POINT_LABELS[idx]} 減 1`}
                  disabled={!canBidNow || rawBids[idx] <= 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    adjustBid(idx, -1);
                  }}
                >
                  <Minus size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="pg-step-btn"
                  aria-label={`${POINT_LABELS[idx]} 加 1`}
                  disabled={!canBidNow || remaining <= 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    adjustBid(idx, 1);
                  }}
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="pg-confirm-bid-btn"
        disabled={!canBidNow}
        onClick={confirmBids}
      >
        <Lock size={16} aria-hidden="true" />
        <span>確認下注</span>
      </button>
    </div>
  );

  // ==================== 1. TV PROJECTOR BROADCAST VIEW (/tv/:code 1440x900) ====================
  if (isTv) {
    return (
      <div className="pg-stage pg-tv-stage" data-tv="true">
        {renderPhaseHeader()}
        {renderWoodenGoban(true)}
      </div>
    );
  }

  // ==================== 2. HANDHELD CONTROLLER VIEW (TV_AND_MOBILE Phone 390x844) ====================
  if (controllerOnly) {
    return (
      <div className="pg-controller">
        {renderPhaseHeader()}

        {isSelect ? (
          canSelectNow ? (
            <>
              {renderWoodenGoban(false)}
              <div className="pg-select-actions">
                <button
                  type="button"
                  className="pg-reset-btn"
                  disabled={draftCells.length === 0}
                  onClick={() => {
                    soundEngine.play('click');
                    setDraftState({ key: selectKey, cells: [] });
                  }}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  <span>重設選擇</span>
                </button>
                <button
                  type="button"
                  className="pg-confirm-sel-btn"
                  disabled={!validDraft}
                  onClick={confirmSelection}
                >
                  <Check size={16} aria-hidden="true" />
                  <span>確認選擇</span>
                </button>
              </div>
            </>
          ) : (
            <div className="pg-ctrl-wait-card">
              <MiniStoneIcon color={leftColor} />
              <strong>等待 {chooserName} 選擇連續 3 個點</strong>
              <span>請觀看大螢幕主棋盤，選定後將立即進入秘密下注階段。</span>
            </div>
          )
        ) : isBid ? (
          priv.hasBid ? (
            <div className="pg-ctrl-wait-card">
              <Check size={24} color="#4ade80" aria-hidden="true" />
              <strong>已完成本回合秘密下注</strong>
              <span>等待對手確認下注，隨即於大螢幕公開落子結果。</span>
            </div>
          ) : (
            <div className="pg-ctrl-bet-card">
              <div className="pg-ctrl-role-note">
                {isChooser
                  ? '你是本回合選擇玩家（平手由對手落子）'
                  : '你是非選擇玩家（平手由你落子！）'}
              </div>
              {renderBettingCards(true)}
            </div>
          )
        ) : (
          <div className="pg-ctrl-wait-card">
            <MiniStoneIcon color={leftColor} />
            <strong>本回合落子已揭曉</strong>
            <span>請觀看大螢幕棋盤變化，即將進入下一回合。</span>
          </div>
        )}
      </div>
    );
  }

  // ==================== 3. FULL 1:1 ALL_MOBILE VIEW (Desktop 1440x900 + Mobile 390x844) ====================
  return (
    <div className="pg-stage">
      {renderPhaseHeader()}
      {renderWoodenGoban(false)}

      {/* Phase 1 Actions: 重設選擇 + 確認選擇 */}
      {canSelectNow && (
        <div className="pg-select-actions">
          <button
            type="button"
            className="pg-reset-btn"
            disabled={draftCells.length === 0}
            onClick={() => {
              soundEngine.play('click');
              setDraftState({ key: selectKey, cells: [] });
            }}
          >
            <RotateCcw size={15} aria-hidden="true" />
            <span>重設選擇</span>
          </button>
          <button
            type="button"
            className="pg-confirm-sel-btn"
            disabled={!validDraft}
            onClick={confirmSelection}
          >
            <Check size={16} aria-hidden="true" />
            <span>確認選擇</span>
          </button>
        </div>
      )}

      {/* Phase 2 Collapsible Betting Drawer (1:1 final_step_109.png & final_step_98.png) */}
      {isBid && isSeat && canAct && (
        priv.hasBid ? (
          <div className="pg-bid-locked-banner">
            <Check size={17} color="#4ade80" aria-hidden="true" />
            <span>
              已完成下注（A：{rawBids[0]} / B：{rawBids[1]} / C：{rawBids[2]}），等待對手確認…
            </span>
          </div>
        ) : (
          <div
            className="pg-bet-drawer"
            role="dialog"
            aria-label="下注"
            data-expanded={drawerExpanded ? 'true' : 'false'}
          >
            <button
              type="button"
              className="pg-drawer-handle"
              aria-expanded={drawerExpanded}
              aria-label="展開或收合下注面板"
              onClick={() => {
                soundEngine.play('click');
                setDrawerExpanded((v) => !v);
              }}
            >
              <span />
            </button>
            {drawerExpanded && renderBettingCards(false)}
          </div>
        )
      )}
    </div>
  );
};
