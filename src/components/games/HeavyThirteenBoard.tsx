import React, { useEffect, useMemo, useState } from 'react';
import { Crown } from 'lucide-react';
import type { PlayerProfile } from '../../../shared/types.ts';
import { soundEngine } from '../../audio/soundEngine.ts';
import { useColorblind } from '../../utils/colorVision.ts';
import type { GameViewProps } from './BrainMassGames.tsx';
import { CoinTossStage, type PublicCoinTossView } from './CoinTossStage.tsx';

type BaseColor = 'RED' | 'GREEN' | 'BLUE';
type ChipColor = BaseColor | 'RAINBOW';

interface Heavy13PedestalBlock {
  value: number;
  ownerId: string;
  placedAtRound: number;
}

interface Heavy13RoundCard {
  playerId: string;
  order: number;
  rock: number;
  chip: ChipColor;
  status: 'WAITING' | 'SKIPPED' | 'PLACED';
  placedBase?: BaseColor;
  bustedCount?: number;
}

interface Heavy13LastEvent {
  seq: number;
  kind: 'PLACE' | 'BUST' | 'SKIP';
  playerId: string;
  rock?: number;
  base?: BaseColor;
  penaltyCount?: number;
}

interface Heavy13PublicView {
  round: number;
  maxRounds: number;
  subPhase: 'COIN_TOSS' | 'SUBMIT' | 'PLACE' | 'REVEAL';
  phaseStartedAt?: number;
  phaseEndsAt: number;
  startPlayerIndex: number;
  coinToss?: PublicCoinTossView | null;
  pedestals: Record<BaseColor, number[]>;
  pedestalBlocks?: Record<BaseColor, Heavy13PedestalBlock[]>;
  submittedIds: string[];
  roundCards?: Heavy13RoundCard[];
  activePlacer: {
    playerId: string;
    rock: number;
    chip: ChipColor;
    skippedOnce: boolean;
  } | null;
  inLifoPhase?: boolean;
  penalties: Record<string, number>;
  lastPenalizedSeq?: Record<string, number>;
  lastEvent?: Heavy13LastEvent | null;
  actionLog: string[];
}

interface Heavy13PrivateView {
  rocks?: number[];
  chips?: ChipColor[];
  mySubmission?: { rock: number; chip: ChipColor } | null;
}

const TEAM_COLORS = [
  '#ef4444',
  '#f97316',
  '#facc15',
  '#22c55e',
  '#3b82f6',
  '#a855f7',
  '#ec4899',
  '#14b8a6',
];

const FIXED_ROCK_SLOTS = [0, 1, 2, 3, 4, 5, 6] as const;

const FIXED_CHIP_SLOTS: ReadonlyArray<{
  slotIndex: number;
  color: ChipColor;
  ordinal: number;
  label: string;
}> = [
  { slotIndex: 0, color: 'RED', ordinal: 1, label: '紅色籌碼 1' },
  { slotIndex: 1, color: 'RED', ordinal: 2, label: '紅色籌碼 2' },
  { slotIndex: 2, color: 'GREEN', ordinal: 1, label: '綠色籌碼 1' },
  { slotIndex: 3, color: 'GREEN', ordinal: 2, label: '綠色籌碼 2' },
  { slotIndex: 4, color: 'BLUE', ordinal: 1, label: '藍色籌碼 1' },
  { slotIndex: 5, color: 'BLUE', ordinal: 2, label: '藍色籌碼 2' },
  { slotIndex: 6, color: 'RAINBOW', ordinal: 1, label: '彩虹籌碼' },
];

const PEDESTALS: ReadonlyArray<{
  key: BaseColor;
  label: string;
  shortLabel: string;
  glyph: string;
  cssVar: string;
}> = [
  { key: 'RED', label: '紅色底座', shortLabel: '紅', glyph: '▲', cssVar: 'var(--h13-red)' },
  { key: 'GREEN', label: '綠色底座', shortLabel: '綠', glyph: '◆', cssVar: 'var(--h13-green)' },
  { key: 'BLUE', label: '藍色底座', shortLabel: '藍', glyph: '●', cssVar: 'var(--h13-blue)' },
];

