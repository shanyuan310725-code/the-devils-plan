import React, { useEffect, useMemo, useState } from 'react';
import { ListOrdered, X } from 'lucide-react';
import type { PlayingCard } from '../../../shared/poker.ts';
import { soundEngine } from '../../audio/soundEngine';
import type { GameViewProps } from './BrainMassGames.tsx';

interface MemoryPokerRoundResult {
  categoryName: string;
  powerScore: number;
  isWinner: boolean;
  pointsAwarded: number;
  pickedCards?: [PlayingCard, PlayingCard];
}

interface MemoryPokerPublicView {
  round: number;
  maxRounds: number;
  targetWins?: number;
  subPhase: 'MEMORIZE' | 'PICK' | 'REVEAL';
  phaseStartedAt?: number;
  phaseEndsAt: number;
  gridCards: PlayingCard[] | null;
  communityCards: PlayingCard[];
  submittedIds: string[];
  picks?: Record<string, [number, number]> | null;
  roundWinnerIds?: string[];
  roundResults: Record<string, MemoryPokerRoundResult> | null;
  wins?: Record<string, number>;
  scores?: Record<string, number>;
}

interface MemoryPokerPrivateView {
  myPick?: [number, number] | null;
}

const TEAM_COLORS = [
  '#ef4444', // team-0 red
  '#f97316', // team-1 orange
  '#eab308', // team-2 yellow
  '#22c55e', // team-3 green
  '#3b82f6', // team-4 blue
  '#a855f7', // team-5 purple
  '#ec4899', // team-6 pink
  '#14b8a6', // team-7 teal
];

const SUIT_GLYPH: Record<PlayingCard['suit'], string> = {
  S: '♠',
  H: '♥',
  D: '♦',
  C: '♣',
};

const isRedSuit = (suit: PlayingCard['suit']) => suit === 'H' || suit === 'D';

/** Authentic traditional center pip coordinates [x%, y%, flipped] inside SVG 100×140 */
const PIP_LAYOUTS: Record<number, Array<[number, number, boolean]>> = {
  14: [[50, 70, false]],
  2: [
    [50, 32, false],
    [50, 108, true],
  ],
  3: [
    [50, 30, false],
    [50, 70, false],
    [50, 110, true],
  ],
  4: [
    [34, 32, false],
    [66, 32, false],
    [34, 108, true],
    [66, 108, true],
  ],
  5: [
    [34, 32, false],
    [66, 32, false],
    [50, 70, false],
    [34, 108, true],
    [66, 108, true],
  ],
  6: [
    [34, 30, false],
    [66, 30, false],
    [34, 70, false],
    [66, 70, false],
    [34, 110, true],
    [66, 110, true],
  ],
  7: [
    [34, 30, false],
    [66, 30, false],
    [50, 50, false],
    [34, 70, false],
    [66, 70, false],
    [34, 110, true],
    [66, 110, true],
  ],
  8: [
    [34, 28, false],
    [66, 28, false],
    [50, 49, false],
    [34, 70, false],
    [66, 70, false],
    [50, 91, true],
    [34, 112, true],
    [66, 112, true],
  ],
  9: [
    [34, 26, false],
    [66, 26, false],
    [34, 55, false],
    [66, 55, false],
    [50, 70, false],
    [34, 85, true],
    [66, 85, true],
    [34, 114, true],
    [66, 114, true],
  ],
  10: [
    [34, 25, false],
    [66, 25, false],
    [50, 40, false],
    [34, 55, false],
    [66, 55, false],
    [34, 85, true],
    [66, 85, true],
    [50, 100, true],
    [34, 115, true],
    [66, 115, true],
  ],
};

