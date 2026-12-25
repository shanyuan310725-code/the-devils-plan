import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { PlayerProfile } from '../../../shared/types.ts';
import { soundEngine } from '../../audio/soundEngine.ts';
import type { GameViewProps } from './BrainMassGames.tsx';
import { HitStayDiceCanvas } from './HitStayDiceCanvas.tsx';
import {
  NumberBallDrawStage,
  type PublicDrawPouchView,
} from './NumberBallDrawStage.tsx';

type HitStaySubPhase =
  | 'DRAW_ORDER'
  | 'ROLL_DICE'
  | 'REVEAL_ONE'
  | 'BET_1'
  | 'HIT_STAY'
  | 'BET_2'
  | 'SHOWDOWN';

interface HitStayShowdownEntry {
  playerId: string;
  allCards: number[];
  sum: number;
  busted: boolean;
  wonChips: number;
}

interface HitStayPublicView {
  round: number;
  maxRounds: number | null;
  ante: number;
  limitNumber: number;
  deckRemaining: number;
  subPhase: HitStaySubPhase;
  drawPouch?: PublicDrawPouchView | null;
  phaseStartedAt?: number;
  phaseEndsAt: number;
  seatIds: string[];
  firstPlayerId: string;
  activePlayerId: string | null;
  pot: number;
  currentBet: number;
  maxBetCap: number;
  chips: Record<string, number>;
  bets: Record<string, number>;
  roundStakes?: Record<string, number>;
  lastPlayerAction?: Record<string, string>;
  foldedIds: string[];
  stayedIds: string[];
  eliminatedOrder: string[];
  revealedPickIds: string[];
  openCards: Record<string, number[]>;
  hiddenCounts: Record<string, number>;
  showdown: HitStayShowdownEntry[] | null;
  actionLog: string[];
}

interface HitStayPrivateView {
  myDrawnBall?: number | null;
  hiddenCards?: number[];
  openCards?: number[];
  mySum?: number;
  myChips?: number;
  hasPickedReveal?: boolean;
  toCall?: number;
  canCheck?: boolean;
  maxRaise?: number;
  betCap?: number;
}

interface FlyingChip {
  id: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  delayMs: number;
}

const TEAM_COLORS = [
  '#ef4444',
  '#f97316',
  '#22c55e',
  '#3b82f6',
  '#facc15',
  '#ec4899',
];

function formatCardVal(val: number): string {
  return val < 0 ? `−${Math.abs(val)}` : String(val);
}

/** Deterministic organic scatter coordinates inside #table-pot (0..100%) */
function potChipCoords(idx: number): { left: number; top: number } {
  const angle = idx * 2.3999632 + 0.6;
  const radius = Math.min(40, 11 + Math.sqrt(idx + 0.5) * 9.2);
  const jitterX = Math.sin(idx * 12.9898) * 6;
  const jitterY = Math.cos(idx * 78.233) * 6;
  const left = Math.max(12, Math.min(88, 50 + Math.cos(angle) * radius * 1.15 + jitterX));
  const top = Math.max(18, Math.min(82, 50 + Math.sin(angle) * radius * 0.78 + jitterY));
  return { left, top };
}

/** Purple casino chip with crisp white edge notches matching devilsplan.jaehan.blog */
const PurpleChipSvg: React.FC<{ size?: 'sm' | 'lg' }> = ({ size = 'sm' }) => (
  <svg
    viewBox="0 0 24 24"
    className={`hs-chip-svg hs-chip-${size}`}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="10.5" fill="#8b2cf6" stroke="#f5f3fa" strokeWidth="1.6" />
    <circle
      cx="12"
      cy="12"
      r="10.5"
      fill="none"
      stroke="#5b18b5"
      strokeWidth="2.4"
      strokeDasharray="3.3 3.3"
    />
    <circle cx="12" cy="12" r="6.4" fill="#a855f7" stroke="#f5f3fa" strokeWidth="1.1" />
    <circle cx="12" cy="12" r="3.2" fill="#7e22ce" />
  </svg>
);

/** Glowing stacked purple casino chips inside raise box matching devilsplan.jaehan.blog */
const RaiseChipStackSvg: React.FC<{ count: number }> = ({ count }) => {
  const visible = Math.max(1, Math.min(6, Math.ceil(count / 2)));
  return (
    <svg viewBox="0 0 64 46" className="hs-raise-stack-svg" aria-hidden="true">
      <defs>
        <radialGradient id="hsChipGlow" cx="50%" cy="62%" r="50%">
          <stop offset="0%" stopColor="rgba(168, 85, 247, 0.65)" />
          <stop offset="100%" stopColor="rgba(168, 85, 247, 0)" />
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="36" rx="28" ry="10" fill="url(#hsChipGlow)" />
      {Array.from({ length: visible }, (_, idx) => {
        const cy = 34 - idx * 4.5;
        return (
          <g key={idx}>
            <ellipse cx="32" cy={cy + 2.4} rx="20" ry="7.4" fill="#581c87" />
            <ellipse
              cx="32"
              cy={cy}
              rx="20"
              ry="7.4"
              fill="#9333ea"
              stroke="#f5f3fa"
              strokeWidth="1.2"
              strokeDasharray="5 3.5"
            />
            <ellipse
              cx="32"
              cy={cy}
              rx="12.5"
              ry="4.2"
              fill="#a855f7"
              stroke="rgba(255,255,255,0.65)"
              strokeWidth="0.8"
            />
          </g>
        );
      })}
    </svg>
  );
};

