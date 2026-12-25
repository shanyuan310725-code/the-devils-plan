import React, { useEffect, useMemo, useState } from 'react';
import { Hammer } from 'lucide-react';
import type { PlayerProfile } from '../../../shared/types.ts';
import { soundEngine } from '../../audio/soundEngine.ts';
import { useColorblind } from '../../utils/colorVision.ts';
import type { GameViewProps } from './BrainMassGames.tsx';
import {
  NumberBallDrawStage,
  type PublicDrawPouchView,
} from './NumberBallDrawStage.tsx';

type WallDir = 'N' | 'E' | 'S' | 'W';
type PieceKind = 'SQUARE' | 'CIRCLE';
type ColorSlot = 'blue' | 'yellow' | 'red' | 'green';

interface WallEdgeRef {
  type: 'H' | 'V';
  r: number;
  c: number;
}

interface WallGoPiece {
  id: string;
  ownerId: string;
  kind: PieceKind;
  r: number;
  c: number;
}

interface LegalMove {
  r: number;
  c: number;
  needsBreak: boolean;
  path?: Array<[number, number]>;
  brokenWall?: WallEdgeRef;
}

interface WallGoSetupSlot {
  slotIndex: number;
  kind: PieceKind;
  available: boolean;
}

interface WallGoPublicView {
  subPhase: 'DRAW_ORDER' | 'SETUP' | 'PLAY' | 'REVEAL';
  drawPouch?: PublicDrawPouchView | null;
  phaseStartedAt?: number;
  phaseEndsAt: number;
  boardSize: number;
  playerIds: string[];
  isTwoPlayer?: boolean;
  wallBreakEnabled?: boolean;
  turnIndex: number;
  activePlayerId: string;
  pieces: WallGoPiece[];
  hWalls: boolean[][];
  hWallOwners?: (string | null)[][];
  vWalls: boolean[][];
  vWallOwners?: (string | null)[][];
  lastWall?: (WallEdgeRef & { seq: number }) | null;
  wallBreakLeft?: Record<string, number>;
  territories: Record<string, { total: number; largest: number }>;
  territoryCells?: Record<string, string>;
  lastActionNote: string;
}

interface WallGoPrivateView {
  myDrawnBall?: number | null;
  setupTray?: WallGoSetupSlot[];
  unplacedKinds?: PieceKind[];
  legalMoves?: Record<string, LegalMove[]>;
  wallBreakLeft?: number;
}

const COLOR_ORDER_2P: readonly ColorSlot[] = ['blue', 'red'];
const COLOR_ORDER_3P: readonly ColorSlot[] = ['blue', 'yellow', 'red', 'green'];
const CELL_PCT = 100 / 7;
const PIECE_PCT = 8.57143;
const PIECE_OFFSET_PCT = (CELL_PCT - PIECE_PCT) / 2;
const WALL_LEN_PCT = 12.85714;
const WALL_THICK_PCT = 2;
const WALL_PAD_PCT = (CELL_PCT - WALL_LEN_PCT) / 2;

function edgeEquals(a?: WallEdgeRef | null, b?: WallEdgeRef | null): boolean {
  if (!a || !b) return false;
  return a.type === b.type && a.r === b.r && a.c === b.c;
}

function edgeForDir(r: number, c: number, dir: WallDir): WallEdgeRef | null {
  if (dir === 'N' && r > 0) return { type: 'H', r: r - 1, c };
  if (dir === 'S' && r < 6) return { type: 'H', r, c };
  if (dir === 'W' && c > 0) return { type: 'V', r, c: c - 1 };
  if (dir === 'E' && c < 6) return { type: 'V', r, c };
  return null;
}

