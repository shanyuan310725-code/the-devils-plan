import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, X } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import type { GameViewProps } from './BrainMassGames.tsx';

export type HiLoCardColor = 'gold' | 'silver' | 'bronze' | 'black';
export type HiLoSymbol = 'root' | 'times';
export type HiLoOperator = '+' | '-' | '÷' | '×';
export type HiLoChoice = 'high' | 'low' | 'swing';

export interface HiLoNumberCard {
  kind: 'number';
  value: number;
  color: HiLoCardColor;
}

export interface HiLoSymbolCard {
  kind: 'symbol';
  symbol: HiLoSymbol;
}

export type HiLoCard = HiLoNumberCard | HiLoSymbolCard;

interface EquationPayload {
  nums: number[];
  ops: string[];
  rootIdx: number | null;
}

interface ShowdownEntry {
  playerId: string;
  choice: string;
  hiddenCard: HiLoNumberCard | null;
  eq1Text: string;
  eq1Val: number | null;
  eq1?: EquationPayload;
  eq2Text?: string;
  eq2Val?: number | null;
  eq2?: EquationPayload;
  numberCards?: Array<{ value: number; color: HiLoCardColor }>;
  wonChips: number;
}

interface EquationHiLoPublicView {
  round: number;
  maxRounds: number;
  subPhase: 'DISCARD_OP' | 'BET_1' | 'BET_2' | 'BUILD_EQ' | 'REVEAL';
  phaseStartedAt?: number;
  phaseEndsAt: number;
  deckCount?: number;
  pot: number;
  currentBet: number;
  maxBetCap: number;
  activePlayerId: string | null;
  firstPlayerId: string;
  chips: Record<string, number>;
  bets: Record<string, number>;
  roundStakes?: Record<string, number>;
  lastPlayerAction?: Record<string, string>;
  foldedIds: string[];
  eliminatedIds: string[];
  submittedEqIds: string[];
  openCards: Record<string, HiLoCard[]>;
  operators: Record<string, HiLoOperator[]>;
  pendingDiscardIds: string[];
  showdown: ShowdownEntry[] | null;
  actionLog: string[];
}

interface EquationHiLoPrivateView {
  hiddenCard?: HiLoNumberCard | null;
  allNumberCards?: Array<{ value: number; color: HiLoCardColor }>;
  hasRoot?: boolean;
  operators?: HiLoOperator[];
  pendingDiscard?: boolean;
  submitted?: boolean;
  myChips?: number;
  myBet?: number;
  myRoundStake?: number;
  toCall?: number;
  canCheck?: boolean;
  maxRaise?: number;
}

interface EqDraft {
  numOrder: number[];
  opOrder: number[];
  rootIdx: number | null;
}

interface HiLoFlyingChip {
  id: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  delayMs: number;
}

const SEAT_DOT_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#a855f7', '#ec4899'];

const COLOR_ZH: Record<HiLoCardColor, string> = {
  gold: '金',
  silver: '銀',
  bronze: '銅',
  black: '黑',
};

function formatOpGlyph(op: string): string {
  if (op === '-') return '−';
  return op;
}

function evalHiLoClient(nums: number[], ops: HiLoOperator[], rootIdx: number | null): number {
  if (nums.length === 0) return NaN;
  const vals = nums.map((n, idx) => (rootIdx === idx ? Math.sqrt(n) : n));
  const remOps: HiLoOperator[] = [];
  const reduced: number[] = [vals[0]];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const nextVal = vals[i + 1];
    if (op === '×') {
      reduced[reduced.length - 1] *= nextVal;
    } else if (op === '÷') {
      if (Math.abs(nextVal) < 1e-9) return Infinity;
      reduced[reduced.length - 1] /= nextVal;
    } else {
      remOps.push(op);
      reduced.push(nextVal);
    }
  }
  let total = reduced[0];
  for (let i = 0; i < remOps.length; i++) {
    total = remOps[i] === '+' ? total + reduced[i + 1] : total - reduced[i + 1];
  }
  return Number.isFinite(total) ? total : Infinity;
}

function formatEvalVal(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '∞';
  const rounded = Math.round(val * 100) / 100;
  return String(rounded);
}

/** Crisp purple notched casino chip matching devilsplan.jaehan.blog */
const PurpleChipSvg: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="10.6" fill="#7c3aed" stroke="#4c1d95" strokeWidth="1.2" />
    <circle
      cx="12"
      cy="12"
      r="9.2"
      fill="none"
      stroke="#f5f3fa"
      strokeWidth="2.1"
      strokeDasharray="2.5 3.28"
    />
    <circle cx="12" cy="12" r="6.3" fill="#6d28d9" stroke="#ddd6fe" strokeWidth="0.95" />
    <circle cx="12" cy="12" r="3.4" fill="#8b5cf6" />
  </svg>
);

/** Dynamic glowing purple stacked chip icon for betting panel */
const GlowingChipStackSvg: React.FC<{ count?: number }> = ({ count = 1 }) => {
  const visible = Math.max(1, Math.min(6, Math.ceil(count / 2)));
  return (
    <svg viewBox="0 0 64 44" className="hl-bet-chip-icon" aria-hidden="true">
      <defs>
        <radialGradient id="hlChipGlow" cx="50%" cy="65%" r="50%">
          <stop offset="0%" stopColor="rgba(168, 85, 247, 0.65)" />
          <stop offset="100%" stopColor="rgba(168, 85, 247, 0)" />
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="34" rx="28" ry="10" fill="url(#hlChipGlow)" />
      {Array.from({ length: visible }, (_, idx) => {
        const cy = 32 - idx * 4.2;
        return (
          <g key={idx}>
            <ellipse cx="32" cy={cy + 2.3} rx="20" ry="7.2" fill="#581c87" />
            <ellipse
              cx="32"
              cy={cy}
              rx="20"
              ry="7.2"
              fill="#7c3aed"
              stroke="#f5f3fa"
              strokeWidth="1.2"
              strokeDasharray="5 3.5"
            />
            <ellipse
              cx="32"
              cy={cy}
              rx="12.2"
              ry="4"
              fill="#a855f7"
              stroke="rgba(255,255,255,0.62)"
              strokeWidth="0.8"
            />
          </g>
        );
      })}
    </svg>
  );
};

/** Iconic black geometric diamond-lattice card back matching devilsplan.jaehan.blog */
const LatticeCardBack: React.FC<{
  size: 'sm' | 'md' | 'lg';
  clickable?: boolean;
  label?: string;
  onClick?: () => void;
}> = ({ size, clickable, label, onClick }) => {
  const inner = (
    <svg viewBox="0 0 40 60" className="hl-lattice-svg" aria-hidden="true">
      <defs>
        <pattern id="hlLatticePat" width="8" height="8" patternUnits="userSpaceOnUse">
          <path
            d="M4 0L8 4L4 8L0 4Z M0 0L8 8 M8 0L0 8"
            fill="none"
            stroke="#16181f"
            strokeWidth="1.05"
          />
        </pattern>
      </defs>
      <rect x="2.5" y="2.5" width="35" height="55" rx="2.5" fill="#ffffff" stroke="#16181f" strokeWidth="1.3" />
      <rect x="4.5" y="4.5" width="31" height="51" rx="1.5" fill="url(#hlLatticePat)" />
      <circle cx="20" cy="30" r="5.2" fill="#16181f" stroke="#ffffff" strokeWidth="1.6" />
      <circle cx="20" cy="30" r="2.2" fill="#ffffff" />
    </svg>
  );

  if (clickable && onClick) {
    return (
      <button
        type="button"
        className="hl-card hl-card-back hl-card-btn"
        data-size={size}
        aria-label={label ?? '點一下翻開暗牌'}
        onClick={onClick}
      >
        {inner}
      </button>
    );
  }

  return (
    <span className="hl-card hl-card-back" data-size={size} aria-label={label ?? '暗牌'}>
      {inner}
    </span>
  );
};