const CHIP_CB_GLYPH: Record<ChipColor, string> = {
  RED: '▲',
  GREEN: '◆',
  BLUE: '●',
  RAINBOW: '★',
};

const FaceDownMiniCardSvg: React.FC = () => (
  <svg viewBox="0 0 24 34" className="h13-mini-card-back-svg" aria-hidden="true">
    <rect
      x="1"
      y="1"
      width="22"
      height="32"
      rx="4"
      fill="#141c3a"
      stroke="#9aa3b8"
      strokeWidth="1.2"
    />
    <rect
      x="3.5"
      y="3.5"
      width="17"
      height="27"
      rx="2.5"
      fill="none"
      stroke="rgba(154,163,184,0.45)"
      strokeWidth="0.8"
    />
    <polygon
      points="12,8 17.5,17 12,26 6.5,17"
      fill="none"
      stroke="#9aa3b8"
      strokeWidth="1"
    />
    <polygon
      points="12,12 15,17 12,22 9,17"
      fill="rgba(154,163,184,0.22)"
      stroke="#9aa3b8"
      strokeWidth="0.7"
    />
  </svg>
);

const AtlasPedestalSvg: React.FC<{ colorVar: string }> = ({ colorVar }) => (
  <svg viewBox="0 0 120 132" className="h13-atlas-svg" aria-hidden="true">
    {/* Floor shadow */}
    <ellipse cx="60" cy="127" rx="38" ry="3.5" fill="#0b0b10" />
    {/* Back kneeling leg (deep graphite shadow) */}
    <path
      d="M54 92 L45 118"
      fill="none"
      strokeWidth="12"
      strokeLinecap="round"
      strokeLinejoin="round"
      stroke="var(--h13-graphite-deep)"
    />
    <path
      d="M45 119 L24 122"
      fill="none"
      strokeWidth="9"
      strokeLinecap="round"
      strokeLinejoin="round"
      stroke="var(--h13-graphite-deep)"
    />
    {/* Front bent leg */}
    <path
      d="M66 92 L84 98"
      fill="none"
      strokeWidth="12"
      strokeLinecap="round"
      strokeLinejoin="round"
      stroke="var(--h13-graphite)"
    />
    <path
      d="M85 99 L82 122"
      fill="none"
      strokeWidth="10"
      strokeLinecap="round"
      strokeLinejoin="round"
      stroke="var(--h13-graphite)"
    />
    <path
      d="M80 124 L92 124"
      fill="none"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
      stroke="var(--h13-graphite)"
    />
    {/* Pelvis / shorts (deep graphite) */}
    <path
      d="M49 86 L71 86 C74 93 75 99 73 104 C65 107 55 107 47 104 C45 99 46 93 49 86 Z"
      fill="var(--h13-graphite-deep)"
    />
    {/* Torso */}
    <path
      d="M43 62 C48 58 72 58 77 62 C78 70 74 80 71 88 L49 88 C46 80 42 70 43 62 Z"
      fill="var(--h13-graphite)"
    />
    {/* Raised arms */}
    <path
      d="M45 64 L27 54 L30 36"
      fill="none"
      strokeWidth="9"
      strokeLinecap="round"
      strokeLinejoin="round"
      stroke="var(--h13-graphite)"
    />
    <path
      d="M75 64 L93 54 L90 36"
      fill="none"
      strokeWidth="9"
      strokeLinecap="round"
      strokeLinejoin="round"
      stroke="var(--h13-graphite)"
    />
    {/* Palms gripping underside of platter */}
    <rect x="22" y="28" width="16" height="6" rx="2.5" fill="var(--h13-graphite)" />
    <rect x="82" y="28" width="16" height="6" rx="2.5" fill="var(--h13-graphite)" />
    {/* Neck (deep graphite) */}
    <path
      d="M60 60 L60 56"
      fill="none"
      strokeWidth="7"
      strokeLinecap="round"
      strokeLinejoin="round"
      stroke="var(--h13-graphite-deep)"
    />
    {/* Head */}
    <ellipse cx="60" cy="49" rx="7" ry="8" fill="var(--h13-graphite)" />
    {/* 3D Cylindrical Platter Side + Shaded Overlay */}
    <path d="M5 15 V27 A55 11 0 0 0 115 27 V15 Z" fill={colorVar} />
    <path
      d="M5 15 V27 A55 11 0 0 0 115 27 V15 Z"
      fill="#0b0b10"
      fillOpacity="0.45"
    />
    {/* 3D Platter Top Ellipse + Graphite Rim */}
    <ellipse cx="60" cy="15" rx="55" ry="11" fill={colorVar} />
    <ellipse
      cx="60"
      cy="15"
      rx="55"
      ry="11"
      fill="none"
      strokeWidth="2"
      stroke="var(--h13-graphite)"
    />
  </svg>
);