/** Cream paper card (back with diamond, positive cream, inverted matte black -1, striped hidden frame) */
const HsCard: React.FC<{
  value?: number;
  back?: boolean;
  hiddenOwn?: boolean;
  size: 'sm' | 'md' | 'xl';
  clickable?: boolean;
  onClick?: () => void;
}> = ({ value, back, hiddenOwn, size, clickable, onClick }) => {
  const isNeg = !back && value !== undefined && value < 0;
  const label = back
    ? '牌背'
    : hiddenOwn
    ? `暗牌 ${value}`
    : `牌 ${value}`;

  const inner = back ? (
    <span className="hs-card-back-inner" aria-hidden="true">
      <span className="hs-diamond" />
    </span>
  ) : (
    <span className="hs-card-face font-display tabular">
      {value !== undefined ? formatCardVal(value) : ''}
    </span>
  );

  if (clickable && onClick) {
    return (
      <button
        type="button"
        className="hs-card hs-card-clickable"
        data-size={size}
        data-back={back ? 'true' : 'false'}
        data-hidden={hiddenOwn ? 'true' : 'false'}
        data-neg={isNeg ? 'true' : 'false'}
        aria-label={`選擇公開 ${value}`}
        onClick={onClick}
      >
        {inner}
      </button>
    );
  }

  return (
    <span
      role="img"
      aria-label={label}
      className="hs-card"
      data-size={size}
      data-back={back ? 'true' : 'false'}
      data-hidden={hiddenOwn ? 'true' : 'false'}
      data-neg={isNeg ? 'true' : 'false'}
    >
      {inner}
    </span>
  );
};