/** Crisp pure-white playing card for numbers (gold/silver/bronze/black) or operators (+/−/÷/×/√) */
const HiLoPlayingCard: React.FC<{
  kind: 'number' | 'op';
  value?: number;
  color?: HiLoCardColor;
  op?: string;
  size: 'xs' | 'sm' | 'lg';
  isHidden?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  rooted?: boolean;
  onClick?: () => void;
}> = ({ kind, value, color = 'black', op, size, isHidden, dimmed, selected, rooted, onClick }) => {
  const label =
    kind === 'number'
      ? `${COLOR_ZH[color]} ${rooted ? `√${value}` : value}${isHidden ? '（暗牌）' : ''}`
      : `運算牌 ${op}`;

  const content =
    kind === 'number' ? (
      <span className="hl-card-num font-display tabular" data-color={color}>
        {rooted && <span className="hl-card-root-prefix">√</span>}
        {value}
      </span>
    ) : (
      <span className="hl-card-op font-display" data-dimmed={dimmed ? 'true' : undefined}>
        {formatOpGlyph(op ?? '+')}
      </span>
    );

  if (onClick) {
    return (
      <button
        type="button"
        className="hl-card hl-card-btn"
        data-size={size}
        data-kind={kind}
        data-hidden={isHidden ? 'true' : undefined}
        data-dimmed={dimmed ? 'true' : undefined}
        data-selected={selected ? 'true' : undefined}
        aria-label={label}
        onClick={onClick}
      >
        {content}
      </button>
    );
  }

  return (
    <span
      className="hl-card"
      data-size={size}
      data-kind={kind}
      data-hidden={isHidden ? 'true' : undefined}
      data-dimmed={dimmed ? 'true' : undefined}
      aria-label={label}
    >
      {content}
    </span>
  );
};

/** Deterministic scattered pot chip coordinates */
function getPotChipLayout(potCount: number): Array<{ x: number; y: number }> {
  const visible = Math.min(Math.max(potCount, 0), 16);
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < visible; i++) {
    const angle = i * 2.399963 + 0.55;
    const radius = visible <= 1 ? 0 : Math.sqrt((i + 0.5) / visible) * 34;
    const x = 50 + Math.cos(angle) * radius * 1.15;
    const y = 50 + Math.sin(angle) * radius * 0.7;
    pts.push({ x, y });
  }
  return pts;
}

/** Resolve card colors for a showdown equation payload */
function matchPayloadColors(
  payload: EquationPayload,
  pool: Array<{ value: number; color: HiLoCardColor }>
): HiLoCardColor[] {
  const used = new Array<boolean>(pool.length).fill(false);
  return payload.nums.map((v) => {
    const idx = pool.findIndex((c, i) => !used[i] && c.value === v);
    if (idx >= 0) {
      used[idx] = true;
      return pool[idx].color;
    }
    return 'black';
  });
}

/** High (20) Black Diamond Badge */
const HighTargetBadge: React.FC = () => (
  <span className="hl-target-diamond" aria-hidden="true">
    <span className="hl-target-diamond-num font-display">20</span>
  </span>
);

/** Low (1) White Circle Badge */
const LowTargetBadge: React.FC = () => (
  <span className="hl-target-circle font-display" aria-hidden="true">
    1
  </span>
);