const ChipSwatch: React.FC<{
  color: ChipColor;
  size?: 'sm' | 'md';
  colorblind?: boolean;
}> = ({ color, size = 'md', colorblind = false }) => (
  <span
    className={`h13-chip-circle h13-chip-${color.toLowerCase()} h13-chip-${size}`}
    aria-hidden="true"
  >
    {colorblind && <span className="h13-chip-cb-glyph">{CHIP_CB_GLYPH[color]}</span>}
  </span>
);

export const HeavyThirteenBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  controllerOnly,
  onAction,
}) => {
  const pub = room.gamePublicView as Heavy13PublicView | null;
  const priv = (room.gamePrivateView ?? {}) as Heavy13PrivateView;
  const [colorblind] = useColorblind();

  const [selectionState, setSelectionState] = useState<{
    round: number;
    rock: number | null;
    chipSlot: number | null;
  }>({ round: -1, rock: null, chipSlot: null });
  const [baseState, setBaseState] = useState<{
    turnKey: string;
    base: BaseColor | null;
  }>({ turnKey: '', base: null });
  const [nowTs, setNowTs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowTs(Date.now()), 120);
    return () => window.clearInterval(id);
  }, []);

  const currentRound = pub?.round ?? -1;
  const pickedRock =
    selectionState.round === currentRound ? selectionState.rock : null;
  const pickedChipSlot =
    selectionState.round === currentRound ? selectionState.chipSlot : null;
  const currentTurnKey = `${currentRound}:${pub?.subPhase ?? ''}:${pub?.activePlacer?.playerId ?? ''}`;
  const pickedBase =
    baseState.turnKey === currentTurnKey ? baseState.base : null;

  const playerColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    room.players.forEach((p, idx) => {
      map[p.id] = TEAM_COLORS[idx % TEAM_COLORS.length];
    });
    return map;
  }, [room.players]);

  const playerMap = useMemo(() => {
    const map: Record<string, PlayerProfile> = {};
    for (const p of room.players) map[p.id] = p;
    return map;
  }, [room.players]);

  if (!pub) return null;

  if (pub.subPhase === 'COIN_TOSS' && pub.coinToss) {
    return (
      <CoinTossStage
        title="沉重的 13 · 先手標記擲幣"
        subtitle="正在擲金幣決定第 1 輪的先手標記持有人…"
        mode="roster"
        winnerRoleLabel="先手標記"
        coin={pub.coinToss}
        players={room.players}
        selfId={room.selfId}
        isTv={isTv}
        controllerOnly={controllerOnly}
      />
    );
  }

  const n = room.players.length;
  const startIdx = n > 0 ? pub.startPlayerIndex % n : 0;
  const startPlayerId = n > 0 ? room.players[startIdx]?.id ?? null : null;

  const selfId = room.selfId;
  const selfPenalty = selfId ? pub.penalties[selfId] ?? 0 : 0;

  const isMyPlaceTurn =
    !isTv &&
    canAct &&
    pub.subPhase === 'PLACE' &&
    pub.activePlacer?.playerId === selfId;

  const isRainbowChoice =
    isMyPlaceTurn && pub.activePlacer?.chip === 'RAINBOW';

  const canSkipTurn =
    isMyPlaceTurn &&
    Boolean(pub.activePlacer) &&
    !pub.activePlacer?.skippedOnce &&
    !pub.inLifoPhase;

  // Countdown bar progress (1 -> 0)
  const fallbackDuration =
    pub.subPhase === 'SUBMIT' ? 35000 : pub.subPhase === 'PLACE' ? 18000 : 3800;
  const phaseDuration = Math.max(
    1000,
    pub.phaseStartedAt ? pub.phaseEndsAt - pub.phaseStartedAt : fallbackDuration
  );
  const remainMs = Math.max(0, pub.phaseEndsAt - nowTs);
  const timerPct = Math.max(0, Math.min(100, (remainMs / phaseDuration) * 100));
  const remainSec = Math.ceil(remainMs / 1000);

  // Ordered player cards for the top strip
  const orderedStripPlayers: Array<{
    player: PlayerProfile;
    order?: number;
    roundCard?: Heavy13RoundCard;
  }> = (() => {
    if (pub.subPhase !== 'SUBMIT' && pub.roundCards && pub.roundCards.length > 0) {
      return pub.roundCards
        .map((rc) => {
          const pl = playerMap[rc.playerId];
          if (!pl) return null;
          return { player: pl, order: rc.order, roundCard: rc };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
    }
    const list: Array<{ player: PlayerProfile }> = [];
    for (let i = 0; i < n; i++) {
      const pl = room.players[(startIdx + i) % n];
      if (pl) list.push({ player: pl });
    }
    return list;
  })();

  // Remaining chip counts per color for fixed 7-slot rendering
  const remainingChipCounts: Record<ChipColor, number> = {
    RED: 0,
    GREEN: 0,
    BLUE: 0,
    RAINBOW: 0,
  };
  for (const ch of priv.chips ?? []) {
    if (ch in remainingChipCounts) {
      remainingChipCounts[ch] += 1;
    }
  }

  const chosenChipColor =
    pickedChipSlot !== null
      ? FIXED_CHIP_SLOTS[pickedChipSlot]?.color ?? null
      : null;

  // Compute Penalty Rankings (lowest penalty wins; ties with equal penalty & 0 seq share rank 1, 1, 3)
  const rankedPlayers = (() => {
    const sorted = [...room.players].sort((a, b) => {
      const pa = pub.penalties[a.id] ?? 0;
      const pb = pub.penalties[b.id] ?? 0;
      if (pa !== pb) return pa - pb;
      const seqA = pub.lastPenalizedSeq?.[a.id] ?? 0;
      const seqB = pub.lastPenalizedSeq?.[b.id] ?? 0;
      if (seqA !== seqB) return seqA - seqB;
      return 0;
    });

    const result: Array<{ player: PlayerProfile; penalty: number; rank: number }> = [];
    for (let idx = 0; idx < sorted.length; idx++) {
      const p = sorted[idx];
      const pen = pub.penalties[p.id] ?? 0;
      const seq = pub.lastPenalizedSeq?.[p.id] ?? 0;
      let rank = 1;
      if (idx > 0) {
        const prevEntry = result[idx - 1];
        const prevSeq = pub.lastPenalizedSeq?.[prevEntry.player.id] ?? 0;
        rank = pen === prevEntry.penalty && seq === prevSeq ? prevEntry.rank : idx + 1;
      }
      result.push({ player: p, penalty: pen, rank });
    }
    return result;
  })();

  const maxPenaltyInRoom = rankedPlayers.reduce(
    (m, entry) => Math.max(m, entry.penalty),
    0
  );

  // Prompt label above right column
  const promptText = (() => {
    if (pub.subPhase === 'SUBMIT') {
      if (isTv || !canAct) {
        return `等待玩家提交（${pub.submittedIds.length} / ${n}）`;
      }
      if (priv.mySubmission) {
        return '已提交，等待其他玩家。';
      }
      return '請提交岩石牌與顏色籌碼。';
    }
    if (pub.subPhase === 'PLACE') {
      if (isMyPlaceTurn) {
        if (isRainbowChoice && !pickedBase) {
          return '請選擇底座。';
        }
        return '輪到我';
      }
      const activeName = pub.activePlacer
        ? playerMap[pub.activePlacer.playerId]?.name ?? '玩家'
        : '玩家';
      return `輪到 ${activeName}`;
    }
    return pub.round >= pub.maxRounds
      ? '最終結算中…'
      : `下一輪 (${Math.max(1, remainSec)})`;
  })();

  const canSubmit =
    !isTv &&
    canAct &&
    pub.subPhase === 'SUBMIT' &&
    !priv.mySubmission &&
    pickedRock !== null &&
    chosenChipColor !== null;

  const canPlaceNow =
    isMyPlaceTurn && (!isRainbowChoice || pickedBase !== null);

  return (
    <div
      className="h13-stage"
      data-tv={isTv ? 'true' : undefined}
      data-controller={controllerOnly ? 'true' : undefined}
    >
      {/* Top Row: ROUND X / 14 + Self Penalty (hidden on TV) */}
      <div className="h13-header">
        <h2 className="h13-round-title font-display tabular">
          ROUND {pub.round} / {pub.maxRounds}
        </h2>
        {!isTv ? (
          <span className="h13-self-penalty tabular">
            罰分 {selfPenalty > 0 ? `-${selfPenalty}` : '0'}
          </span>
        ) : (
          <span className="h13-tv-submit-count font-mono tabular">
            {pub.subPhase === 'SUBMIT'
              ? `已提交 ${pub.submittedIds.length} / ${room.players.length}`
              : pub.subPhase === 'PLACE'
              ? '依序放置階段'
              : '本回合結算'}
          </span>
        )}
      </div>

      {/* Controller-Only Compact Pedestal Rock Summary (when pedestals are hidden on phone during SUBMIT) */}
      {controllerOnly && !isTv && pub.subPhase === 'SUBMIT' && (
        <div className="h13-ctrl-ped-strip" aria-label="底座現有岩石數量">
          {PEDESTALS.map((ped) => {
            const count = (pub.pedestals[ped.key] ?? []).length;
            return (
              <div key={ped.key} className="h13-ctrl-ped-pill">
                <ChipSwatch color={ped.key} size="sm" />
                <span>{ped.label.replace('底座', '')}</span>
                <strong className="font-display tabular">{count} 顆</strong>
              </div>
            );
          })}
        </div>
      )}

      {/* Player Cards / Placement Order Strip (hidden in controllerOnly during SUBMIT to prioritize hand) */}
      {!(controllerOnly && !isTv && pub.subPhase === 'SUBMIT') && (
      <ol className="h13-players-strip" aria-label="放置順序">
        {orderedStripPlayers.map(({ player, order, roundCard }) => {
          const isSelf = player.id === selfId;
          const isStart = player.id === startPlayerId;
          const isSubmitted = pub.submittedIds.includes(player.id);
          const isActiveTurn =
            pub.subPhase === 'PLACE' &&
            pub.activePlacer?.playerId === player.id;
          const pen = pub.penalties[player.id] ?? 0;
          const dotColor = playerColorMap[player.id] ?? '#a5a3b3';
          const showBustPop =
            pub.lastEvent?.kind === 'BUST' &&
            pub.lastEvent.playerId === player.id &&
            (pub.lastEvent.penaltyCount ?? 0) > 0 &&
            pub.subPhase !== 'SUBMIT';

          let statusLabel = '';
          let statusTone: 'muted' | 'active' | 'gold' | 'danger' = 'muted';
          if (pub.subPhase === 'SUBMIT') {
            if (!isSubmitted) {
              statusLabel = '選擇中';
            }
          } else if (roundCard) {
            if (isActiveTurn) {
              statusLabel = '放置中';
              statusTone = 'active';
            } else if (roundCard.status === 'SKIPPED') {
              statusLabel = '已跳過';
              statusTone = 'gold';
            } else if (roundCard.status === 'PLACED') {
              if (roundCard.bustedCount && roundCard.bustedCount > 0) {
                statusLabel = `罰分 -${roundCard.bustedCount}`;
                statusTone = 'danger';
              } else {
                statusLabel = '已放置';
              }
            }
          }

          const isPlacedCard =
            pub.subPhase !== 'SUBMIT' && roundCard?.status === 'PLACED';

          return (
            <li
              key={player.id}
              className="h13-player-card"
              data-active={isActiveTurn ? 'true' : 'false'}
              data-self={isSelf ? 'true' : 'false'}
              data-done={isPlacedCard ? 'true' : 'false'}
            >
              <div className="h13-pcard-top">
                <span className="h13-pcard-order font-display">
                  {order ?? ''}
                </span>
                {isStart && (
                  <span className="h13-crown" title="先手" aria-label="先手">
                    <Crown size={15} />
                  </span>
                )}
              </div>

              <div className="h13-pcard-id">
                <span
                  className="h13-dot"
                  style={{ background: dotColor }}
                  aria-hidden="true"
                />
                <span className="h13-pcard-name" data-self={isSelf ? 'true' : 'false'}>
                  {player.name}
                </span>
              </div>

              <div className="h13-pcard-mid">
                <span
                  className="h13-pcard-score font-display tabular"
                  data-penalty={pen > 0 ? 'true' : 'false'}
                >
                  {pen > 0 ? `-${pen}` : '0'}
                </span>

                <div className="h13-pcard-hand">
                  {pub.subPhase === 'SUBMIT' && isSubmitted && (
                    <>
                      <span className="h13-mini-chip-back" aria-label="已提交籌碼" />
                      <FaceDownMiniCardSvg />
                    </>
                  )}

                  {pub.subPhase !== 'SUBMIT' && roundCard && (
                    <div
                      className="h13-mini-revealed"
                      data-placed={roundCard.status === 'PLACED' ? 'true' : 'false'}
                    >
                      <ChipSwatch color={roundCard.chip} size="sm" colorblind={colorblind} />
                      <span className="h13-mini-rock font-display">
                        {roundCard.rock}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="h13-pcard-status" data-tone={statusTone}>
                {statusLabel}
              </div>

              {showBustPop && (
                <span
                  key={pub.lastEvent?.seq}
                  className="h13-bust-badge font-display tabular"
                >
                  -{pub.lastEvent?.penaltyCount}
                </span>
              )}

              {isActiveTurn && (
                <div className="h13-pcard-timer-track">
                  <div
                    className="h13-pcard-timer-fill"
                    style={{ width: `${timerPct}%` }}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      )}

      {/* Main 2-Column Gameplay Stage */}
      <div className="h13-main-grid">
        {/* Left Column: Three Kneeling Atlas Pedestals */}
        {(!controllerOnly || isMyPlaceTurn || pub.subPhase !== 'SUBMIT') && (
          <div className="h13-pedestals-row" role="group" aria-label="搬運工底座">
            {PEDESTALS.map((ped) => {
              const rawBlocks = pub.pedestals[ped.key] ?? [];
              const detailedBlocks = pub.pedestalBlocks?.[ped.key];
              const blocks: Array<{ value: number; ownerId?: string }> =
                detailedBlocks && detailedBlocks.length === rawBlocks.length
                  ? detailedBlocks
                  : rawBlocks.map((v) => ({ value: v }));

              const isSelectedBase = isRainbowChoice && pickedBase === ped.key;
              const bustHere =
                pub.subPhase !== 'SUBMIT' &&
                pub.lastEvent?.kind === 'BUST' &&
                pub.lastEvent.base === ped.key &&
                (pub.lastEvent.penaltyCount ?? 0) > 0;

              const content = (
                <>
                  <span className="h13-pedestal-top-slot">
                    {bustHere && (
                      <span
                        key={pub.lastEvent?.seq}
                        className="h13-pedestal-bust-num font-display tabular"
                      >
                        -{pub.lastEvent?.penaltyCount}
                      </span>
                    )}
                  </span>
                  <span className="h13-pedestal-rocks">
                    {blocks.map((blk, idx) => {
                      const isLatest =
                        pub.lastEvent &&
                        (pub.lastEvent.kind === 'PLACE' ||
                          pub.lastEvent.kind === 'BUST') &&
                        pub.lastEvent.base === ped.key &&
                        idx === blocks.length - 1;
                      const ownerAccent =
                        isLatest && blk.ownerId
                          ? playerColorMap[blk.ownerId]
                          : undefined;

                      return (
                        <span
                          key={`${ped.key}-${idx}-${blk.value}-${isLatest ? pub.lastEvent?.seq : 's'}`}
                          className={`h13-rock-tile font-display tabular${isLatest ? ' h13-cube-drop' : ''}`}
                          style={
                            ownerAccent ? { borderColor: ownerAccent } : undefined
                          }
                        >
                          {blk.value}
                        </span>
                      );
                    })}
                  </span>
                  <AtlasPedestalSvg colorVar={ped.cssVar} />
                  {colorblind && (
                    <span
                      className="h13-pedestal-cb-tag"
                      style={{ borderColor: ped.cssVar }}
                    >
                      <span className="h13-pedestal-cb-glyph" style={{ color: ped.cssVar }}>
                        {ped.glyph}
                      </span>
                      <span>{ped.shortLabel}</span>
                    </span>
                  )}
                </>
              );

              if (isRainbowChoice) {
                return (
                  <button
                    key={ped.key}
                    type="button"
                    className="h13-pedestal-col h13-pedestal-selectable"
                    data-selected={isSelectedBase ? 'true' : 'false'}
                    aria-label={ped.label}
                    aria-pressed={isSelectedBase}
                    onClick={() => {
                      soundEngine.play('click');
                      setBaseState({ turnKey: currentTurnKey, base: ped.key });
                    }}
                  >
                    {content}
                  </button>
                );
              }

              return (
                <div
                  key={ped.key}
                  role="group"
                  className="h13-pedestal-col"
                  aria-label={ped.label}
                >
                  {content}
                </div>
              );
            })}
          </div>
        )}

        {/* Right Column: Prompt + Countdown Bar + Action Controls + Hand Box */}
        <div className="h13-right-col">
          <div className="h13-prompt-wrap">
            <div
              className="h13-prompt-text"
              data-highlight={isMyPlaceTurn ? 'true' : 'false'}
            >
              {promptText}
            </div>
            {pub.subPhase === 'SUBMIT' && (
              <div className="h13-timer-track" aria-hidden="true">
                <div
                  className="h13-timer-fill"
                  style={{ width: `${timerPct}%` }}
                />
              </div>
            )}
          </div>

          {/* Placement Action Bar (visible when it is my turn to place) */}
          {isMyPlaceTurn && (
            <div className="h13-place-actions">
              <button
                type="button"
                className="h13-btn-primary"
                disabled={!canPlaceNow}
                onClick={() => {
                  const targetBase: BaseColor = isRainbowChoice
                    ? (pickedBase ?? 'RED')
                    : (pub.activePlacer?.chip as BaseColor);
                  soundEngine.play('boom');
                  onAction({ move: 'PLACE', base: targetBase });
                }}
              >
                放置
              </button>
              <button
                type="button"
                className="h13-btn-outline"
                disabled={!canSkipTurn}
                onClick={() => {
                  soundEngine.play('flip');
                  onAction({ move: 'SKIP' });
                }}
              >
                跳過
              </button>
            </div>
          )}

          {/* Hand Panel (Fixed 7 Rock Cards + Fixed 7 Color Chips + Submit Button during SUBMIT) */}
          {!isTv && canAct ? (
            <div className="h13-hand-box">
              {/* Row 1: 7 Rock Cards (0..6) */}
              <div className="h13-cards-grid" role="group" aria-label="岩石牌">
                {FIXED_ROCK_SLOTS.map((val) => {
                  const inHand = (priv.rocks ?? []).includes(val);
                  const isSubmittedVal =
                    pub.subPhase === 'SUBMIT' && priv.mySubmission?.rock === val;
                  const isSelectable =
                    pub.subPhase === 'SUBMIT' && !priv.mySubmission && inHand;
                  const isSelected =
                    (isSelectable && pickedRock === val) || isSubmittedVal;

                  return (
                    <button
                      key={val}
                      type="button"
                      className="h13-rock-btn"
                      disabled={!isSelectable}
                      data-used={!inHand && !isSubmittedVal ? 'true' : 'false'}
                      data-selected={isSelected ? 'true' : 'false'}
                      aria-label={`岩石牌 ${val}`}
                      aria-pressed={isSelected}
                      onClick={() => {
                        soundEngine.play('click');
                        setSelectionState((prev) => ({
                          round: currentRound,
                          rock: val,
                          chipSlot: prev.round === currentRound ? prev.chipSlot : null,
                        }));
                      }}
                    >
                      <span className="h13-rock-face font-display">{val}</span>
                    </button>
                  );
                })}
              </div>

              {/* Row 2: 7 Color Chips (R, R, G, G, B, B, Rainbow) */}
              <div className="h13-chips-grid" role="group" aria-label="顏色籌碼">
                {FIXED_CHIP_SLOTS.map((slot) => {
                  const availCount = remainingChipCounts[slot.color];
                  const isInHand = slot.ordinal <= availCount;
                  const isSubmittedMatch =
                    pub.subPhase === 'SUBMIT' &&
                    priv.mySubmission?.chip === slot.color &&
                    slot.ordinal === availCount;
                  const isSelectable =
                    pub.subPhase === 'SUBMIT' && !priv.mySubmission && isInHand;
                  const isSelected =
                    (isSelectable && pickedChipSlot === slot.slotIndex) ||
                    isSubmittedMatch;

                  return (
                    <button
                      key={slot.slotIndex}
                      type="button"
                      className="h13-chip-btn"
                      disabled={!isSelectable}
                      data-used={!isInHand && !isSubmittedMatch ? 'true' : 'false'}
                      data-selected={isSelected ? 'true' : 'false'}
                      aria-label={slot.label}
                      aria-pressed={isSelected}
                      onClick={() => {
                        soundEngine.play('click');
                        setSelectionState((prev) => ({
                          round: currentRound,
                          rock: prev.round === currentRound ? prev.rock : null,
                          chipSlot: slot.slotIndex,
                        }));
                      }}
                    >
                      <ChipSwatch color={slot.color} size="md" colorblind={colorblind} />
                    </button>
                  );
                })}
              </div>

              {/* Row 3: Full-Width Submit Button (shown during SUBMIT phase only, matching reference) */}
              {pub.subPhase === 'SUBMIT' && (
                <button
                  type="button"
                  className="h13-submit-btn"
                  disabled={!canSubmit}
                  onClick={() => {
                    if (pickedRock === null || !chosenChipColor) return;
                    soundEngine.play('lock');
                    onAction({ rock: pickedRock, chip: chosenChipColor });
                  }}
                >
                  {priv.mySubmission ? '已提交' : '提交'}
                </button>
              )}
            </div>
          ) : (
            <div className="h13-spectator-box">
              <div className="h13-spectator-title">{isTv ? '即時播報' : '觀戰視角'}</div>
              <div className="h13-spectator-log">
                {(pub.actionLog ?? []).slice(-4).map((line, idx) => (
                  <div key={idx}>{line}</div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Section: Penalty Rankings (罰分排名 — hidden on handheld controller) */}
      {!(controllerOnly && !isTv) && (
      <section className="h13-ranking-section" aria-label="罰分排名">
        <h3 className="h13-ranking-title">罰分排名</h3>
        <ol className="h13-ranking-grid">
          {rankedPlayers.map(({ player, penalty, rank }) => {
            const isSelf = player.id === selfId;
            const dotColor = playerColorMap[player.id] ?? '#a5a3b3';
            const rankTone =
              rank === 1
                ? 'gold'
                : maxPenaltyInRoom > 0 && penalty === maxPenaltyInRoom
                ? 'danger'
                : 'muted';

            return (
              <li
                key={player.id}
                className="h13-rank-chip"
                data-self={isSelf ? 'true' : 'false'}
              >
                <span className="h13-rank-left">
                  <span
                    className="h13-rank-num font-display tabular"
                    data-tone={rankTone}
                  >
                    {rank}
                  </span>
                  <span
                    className="h13-dot h13-dot-sm"
                    style={{ background: dotColor }}
                    aria-hidden="true"
                  />
                  <span className="h13-rank-name">{player.name}</span>
                </span>
                <span
                  className="h13-rank-score font-display tabular"
                  data-penalty={penalty > 0 ? 'true' : 'false'}
                >
                  {penalty > 0 ? `-${penalty}` : '0'}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
      )}
    </div>
  );
};