export const WallGoBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  controllerOnly,
  onAction,
}) => {
  const pub = room.gamePublicView as WallGoPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as WallGoPrivateView;
  const [colorblind] = useColorblind();

  const [nowTs, setNowTs] = useState(() => Date.now());
  const [setupPickState, setSetupPickState] = useState<{
    key: string;
    slotIndex: number;
  }>({ key: '', slotIndex: 0 });
  const [turnUi, setTurnUi] = useState<{
    key: string;
    selectedPieceId: string | null;
    pendingBreakMove: LegalMove | null;
    destMove: LegalMove | null;
  }>({
    key: '',
    selectedPieceId: null,
    pendingBreakMove: null,
    destMove: null,
  });

  useEffect(() => {
    const id = window.setInterval(() => setNowTs(Date.now()), 120);
    return () => window.clearInterval(id);
  }, []);

  const playerMap = useMemo(() => {
    const map: Record<string, PlayerProfile> = {};
    for (const p of room.players) map[p.id] = p;
    return map;
  }, [room.players]);

  const colorSlotByPid = useMemo(() => {
    const map: Record<string, ColorSlot> = {};
    const pIds = pub?.playerIds ?? [];
    const palette = pIds.length === 2 ? COLOR_ORDER_2P : COLOR_ORDER_3P;
    pIds.forEach((pid, idx) => {
      map[pid] = palette[idx % palette.length];
    });
    return map;
  }, [pub?.playerIds]);

  if (!pub) return null;

  if (pub.subPhase === 'DRAW_ORDER' && pub.drawPouch) {
    return (
      <NumberBallDrawStage
        title="決定順序"
        revealHeadline="1 號為先手"
        accentTheme="obsidian"
        seatIds={pub.playerIds}
        players={room.players}
        selfId={room.selfId}
        isTv={isTv}
        canAct={canAct}
        controllerOnly={controllerOnly}
        pouch={pub.drawPouch}
        myBall={priv.myDrawnBall ?? null}
        onDraw={() => onAction({ type: 'DRAW_BALL' })}
      />
    );
  }

  const selfId = room.selfId;
  const isTwoPlayer = pub.isTwoPlayer ?? pub.playerIds.length === 2;
  const wallBreakEnabled = pub.wallBreakEnabled ?? !isTwoPlayer;
  const turnKey = `${pub.subPhase}:${pub.activePlayerId}:${pub.pieces.length}:${pub.lastWall?.seq ?? 0}`;
  const isMySetupTurn =
    !isTv && canAct && pub.subPhase === 'SETUP' && pub.activePlayerId === selfId;
  const isMyPlayTurn =
    !isTv && canAct && pub.subPhase === 'PLAY' && pub.activePlayerId === selfId;

  const setupTray: WallGoSetupSlot[] =
    priv.setupTray ??
    (isTwoPlayer
      ? [
          { slotIndex: 0, kind: 'SQUARE', available: (priv.unplacedKinds?.length ?? 0) >= 2 },
          { slotIndex: 1, kind: 'SQUARE', available: (priv.unplacedKinds?.length ?? 0) >= 1 },
        ]
      : [
          { slotIndex: 0, kind: 'SQUARE', available: (priv.unplacedKinds ?? []).includes('SQUARE') },
          { slotIndex: 1, kind: 'CIRCLE', available: (priv.unplacedKinds ?? []).includes('CIRCLE') },
        ]);

  const firstAvailSlot = setupTray.find((s) => s.available) ?? setupTray[0];
  const pickedSlot =
    setupPickState.key === turnKey
      ? setupTray.find((s) => s.slotIndex === setupPickState.slotIndex && s.available) ??
        firstAvailSlot
      : firstAvailSlot;
  const activeSetupSlotIndex = pickedSlot?.slotIndex ?? 0;
  const activeSetupKind: PieceKind = pickedSlot?.kind ?? 'SQUARE';

  const selectedPieceId =
    turnUi.key === turnKey ? turnUi.selectedPieceId : null;
  const pendingBreakMove =
    turnUi.key === turnKey ? turnUi.pendingBreakMove : null;
  const destMove = turnUi.key === turnKey ? turnUi.destMove : null;

  const selectedPiece = selectedPieceId
    ? pub.pieces.find((p) => p.id === selectedPieceId) ?? null
    : null;

  const availMoves: LegalMove[] =
    isMyPlayTurn && selectedPieceId && !destMove
      ? priv.legalMoves?.[selectedPieceId] ?? []
      : [];

  // Build open wall directions around destMove (including any wall we are breaking on this move)
  const openWallDirs: WallDir[] = (() => {
    if (!isMyPlayTurn || !destMove) return [];
    const dirs: WallDir[] = [];
    for (const dir of ['N', 'E', 'S', 'W'] as const) {
      const edge = edgeForDir(destMove.r, destMove.c, dir);
      if (!edge) continue;
      const isExisting =
        edge.type === 'H'
          ? Boolean(pub.hWalls[edge.r]?.[edge.c])
          : Boolean(pub.vWalls[edge.r]?.[edge.c]);
      const isJustBroken = edgeEquals(edge, destMove.brokenWall);
      if (!isExisting || isJustBroken) {
        dirs.push(dir);
      }
    }
    return dirs;
  })();

  // Countdown bar
  const fallbackDuration =
    pub.subPhase === 'SETUP' ? 30000 : pub.subPhase === 'PLAY' ? 90000 : 5000;
  const phaseDuration = Math.max(
    1000,
    pub.phaseStartedAt ? pub.phaseEndsAt - pub.phaseStartedAt : fallbackDuration
  );
  const remainMs = Math.max(0, pub.phaseEndsAt - nowTs);
  const timerPct = Math.max(0, Math.min(100, (remainMs / phaseDuration) * 100));
  const remainSec = Math.ceil(remainMs / 1000);

  const activeName = playerMap[pub.activePlayerId]?.name ?? '玩家';
  const myColorSlot: ColorSlot = selfId ? colorSlotByPid[selfId] ?? 'blue' : 'blue';

  // Phase prompt copy matching devilsplan.jaehan.blog
  let promptTitle = '';
  let promptSub = '';
  if (pub.subPhase === 'SETUP') {
    if (isMySetupTurn) {
      promptTitle =
        activeSetupKind === 'SQUARE'
          ? '請選擇放置方棋的格子。'
          : '請選擇放置圓棋的格子。';
    } else {
      promptTitle = `${activeName} 放置棋子中`;
    }
  } else if (pub.subPhase === 'PLAY') {
    if (!isMyPlayTurn) {
      promptTitle = `輪到 ${activeName}`;
    } else if (destMove) {
      promptTitle = '請選擇立牆的位置。';
    } else if (pendingBreakMove) {
      promptTitle = '要破牆移動嗎？';
      promptSub = '每局可破牆 1 次，無法復原。';
    } else if (selectedPiece) {
      promptTitle = '請選擇要移動到的格子。';
    } else {
      promptTitle = '請選擇要移動的棋子。';
    }
  } else {
    promptTitle = '領地分離 · 終局結算';
  }

  const isWarnTimer = Boolean(pendingBreakMove);

  const resetTurnUi = () => {
    setTurnUi({
      key: turnKey,
      selectedPieceId: null,
      pendingBreakMove: null,
      destMove: null,
    });
  };

  // Placed pieces with local destination preview while picking a wall
  const renderedPieces = pub.pieces.map((pc) => {
    if (destMove && pc.id === selectedPieceId) {
      return { ...pc, r: destMove.r, c: destMove.c };
    }
    return pc;
  });

  // Collect placed walls with builder color slots
  const placedWalls: Array<{
    key: string;
    type: 'H' | 'V';
    r: number;
    c: number;
    color: ColorSlot;
    isNew: boolean;
    isDoomed: boolean;
    hidden: boolean;
  }> = [];

  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 7; c++) {
      if (!pub.hWalls[r]?.[c]) continue;
      const ownerId = pub.hWallOwners?.[r]?.[c] ?? null;
      const ref: WallEdgeRef = { type: 'H', r, c };
      placedWalls.push({
        key: `H-${r}-${c}`,
        type: 'H',
        r,
        c,
        color: ownerId ? colorSlotByPid[ownerId] ?? 'blue' : 'yellow',
        isNew: edgeEquals(pub.lastWall, ref),
        isDoomed: edgeEquals(pendingBreakMove?.brokenWall, ref),
        hidden: edgeEquals(destMove?.brokenWall, ref),
      });
    }
  }

  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 6; c++) {
      if (!pub.vWalls[r]?.[c]) continue;
      const ownerId = pub.vWallOwners?.[r]?.[c] ?? null;
      const ref: WallEdgeRef = { type: 'V', r, c };
      placedWalls.push({
        key: `V-${r}-${c}`,
        type: 'V',
        r,
        c,
        color: ownerId ? colorSlotByPid[ownerId] ?? 'blue' : 'yellow',
        isNew: edgeEquals(pub.lastWall, ref),
        isDoomed: edgeEquals(pendingBreakMove?.brokenWall, ref),
        hidden: edgeEquals(destMove?.brokenWall, ref),
      });
    }
  }

  const isMyTurnNow = isMySetupTurn || isMyPlayTurn;
  const myOrderIdx = selfId ? pub.playerIds.indexOf(selfId) : -1;
  const myBreakLeft = selfId ? pub.wallBreakLeft?.[selfId] ?? 0 : 0;

  // ==================== HANDHELD WAIT CARD (TV_AND_MOBILE Player Phone when waiting) ====================
  if (controllerOnly && !isTv && !isMyTurnNow && pub.subPhase !== 'REVEAL') {
    const activePl = pub.activePlayerId ? playerMap[pub.activePlayerId] : null;
    const activeSlot = pub.activePlayerId ? colorSlotByPid[pub.activePlayerId] ?? 'blue' : 'blue';
    return (
      <div className="wg-stage wg-controller-wait">
        <div className="wg-ctrl-self-bar">
          <span className={`wg-mini-swatch wg-${myColorSlot} wg-square`} aria-hidden="true" />
          <span className="wg-ctrl-self-label">
            你是 {myOrderIdx >= 0 ? `${myOrderIdx + 1} 號` : '玩家'}
          </span>
          {wallBreakEnabled && (
            <span className={`wg-ctrl-break-tag${myBreakLeft <= 0 ? ' is-used' : ''}`}>
              <Hammer size={13} aria-hidden="true" />
              <span>{myBreakLeft > 0 ? '破牆剩餘 1 次' : '破牆已用完'}</span>
            </span>
          )}
        </div>

        <div className="wg-wait-card">
          <div className="wg-wait-actor">
            <span className={`wg-mini-swatch wg-${activeSlot} wg-square`} aria-hidden="true" />
            <span>{activePl?.name ?? '對手'} {pub.subPhase === 'SETUP' ? '正在放置初始棋子' : '正在思考移動與築牆'}</span>
          </div>
          <div className="wg-timer-row" role="timer" aria-label="剩餘時間">
            <div className="wg-timer-track">
              <div
                className="wg-timer-fill"
                data-warn={isWarnTimer ? 'true' : 'false'}
                style={{ width: `${timerPct}%` }}
              />
            </div>
            <span className="wg-timer-num tabular">{remainSec}</span>
          </div>
          <p className="wg-wait-hint">
            請觀看大螢幕棋盤，輪到你時將自動展開操作盤面。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="wg-stage"
      data-tv={isTv ? 'true' : undefined}
      data-controller={controllerOnly ? 'true' : undefined}
    >
      <div className="wg-tv-arena">
        <div className="wg-tv-info-col">
          {/* Round Header */}
          <h2 className="wg-round-title font-display tabular">ROUND 1</h2>

          {/* Player Cards Strip (hidden in controllerOnly during your own turn to maximize 7x7 board size) */}
          {!(controllerOnly && !isTv) && (
            <ul
              className="wg-players-grid"
              style={{
                gridTemplateColumns: isTv
                  ? '1fr'
                  : `repeat(${Math.max(2, pub.playerIds.length)}, minmax(0, 1fr))`,
              }}
            >
              {pub.playerIds.map((pid, idx) => {
                const pl = playerMap[pid];
                const slot = colorSlotByPid[pid] ?? 'blue';
                const isSelf = pid === selfId;
                const isActive =
                  pub.subPhase !== 'REVEAL' && pub.activePlayerId === pid;
                const breakLeft = pub.wallBreakLeft?.[pid] ?? 0;
                const terr = pub.territories[pid]?.total ?? 0;

                const statusText =
                  pub.subPhase === 'REVEAL'
                    ? `領地 ${terr} 格`
                    : isActive
                    ? pub.subPhase === 'SETUP'
                      ? '放置中'
                      : '進行中'
                    : '等待';

                return (
                  <li
                    key={pid}
                    className={`wg-player-card wg-${slot}${isActive ? ' wg-card-active' : ''}`}
                  >
                    <div className="wg-pcard-row1">
                      <span
                        aria-hidden="true"
                        className={`wg-mini-swatch wg-${slot} wg-square`}
                      />
                      <span className="wg-pcard-name">{pl?.name ?? '玩家'}</span>
                      {isSelf && <span className="wg-self-tag">我</span>}
                    </div>

                    <p className="wg-pcard-order font-display tabular">{idx + 1} 號</p>

                    <div className="wg-pcard-row3">
                      <span className="wg-pcard-status">{statusText}</span>
                      {wallBreakEnabled && (
                        <span
                          role="img"
                          aria-label={breakLeft > 0 ? '破牆剩餘 1 次' : '破牆已用完'}
                          title={breakLeft > 0 ? '破牆剩餘 1 次' : '破牆已用完'}
                          className={`wg-break-chip${breakLeft <= 0 ? ' wg-break-chip-used' : ''}`}
                        >
                          <Hammer size={12} aria-hidden="true" />
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Phase Prompt & Countdown Bar */}
          <div className="wg-prompt-box">
            <p className="wg-prompt-title">{promptTitle}</p>
            {promptSub && <p className="wg-prompt-sub">{promptSub}</p>}
            {pub.subPhase !== 'REVEAL' && (
              <div className="wg-timer-row" role="timer" aria-label="剩餘時間">
                <div className="wg-timer-track">
                  <div
                    className="wg-timer-fill"
                    data-warn={isWarnTimer ? 'true' : 'false'}
                    style={{ width: `${timerPct}%` }}
                  />
                </div>
                <span className="wg-timer-num tabular">{remainSec}</span>
              </div>
            )}
          </div>
        </div>

        <div className="wg-tv-board-col">
          {/* Warm Wooden Framed 7x7 Board */}
          <div className="wg-frame">
        <div role="group" aria-label="棋盤" className="wg-board">
          {/* 7x7 Terracotta Cell Grid */}
          <div className="wg-grid">
            {Array.from({ length: 7 }).map((_, r) =>
              Array.from({ length: 7 }).map((__, c) => {
                const occupied = pub.pieces.some((p) => p.r === r && p.c === c);
                const placeable = isMySetupTurn && !occupied;
                const cellMoves = availMoves.filter((m) => m.r === r && m.c === c);
                const moveCand = cellMoves[0];
                const isPickedBreak =
                  pendingBreakMove?.r === r && pendingBreakMove?.c === c;
                const terrOwner = pub.territoryCells?.[`${r},${c}`];
                const terrSlot = terrOwner ? colorSlotByPid[terrOwner] : undefined;

                const canClickCell = placeable || Boolean(moveCand);

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    disabled={!canClickCell}
                    aria-label={`第 ${r + 1} 列第 ${c + 1} 欄`}
                    className="wg-cell-btn"
                    onClick={() => {
                      if (placeable) {
                        soundEngine.play('lock');
                        onAction({
                          move: 'PLACE_PIECE',
                          kind: activeSetupKind,
                          r,
                          c,
                        });
                        return;
                      }
                      if (moveCand) {
                        if (moveCand.needsBreak) {
                          soundEngine.play('click');
                          // If multiple L-paths break different walls to the same cell, tapping again cycles the path
                          let picked = moveCand;
                          if (isPickedBreak && cellMoves.length > 1) {
                            const curIdx = cellMoves.findIndex((m) =>
                              edgeEquals(m.brokenWall, pendingBreakMove?.brokenWall)
                            );
                            picked = cellMoves[(curIdx + 1) % cellMoves.length];
                          }
                          setTurnUi({
                            key: turnKey,
                            selectedPieceId,
                            pendingBreakMove: picked,
                            destMove: null,
                          });
                        } else {
                          soundEngine.play('flip');
                          setTurnUi({
                            key: turnKey,
                            selectedPieceId,
                            pendingBreakMove: null,
                            destMove: moveCand,
                          });
                        }
                      }
                    }}
                  >
                    <span
                      className={`wg-cell${
                        placeable ? ' wg-placeable' : ''
                      }${
                        moveCand && !moveCand.needsBreak && !pendingBreakMove
                          ? ' wg-hint'
                          : ''
                      }${
                        moveCand && moveCand.needsBreak
                          ? ' wg-hint-break'
                          : ''
                      }${
                        isPickedBreak ? ' wg-hint-picked' : ''
                      }${
                        terrSlot ? ` wg-terr-${terrSlot}` : ''
                      }`}
                    />
                    {isPickedBreak && (
                      <Hammer className="wg-cell-hammer" aria-hidden="true" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Wall-Break Preview Path Polyline */}
          {pendingBreakMove?.path && pendingBreakMove.path.length >= 2 && (
            <svg
              aria-hidden="true"
              viewBox="0 0 7 7"
              className="wg-path-svg"
            >
              <polyline
                points={pendingBreakMove.path
                  .map(([pr, pc]) => `${pc + 0.5},${pr + 0.5}`)
                  .join(' ')}
                fill="none"
                stroke="#f5f3fa"
                strokeWidth="0.09"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}

          {/* Placed Walls Layer (Player-Colored 3D Bars) */}
          {placedWalls.map((w) => {
            if (w.hidden) return null;
            const style: React.CSSProperties =
              w.type === 'H'
                ? {
                    left: `${w.c * CELL_PCT + WALL_PAD_PCT}%`,
                    top: `${(w.r + 1) * CELL_PCT - WALL_THICK_PCT / 2}%`,
                    width: `${WALL_LEN_PCT}%`,
                    height: `${WALL_THICK_PCT}%`,
                  }
                : {
                    left: `${(w.c + 1) * CELL_PCT - WALL_THICK_PCT / 2}%`,
                    top: `${w.r * CELL_PCT + WALL_PAD_PCT}%`,
                    width: `${WALL_THICK_PCT}%`,
                    height: `${WALL_LEN_PCT}%`,
                  };

            return (
              <span
                key={w.key}
                aria-hidden="true"
                className={`wg-wall wg-${w.color}${w.isNew ? ' wg-wall-in' : ''}${
                  w.isDoomed ? ' wg-wall-doomed' : ''
                }`}
                style={style}
              />
            );
          })}

          {/* Interactive Ghost Wall Targets Around Destination Cell */}
          {isMyPlayTurn &&
            destMove &&
            selectedPieceId &&
            openWallDirs.map((dir) => {
              const { r, c } = destMove;
              const isHoriz = dir === 'N' || dir === 'S';
              const style: React.CSSProperties =
                dir === 'N'
                  ? {
                      left: `${c * CELL_PCT + PIECE_OFFSET_PCT}%`,
                      top: `${r * CELL_PCT - 5}%`,
                      width: `${PIECE_PCT}%`,
                      height: '10%',
                    }
                  : dir === 'S'
                  ? {
                      left: `${c * CELL_PCT + PIECE_OFFSET_PCT}%`,
                      top: `${(r + 1) * CELL_PCT - 5}%`,
                      width: `${PIECE_PCT}%`,
                      height: '10%',
                    }
                  : dir === 'W'
                  ? {
                      left: `${c * CELL_PCT - 5}%`,
                      top: `${r * CELL_PCT + PIECE_OFFSET_PCT}%`,
                      width: '10%',
                      height: `${PIECE_PCT}%`,
                    }
                  : {
                      left: `${(c + 1) * CELL_PCT - 5}%`,
                      top: `${r * CELL_PCT + PIECE_OFFSET_PCT}%`,
                      width: '10%',
                      height: `${PIECE_PCT}%`,
                    };

              return (
                <button
                  key={`ghost-${dir}`}
                  type="button"
                  aria-label="立牆"
                  className="wg-wall-hitbox"
                  style={style}
                  onClick={() => {
                    soundEngine.play('lock');
                    onAction({
                      pieceId: selectedPieceId,
                      toR: destMove.r,
                      toC: destMove.c,
                      wallDir: dir,
                      useBreak: destMove.needsBreak,
                      brokenWall: destMove.brokenWall,
                    });
                  }}
                >
                  <span
                    aria-hidden="true"
                    className={`wg-wall-ghost wg-${myColorSlot} ${
                      isHoriz ? 'wg-wall-ghost-h' : 'wg-wall-ghost-v'
                    }`}
                  />
                </button>
              );
            })}

          {/* Pieces Layer (Glossy 3D Square & Circle Tokens) */}
          {renderedPieces.map((pc) => {
            const slot = colorSlotByPid[pc.ownerId] ?? 'blue';
            const ownerOrder = pub.playerIds.indexOf(pc.ownerId) + 1;
            const ownerName = playerMap[pc.ownerId]?.name ?? '玩家';
            const kindZh = pc.kind === 'SQUARE' ? '方棋' : '圓棋';
            const isMine = pc.ownerId === selfId;
            const isSelected = pc.id === selectedPieceId;
            const posStyle: React.CSSProperties = {
              left: `${pc.c * CELL_PCT + PIECE_OFFSET_PCT}%`,
              top: `${pc.r * CELL_PCT + PIECE_OFFSET_PCT}%`,
              width: `${PIECE_PCT}%`,
              height: `${PIECE_PCT}%`,
            };

            if (isMyPlayTurn && isMine) {
              return (
                <button
                  key={pc.id}
                  type="button"
                  aria-label={`${ownerName}的${kindZh}`}
                  aria-pressed={isSelected}
                  className={`wg-piece wg-piece-btn wg-${slot} ${
                    pc.kind === 'SQUARE' ? 'wg-square' : 'wg-round'
                  }${isSelected ? ' wg-selected' : ''}`}
                  style={posStyle}
                  onClick={() => {
                    soundEngine.play('click');
                    if (isSelected && !destMove && !pendingBreakMove) {
                      resetTurnUi();
                    } else {
                      setTurnUi({
                        key: turnKey,
                        selectedPieceId: pc.id,
                        pendingBreakMove: null,
                        destMove: null,
                      });
                    }
                  }}
                >
                  {colorblind && ownerOrder > 0 && (
                    <span className="wg-piece-cb-num font-display" aria-hidden="true">
                      {ownerOrder}
                    </span>
                  )}
                </button>
              );
            }

            return (
              <span
                key={pc.id}
                role="img"
                aria-label={`${ownerName}的${kindZh}`}
                className={`wg-piece wg-${slot} ${
                  pc.kind === 'SQUARE' ? 'wg-square' : 'wg-round'
                }`}
                style={posStyle}
              >
                {colorblind && ownerOrder > 0 && (
                  <span className="wg-piece-cb-num font-display" aria-hidden="true">
                    {ownerOrder}
                  </span>
                )}
              </span>
            );
          })}
        </div>
      </div>

      {/* Bottom Contextual Slot (fixed height prevents layout shift across phases, matching devilsplan.jaehan.blog) */}
      <div className="wg-bottom-slot">
        {isMySetupTurn && (
          <div role="radiogroup" aria-label="要放的棋子" className="wg-tray">
            {setupTray.map((slot) => {
              const checked = slot.available && activeSetupSlotIndex === slot.slotIndex;
              return (
                <button
                  key={slot.slotIndex}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  aria-label={slot.kind === 'SQUARE' ? '方棋' : '圓棋'}
                  disabled={!slot.available}
                  className="wg-tray-slot"
                  onClick={() => {
                    soundEngine.play('click');
                    setSetupPickState({ key: turnKey, slotIndex: slot.slotIndex });
                  }}
                >
                  {slot.available && (
                    <span
                      aria-hidden="true"
                      className={`wg-tray-piece wg-${myColorSlot} ${
                        slot.kind === 'SQUARE' ? 'wg-square' : 'wg-round'
                      }${checked ? ' wg-selected wg-tray-lifted' : ''}`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {isMyPlayTurn && pendingBreakMove && (() => {
          const altMoves = availMoves.filter(
            (m) => m.r === pendingBreakMove.r && m.c === pendingBreakMove.c && m.needsBreak
          );
          return (
            <div className="wg-confirm-row">
              <button
                type="button"
                className="wg-btn-secondary"
                onClick={() => {
                  soundEngine.play('click');
                  setTurnUi({
                    key: turnKey,
                    selectedPieceId,
                    pendingBreakMove: null,
                    destMove: null,
                  });
                }}
              >
                重新選擇
              </button>
              {altMoves.length > 1 && (
                <button
                  type="button"
                  className="wg-btn-secondary"
                  onClick={() => {
                    soundEngine.play('click');
                    const curIdx = altMoves.findIndex((m) =>
                      edgeEquals(m.brokenWall, pendingBreakMove.brokenWall)
                    );
                    const nextAlt = altMoves[(curIdx + 1) % altMoves.length];
                    setTurnUi({
                      key: turnKey,
                      selectedPieceId,
                      pendingBreakMove: nextAlt,
                      destMove: null,
                    });
                  }}
                >
                  切換破牆路徑
                </button>
              )}
              <button
                type="button"
                className="wg-btn-primary"
                onClick={() => {
                  soundEngine.play('boom');
                  setTurnUi({
                    key: turnKey,
                    selectedPieceId,
                    pendingBreakMove: null,
                    destMove: pendingBreakMove,
                  });
                }}
              >
                破牆移動
              </button>
            </div>
          );
        })()}

        {isMyPlayTurn && destMove && (
          <div className="wg-confirm-row">
            <button
              type="button"
              className="wg-btn-secondary"
              onClick={() => {
                soundEngine.play('click');
                setTurnUi({
                  key: turnKey,
                  selectedPieceId,
                  pendingBreakMove: null,
                  destMove: null,
                });
              }}
            >
              重新選擇
            </button>
          </div>
        )}
      </div>
        </div>
      </div>
    </div>
  );
};