const EquationHiLoInner: React.FC<{
  pub: EquationHiLoPublicView;
  priv: EquationHiLoPrivateView;
  room: GameViewProps['room'];
  isTv: boolean;
  canAct: boolean;
  controllerOnly?: boolean;
  onAction: (action: Record<string, unknown>) => void;
}> = ({ pub, priv, room, isTv, canAct, controllerOnly, onAction }) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showAllModal, setShowAllModal] = useState(false);

  // Hole-card peek state keyed by round so each new round starts face-down
  const [peekState, setPeekState] = useState<{ round: number; open: boolean }>({
    round: pub.round,
    open: false,
  });
  const isHoleRevealed =
    pub.subPhase === 'BUILD_EQ' ||
    pub.subPhase === 'REVEAL' ||
    (peekState.round === pub.round && peekState.open);

  // Betting raise input keyed by turn so every betting turn starts at raiseBy = 1
  const betTurnKey = `${pub.round}-${pub.subPhase}-${pub.activePlayerId ?? ''}-${pub.currentBet}`;
  const [raiseState, setRaiseState] = useState<{ key: string; amt: number }>({
    key: betTurnKey,
    amt: 1,
  });

  // Equation builder state keyed by round + card count
  const cards = useMemo(() => priv.allNumberCards ?? [], [priv.allNumberCards]);
  const operators = useMemo<HiLoOperator[]>(() => priv.operators ?? ['+', '-', '÷'], [priv.operators]);
  const eqKey = `${pub.round}-${cards.length}-${operators.join('')}`;

  const [eqState, setEqState] = useState<{
    key: string;
    choice: HiLoChoice | null;
    swingTab: 'high' | 'low';
    high: EqDraft;
    low: EqDraft;
    selNum: number | null;
    selOp: number | null;
  }>(() => ({
    key: eqKey,
    choice: null,
    swingTab: 'high',
    high: {
      numOrder: cards.map((_, i) => i),
      opOrder: operators.map((_, i) => i),
      rootIdx: null,
    },
    low: {
      numOrder: cards.map((_, i) => i),
      opOrder: operators.map((_, i) => i),
      rootIdx: null,
    },
    selNum: null,
    selOp: null,
  }));

  const currentEq = useMemo(() => {
    if (eqState.key === eqKey && eqState.high.numOrder.length === cards.length && eqState.high.opOrder.length === operators.length) {
      return eqState;
    }
    const baseDraft: EqDraft = {
      numOrder: cards.map((_, i) => i),
      opOrder: operators.map((_, i) => i),
      rootIdx: null,
    };
    return {
      key: eqKey,
      choice: null as HiLoChoice | null,
      swingTab: 'high' as 'high' | 'low',
      high: baseDraft,
      low: { ...baseDraft, numOrder: [...baseDraft.numOrder], opOrder: [...baseDraft.opOrder] },
      selNum: null as number | null,
      selOp: null as number | null,
    };
  }, [eqState, eqKey, cards, operators]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 120);
    return () => window.clearInterval(id);
  }, []);

  // Color dot map for players
  const colorByPid = useMemo(() => {
    const map: Record<string, string> = {};
    room.players.forEach((p, idx) => {
      map[p.id] = SEAT_DOT_COLORS[idx % SEAT_DOT_COLORS.length];
    });
    return map;
  }, [room.players]);

  const selfIdx = room.players.findIndex((p) => p.id === room.selfId);

  // Clockwise opponents around the table (TV seats ALL players symmetrically in 4 compass sides)
  const opponents = useMemo(() => {
    const total = room.players.length;
    if (selfIdx < 0 || isTv) return room.players;
    const list: typeof room.players = [];
    for (let step = 1; step < total; step++) {
      list.push(room.players[(selfIdx + step) % total]);
    }
    return list;
  }, [room.players, selfIdx, isTv]);

  const { leftSeats, topSeats, rightSeats, bottomSeats } = useMemo(() => {
    const n = opponents.length;
    if (n === 0) return { leftSeats: [], topSeats: [], rightSeats: [], bottomSeats: [] };
    if (isTv) {
      if (n === 2) return { leftSeats: [opponents[0]], topSeats: [], rightSeats: [opponents[1]], bottomSeats: [] };
      if (n === 3) return { leftSeats: [opponents[2]], topSeats: [opponents[0]], rightSeats: [opponents[1]], bottomSeats: [] };
      if (n === 4) {
        return {
          topSeats: [opponents[0]],
          rightSeats: [opponents[1]],
          bottomSeats: [opponents[2]],
          leftSeats: [opponents[3]],
        };
      }
      if (n === 5) {
        return {
          topSeats: [opponents[0], opponents[1]],
          rightSeats: [opponents[2]],
          bottomSeats: [opponents[3]],
          leftSeats: [opponents[4]],
        };
      }
      const topCount = Math.ceil((n - 2) / 2);
      return {
        topSeats: opponents.slice(0, topCount),
        rightSeats: [opponents[topCount]],
        bottomSeats: opponents.slice(topCount + 1, n - 1),
        leftSeats: [opponents[n - 1]],
      };
    }
    if (n === 1) return { leftSeats: [], topSeats: [opponents[0]], rightSeats: [], bottomSeats: [] };
    if (n === 2) return { leftSeats: [opponents[0]], topSeats: [], rightSeats: [opponents[1]], bottomSeats: [] };
    if (n === 3) {
      return {
        leftSeats: [opponents[0]],
        topSeats: [opponents[1]],
        rightSeats: [opponents[2]],
        bottomSeats: [],
      };
    }
    return {
      leftSeats: [opponents[0]],
      topSeats: opponents.slice(1, n - 1),
      rightSeats: [opponents[n - 1]],
      bottomSeats: [],
    };
  }, [opponents, isTv]);

  const [flyingChips, setFlyingChips] = useState<HiLoFlyingChip[]>([]);
  const prevFxRef = useRef<{
    round: number;
    subPhase: EquationHiLoPublicView['subPhase'];
    pot: number;
    stakes: Record<string, number>;
    openTotal: number;
    foldedCount: number;
    wasMyTurn: boolean;
  } | null>(null);

  const seatAnchors = useMemo(() => {
    const anchors: Record<string, { x: number; y: number }> = {};
    topSeats.forEach((pl, idx) => {
      const x = topSeats.length === 1 ? 50 : 28 + (idx / (topSeats.length - 1)) * 44;
      anchors[pl.id] = { x, y: 15 };
    });
    leftSeats.forEach((pl) => {
      anchors[pl.id] = { x: 14, y: 52 };
    });
    rightSeats.forEach((pl) => {
      anchors[pl.id] = { x: 86, y: 52 };
    });
    bottomSeats.forEach((pl, idx) => {
      const x = bottomSeats.length === 1 ? 50 : 32 + (idx / (bottomSeats.length - 1)) * 36;
      anchors[pl.id] = { x, y: 86 };
    });
    if (!isTv && room.selfId) {
      anchors[room.selfId] = { x: 50, y: 94 };
    }
    return anchors;
  }, [topSeats, leftSeats, rightSeats, bottomSeats, isTv, room.selfId]);

  // Countdown bar progress
  const phaseDuration =
    pub.phaseStartedAt && pub.phaseEndsAt > pub.phaseStartedAt
      ? pub.phaseEndsAt - pub.phaseStartedAt
      : pub.subPhase === 'BUILD_EQ'
      ? 90_000
      : pub.subPhase === 'DISCARD_OP'
      ? 10_000
      : pub.subPhase === 'REVEAL'
      ? 6_000
      : 15_000;
  const remainMs = Math.max(0, pub.phaseEndsAt - nowMs);
  const timerPct = Math.max(0, Math.min(100, (remainMs / Math.max(1000, phaseDuration)) * 100));
  const timerUrgent = remainMs > 0 && remainMs <= Math.min(4000, phaseDuration * 0.25);

  const isFolded = Boolean(room.selfId && pub.foldedIds.includes(room.selfId));
  const isEliminated = Boolean(room.selfId && pub.eliminatedIds.includes(room.selfId));
  const isMyBetTurn =
    canAct &&
    !isTv &&
    (pub.subPhase === 'BET_1' || pub.subPhase === 'BET_2') &&
    pub.activePlayerId === room.selfId;

  // Reactive Flying Chip & Casino SFX Synchronizer
  useEffect(() => {
    const stakesNow: Record<string, number> = { ...(pub.roundStakes ?? pub.bets ?? {}) };
    const openTotal = Object.values(pub.openCards ?? {}).reduce(
      (acc, arr) => acc + (arr?.length ?? 0),
      0
    );
    const foldedCount = pub.foldedIds.length;
    const myTurnNow = Boolean(isMyBetTurn && !isFolded && !isEliminated);

    const prev = prevFxRef.current;
    prevFxRef.current = {
      round: pub.round,
      subPhase: pub.subPhase,
      pot: pub.pot,
      stakes: stakesNow,
      openTotal,
      foldedCount,
      wasMyTurn: myTurnNow,
    };

    if (!prev) return;

    const potAnchor = { x: 56, y: 54 };
    const spawned: HiLoFlyingChip[] = [];
    const batchStamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    // 1. New round -> card deal + ante chips fly into pot
    if (pub.round > prev.round) {
      [0, 110, 220].forEach((ms) => {
        window.setTimeout(() => soundEngine.play('card_deal'), ms);
      });
      room.players.forEach((pl, idx) => {
        if (pub.eliminatedIds.includes(pl.id)) return;
        const from = seatAnchors[pl.id] ?? { x: 50, y: 50 };
        spawned.push({
          id: `${batchStamp}-ante-${idx}`,
          fromX: from.x,
          fromY: from.y,
          toX: potAnchor.x + ((idx % 3) - 1) * 3,
          toY: potAnchor.y,
          delayMs: idx * 70,
        });
      });
      if (spawned.length > 0) {
        window.setTimeout(() => soundEngine.play('chip'), 140);
      }
    } else if (pub.round === prev.round && pub.pot > prev.pot) {
      // 2. Bet / Call / Raise chips fly from contributing seats into POT
      let totalChipsSpawned = 0;
      for (const pl of room.players) {
        const delta = (stakesNow[pl.id] ?? 0) - (prev.stakes[pl.id] ?? 0);
        if (delta > 0) {
          const from = seatAnchors[pl.id] ?? { x: 50, y: 50 };
          const chipCount = Math.min(5, delta);
          for (let i = 0; i < chipCount; i++) {
            spawned.push({
              id: `${batchStamp}-bet-${pl.id}-${i}`,
              fromX: from.x,
              fromY: from.y,
              toX: potAnchor.x + (i - (chipCount - 1) / 2) * 2.5,
              toY: potAnchor.y + ((i % 2) * 2 - 1),
              delayMs: totalChipsSpawned * 55,
            });
            totalChipsSpawned += 1;
          }
        }
      }
      const clinkCount = Math.min(3, Math.max(1, totalChipsSpawned));
      for (let i = 0; i < clinkCount; i++) {
        window.setTimeout(() => soundEngine.play('chip'), i * 75);
      }
    }

    // 3. Showdown winner payout chips fly from POT to winners + win SFX
    if (prev.subPhase !== 'REVEAL' && pub.subPhase === 'REVEAL' && pub.showdown) {
      const winners = pub.showdown.filter((e) => e.wonChips > 0);
      winners.forEach((w, wIdx) => {
        const dest = seatAnchors[w.playerId] ?? { x: 50, y: 50 };
        const count = Math.min(5, Math.max(2, Math.ceil(w.wonChips / 3)));
        for (let i = 0; i < count; i++) {
          spawned.push({
            id: `${batchStamp}-win-${wIdx}-${i}`,
            fromX: potAnchor.x,
            fromY: potAnchor.y,
            toX: dest.x,
            toY: dest.y,
            delayMs: 240 + i * 70,
          });
        }
      });
      if (winners.length > 0) {
        window.setTimeout(() => soundEngine.play('chip_win'), 220);
      }
    }

    // 4. Open card deal SFX (e.g. BET_2 third card)
    if (pub.round === prev.round && openTotal > prev.openTotal && pub.subPhase !== 'REVEAL') {
      soundEngine.play('card_deal');
    }

    // 5. Fold SFX
    if (pub.round === prev.round && foldedCount > prev.foldedCount) {
      soundEngine.play('fold');
    }

    // 6. Subtle turn chime when it becomes self's betting turn
    if (myTurnNow && !prev.wasMyTurn) {
      window.setTimeout(() => soundEngine.play('turn'), 120);
    }

    if (spawned.length > 0) {
      const spawnTimer = window.setTimeout(() => {
        setFlyingChips((cur) => [...cur.slice(-16), ...spawned]);
      }, 0);
      const cleanupIds = new Set(spawned.map((c) => c.id));
      const cleanupTimer = window.setTimeout(() => {
        setFlyingChips((cur) => cur.filter((c) => !cleanupIds.has(c.id)));
      }, 1150);
      return () => {
        window.clearTimeout(spawnTimer);
        window.clearTimeout(cleanupTimer);
      };
    }
  }, [
    pub.round,
    pub.subPhase,
    pub.pot,
    pub.roundStakes,
    pub.bets,
    pub.openCards,
    pub.foldedIds,
    pub.eliminatedIds,
    pub.showdown,
    room.players,
    seatAnchors,
    isMyBetTurn,
    isFolded,
    isEliminated,
  ]);

  const activePlayerName =
    room.players.find((p) => p.id === pub.activePlayerId)?.name ?? '玩家';

  const phaseText =
    pub.subPhase === 'DISCARD_OP'
      ? '捨棄運算牌'
      : pub.subPhase === 'BET_1'
      ? '第一次下注'
      : pub.subPhase === 'BET_2'
      ? '最終下注'
      : pub.subPhase === 'BUILD_EQ'
      ? '排列算式'
      : '結果';

  const turnSuffix =
    pub.subPhase === 'BET_1' || pub.subPhase === 'BET_2'
      ? pub.activePlayerId === room.selfId
        ? ' · 輪到我'
        : pub.activePlayerId
        ? ` · 輪到${activePlayerName}`
        : ''
      : pub.subPhase === 'REVEAL'
      ? ` · 下一輪 ${Math.ceil(remainMs / 1000)}`
      : '';

  // Betting calculations
  const myChips = priv.myChips ?? (room.selfId ? pub.chips[room.selfId] ?? 0 : 0);
  const myRoundStake =
    priv.myRoundStake ?? (room.selfId ? pub.roundStakes?.[room.selfId] ?? 1 : 0);
  const toCall = priv.toCall ?? 0;
  const maxRaise = priv.maxRaise ?? 0;
  const rawRaiseBy = raiseState.key === betTurnKey ? raiseState.amt : 1;
  const raiseBy = maxRaise > 0 ? Math.max(1, Math.min(maxRaise, rawRaiseBy)) : 0;
  const payForRaise = toCall + raiseBy;
  const targetRoundStake = myRoundStake + payForRaise;
  const maxCapRoundStake = myRoundStake + toCall + maxRaise;

  const adjustRaise = (delta: number) => {
    if (maxRaise <= 0) return;
    soundEngine.play('chip');
    const next = Math.max(1, Math.min(maxRaise, raiseBy + delta));
    setRaiseState({ key: betTurnKey, amt: next });
  };

  // Equation builder helpers
  const editingLow =
    currentEq.choice === 'low' ||
    (currentEq.choice === 'swing' && currentEq.swingTab === 'low');
  const activeDraft = editingLow ? currentEq.low : currentEq.high;

  const updateActiveDraft = (updater: (d: EqDraft) => EqDraft) => {
    setEqState(() => {
      const base = currentEq;
      return {
        ...base,
        high: editingLow ? base.high : updater(base.high),
        low: editingLow ? updater(base.low) : base.low,
        selNum: null,
        selOp: null,
      };
    });
  };

  const handleNumClick = (pos: number) => {
    if (pub.subPhase !== 'BUILD_EQ' || priv.submitted || isFolded || isEliminated) return;
    soundEngine.play('click');
    if (currentEq.selNum === null) {
      setEqState({ ...currentEq, selNum: pos, selOp: null });
      return;
    }
    if (currentEq.selNum === pos) {
      setEqState({ ...currentEq, selNum: null });
      return;
    }
    const fromPos = currentEq.selNum;
    updateActiveDraft((d) => {
      const next = [...d.numOrder];
      const tmp = next[fromPos];
      next[fromPos] = next[pos];
      next[pos] = tmp;
      return { ...d, numOrder: next };
    });
  };

  const handleOpClick = (pos: number) => {
    if (pub.subPhase !== 'BUILD_EQ' || priv.submitted || isFolded || isEliminated) return;
    soundEngine.play('click');
    if (currentEq.selOp === null) {
      setEqState({ ...currentEq, selOp: pos, selNum: null });
      return;
    }
    if (currentEq.selOp === pos) {
      setEqState({ ...currentEq, selOp: null });
      return;
    }
    const fromPos = currentEq.selOp;
    updateActiveDraft((d) => {
      const next = [...d.opOrder];
      const tmp = next[fromPos];
      next[fromPos] = next[pos];
      next[pos] = tmp;
      return { ...d, opOrder: next };
    });
  };

  const handleRootToggle = (pos: number) => {
    if (!priv.hasRoot || pub.subPhase !== 'BUILD_EQ' || priv.submitted) return;
    soundEngine.play('click');
    updateActiveDraft((d) => ({
      ...d,
      rootIdx: d.rootIdx === pos ? null : pos,
    }));
  };

  const buildPayload = (d: EqDraft): EquationPayload => ({
    nums: d.numOrder.map((i) => cards[i]?.value ?? 0),
    ops: d.opOrder.map((i) => operators[i] ?? '+'),
    rootIdx: d.rootIdx,
  });

  const activeVal = useMemo(() => {
    if (cards.length < 4 || operators.length < 3) return null;
    const nums = activeDraft.numOrder.map((i) => cards[i]?.value ?? 0);
    const ops = activeDraft.opOrder.map((i) => operators[i] ?? '+');
    return evalHiLoClient(nums, ops, activeDraft.rootIdx);
  }, [activeDraft, cards, operators]);

  const highVal = useMemo(() => {
    if (cards.length < 4 || operators.length < 3) return null;
    return evalHiLoClient(
      currentEq.high.numOrder.map((i) => cards[i]?.value ?? 0),
      currentEq.high.opOrder.map((i) => operators[i] ?? '+'),
      currentEq.high.rootIdx
    );
  }, [currentEq.high, cards, operators]);

  const lowVal = useMemo(() => {
    if (cards.length < 4 || operators.length < 3) return null;
    return evalHiLoClient(
      currentEq.low.numOrder.map((i) => cards[i]?.value ?? 0),
      currentEq.low.opOrder.map((i) => operators[i] ?? '+'),
      currentEq.low.rootIdx
    );
  }, [currentEq.low, cards, operators]);

  const handleSubmitEq = () => {
    if (!currentEq.choice || priv.submitted || !canAct) return;
    soundEngine.play('lock');
    onAction({
      type: 'SUBMIT_EQ',
      choice: currentEq.choice,
      eq1: buildPayload(currentEq.choice === 'low' ? currentEq.low : currentEq.high),
      eq2: currentEq.choice === 'swing' ? buildPayload(currentEq.low) : undefined,
    });
  };

  const discardOptions = Array.from(
    new Set((priv.operators ?? []).filter((op): op is '+' | '-' | '×' => op !== '÷'))
  );

  // Pot chips layout
  const potChips = useMemo(() => getPotChipLayout(pub.pot), [pub.pot]);

  // Showdown grouping (High sorted by closeness to 20, Low sorted by closeness to 1)
  const showdownGroups = useMemo(() => {
    if (!pub.showdown) return null;
    const foldWin = pub.showdown.find((e) => e.choice === 'fold_win') ?? null;
    const highList = pub.showdown
      .filter((e) => e.choice === 'high' || e.choice === 'swing')
      .sort((a, b) => {
        const da = a.eq1Val !== null ? Math.abs(a.eq1Val - 20) : Infinity;
        const db = b.eq1Val !== null ? Math.abs(b.eq1Val - 20) : Infinity;
        return da - db;
      });
    const lowList = pub.showdown
      .filter((e) => e.choice === 'low' || e.choice === 'swing')
      .sort((a, b) => {
        const va = a.choice === 'swing' ? (a.eq2Val ?? null) : a.eq1Val;
        const vb = b.choice === 'swing' ? (b.eq2Val ?? null) : b.eq1Val;
        const da = va !== null ? Math.abs(va - 1) : Infinity;
        const db = vb !== null ? Math.abs(vb - 1) : Infinity;
        return da - db;
      });
    return { foldWin, highList, lowList };
  }, [pub.showdown]);

  // Render an opponent seat tile on the teal felt
  const renderOpponentSeat = (pl: GameViewProps['room']['players'][number]) => {
    const pid = pl.id;
    const isFirst = pub.firstPlayerId === pid;
    const isTurn =
      (pub.subPhase === 'BET_1' || pub.subPhase === 'BET_2') && pub.activePlayerId === pid;
    const folded = pub.foldedIds.includes(pid);
    const elim = pub.eliminatedIds.includes(pid);
    const submitted = pub.subPhase === 'BUILD_EQ' && pub.submittedEqIds.includes(pid);
    const chips = pub.chips[pid] ?? 0;
    const stake = pub.roundStakes?.[pid] ?? (pub.bets[pid] ?? 0);
    const open = pub.openCards[pid] ?? [];
    const lastAct = pub.lastPlayerAction?.[pid];

    const bottomPill = elim
      ? '淘汰'
      : folded
      ? '棄牌'
      : isTurn
      ? '下注中'
      : pub.subPhase === 'BUILD_EQ' && !submitted
      ? '排列中'
      : lastAct ?? null;

    return (
      <div
        key={pid}
        className="hl-seat-wrap"
        data-active={isTurn ? 'true' : undefined}
        data-folded={folded || elim ? 'true' : undefined}
      >
        <div className="hl-tile">
          {submitted && <span className="hl-confirmed-pill">已確定</span>}
          {isFirst && <span className="hl-first-badge">先</span>}

          <div className="hl-tile-head">
            <span
              className="hl-seat-dot"
              style={{ background: colorByPid[pid] ?? '#8b5cf6' }}
            />
            <span className="hl-seat-name">{pl.name}</span>
          </div>

          <div className="hl-tile-cards">
            {open.map((card, idx) =>
              card.kind === 'symbol' ? (
                <HiLoPlayingCard
                  key={`sym-${idx}`}
                  kind="op"
                  op={card.symbol === 'root' ? '√' : '×'}
                  size="xs"
                />
              ) : (
                <HiLoPlayingCard
                  key={`num-${idx}`}
                  kind="number"
                  value={card.value}
                  color={card.color}
                  size="xs"
                />
              )
            )}
          </div>

          <div className="hl-tile-chips">
            <PurpleChipSvg className="hl-chip-sm" />
            <span className="hl-chip-num font-display tabular">{chips}</span>
            {stake > 0 && (
              <span className="hl-stake-badge font-display tabular">{stake}</span>
            )}
          </div>

          {bottomPill && (
            <span
              className="hl-status-pill"
              data-tone={
                folded || elim
                  ? 'muted'
                  : isTurn
                  ? 'turn'
                  : bottomPill.includes('+')
                  ? 'gold'
                  : 'neutral'
              }
            >
              {bottomPill}
            </span>
          )}
        </div>
      </div>
    );
  };

  // Render mini equation strip in showdown overlay
  const renderShowdownEq = (
    entry: ShowdownEntry,
    payload: EquationPayload | undefined,
    fallbackText: string
  ) => {
    if (!payload || !entry.numberCards || entry.numberCards.length === 0) {
      return <span className="hl-sd-eq-text font-mono">{fallbackText}</span>;
    }
    const colors = matchPayloadColors(payload, entry.numberCards);
    return (
      <div className="hl-sd-cards">
        {payload.nums.map((num, idx) => (
          <React.Fragment key={`sd-${idx}`}>
            <HiLoPlayingCard
              kind="number"
              value={num}
              color={colors[idx]}
              size="xs"
              rooted={payload.rootIdx === idx}
              isHidden={
                entry.hiddenCard !== null &&
                entry.hiddenCard.value === num &&
                entry.hiddenCard.color === colors[idx]
              }
            />
            {idx < payload.ops.length && (
              <HiLoPlayingCard kind="op" op={payload.ops[idx]} size="xs" />
            )}
          </React.Fragment>
        ))}
      </div>
    );
  };

  // Non-BUILD_EQ player hand cards (BET_1 / BET_2 / DISCARD_OP)
  const myOpenNumbers = useMemo(() => {
    const list = room.selfId ? pub.openCards[room.selfId] ?? [] : [];
    return list.filter((c): c is HiLoNumberCard => c.kind === 'number');
  }, [pub.openCards, room.selfId]);

  const orderedDisplayOps = useMemo(() => {
    // Keep ÷ at the right end (index 2) during BET_1 so it displays dimmed just like devilsplan.jaehan.blog
    const nonDiv = operators.filter((o) => o !== '÷');
    const div = operators.filter((o) => o === '÷');
    return [...nonDiv, ...div];
  }, [operators]);

  const hideFeltForController = Boolean(controllerOnly && !isTv && pub.subPhase !== 'REVEAL');

  return (
    <div
      className="hl-stage"
      data-tv={isTv ? 'true' : undefined}
      data-controller={controllerOnly ? 'true' : undefined}
    >
      {/* Top Breadcrumb Strip */}
      <div className="hl-breadcrumb">
        <span className="hl-bc-round">第 {pub.round} 輪</span>
        <span> · {phaseText}</span>
        {turnSuffix && <span>{turnSuffix}</span>}
      </div>

      {/* Handheld Controller Compact Table HUD (replaces teal felt when TV projector displays the table) */}
      {hideFeltForController ? (
        <div className="hl-ctrl-hud">
          <div className="hl-ctrl-hud-stat">
            <span className="hl-pot-word font-display">POT</span>
            <span className="hl-pot-val font-display tabular">{pub.pot}</span>
          </div>
          <div className="hl-ctrl-hud-meta font-mono tabular">
            牌庫 {pub.deckCount ?? 0} 張
          </div>
          <button
            type="button"
            className="hl-ctrl-hud-btn"
            onClick={() => {
              soundEngine.play('click');
              setShowAllModal(true);
            }}
          >
            <Eye size={14} aria-hidden="true" />
            <span>查看全場</span>
          </button>
        </div>
      ) : (
      /* Teal-Cyan Casino Felt Table */
      <div className="hl-felt" data-compact={pub.subPhase === 'BUILD_EQ' ? 'true' : undefined}>
        {/* Animated Flying Chips Layer (Ante, Bet/Raise, Showdown Payout) */}
        {flyingChips.length > 0 && (
          <div className="hl-flying-layer" aria-hidden="true">
            {flyingChips.map((chip) => (
              <span
                key={chip.id}
                className="hl-flying-chip"
                style={
                  {
                    '--from-x': `${chip.fromX}%`,
                    '--from-y': `${chip.fromY}%`,
                    '--to-x': `${chip.toX}%`,
                    '--to-y': `${chip.toY}%`,
                    animationDelay: `${chip.delayMs}ms`,
                  } as React.CSSProperties
                }
              >
                <PurpleChipSvg className="hl-chip-lg" />
              </span>
            ))}
          </div>
        )}

        {pub.subPhase === 'REVEAL' && showdownGroups ? (
          <div className="hl-showdown-overlay">
            {showdownGroups.foldWin ? (
              <div className="hl-sd-section">
                <div className="hl-sd-sec-head">
                  <span>對手全數棄牌</span>
                </div>
                <div className="hl-sd-row" data-winner="true">
                  <div className="hl-sd-who">
                    <span
                      className="hl-seat-dot"
                      style={{
                        background:
                          colorByPid[showdownGroups.foldWin.playerId] ?? '#8b5cf6',
                      }}
                    />
                    <span className="hl-sd-name">
                      {room.players.find((p) => p.id === showdownGroups.foldWin!.playerId)
                        ?.name ?? '玩家'}
                    </span>
                  </div>
                  <span className="hl-sd-eq-text">不戰而勝</span>
                  <span className="hl-sd-win font-display tabular">
                    +{showdownGroups.foldWin.wonChips}
                  </span>
                </div>
              </div>
            ) : (
              <>
                {showdownGroups.highList.length > 0 && (
                  <div className="hl-sd-section">
                    <div className="hl-sd-sec-head">
                      <HighTargetBadge />
                      <span>押高 · 依接近 20 排序</span>
                    </div>
                    {showdownGroups.highList.map((entry) => {
                      const pl = room.players.find((p) => p.id === entry.playerId);
                      const isWinner = entry.wonChips > 0;
                      return (
                        <div
                          key={`hi-${entry.playerId}`}
                          className="hl-sd-row"
                          data-winner={isWinner ? 'true' : undefined}
                        >
                          <div className="hl-sd-who">
                            <span
                              className="hl-seat-dot"
                              style={{
                                background: colorByPid[entry.playerId] ?? '#8b5cf6',
                              }}
                            />
                            <span className="hl-sd-name">{pl?.name ?? '玩家'}</span>
                            {entry.choice === 'swing' && (
                              <span className="hl-sd-swing-tag">雙押</span>
                            )}
                          </div>
                          {renderShowdownEq(entry, entry.eq1, entry.eq1Text)}
                          <div className="hl-sd-right">
                            <span className="hl-sd-val font-display tabular">
                              = {formatEvalVal(entry.eq1Val)}
                            </span>
                            {isWinner && (
                              <span className="hl-sd-win font-display tabular">
                                +{entry.wonChips}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {showdownGroups.lowList.length > 0 && (
                  <div className="hl-sd-section">
                    <div className="hl-sd-sec-head">
                      <LowTargetBadge />
                      <span>押低 · 依接近 1 排序</span>
                    </div>
                    {showdownGroups.lowList.map((entry) => {
                      const pl = room.players.find((p) => p.id === entry.playerId);
                      const isWinner = entry.wonChips > 0;
                      const lowPayload =
                        entry.choice === 'swing' ? entry.eq2 : entry.eq1;
                      const lowText =
                        entry.choice === 'swing'
                          ? (entry.eq2Text ?? entry.eq1Text)
                          : entry.eq1Text;
                      const lowValNum =
                        entry.choice === 'swing' ? entry.eq2Val : entry.eq1Val;
                      return (
                        <div
                          key={`lo-${entry.playerId}`}
                          className="hl-sd-row"
                          data-winner={isWinner ? 'true' : undefined}
                        >
                          <div className="hl-sd-who">
                            <span
                              className="hl-seat-dot"
                              style={{
                                background: colorByPid[entry.playerId] ?? '#8b5cf6',
                              }}
                            />
                            <span className="hl-sd-name">{pl?.name ?? '玩家'}</span>
                            {entry.choice === 'swing' && (
                              <span className="hl-sd-swing-tag">雙押</span>
                            )}
                          </div>
                          {renderShowdownEq(entry, lowPayload, lowText)}
                          <div className="hl-sd-right">
                            <span className="hl-sd-val font-display tabular">
                              = {formatEvalVal(lowValNum)}
                            </span>
                            {isWinner && (
                              <span className="hl-sd-win font-display tabular">
                                +{entry.wonChips}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {pub.foldedIds.length > 0 && (
                  <div className="hl-sd-folded-row">
                    {pub.foldedIds.map((fid) => (
                      <span key={fid} className="hl-sd-folded-pill">
                        {room.players.find((p) => p.id === fid)?.name ?? '玩家'} · 棄牌
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="hl-felt-grid">
            {/* Top Opponent Row */}
            <div className="hl-seat-top">
              {topSeats.map((pl) => renderOpponentSeat(pl))}
            </div>

            {/* Left Opponent Seat */}
            <div className="hl-seat-left">
              {leftSeats.map((pl) => renderOpponentSeat(pl))}
            </div>

            {/* Center Deck + Scattered Purple Pot Chips + POT */}
            <div className="hl-center-col">
              <div className="hl-table-mid">
                <div
                  className="hl-deck-wrap"
                  aria-label={`牌庫剩餘 ${pub.deckCount ?? 0} 張`}
                >
                  <LatticeCardBack size="md" label={`牌庫剩餘 ${pub.deckCount ?? 0} 張`} />
                </div>

                <div className="hl-pot-col">
                  <div className="hl-pot-pile" aria-hidden="true">
                    {potChips.map((pt, idx) => (
                      <span
                        key={idx}
                        className="hl-pot-chip"
                        style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                      >
                        <PurpleChipSvg className="hl-chip-lg" />
                      </span>
                    ))}
                  </div>
                  <div className="hl-pot-label-row">
                    <span className="hl-pot-word font-display">POT</span>
                    <span
                      key={`pot-${pub.pot}`}
                      className="hl-pot-val hl-pot-bump font-display tabular"
                    >
                      {pub.pot}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Opponent Seat */}
            <div className="hl-seat-right">
              {rightSeats.map((pl) => renderOpponentSeat(pl))}
            </div>

            {/* Bottom Symmetric Seats on TV Broadcast */}
            {bottomSeats.length > 0 && (
              <div className="hl-seat-bottom">
                {bottomSeats.map((pl) => renderOpponentSeat(pl))}
              </div>
            )}

            {/* Bottom Center Dashed "查看全部" Button (hidden on TV where all players are already on-screen) */}
            {!isTv && (
              <div className="hl-felt-foot">
                <button
                  type="button"
                  className="hl-view-all-btn"
                  onClick={() => {
                    soundEngine.play('click');
                    setShowAllModal(true);
                  }}
                >
                  <Eye size={14} aria-hidden="true" />
                  <span>查看全部</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* Turn Countdown Bar */}
      <div className="hl-timer-track" role="timer" aria-label="回合剩餘時間">
        <div
          className="hl-timer-fill"
          data-urgent={timerUrgent ? 'true' : undefined}
          style={{ width: `${timerPct}%` }}
        />
      </div>

      {/* Bottom Player Panel ("我的牌" + Card Rack + Betting / Equation / Discard Controls) */}
      {!isTv && (
        <div className="hl-panel">
          <div className="hl-panel-head">
            <div className="hl-panel-title-wrap">
              <span className="hl-panel-title">我的牌</span>
              {pub.firstPlayerId === room.selfId && (
                <span className="hl-self-first-pill">先</span>
              )}
              {priv.hasRoot && <span className="hl-root-pill">持有 √</span>}
            </div>
            <div className="hl-panel-chips">
              <PurpleChipSvg className="hl-chip-sm" />
              <span className="hl-chip-num font-display tabular">{myChips}</span>
              {myRoundStake > 0 && (
                <span className="hl-stake-badge font-display tabular">
                  {myRoundStake}
                </span>
              )}
            </div>
          </div>

          {/* Dual-Equation Tab Switcher when Swing ("雙押") is selected */}
          {pub.subPhase === 'BUILD_EQ' &&
            !priv.submitted &&
            !isFolded &&
            !isEliminated &&
            currentEq.choice === 'swing' && (
              <div className="hl-swing-bar">
                <div className="hl-swing-tabs">
                  <button
                    type="button"
                    className="hl-swing-tab"
                    data-active={currentEq.swingTab === 'high' ? 'true' : undefined}
                    onClick={() => {
                      soundEngine.play('click');
                      setEqState({ ...currentEq, swingTab: 'high', selNum: null, selOp: null });
                    }}
                  >
                    <HighTargetBadge />
                    <span>高算式 = {formatEvalVal(highVal)}</span>
                  </button>
                  <button
                    type="button"
                    className="hl-swing-tab"
                    data-active={currentEq.swingTab === 'low' ? 'true' : undefined}
                    onClick={() => {
                      soundEngine.play('click');
                      setEqState({ ...currentEq, swingTab: 'low', selNum: null, selOp: null });
                    }}
                  >
                    <LowTargetBadge />
                    <span>低算式 = {formatEvalVal(lowVal)}</span>
                  </button>
                </div>
                <button
                  type="button"
                  className="hl-swing-copy"
                  onClick={() => {
                    soundEngine.play('click');
                    if (editingLow) {
                      setEqState({
                        ...currentEq,
                        low: {
                          numOrder: [...currentEq.high.numOrder],
                          opOrder: [...currentEq.high.opOrder],
                          rootIdx: currentEq.high.rootIdx,
                        },
                      });
                    } else {
                      setEqState({
                        ...currentEq,
                        high: {
                          numOrder: [...currentEq.low.numOrder],
                          opOrder: [...currentEq.low.opOrder],
                          rootIdx: currentEq.low.rootIdx,
                        },
                      });
                    }
                  }}
                >
                  複製另一組
                </button>
              </div>
            )}

          {/* Dark Recessed Card Rack */}
          <div className="hl-hand-rack">
            <div className="hl-rack-cards">
              {pub.subPhase === 'BUILD_EQ' && cards.length >= 4 && !isFolded && !isEliminated ? (
                <>
                  {activeDraft.numOrder.map((cardIdx, pos) => {
                    const card = cards[cardIdx];
                    if (!card) return null;
                    const isHole = cardIdx === 0;
                    const opIdx = activeDraft.opOrder[pos];
                    const opChar = opIdx !== undefined ? operators[opIdx] : null;
                    const isRooted = activeDraft.rootIdx === pos;

                    return (
                      <React.Fragment key={`eq-slot-${pos}`}>
                        <div className="hl-eq-num-col">
                          <HiLoPlayingCard
                            kind="number"
                            value={card.value}
                            color={card.color}
                            size="lg"
                            isHidden={isHole}
                            selected={currentEq.selNum === pos}
                            rooted={isRooted}
                            onClick={() => handleNumClick(pos)}
                          />
                          {priv.hasRoot && !priv.submitted && (
                            <button
                              type="button"
                              className="hl-root-toggle"
                              data-active={isRooted ? 'true' : undefined}
                              aria-label={`對第 ${pos + 1} 張牌套用根號`}
                              onClick={() => handleRootToggle(pos)}
                            >
                              √
                            </button>
                          )}
                        </div>
                        {opChar && (
                          <HiLoPlayingCard
                            kind="op"
                            op={opChar}
                            size="lg"
                            selected={currentEq.selOp === pos}
                            onClick={() => handleOpClick(pos)}
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
                </>
              ) : (
                <>
                  {/* Slot 0: Hidden Hole Card (click to flip/peek) */}
                  {priv.hiddenCard ? (
                    isHoleRevealed ? (
                      <HiLoPlayingCard
                        kind="number"
                        value={priv.hiddenCard.value}
                        color={priv.hiddenCard.color}
                        size="lg"
                        isHidden
                        onClick={() => {
                          if (pub.subPhase === 'BUILD_EQ' || pub.subPhase === 'REVEAL') return;
                          soundEngine.play('flip');
                          setPeekState({ round: pub.round, open: false });
                        }}
                      />
                    ) : (
                      <LatticeCardBack
                        size="lg"
                        clickable
                        label="點一下翻開暗牌"
                        onClick={() => {
                          soundEngine.play('flip');
                          setPeekState({ round: pub.round, open: true });
                        }}
                      />
                    )
                  ) : null}

                  {/* Interleaved Ops & Open Number Cards */}
                  {orderedDisplayOps.map((opChar, idx) => {
                    const numCard = myOpenNumbers[idx];
                    const isLockedDiv = pub.subPhase === 'BET_1' && opChar === '÷' && myOpenNumbers.length < 3;
                    return (
                      <React.Fragment key={`hand-op-${idx}`}>
                        <HiLoPlayingCard
                          kind="op"
                          op={opChar}
                          size="lg"
                          dimmed={isLockedDiv}
                        />
                        {numCard && (
                          <HiLoPlayingCard
                            kind="number"
                            value={numCard.value}
                            color={numCard.color}
                            size="lg"
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
                </>
              )}
            </div>

            {/* Live Evaluated Result on Right Edge during BUILD_EQ */}
            {pub.subPhase === 'BUILD_EQ' && !isFolded && !isEliminated && (
              <div className="hl-rack-eval font-display tabular">
                <span className="hl-eval-eq">=</span>
                <span className="hl-eval-num">{formatEvalVal(activeVal)}</span>
              </div>
            )}
          </div>

          {/* Centered Helper Caption */}
          <div className="hl-caption">
            {isEliminated
              ? '籌碼歸零，本局觀戰中'
              : isFolded
              ? '本輪已棄牌，等待其餘玩家結算'
              : pub.subPhase === 'DISCARD_OP'
              ? priv.pendingDiscard
                ? '抽中乘號（×），請捨棄一張運算牌（÷ 不可捨棄）'
                : '等待抽中乘號（×）之玩家選擇捨棄運算牌'
              : pub.subPhase === 'BUILD_EQ'
              ? priv.submitted
                ? '已確定算式，等待其餘玩家鎖定'
                : currentEq.selNum !== null || currentEq.selOp !== null
                ? '再點選另一張同類牌即可互換位置'
                : '請點選牌來完成算式'
              : pub.subPhase === 'REVEAL'
              ? '本輪攤牌結算中'
              : isHoleRevealed
              ? '暗牌已翻開，點擊可重新蓋上'
              : '點一下蓋著的暗牌即可確認'}
          </div>

          {/* DISCARD_OP Controls */}
          {pub.subPhase === 'DISCARD_OP' && priv.pendingDiscard && canAct && (
            <div className="hl-discard-box">
              {discardOptions.map((op) => (
                <button
                  key={op}
                  type="button"
                  className="hl-discard-btn font-display"
                  onClick={() => {
                    soundEngine.play('flip');
                    onAction({ type: 'DISCARD_OP', op });
                  }}
                >
                  捨棄 {formatOpGlyph(op)}
                </button>
              ))}
            </div>
          )}

          {/* BET_1 / BET_2 Betting Controls */}
          {isMyBetTurn && !isFolded && !isEliminated && (
            <div className="hl-bet-box">
              {maxRaise > 0 && (
                <>
                  <div className="hl-bet-top">
                    <div className="hl-bet-info">
                      <div className="hl-bet-target-label">
                        {toCall > 0 ? '加注目標' : '下注目標'}
                      </div>
                      <div className="hl-bet-target-line">
                        <strong className="hl-bet-target-num font-display tabular">
                          {targetRoundStake}
                        </strong>
                        <span>個以內</span>
                      </div>
                      <div className="hl-bet-pay-row">
                        <span className="hl-bet-pay-text tabular">
                          本次下注 +{payForRaise}
                        </span>
                        <GlowingChipStackSvg count={payForRaise} />
                      </div>
                    </div>

                    <div className="hl-slider-col">
                      <div className="hl-slider-bounds tabular">
                        <span>{myRoundStake + toCall + 1}</span>
                        <span>上限 {maxCapRoundStake}</span>
                      </div>
                      <input
                        type="range"
                        className="hl-slider"
                        min={1}
                        max={maxRaise}
                        step={1}
                        value={raiseBy}
                        aria-label="加注籌碼數"
                        onChange={(e) =>
                          setRaiseState({
                            key: betTurnKey,
                            amt: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="hl-step-row">
                    {[-1, 1, 3, 6].map((step) => {
                      const disabled =
                        (step < 0 && raiseBy <= 1) || (step > 0 && raiseBy >= maxRaise);
                      return (
                        <button
                          key={step}
                          type="button"
                          className="hl-step-btn font-display tabular"
                          disabled={disabled}
                          onClick={() => adjustRaise(step)}
                        >
                          {step > 0 ? `+${step}` : '−1'}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              <div className="hl-act-row">
                <button
                  type="button"
                  className="hl-act-btn hl-act-fold"
                  onClick={() => {
                    soundEngine.play('fold');
                    onAction({ type: 'BET', move: 'fold' });
                  }}
                >
                  棄牌
                </button>
                <button
                  type="button"
                  className="hl-act-btn hl-act-call"
                  onClick={() => {
                    soundEngine.play(toCall === 0 ? 'click' : 'chip');
                    onAction({
                      type: 'BET',
                      move: toCall === 0 ? 'check' : 'call',
                    });
                  }}
                >
                  {toCall === 0 ? '過牌' : `跟注 +${Math.min(toCall, myChips)}`}
                </button>
                <button
                  type="button"
                  className="hl-act-btn hl-act-raise"
                  disabled={maxRaise <= 0}
                  onClick={() => {
                    soundEngine.play('chip');
                    onAction({ type: 'BET', move: 'raise', raiseBy });
                  }}
                >
                  <span>{toCall === 0 ? '下注' : '加注'}</span>
                  {maxRaise > 0 && (
                    <span className="hl-act-gold font-display tabular">
                      +{payForRaise}
                    </span>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* BUILD_EQ Target Radio Cards & Purple Submit CTA */}
          {pub.subPhase === 'BUILD_EQ' && !priv.submitted && !isFolded && !isEliminated && canAct && (
            <div className="hl-build-controls">
              <div className="hl-target-grid" role="radiogroup" aria-label="高低選擇">
                <button
                  type="button"
                  role="radio"
                  aria-checked={currentEq.choice === 'high'}
                  className="hl-target-card"
                  data-selected={currentEq.choice === 'high' ? 'true' : undefined}
                  onClick={() => {
                    soundEngine.play('click');
                    setEqState({ ...currentEq, choice: 'high' });
                  }}
                >
                  <HighTargetBadge />
                  <span className="hl-target-label">押高</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={currentEq.choice === 'low'}
                  className="hl-target-card"
                  data-selected={currentEq.choice === 'low' ? 'true' : undefined}
                  onClick={() => {
                    soundEngine.play('click');
                    setEqState({ ...currentEq, choice: 'low' });
                  }}
                >
                  <LowTargetBadge />
                  <span className="hl-target-label">押低</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={currentEq.choice === 'swing'}
                  className="hl-target-card"
                  data-selected={currentEq.choice === 'swing' ? 'true' : undefined}
                  onClick={() => {
                    soundEngine.play('click');
                    setEqState({ ...currentEq, choice: 'swing' });
                  }}
                >
                  <span className="hl-target-dual">
                    <HighTargetBadge />
                    <LowTargetBadge />
                  </span>
                  <span className="hl-target-label">雙押</span>
                </button>
              </div>

              <button
                type="button"
                className="hl-submit-cta"
                disabled={!currentEq.choice}
                onClick={handleSubmitEq}
              >
                {currentEq.choice === 'high'
                  ? '確定押高'
                  : currentEq.choice === 'low'
                  ? '確定押低'
                  : currentEq.choice === 'swing'
                  ? '確定雙押'
                  : '從押高、押低、雙押中選擇'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* "查看全部" Full-Table Overview & Log Modal (never on TV) */}
      {!isTv && showAllModal && (
        <div
          className="hl-modal-backdrop"
          onClick={() => setShowAllModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="查看全部玩家手牌與紀錄"
        >
          <div className="hl-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="hl-modal-head">
              <span>全場牌面與紀錄</span>
              <button
                type="button"
                className="hl-modal-close"
                aria-label="關閉"
                onClick={() => setShowAllModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="hl-modal-list">
              {room.players.map((pl) => {
                const pid = pl.id;
                const open = pub.openCards[pid] ?? [];
                const ops = pub.operators[pid] ?? [];
                const folded = pub.foldedIds.includes(pid);
                const elim = pub.eliminatedIds.includes(pid);
                return (
                  <div
                    key={pid}
                    className="hl-modal-row"
                    data-muted={folded || elim ? 'true' : undefined}
                  >
                    <div className="hl-modal-player">
                      <span
                        className="hl-seat-dot"
                        style={{ background: colorByPid[pid] ?? '#8b5cf6' }}
                      />
                      <span className="hl-modal-pname">{pl.name}</span>
                      {pid === pub.firstPlayerId && <span className="hl-self-first-pill">先</span>}
                      <span className="hl-modal-chips font-display tabular">
                        {pub.chips[pid] ?? 0} 枚
                      </span>
                    </div>
                    <div className="hl-modal-cards">
                      {open.map((card, i) =>
                        card.kind === 'symbol' ? (
                          <HiLoPlayingCard
                            key={i}
                            kind="op"
                            op={card.symbol === 'root' ? '√' : '×'}
                            size="xs"
                          />
                        ) : (
                          <HiLoPlayingCard
                            key={i}
                            kind="number"
                            value={card.value}
                            color={card.color}
                            size="xs"
                          />
                        )
                      )}
                      <span className="hl-modal-ops font-mono">
                        運算：{ops.map(formatOpGlyph).join(' ')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {pub.actionLog.length > 0 && (
              <div className="hl-modal-log">
                <div className="hl-modal-log-title">近期紀錄</div>
                <ul>
                  {[...pub.actionLog].reverse().slice(0, 8).map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const EquationHiLoBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  controllerOnly,
  onAction,
}) => {
  const pub = room.gamePublicView as EquationHiLoPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as EquationHiLoPrivateView;
  if (!pub) return null;

  return (
    <EquationHiLoInner
      pub={pub}
      priv={priv}
      room={room}
      isTv={isTv}
      canAct={canAct}
      controllerOnly={controllerOnly}
      onAction={onAction}
    />
  );
};