/** Authentic crisp playing card SVG matching devilsplan.jaehan.blog (pips 2–10 + classic court frame J/Q/K) */
const AuthenticPokerCardFace: React.FC<{ card: PlayingCard }> = ({ card }) => {
  const red = isRedSuit(card.suit);
  const ink = red ? '#d42b3c' : '#18181f';
  const glyph = SUIT_GLYPH[card.suit];
  const isCourt = card.rank >= 11 && card.rank <= 13;
  const pips = PIP_LAYOUTS[card.rank];

  return (
    <svg
      viewBox="0 0 100 140"
      className="mp-card-svg"
      aria-label={`${card.label}${glyph}`}
    >
      <rect x="0.5" y="0.5" width="99" height="139" rx="7.5" fill="#f7f6f4" stroke="#d5d2cc" strokeWidth="1" />

      {/* Top-Left Corner Index */}
      <text
        x="11"
        y="22"
        textAnchor="middle"
        fill={ink}
        fontSize={card.label === '10' ? '15.5' : '18'}
        fontWeight="800"
        fontFamily="var(--font-display), Georgia, serif"
      >
        {card.label}
      </text>
      <text x="11" y="36" textAnchor="middle" fill={ink} fontSize="13">
        {glyph}
      </text>

      {/* Bottom-Right Rotated Corner Index */}
      <g transform="rotate(180 50 70)">
        <text
          x="11"
          y="22"
          textAnchor="middle"
          fill={ink}
          fontSize={card.label === '10' ? '15.5' : '18'}
          fontWeight="800"
          fontFamily="var(--font-display), Georgia, serif"
        >
          {card.label}
        </text>
        <text x="11" y="36" textAnchor="middle" fill={ink} fontSize="13">
          {glyph}
        </text>
      </g>

      {/* Center Illustration: Royal Court Frame (J / Q / K) OR Traditional Pips */}
      {isCourt ? (
        <g>
          <rect
            x="22"
            y="18"
            width="56"
            height="104"
            rx="3"
            fill="#faf8f3"
            stroke="#c5a45c"
            strokeWidth="1.2"
          />
          <rect
            x="25"
            y="21"
            width="50"
            height="98"
            rx="2"
            fill="none"
            stroke={ink}
            strokeOpacity="0.32"
            strokeWidth="0.9"
          />
          {/* Top royal crown & tunic */}
          <path
            d="M36 44 L40 34 L50 40 L60 34 L64 44 Z"
            fill="#d6b46a"
            stroke="#785b22"
            strokeWidth="1"
          />
          <circle cx="50" cy="52" r="7" fill="#f3dfc1" stroke="#3a332b" strokeWidth="1" />
          <path
            d="M34 69 C36 60 64 60 66 69 L62 70 L38 70 Z"
            fill={red ? '#b91c1c' : '#1e293b'}
          />
          {/* Mirrored bottom royal portrait */}
          <g transform="rotate(180 50 70)">
            <path
              d="M36 44 L40 34 L50 40 L60 34 L64 44 Z"
              fill="#d6b46a"
              stroke="#785b22"
              strokeWidth="1"
            />
            <circle cx="50" cy="52" r="7" fill="#f3dfc1" stroke="#3a332b" strokeWidth="1" />
            <path
              d="M34 69 C36 60 64 60 66 69 L62 70 L38 70 Z"
              fill={red ? '#b91c1c' : '#1e293b'}
            />
          </g>
          {/* Central Sash + Suit */}
          <rect x="25" y="64" width="50" height="12" fill="#d6b46a" fillOpacity="0.3" />
          <text
            x="50"
            y="75"
            textAnchor="middle"
            fill={ink}
            fontSize="16"
            fontWeight="800"
          >
            {glyph}
          </text>
        </g>
      ) : (
        pips?.map(([x, y, flip], idx) => (
          <text
            key={idx}
            x={x}
            y={y + (card.rank === 14 ? 12 : 7)}
            textAnchor="middle"
            fill={ink}
            fontSize={card.rank === 14 ? '38' : '22'}
            transform={flip ? `rotate(180 ${x} ${y})` : undefined}
          >
            {glyph}
          </text>
        ))
      )}
    </svg>
  );
};