export const HitStayBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  controllerOnly,
  onAction,
}) => {
  const pub = room.gamePublicView as HitStayPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as HitStayPrivateView;

  const [nowTs, setNowTs] = useState(() => Date.now());
  const [flyingChips, setFlyingChips] = useState<FlyingChip[]>([]);
  const [raiseState, setRaiseState] = useState<{ key: string; val: number }>({
    key: '',
    val: 1,
  });
  const [peekState, setPeekState] = useState<{ round: number; open: boolean }>({
    round: 0,
    open: false,
  });

  const prevFxRef = useRef<{
    round: number;
    subPhase: HitStaySubPhase | null;
    pot: number;
    stakes: Record<string, number>;
    openTotal: number;
    foldedCount: number;
    wasMyTurn: boolean;
  } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowTs(Date.now()), 120);
    return () => window.clearInterval(id);
  }, []);

  const playerMap = useMemo(() => {
    const map: Record<string, PlayerProfile> = {};
    for (const p of room.players) map[p.id] = p;
    return map;
  }, [room.players]);

  const colorByPid = useMemo(() => {
    const map: Record<string, string> = {};
    (pub?.seatIds ?? []).forEach((pid, idx) => {
      map[pid] = TEAM_COLORS[idx % TEAM_COLORS.length];
    });
    return map;
  }, [pub?.seatIds]);

  const seatLayout = useMemo(() => {
    const seatIds = pub?.seatIds ?? [];
    const selfIdLocal = room.selfId;
    const selfSeatedLocal = Boolean(selfIdLocal && seatIds.includes(selfIdLocal));
    const oppIds = (() => {
      if (!selfSeatedLocal || isTv || !selfIdLocal) return seatIds;
      const idx = seatIds.indexOf(selfIdLocal);
      const ordered: string[] = [];
      for (let step = 1; step < seatIds.length; step++) {
        ordered.push(seatIds[(idx + step) % seatIds.length]);
      }
      return ordered;
    })();

    let leftId: string | null = null;
    let rightId: string | null = null;
    let topIds: string[] = [];
    let bottomIds: string[] = [];

    if (isTv) {
      const n = oppIds.length;
      if (n === 1) {
        topIds = [oppIds[0]];
      } else if (n === 2) {
        leftId = oppIds[0];
        rightId = oppIds[1];
      } else if (n === 3) {
        topIds = [oppIds[0]];
        rightId = oppIds[1];
        leftId = oppIds[2];
      } else if (n === 4) {
        topIds = [oppIds[0]];
        rightId = oppIds[1];
        bottomIds = [oppIds[2]];
        leftId = oppIds[3];
      } else if (n === 5) {
        topIds = [oppIds[0], oppIds[1]];
        rightId = oppIds[2];
        bottomIds = [oppIds[3]];
        leftId = oppIds[4];
      } else if (n >= 6) {
        const topCount = Math.ceil((n - 2) / 2);
        topIds = oppIds.slice(0, topCount);
        rightId = oppIds[topCount];
        bottomIds = oppIds.slice(topCount + 1, n - 1);
        leftId = oppIds[n - 1];
      }
    } else if (oppIds.length === 1) {
      topIds = [oppIds[0]];
    } else if (oppIds.length === 2) {
      leftId = oppIds[0];
      rightId = oppIds[1];
    } else if (oppIds.length >= 3) {
      leftId = oppIds[0];
      rightId = oppIds[oppIds.length - 1];
      topIds = oppIds.slice(1, oppIds.length - 1);
    }

    const anchors: Record<string, { x: number; y: number }> = {};
    topIds.forEach((pid, idx) => {
      const x = topIds.length === 1 ? 50 : 28 + (idx / (topIds.length - 1)) * 44;
      anchors[pid] = { x, y: 15 };
    });
    if (leftId) anchors[leftId] = { x: 14, y: 54 };
    if (rightId) anchors[rightId] = { x: 86, y: 54 };
    bottomIds.forEach((pid, idx) => {
      const x = bottomIds.length === 1 ? 50 : 32 + (idx / (bottomIds.length - 1)) * 36;
      anchors[pid] = { x, y: 86 };
    });
    if (!isTv && selfIdLocal && selfSeatedLocal) {
      anchors[selfIdLocal] = { x: 50, y: 94 };
    }

    return { leftId, rightId, topIds, bottomIds, anchors };
  }, [pub?.seatIds, room.selfId, isTv]);

  // Reactive Flying Chip & Casino SFX Synchronizer
  useEffect(() => {
    if (!pub || pub.subPhase === 'DRAW_ORDER') {
      prevFxRef.current = null;
      return;
    }

    const stakesNow: Record<string, number> = { ...(pub.roundStakes ?? pub.bets ?? {}) };
    const openTotal = Object.values(pub.openCards ?? {}).reduce(
      (acc, arr) => acc + (arr?.length ?? 0),
      0
    );
    const foldedCount = pub.foldedIds.length;
    const myTurnNow = Boolean(
      !isTv &&
        canAct &&
        room.selfId &&
        pub.activePlayerId === room.selfId &&
        (pub.subPhase === 'BET_1' || pub.subPhase === 'BET_2' || pub.subPhase === 'HIT_STAY')
    );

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

    const potAnchor = { x: 54, y: 66 };
    const spawned: FlyingChip[] = [];
    const batchStamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    // 1. Dice roll finished -> cards dealt + ante chips settle into pot
    if (prev.subPhase === 'ROLL_DICE' && pub.subPhase === 'REVEAL_ONE') {
      [0, 110, 220].forEach((ms) => {
        window.setTimeout(() => soundEngine.play('card_deal'), ms);
      });
      pub.seatIds.forEach((pid, idx) => {
        if (pub.eliminatedOrder.includes(pid)) return;
        const from = seatLayout.anchors[pid] ?? { x: 50, y: 50 };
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
      // 2. Bet / Call / Raise chips flying from contributing seats into POT
      let totalChipsSpawned = 0;
      for (const pid of pub.seatIds) {
        const delta = (stakesNow[pid] ?? 0) - (prev.stakes[pid] ?? 0);
        if (delta > 0) {
          const from = seatLayout.anchors[pid] ?? { x: 50, y: 50 };
          const chipCount = Math.min(5, delta);
          for (let i = 0; i < chipCount; i++) {
            spawned.push({
              id: `${batchStamp}-bet-${pid}-${i}`,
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

    // 3. Showdown payout chips flying from POT to winners + win/bust SFX
    if (prev.subPhase !== 'SHOWDOWN' && pub.subPhase === 'SHOWDOWN' && pub.showdown) {
      const winners = pub.showdown.filter((e) => e.wonChips > 0);
      winners.forEach((w, wIdx) => {
        const dest = seatLayout.anchors[w.playerId] ?? { x: 50, y: 50 };
        const count = Math.min(5, Math.max(2, Math.ceil(w.wonChips / 3)));
        for (let i = 0; i < count; i++) {
          spawned.push({
            id: `${batchStamp}-win-${wIdx}-${i}`,
            fromX: potAnchor.x,
            fromY: potAnchor.y,
            toX: dest.x,
            toY: dest.y,
            delayMs: 260 + i * 70,
          });
        }
      });

      const selfEntry = room.selfId
        ? pub.showdown.find((e) => e.playerId === room.selfId)
        : null;
      if (selfEntry && selfEntry.wonChips > 0) {
        window.setTimeout(() => soundEngine.play('chip_win'), 220);
      } else if (selfEntry?.busted) {
        window.setTimeout(() => soundEngine.play('bust'), 180);
      } else if (winners.length > 0) {
        window.setTimeout(() => soundEngine.play('chip_win'), 260);
      }
    }

    // 4. Card reveal / HIT deal SFX
    if (pub.round === prev.round && openTotal > prev.openTotal && pub.subPhase !== 'SHOWDOWN') {
      soundEngine.play('card_deal');
    }

    // 5. Fold SFX
    if (pub.round === prev.round && foldedCount > prev.foldedCount) {
      soundEngine.play('fold');
    }

    // 6. Subtle turn alert chime when it becomes self's turn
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
    pub,
    isTv,
    canAct,
    room.selfId,
    seatLayout.anchors,
  ]);

  if (!pub) return null;

  if (pub.subPhase === 'DRAW_ORDER' && pub.drawPouch) {
    return (
      <NumberBallDrawStage
        title="決定先手"
        revealHeadline="1 號為先手"
        accentTheme="violet"
        seatIds={pub.seatIds}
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
  const selfSeated = Boolean(selfId && pub.seatIds.includes(selfId));
  const isEliminated = Boolean(selfId && pub.eliminatedOrder.includes(selfId));
  const isSelfFolded = Boolean(selfId && pub.foldedIds.includes(selfId));
  const isSelfStayed = Boolean(selfId && pub.stayedIds.includes(selfId));
  const isMyTurn = Boolean(!isTv && canAct && selfId && pub.activePlayerId === selfId);

  const {
    leftId: leftSeatId,
    rightId: rightSeatId,
    topIds: topSeatIds,
    bottomIds: bottomSeatIds,
  } = seatLayout;

  // Countdown bar
  const isRollingDice = pub.subPhase === 'ROLL_DICE';
  const fallbackDuration = isRollingDice
    ? 4200
    : pub.subPhase === 'SHOWDOWN'
    ? 5500
    : 20000;
  const phaseDuration = Math.max(
    1000,
    pub.phaseStartedAt ? pub.phaseEndsAt - pub.phaseStartedAt : fallbackDuration
  );
  const remainMs = Math.max(0, pub.phaseEndsAt - nowTs);
  const timerPct = Math.max(0, Math.min(100, (remainMs / phaseDuration) * 100));

  // Breadcrumb strings matching devilsplan.jaehan.blog
  const phaseLabel = isRollingDice
    ? '極限數字'
    : pub.subPhase === 'REVEAL_ONE'
    ? '選擇公開牌'
    : pub.subPhase === 'BET_1'
    ? '第一次下注'
    : pub.subPhase === 'HIT_STAY'
    ? 'HIT · STAY'
    : pub.subPhase === 'BET_2'
    ? '第二次下注'
    : '攤牌';

  const activeName = pub.activePlayerId
    ? playerMap[pub.activePlayerId]?.name ?? '玩家'
    : '';

  const turnBreadcrumb = (() => {
    if (isRollingDice) {
      return '正在擲出八面骰';
    }
    if (pub.subPhase === 'REVEAL_ONE') {
      if (isTv || !selfSeated || isEliminated) {
        return `等待選擇公開牌（${pub.revealedPickIds.length} / ${pub.seatIds.length - pub.eliminatedOrder.length}）`;
      }
      return priv.hasPickedReveal ? '等待其他玩家公開牌' : '請選擇一張要公開的牌';
    }
    if (pub.subPhase === 'SHOWDOWN') {
      return '結果結算';
    }
    if (isMyTurn) return '輪到我';
    return activeName ? `輪到 ${activeName}` : '';
  })();

  // Betting state (scoped to turn so slider resets cleanly on each bet decision)
  const betTurnKey = `${pub.round}:${pub.subPhase}:${pub.currentBet}:${pub.activePlayerId ?? ''}`;
  const toCall = priv.toCall ?? 0;
  const maxRaise = priv.maxRaise ?? 0;
  const canCheck = Boolean(priv.canCheck);
  const myChips = selfId ? pub.chips[selfId] ?? 0 : 0;
  const myStake = selfId
    ? pub.roundStakes?.[selfId] ?? pub.bets[selfId] ?? 0
    : 0;
  const isAllInCall = !canCheck && toCall >= myChips && myChips > 0;
  const betCap = priv.betCap ?? pub.maxBetCap;

  const rawRaiseBy = raiseState.key === betTurnKey ? raiseState.val : 1;
  const raiseBy = maxRaise > 0 ? Math.max(1, Math.min(maxRaise, rawRaiseBy)) : 1;
  const totalRaisePay = Math.min(myChips, toCall + raiseBy);

  const setRaiseClamped = (next: number) => {
    const clamped = maxRaise > 0 ? Math.max(1, Math.min(maxRaise, next)) : 1;
    setRaiseState({ key: betTurnKey, val: clamped });
  };

  // Showdown highlights
  const showdownMap = new Map<string, HitStayShowdownEntry>();
  if (pub.showdown) {
    for (const entry of pub.showdown) {
      showdownMap.set(entry.playerId, entry);
    }
  }
  const showdownWinners = (pub.showdown ?? []).filter((e) => e.wonChips > 0);
  const showdownBusted = (pub.showdown ?? []).filter((e) => e.busted);

  const renderOpponentTile = (pid: string) => {
    const pl = playerMap[pid];
    const elimIdx = pub.eliminatedOrder.indexOf(pid);
    const isElim = elimIdx !== -1;
    const elimRank = isElim ? pub.seatIds.length - elimIdx : null;
    const isFolded = pub.foldedIds.includes(pid);
    const isStayed = pub.stayedIds.includes(pid);
    const isFirst = pub.firstPlayerId === pid;
    const isActive = pub.activePlayerId === pid && pub.subPhase !== 'SHOWDOWN';
    const sdEntry = showdownMap.get(pid);
    const open = pub.openCards[pid] ?? [];
    const hiddenCount = pub.hiddenCounts[pid] ?? 0;
    const chips = pub.chips[pid] ?? 0;
    const stake = pub.roundStakes?.[pid] ?? pub.bets[pid] ?? 0;
    const lastAct = pub.lastPlayerAction?.[pid];
    const waitingReveal =
      pub.subPhase === 'REVEAL_ONE' &&
      !isElim &&
      !pub.revealedPickIds.includes(pid);

    const statusPill = isElim
      ? '淘汰'
      : isFolded
      ? '棄牌'
      : isStayed && pub.subPhase !== 'SHOWDOWN'
      ? 'STAY'
      : null;

    return (
      <div key={pid} className="hs-seat-wrap">
        <div
          className="hs-tile"
          data-active={isActive ? 'true' : 'false'}
          data-dim={isElim || isFolded ? 'true' : 'false'}
          data-winner={sdEntry && sdEntry.wonChips > 0 ? 'true' : 'false'}
        >
          <span className="hs-tile-name-row">
            <span
              className="hs-dot"
              style={{
                background: isElim ? '#666575' : colorByPid[pid] ?? '#a5a3b3',
              }}
              aria-hidden="true"
            />
            <span className="hs-tile-name">{pl?.name ?? '玩家'}</span>
          </span>

          <span className="hs-tile-cards">
            {isElim ? (
              <span className="hs-tile-cards-empty" />
            ) : pub.subPhase === 'SHOWDOWN' && sdEntry ? (
              sdEntry.allCards.map((v, i) => (
                <HsCard key={`sd-${i}`} value={v} size="sm" />
              ))
            ) : (
              <>
                {Array.from({ length: hiddenCount }, (_, i) => (
                  <HsCard key={`h-${i}`} back size="sm" />
                ))}
                {open.map((v, i) => (
                  <HsCard key={`o-${i}`} value={v} size="sm" />
                ))}
              </>
            )}
          </span>

          <span
            role="img"
            aria-label={`剩餘籌碼 ${chips}，已下籌碼 ${stake}`}
            className="hs-chip-stat"
          >
            <PurpleChipSvg size="sm" />
            <span className="hs-chip-num font-display tabular">{chips}</span>
            <span className="hs-stake-badge tabular">{stake}</span>
          </span>

          {pub.subPhase === 'SHOWDOWN' && sdEntry && (
            <span
              className="hs-sd-line tabular"
              data-bust={sdEntry.busted ? 'true' : 'false'}
            >
              {sdEntry.busted
                ? `${sdEntry.sum} 超過`
                : `${sdEntry.sum} · ${sdEntry.allCards.length} 張`}
            </span>
          )}

          {!isElim && !isFolded && pub.subPhase !== 'SHOWDOWN' && (
            <>
              {isActive ? (
                <span className="hs-tile-bottom-pill">
                  {pub.subPhase === 'HIT_STAY' ? '選擇中' : '下注中'}
                </span>
              ) : waitingReveal ? (
                <span className="hs-tile-bottom-pill">選擇中</span>
              ) : lastAct ? (
                <span className="hs-tile-action-tag">{lastAct}</span>
              ) : null}
            </>
          )}
        </div>

        {isFirst && !isElim && (
          <span className="hs-first-badge font-display" title="先手" aria-label="先手">
            先
          </span>
        )}

        {statusPill && (
          <span
            className="hs-status-pill"
            data-shift={isFirst && !isElim ? 'true' : 'false'}
          >
            {statusPill}
          </span>
        )}

        {isElim && elimRank !== null && (
          <span className="hs-elim-overlay font-display">第 {elimRank} 名</span>
        )}
      </div>
    );
  };

  const potChipsCount = Math.min(24, Math.max(0, pub.pot));
  const myHidden = priv.hiddenCards ?? [];
  const myOpen = priv.openCards ?? [];
  const mySdEntry = selfId ? showdownMap.get(selfId) : undefined;
  const canPickReveal =
    !isTv &&
    canAct &&
    !isEliminated &&
    pub.subPhase === 'REVEAL_ONE' &&
    !priv.hasPickedReveal;

  const hideFeltForController = Boolean(controllerOnly && !isTv && pub.subPhase !== 'SHOWDOWN');
  const isPrivacyShielded = Boolean(
    controllerOnly &&
      !isTv &&
      !canPickReveal &&
      pub.subPhase !== 'SHOWDOWN' &&
      !(peekState.round === pub.round && peekState.open)
  );

  return (
    <div
      className="hs-stage"
      data-tv={isTv ? 'true' : undefined}
      data-controller={controllerOnly ? 'true' : undefined}
    >
      {/* Top Single-Line Breadcrumb */}
      <div className="hs-breadcrumb">
        <strong className="hs-bc-round tabular">第 {pub.round} 輪</strong>
        <span> · {phaseLabel}</span>
        {turnBreadcrumb && <span> · {turnBreadcrumb}</span>}
      </div>

      {/* Handheld Controller Compact Table HUD (replaces felt table when TV projector displays it) */}
      {hideFeltForController ? (
        isRollingDice ? (
          <div className="hs-ctrl-dice-card">
            <HitStayDiceCanvas
              round={pub.round}
              limitNumber={pub.limitNumber}
              phaseStartedAt={pub.phaseStartedAt}
              phaseEndsAt={pub.phaseEndsAt}
              compact
            />
          </div>
        ) : (
          <div className="hs-ctrl-hud">
            <div
              key={`ctrl-limit-r${pub.round}`}
              className="hs-ctrl-limit hs-limit-zoom"
              aria-label={`極限數字 ${pub.limitNumber}`}
            >
              <div className="hs-limit-tri hs-limit-tri-sm" aria-hidden="true">
                <svg viewBox="0 0 54 47" className="hs-limit-svg">
                  <polygon
                    points="27,2 52,45 2,45"
                    fill="#0b0b10"
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                </svg>
                <b className="hs-limit-num hs-limit-num-sm font-display tabular">
                  {pub.limitNumber}
                </b>
              </div>
              <span className="hs-ctrl-limit-txt">極限</span>
            </div>

            <div className="hs-pot-readout" aria-label={`底池 ${pub.pot}`}>
              <span className="hs-pot-label font-display">POT</span>
              <span className="hs-stake-badge hs-pot-badge tabular">{pub.pot}</span>
            </div>

            <span className="hs-ctrl-deck font-mono tabular">
              牌庫 {pub.deckRemaining} 張
            </span>
          </div>
        )
      ) : (
      /* Royal Violet Felt Casino Table */
      <div className="hs-felt">
        {flyingChips.length > 0 && (
          <div className="hs-flying-layer" aria-hidden="true">
            {flyingChips.map((chip) => (
              <span
                key={chip.id}
                className="hs-flying-chip"
                style={
                  {
                    '--hs-from-x': `${chip.fromX}%`,
                    '--hs-from-y': `${chip.fromY}%`,
                    '--hs-to-x': `${chip.toX}%`,
                    '--hs-to-y': `${chip.toY}%`,
                    animationDelay: `${chip.delayMs}ms`,
                  } as React.CSSProperties
                }
              >
                <PurpleChipSvg size="lg" />
              </span>
            ))}
          </div>
        )}
        {isRollingDice && (
          <div className="hs-dice-overlay">
            <HitStayDiceCanvas
              round={pub.round}
              limitNumber={pub.limitNumber}
              phaseStartedAt={pub.phaseStartedAt}
              phaseEndsAt={pub.phaseEndsAt}
            />
          </div>
        )}
        <div className="hs-felt-grid">
          {/* Top Opponent Row */}
          <div className="hs-seat-top">
            {topSeatIds.map((pid) => renderOpponentTile(pid))}
          </div>

          {/* Left Opponent */}
          <div className="hs-seat-left">
            {leftSeatId ? renderOpponentTile(leftSeatId) : null}
          </div>

          {/* Center Area: Limit Triangle + Deck + Scattered Pot Chips */}
          <div className="hs-center">
            {!isRollingDice && (
              <div
                key={`limit-r${pub.round}`}
                className="hs-limit hs-limit-zoom"
                aria-label={`極限數字 ${pub.limitNumber}`}
              >
                <div className="hs-limit-tri" aria-hidden="true">
                  <svg viewBox="0 0 54 47" className="hs-limit-svg">
                    <polygon
                      points="27,2 52,45 2,45"
                      fill="#0b0b10"
                      stroke="#8f8d9e"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <b className="hs-limit-num font-display tabular">{pub.limitNumber}</b>
                </div>
                <span className="hs-limit-caption" aria-hidden="true">
                  極限數字
                </span>
              </div>
            )}

            <div className="hs-table-mid">
              <span
                id="table-deck"
                className="hs-deck-wrap"
                title={`牌庫剩餘 ${pub.deckRemaining} 張`}
                aria-label={`牌庫剩餘 ${pub.deckRemaining} 張`}
              >
                <HsCard back size="md" />
              </span>

              <div className="hs-pot-col">
                <div id="table-pot" className="hs-pot-pile" aria-hidden="true">
                  {Array.from({ length: potChipsCount }, (_, idx) => {
                    const pos = potChipCoords(idx);
                    return (
                      <span
                        key={idx}
                        className="hs-pile-chip"
                        style={{ left: `${pos.left}%`, top: `${pos.top}%` }}
                      >
                        <PurpleChipSvg size="lg" />
                      </span>
                    );
                  })}
                </div>
                <div className="hs-pot-readout" aria-label={`底池 ${pub.pot}`}>
                  <span className="hs-pot-label font-display">POT</span>
                  <span
                    key={`pot-${pub.pot}`}
                    className="hs-stake-badge hs-pot-badge hs-pot-bump tabular"
                  >
                    {pub.pot}
                  </span>
                </div>
              </div>
            </div>

            {/* Showdown Center Pills (Busted & Winner) */}
            {pub.subPhase === 'SHOWDOWN' && pub.showdown && (
              <div className="hs-sd-pills">
                {showdownBusted.map((b) => (
                  <span key={`bust-${b.playerId}`} className="hs-sd-pill hs-sd-pill-bust">
                    {playerMap[b.playerId]?.name ?? '玩家'} 超過 · {b.sum}
                  </span>
                ))}
                {showdownWinners.length > 0 && (
                  <span className="hs-sd-pill hs-sd-pill-win">
                    {showdownWinners.every((w) => w.busted)
                      ? `全員超過 · 平分底池 ${pub.pot}`
                      : `最高點數 ${showdownWinners[0].sum} · ${showdownWinners
                          .map((w) => playerMap[w.playerId]?.name ?? '玩家')
                          .join('、')}`}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Right Opponent */}
          <div className="hs-seat-right">
            {rightSeatId ? renderOpponentTile(rightSeatId) : null}
          </div>

          {/* Bottom Symmetric Seats on TV Broadcast */}
          {bottomSeatIds.length > 0 && (
            <div className="hs-seat-bottom">
              {bottomSeatIds.map((pid) => renderOpponentTile(pid))}
            </div>
          )}
        </div>
      </div>
      )}

      {/* Turn Countdown Bar */}
      <div className="hs-timer-wrap" role="timer" aria-label="剩餘時間">
        <div className="hs-timer-track">
          <div className="hs-timer-fill" style={{ width: `${timerPct}%` }} />
        </div>
      </div>

      {/* Bottom Player Hand & Action Panel */}
      {!isTv && selfSeated && (
        <div className="hs-panel">
          <div className="hs-panel-header">
            <span className="hs-panel-title">
              <span>我的牌</span>
              {pub.firstPlayerId === selfId && !isEliminated && (
                <span className="hs-first-inline font-display" title="先手">
                  先
                </span>
              )}
              {isEliminated && <span className="hs-self-pill">淘汰</span>}
              {!isEliminated && isSelfFolded && (
                <span className="hs-self-pill">棄牌</span>
              )}
              {!isEliminated && !isSelfFolded && isSelfStayed && pub.subPhase !== 'SHOWDOWN' && (
                <span className="hs-self-pill">STAY</span>
              )}
              {controllerOnly && !isEliminated && !canPickReveal && pub.subPhase !== 'SHOWDOWN' && myHidden.length > 0 && (
                <button
                  type="button"
                  className="hs-peek-toggle"
                  onClick={() => {
                    soundEngine.play('flip');
                    setPeekState({
                      round: pub.round,
                      open: isPrivacyShielded,
                    });
                  }}
                >
                  {isPrivacyShielded ? '點此偷看暗牌' : '遮蔽暗牌'}
                </button>
              )}
              {pub.subPhase === 'SHOWDOWN' && mySdEntry && (
                <span
                  className="hs-self-sd tabular"
                  data-bust={mySdEntry.busted ? 'true' : 'false'}
                >
                  {mySdEntry.busted
                    ? `${mySdEntry.sum} 超過`
                    : `${mySdEntry.sum} · ${mySdEntry.allCards.length} 張${
                        mySdEntry.wonChips > 0 ? ` (+${mySdEntry.wonChips})` : ''
                      }`}
                </span>
              )}
            </span>

            <span
              role="img"
              aria-label={`剩餘籌碼 ${myChips}，已下籌碼 ${myStake}`}
              className="hs-chip-stat"
            >
              <PurpleChipSvg size="sm" />
              <span className="hs-chip-num font-display tabular">{myChips}</span>
              <span className="hs-stake-badge tabular">{myStake}</span>
            </span>
          </div>

          {/* Black Card Tray */}
          <div className="hs-hand-tray">
            {isEliminated ? (
              <span className="hs-tray-muted">
                籌碼歸零，已確定淘汰（第{' '}
                {pub.seatIds.length - pub.eliminatedOrder.indexOf(selfId ?? '')} 名）
              </span>
            ) : isRollingDice ? (
              <>
                <HsCard back size="xl" />
                <HsCard back size="xl" />
                <HsCard back size="xl" />
              </>
            ) : (
              <>
                {myHidden.map((val, idx) =>
                  isPrivacyShielded ? (
                    <HsCard
                      key={`my-h-shield-${idx}`}
                      back
                      size="xl"
                      clickable
                      onClick={() => {
                        soundEngine.play('flip');
                        setPeekState({ round: pub.round, open: true });
                      }}
                    />
                  ) : (
                    <HsCard
                      key={`my-h-${idx}-${val}`}
                      value={val}
                      hiddenOwn={pub.subPhase !== 'SHOWDOWN'}
                      size="xl"
                      clickable={canPickReveal || Boolean(controllerOnly && pub.subPhase !== 'SHOWDOWN')}
                      onClick={
                        canPickReveal
                          ? () => {
                              soundEngine.play('flip');
                              onAction({ type: 'REVEAL_CARD', cardIndex: idx });
                            }
                          : controllerOnly && pub.subPhase !== 'SHOWDOWN'
                          ? () => {
                              soundEngine.play('flip');
                              setPeekState({ round: pub.round, open: false });
                            }
                          : undefined
                      }
                    />
                  )
                )}
                {myOpen.map((val, idx) => (
                  <HsCard key={`my-o-${idx}-${val}`} value={val} size="xl" />
                ))}
              </>
            )}
          </div>

          {/* Contextual Controls */}
          {pub.subPhase === 'REVEAL_ONE' && !isEliminated && (
            <div className="hs-helper-line">
              {priv.hasPickedReveal
                ? '已公開起手牌，等待其他玩家。'
                : '請選擇一張要公開的牌'}
            </div>
          )}

          {(pub.subPhase === 'BET_1' || pub.subPhase === 'BET_2') && isMyTurn && (
            <div className="hs-bet-area">
              {maxRaise > 0 && (
                <div className="hs-raise-box">
                  <div className="hs-raise-top">
                    <div className="hs-raise-info tabular">
                      <span className="hs-raise-title">
                        {canCheck ? '下注目標' : '加注目標'}
                      </span>
                      <div className="hs-raise-val-row">
                        <strong className="hs-raise-target font-display">
                          {pub.currentBet + raiseBy}
                        </strong>
                        <span className="hs-raise-pay">本次下注 +{totalRaisePay}</span>
                      </div>
                    </div>

                    <div className="hs-raise-stack">
                      <RaiseChipStackSvg count={totalRaisePay} />
                    </div>

                    <div className="hs-raise-slider-col">
                      <div className="hs-raise-cap tabular">
                        <span>{pub.currentBet + raiseBy}</span>
                        <span>上限 {betCap}</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={maxRaise}
                        value={raiseBy}
                        aria-label="加注籌碼數"
                        className="hs-slider"
                        onChange={(e) => setRaiseClamped(Number(e.target.value))}
                      />
                    </div>
                  </div>
                  <div className="hs-step-grid">
                    {[
                      { delta: -1, label: '−1' },
                      { delta: 1, label: '+1' },
                      { delta: 3, label: '+3' },
                      { delta: 6, label: '+6' },
                    ].map((btn) => (
                      <button
                        key={btn.label}
                        type="button"
                        className="hs-step-btn tabular"
                        onClick={() => {
                          soundEngine.play('chip');
                          setRaiseClamped(raiseBy + btn.delta);
                        }}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="hs-bet-actions">
                <button
                  type="button"
                  className="hs-act-btn hs-act-fold"
                  onClick={() => {
                    soundEngine.play('fold');
                    onAction({ type: 'BET', move: 'fold' });
                  }}
                >
                  棄牌
                </button>

                <button
                  type="button"
                  className={`hs-act-btn ${isAllInCall ? 'hs-act-allin' : 'hs-act-call'}`}
                  onClick={() => {
                    soundEngine.play(canCheck ? 'click' : 'chip');
                    onAction({ type: 'BET', move: canCheck ? 'check' : 'call' });
                  }}
                >
                  {canCheck
                    ? '過牌'
                    : isAllInCall
                    ? `全下 +${myChips}`
                    : `跟注 +${toCall}`}
                </button>

                <button
                  type="button"
                  className="hs-act-btn hs-act-raise"
                  disabled={maxRaise <= 0}
                  onClick={() => {
                    soundEngine.play('chip');
                    onAction({ type: 'BET', move: 'raise', raiseBy });
                  }}
                >
                  {maxRaise > 0
                    ? `${canCheck ? '下注' : '加注'} +${totalRaisePay}`
                    : canCheck
                    ? '下注'
                    : '加注'}
                </button>
              </div>
            </div>
          )}

          {pub.subPhase === 'HIT_STAY' && isMyTurn && (
            <div className="hs-hitstay-grid">
              <button
                type="button"
                className="hs-big-btn"
                disabled={pub.deckRemaining <= 0}
                onClick={() => {
                  soundEngine.play('card_deal');
                  onAction({ type: 'HIT_OR_STAY', choice: 'hit' });
                }}
              >
                <span className="hs-big-title font-display">HIT</span>
                <span className="hs-big-sub">再拿一張牌</span>
              </button>
              <button
                type="button"
                className="hs-big-btn"
                onClick={() => {
                  soundEngine.play('click');
                  onAction({ type: 'HIT_OR_STAY', choice: 'stay' });
                }}
              >
                <span className="hs-big-title font-display">STAY</span>
                <span className="hs-big-sub">不再拿牌</span>
              </button>
            </div>
          )}

          {(pub.subPhase === 'BET_1' ||
            pub.subPhase === 'BET_2' ||
            pub.subPhase === 'HIT_STAY') &&
            !isMyTurn &&
            !isEliminated && (
              <div className="hs-helper-line">
                {activeName ? `等待 ${activeName} 行動…` : '等待回合推進…'}
              </div>
            )}
        </div>
      )}
    </div>
  );
};