/** Compact crisp white stacked playing card for Community Cards & Showdown 5-card strips */
const MiniPokerCard: React.FC<{ card: PlayingCard; size?: 'sm' | 'md' }> = ({
  card,
  size = 'md',
}) => {
  const red = isRedSuit(card.suit);
  return (
    <span
      className="mp-mini-card"
      data-size={size}
      data-red={red ? 'true' : undefined}
      aria-label={`${card.label}${SUIT_GLYPH[card.suit]}`}
    >
      <span className="mp-mini-rank font-display">{card.label}</span>
      <span className="mp-mini-suit">{SUIT_GLYPH[card.suit]}</span>
    </span>
  );
};

/** Signature dark midnight-violet crosshatch card back with centered circular A–P badge */
const CrosshatchCardBack: React.FC<{ letter: string }> = ({ letter }) => (
  <span className="mp-card-back">
    <span className="mp-card-back-inner">
      <span className="mp-card-letter-ring font-display">{letter}</span>
    </span>
  </span>
);

const HAND_RANKINGS_GUIDE: Array<{
  rank: number;
  name: string;
  desc: string;
  sample: Array<{ r: string; s: 'S' | 'H' | 'D' | 'C' }>;
}> = [
  {
    rank: 1,
    name: '同花順',
    desc: '同花色且連續 5 張點數（A-2-3-4-5 至 10-J-Q-K-A）',
    sample: [
      { r: '10', s: 'S' },
      { r: 'J', s: 'S' },
      { r: 'Q', s: 'S' },
      { r: 'K', s: 'S' },
      { r: 'A', s: 'S' },
    ],
  },
  {
    rank: 2,
    name: '四條',
    desc: '4 張相同點數的牌',
    sample: [
      { r: '9', s: 'S' },
      { r: '9', s: 'H' },
      { r: '9', s: 'D' },
      { r: '9', s: 'C' },
      { r: 'K', s: 'S' },
    ],
  },
  {
    rank: 3,
    name: '葫蘆',
    desc: '三條搭配一對',
    sample: [
      { r: 'Q', s: 'S' },
      { r: 'Q', s: 'H' },
      { r: 'Q', s: 'D' },
      { r: '7', s: 'C' },
      { r: '7', s: 'H' },
    ],
  },
  {
    rank: 4,
    name: '同花',
    desc: '5 張相同花色的牌',
    sample: [
      { r: '2', s: 'H' },
      { r: '5', s: 'H' },
      { r: '8', s: 'H' },
      { r: 'J', s: 'H' },
      { r: 'A', s: 'H' },
    ],
  },
  {
    rank: 5,
    name: '順子',
    desc: '連續 5 張點數（花色不限）',
    sample: [
      { r: '4', s: 'D' },
      { r: '5', s: 'S' },
      { r: '6', s: 'C' },
      { r: '7', s: 'H' },
      { r: '8', s: 'S' },
    ],
  },
  {
    rank: 6,
    name: '三條',
    desc: '3 張相同點數的牌',
    sample: [
      { r: 'J', s: 'S' },
      { r: 'J', s: 'H' },
      { r: 'J', s: 'C' },
      { r: '4', s: 'D' },
      { r: '9', s: 'S' },
    ],
  },
  {
    rank: 7,
    name: '兩對',
    desc: '兩組不同點數的對子',
    sample: [
      { r: 'K', s: 'S' },
      { r: 'K', s: 'D' },
      { r: '6', s: 'H' },
      { r: '6', s: 'C' },
      { r: '3', s: 'S' },
    ],
  },
  {
    rank: 8,
    name: '一對',
    desc: '2 張相同點數的牌',
    sample: [
      { r: 'A', s: 'H' },
      { r: 'A', s: 'C' },
      { r: '9', s: 'D' },
      { r: '5', s: 'S' },
      { r: '2', s: 'H' },
    ],
  },
  {
    rank: 9,
    name: '高牌',
    desc: '不符合上述任一牌型，依最大點數比較（不比花色）',
    sample: [
      { r: 'A', s: 'S' },
      { r: 'J', s: 'D' },
      { r: '8', s: 'C' },
      { r: '5', s: 'H' },
      { r: '3', s: 'S' },
    ],
  },
];

export const MemoryPokerBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  controllerOnly,
  onAction,
}) => {
  const pub = room.gamePublicView as MemoryPokerPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as MemoryPokerPrivateView;

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showRanksModal, setShowRanksModal] = useState(false);

  // Round-keyed selection so every new round starts with empty selection without useEffect setState
  const pickRoundKey = `${pub?.round ?? 0}-${pub?.subPhase ?? ''}`;
  const [pickState, setPickState] = useState<{ key: string; slots: number[] }>({
    key: '',
    slots: [],
  });

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 120);
    return () => window.clearInterval(id);
  }, []);

  const colorByPid = useMemo(() => {
    const map: Record<string, string> = {};
    room.players.forEach((p, idx) => {
      map[p.id] = TEAM_COLORS[idx % TEAM_COLORS.length];
    });
    return map;
  }, [room.players]);

  const myColor = (room.selfId && colorByPid[room.selfId]) || TEAM_COLORS[0];

  if (!pub) return null;

  const selectedSlots = pickState.key === pickRoundKey ? pickState.slots : [];
  const activeSlots: number[] = priv.myPick ? [...priv.myPick] : selectedSlots;
  const isLocked = Boolean(priv.myPick);
  const targetWins = pub.targetWins ?? 3;

  const fallbackMs =
    pub.subPhase === 'MEMORIZE'
      ? 20_000
      : pub.subPhase === 'PICK'
      ? 30_000
      : 8_000;
  const phaseDur = Math.max(
    1000,
    pub.phaseStartedAt && pub.phaseEndsAt > pub.phaseStartedAt
      ? pub.phaseEndsAt - pub.phaseStartedAt
      : fallbackMs
  );
  const remainMs = Math.max(0, pub.phaseEndsAt - nowMs);
  const remainSec = Math.max(0, Math.ceil(remainMs / 1000));
  const timerPct = Math.max(0, Math.min(100, (remainMs / phaseDur) * 100));

  const toggleSlot = (idx: number) => {
    if (!canAct || isTv || pub.subPhase !== 'PICK' || isLocked) return;
    soundEngine.play('flip');
    setPickState((prev) => {
      const cur = prev.key === pickRoundKey ? prev.slots : [];
      if (cur.includes(idx)) {
        return { key: pickRoundKey, slots: cur.filter((i) => i !== idx) };
      }
      if (cur.length >= 2) {
        return { key: pickRoundKey, slots: [cur[1], idx] };
      }
      return { key: pickRoundKey, slots: [...cur, idx] };
    });
  };

  const handleConfirm = () => {
    if (!canAct || isTv || pub.subPhase !== 'PICK' || isLocked || selectedSlots.length !== 2) {
      return;
    }
    soundEngine.play('lock');
    onAction({ slots: selectedSlots });
  };

  // Players sorted by showdown power during REVEAL, otherwise by wins then seat order
  const orderedPlayers = [...room.players].sort((a, b) => {
    if (pub.subPhase === 'REVEAL' && pub.roundResults) {
      const pa = pub.roundResults[a.id]?.powerScore ?? -1;
      const pb = pub.roundResults[b.id]?.powerScore ?? -1;
      if (pb !== pa) return pb - pa;
    }
    return (pub.wins?.[b.id] ?? 0) - (pub.wins?.[a.id] ?? 0);
  });

  // Collect player dot markers for each grid cell (self picks during PICK, all players during REVEAL)
  const dotsForCell = (idx: number): Array<{ pid: string; color: string; isSelf: boolean }> => {
    const out: Array<{ pid: string; color: string; isSelf: boolean }> = [];
    if (pub.subPhase === 'REVEAL' && pub.picks) {
      for (const p of room.players) {
        const pair = pub.picks[p.id];
        if (pair && (pair[0] === idx || pair[1] === idx)) {
          out.push({
            pid: p.id,
            color: colorByPid[p.id] ?? TEAM_COLORS[0],
            isSelf: p.id === room.selfId,
          });
        }
      }
    } else if (!isTv && pub.subPhase === 'PICK' && activeSlots.includes(idx)) {
      out.push({
        pid: room.selfId ?? 'self',
        color: myColor,
        isSelf: true,
      });
    }
    return out;
  };

  const renderHandRanksModal = () =>
    showRanksModal ? (
      <div
        className="mp-modal-backdrop"
        onClick={() => setShowRanksModal(false)}
        role="dialog"
        aria-modal="true"
        aria-label="撲克牌型大小"
      >
        <div className="mp-modal-card" onClick={(e) => e.stopPropagation()}>
          <div className="mp-modal-head">
            <span>牌型大小（由大到小 · 不比花色）</span>
            <button
              type="button"
              className="mp-modal-close"
              aria-label="關閉牌型說明"
              onClick={() => setShowRanksModal(false)}
            >
              <X size={18} />
            </button>
          </div>
          <ol className="mp-rank-guide-list">
            {HAND_RANKINGS_GUIDE.map((item) => (
              <li key={item.rank} className="mp-rank-guide-row">
                <div className="mp-rank-guide-top">
                  <span className="mp-rank-guide-num font-display">{item.rank}</span>
                  <strong className="mp-rank-guide-name">{item.name}</strong>
                  <div className="mp-rank-guide-cards">
                    {item.sample.map((c, i) => (
                      <MiniPokerCard
                        key={i}
                        size="sm"
                        card={{ rank: 0, suit: c.s, label: c.r }}
                      />
                    ))}
                  </div>
                </div>
                <div className="mp-rank-guide-desc">{item.desc}</div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    ) : null;

  // ==================== HANDHELD CONTROLLER VIEW (TV_AND_MOBILE Player Phone) ====================
  if (controllerOnly && !isTv) {
    const myWins = room.selfId ? pub.wins?.[room.selfId] ?? 0 : 0;
    const myRes = room.selfId ? pub.roundResults?.[room.selfId] : undefined;

    return (
      <div className="mp-controller">
        <div className="mp-top-row">
          <div className="mp-round-wrap">
            <h2 className="mp-round-title font-display tabular">ROUND {pub.round}</h2>
            <span className="mp-win-pill font-mono tabular">
              {myWins} / {targetWins} 勝
            </span>
          </div>
          <button
            type="button"
            className="mp-ranks-btn"
            onClick={() => {
              soundEngine.play('click');
              setShowRanksModal(true);
            }}
          >
            <ListOrdered size={14} aria-hidden="true" />
            <span>牌型</span>
          </button>
        </div>

        {/* Community Cards Bar (visible during PICK & REVEAL) */}
        <div className="mp-community-box mp-ctrl-community">
          <div className="mp-community-label">公共牌</div>
          <div className="mp-community-cards">
            {pub.communityCards.length > 0 ? (
              pub.communityCards.map((c, idx) => (
                <MiniPokerCard key={idx} card={c} size="md" />
              ))
            ) : (
              <span className="mp-community-empty">記憶階段結束後公開 3 張公共牌</span>
            )}
          </div>
        </div>

        {/* Timer Row */}
        <div className="mp-prompt-wrap">
          <div className="mp-prompt-row">
            <span>
              {pub.subPhase === 'MEMORIZE'
                ? '請觀看大螢幕記憶 16 張牌（A–P）'
                : pub.subPhase === 'PICK'
                ? isLocked
                  ? `已鎖定：${activeSlots.map((i) => String.fromCharCode(65 + i)).join(' ＋ ')}`
                  : `選擇 2 張牌（${selectedSlots.length}/2）`
                : `本局公開 · 下一局 (${remainSec})`}
            </span>
            <span className="font-mono tabular" style={{ color: '#c4b5fd' }}>
              {remainSec}s
            </span>
          </div>
          <div className="mp-timer-track" role="timer" aria-label="剩餘時間">
            <div className="mp-timer-fill" style={{ width: `${timerPct}%` }} />
          </div>
        </div>

        {pub.subPhase === 'MEMORIZE' && (
          <div className="mp-ctrl-memo-card">
            <div className="mp-ctrl-memo-big font-display tabular">{remainSec}</div>
            <p className="mp-ctrl-memo-hint">
              請專注觀看大螢幕 4×4 牌面位置，倒數結束後將切換為 A–P 盲選鍵盤。
            </p>
          </div>
        )}

        {pub.subPhase === 'PICK' && (
          <>
            <div className="mp-ctrl-grid" role="group" aria-label="A 到 P 盲選鍵盤">
              {Array.from({ length: 16 }).map((_, idx) => {
                const letter = String.fromCharCode(65 + idx);
                const isPicked = activeSlots.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    className="mp-ctrl-key font-display"
                    data-picked={isPicked ? 'true' : undefined}
                    disabled={isLocked || !canAct}
                    style={isPicked ? { borderColor: myColor } : undefined}
                    aria-label={`選擇 ${letter} 格`}
                    aria-pressed={isPicked}
                    onClick={() => toggleSlot(idx)}
                  >
                    <span>{letter}</span>
                    {isPicked && (
                      <span
                        className="mp-ctrl-key-dot"
                        style={{ background: myColor }}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="mp-confirm-btn"
              disabled={isLocked || selectedSlots.length !== 2}
              onClick={handleConfirm}
            >
              {isLocked
                ? '已確定 · 等待公開'
                : selectedSlots.length === 2
                ? `確定（${selectedSlots.map((i) => String.fromCharCode(65 + i)).join(' ＋ ')}）`
                : '確定'}
            </button>
          </>
        )}

        {pub.subPhase === 'REVEAL' && myRes && (
          <div
            className="mp-ctrl-reveal-card"
            data-winner={myRes.isWinner ? 'true' : undefined}
          >
            <div className="mp-ctrl-reveal-head">
              <span>{myRes.isWinner ? '本局勝出！' : '本局攤牌結果'}</span>
              <strong className="font-display">{myRes.categoryName}</strong>
            </div>
            <div className="mp-sd-five-cards">
              {(myRes.pickedCards ?? []).map((c, i) => (
                <MiniPokerCard key={`p-${i}`} card={c} size="md" />
              ))}
              <span className="mp-sd-plus" aria-hidden="true">+</span>
              {pub.communityCards.map((c, i) => (
                <MiniPokerCard key={`c-${i}`} card={c} size="md" />
              ))}
            </div>
          </div>
        )}

        {renderHandRanksModal()}
      </div>
    );
  }

  // ==================== FULL STAGE (ALL_MOBILE 1:1 Desktop/Mobile & TV Widescreen Broadcast) ====================
  return (
    <div className="mp-stage" data-tv={isTv ? 'true' : undefined}>
      <div className="mp-tv-layout">
        {/* Left / Main Column: Top Row (non-TV) + Community (non-TV) + 4x4 Grid */}
        <div className="mp-board-col">
          {!isTv && (
            <>
              <div className="mp-top-row">
                <h2 className="mp-round-title font-display tabular">ROUND {pub.round}</h2>
                <button
                  type="button"
                  className="mp-ranks-btn"
                  onClick={() => {
                    soundEngine.play('click');
                    setShowRanksModal(true);
                  }}
                >
                  <ListOrdered size={14} aria-hidden="true" />
                  <span>牌型</span>
                </button>
              </div>

              {/* Community Cards Panel */}
              <div className="mp-community-box">
                <div className="mp-community-label">公共牌</div>
                <div className="mp-community-cards">
                  {pub.communityCards.length > 0 ? (
                    pub.communityCards.map((c, idx) => (
                      <MiniPokerCard key={idx} card={c} size="md" />
                    ))
                  ) : (
                    <span className="mp-community-slot-empty" aria-hidden="true" />
                  )}
                </div>
              </div>

              {/* Prompt + Purple Timer Bar */}
              {pub.subPhase !== 'REVEAL' && (
                <div className="mp-prompt-wrap">
                  <div className="mp-prompt-row">
                    <span>
                      {pub.subPhase === 'MEMORIZE'
                        ? '記住 16 張牌的位置'
                        : '選擇 2 張牌'}
                    </span>
                    <span className="font-mono tabular" style={{ color: '#a5a3b3' }}>
                      {remainSec}s
                    </span>
                  </div>
                  <div className="mp-timer-track" role="timer" aria-label="剩餘時間">
                    <div className="mp-timer-fill" style={{ width: `${timerPct}%` }} />
                  </div>
                </div>
              )}
            </>
          )}

          {/* 4×4 Memory Poker Card Grid (A..P) */}
          <div className="mp-grid" role="group" aria-label="記憶撲克 4×4 盤面">
            {Array.from({ length: 16 }).map((_, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const faceCard = pub.gridCards?.[idx] ?? null;
              const dots = dotsForCell(idx);
              const isSelfPicked = !isTv && activeSlots.includes(idx);
              const interactive = !isTv && canAct && pub.subPhase === 'PICK' && !isLocked;

              return (
                <button
                  key={idx}
                  type="button"
                  className="mp-cell"
                  disabled={!interactive}
                  data-picked={isSelfPicked ? 'true' : undefined}
                  data-faceup={faceCard ? 'true' : undefined}
                  style={
                    isSelfPicked
                      ? {
                          borderColor: myColor,
                          boxShadow: `0 0 18px rgba(139, 92, 246, 0.42)`,
                        }
                      : undefined
                  }
                  aria-label={
                    faceCard
                      ? `${letter} 格 ${faceCard.label}${SUIT_GLYPH[faceCard.suit]}`
                      : `${letter} 格`
                  }
                  onClick={() => toggleSlot(idx)}
                >
                  {faceCard ? (
                    <AuthenticPokerCardFace card={faceCard} />
                  ) : (
                    <CrosshatchCardBack letter={letter} />
                  )}

                  {/* Colored Team Selection Dots pinned to Top-Right */}
                  {dots.length > 0 && (
                    <span className="mp-cell-dots" aria-hidden="true">
                      {dots.map((d) => (
                        <span
                          key={d.pid}
                          className="mp-cell-dot"
                          style={{ background: d.color }}
                        />
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Full-Width Purple Action CTA (non-TV) */}
          {!isTv && pub.subPhase === 'PICK' && canAct && (
            <button
              type="button"
              className="mp-confirm-btn"
              disabled={isLocked || selectedSlots.length !== 2}
              onClick={handleConfirm}
            >
              {isLocked ? '已確定 · 等待公開' : '確定'}
            </button>
          )}

          {!isTv && pub.subPhase === 'REVEAL' && (
            <div className="mp-next-banner font-display tabular">
              下一局 ({remainSec})
            </div>
          )}
        </div>

        {/* Right / Bottom Info Column: TV Header+Community+Timer + Player Status Cards */}
        <div className="mp-info-col">
          {isTv && (
            <>
              <div className="mp-top-row">
                <h2 className="mp-round-title font-display tabular">
                  ROUND {pub.round} · 三勝制
                </h2>
                <button
                  type="button"
                  className="mp-ranks-btn"
                  onClick={() => {
                    soundEngine.play('click');
                    setShowRanksModal(true);
                  }}
                >
                  <ListOrdered size={14} aria-hidden="true" />
                  <span>牌型</span>
                </button>
              </div>

              <div className="mp-community-box">
                <div className="mp-community-label">公共牌</div>
                <div className="mp-community-cards">
                  {pub.communityCards.length > 0 ? (
                    pub.communityCards.map((c, idx) => (
                      <MiniPokerCard key={idx} card={c} size="md" />
                    ))
                  ) : (
                    <span className="mp-community-empty">記憶 16 張牌後公開 3 張公共牌</span>
                  )}
                </div>
              </div>

              <div className="mp-prompt-wrap">
                <div className="mp-prompt-row">
                  <span>
                    {pub.subPhase === 'MEMORIZE'
                      ? '記憶階段 · 請記住 A–P 位置'
                      : pub.subPhase === 'PICK'
                      ? `盲選階段 · 已選擇 ${pub.submittedIds.length} / ${room.players.length} 人`
                      : `攤牌結果 · 下一局 (${remainSec})`}
                  </span>
                  <span className="font-mono tabular" style={{ color: '#c4b5fd' }}>
                    {remainSec}s
                  </span>
                </div>
                <div className="mp-timer-track" role="timer" aria-label="剩餘時間">
                  <div className="mp-timer-fill" style={{ width: `${timerPct}%` }} />
                </div>
              </div>
            </>
          )}

          {/* Player Status & Showdown Rows */}
          <ul className="mp-players-list" aria-label="玩家狀態">
            {orderedPlayers.map((pl) => {
              const isSelf = !isTv && pl.id === room.selfId;
              const dotColor = colorByPid[pl.id] ?? TEAM_COLORS[0];
              const winCount = pub.wins?.[pl.id] ?? 0;
              const submitted = pub.submittedIds.includes(pl.id);
              const res = pub.roundResults?.[pl.id];
              const isWinner = Boolean(pub.subPhase === 'REVEAL' && res?.isWinner);
              const pickedPair = pub.picks?.[pl.id];

              return (
                <li
                  key={pl.id}
                  className="mp-player-row"
                  data-self={isSelf ? 'true' : undefined}
                  data-winner={isWinner ? 'true' : undefined}
                >
                  <div className="mp-prow-top">
                    <div className="mp-prow-left">
                      <span
                        className="mp-team-dot"
                        style={{ background: dotColor }}
                        aria-hidden="true"
                      />
                      <span className="mp-prow-name">{pl.name}</span>
                      {isSelf && <span className="mp-self-tag">我</span>}
                    </div>

                    <div className="mp-prow-right">
                      <span className="mp-win-tally font-display tabular">
                        {winCount} 勝
                      </span>
                      {pub.subPhase === 'PICK' && (
                        <span
                          className="mp-prow-status"
                          data-done={submitted ? 'true' : undefined}
                        >
                          {submitted ? '已選擇' : '選擇中'}
                        </span>
                      )}
                      {pub.subPhase === 'REVEAL' && res && (
                        <span
                          className="mp-prow-rank font-display"
                          data-winner={isWinner ? 'true' : undefined}
                        >
                          {res.categoryName}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Showdown 5-Card Hand Strip ([2 picked] + [3 community]) */}
                  {pub.subPhase === 'REVEAL' && res && (
                    <div className="mp-prow-showdown">
                      <div className="mp-sd-five-cards">
                        {(res.pickedCards ??
                          (pickedPair && pub.gridCards
                            ? [pub.gridCards[pickedPair[0]], pub.gridCards[pickedPair[1]]]
                            : [])
                        ).map((c, i) => (
                          <MiniPokerCard key={`p-${i}`} card={c} size="sm" />
                        ))}
                        <span className="mp-sd-plus" aria-hidden="true">+</span>
                        {pub.communityCards.map((c, i) => (
                          <MiniPokerCard key={`c-${i}`} card={c} size="sm" />
                        ))}
                      </div>
                      {pickedPair && (
                        <span className="mp-sd-coords font-mono">
                          {String.fromCharCode(65 + pickedPair[0])}·
                          {String.fromCharCode(65 + pickedPair[1])}
                        </span>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {renderHandRanksModal()}
    </div>
  );
};
