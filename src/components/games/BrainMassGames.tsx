import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import type { ProjectedRoomView } from '../../../shared/types.ts';
import { soundEngine } from '../../audio/soundEngine.ts';
import { DockedNumericKeypad } from '../DockedKeypad.tsx';
import { LockedBadge } from '../DpUiKit.tsx';

export interface GameViewProps {
  room: ProjectedRoomView;
  isTv: boolean;
  canAct: boolean;
  controllerOnly?: boolean;
  onAction: (action: Record<string, unknown>) => void;
}

// CubeCountBoard has been extracted to ./CubeCountBoard.tsx (1:1 devilsplan.jaehan.blog 3-view UI)

// ==================== G03: 魔鬼的移除 (Engraved Number Tarot Slabs) ====================
export const RemoveOneBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  controllerOnly,
  onAction,
}) => {
  const pub = room.gamePublicView as {
    round: number;
    maxRounds: number;
    subPhase: 'PICK_TWO' | 'KEEP_ONE' | 'REVEAL';
    submittedTwoIds: string[];
    submittedKeepIds: string[];
    selectedTwo: Record<string, [number, number]> | null;
    keptOne: Record<string, number> | null;
    lastWinnerIds: string[];
    lastWinningCard: number | null;
  };
  const priv = (room.gamePrivateView ?? {}) as {
    hand?: number[];
    lockedCard?: number | null;
    playableCards?: number[];
    mySelectedTwo?: [number, number] | null;
    myKeptOne?: number | null;
  };

  const [twoPick, setTwoPick] = useState<number[]>([]);

  useEffect(() => {
    setTwoPick([]);
  }, [pub?.round, pub?.subPhase]);

  if (!pub) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {(!controllerOnly || pub.selectedTwo) && (
        <div className="dp-table-metal" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
            <span>第 {pub.round} / {pub.maxRounds} 回合 · 唯一最小數字獨贏</span>
            <span style={{ color: 'var(--gold-300)', fontWeight: 700 }}>
              {pub.subPhase === 'PICK_TWO'
                ? `暗選 2 張（${pub.submittedTwoIds.length} 人就緒）`
                : pub.subPhase === 'KEEP_ONE'
                ? `暗留 1 張出牌（${pub.submittedKeepIds.length} 人就緒）`
                : '開牌裁決'}
            </span>
          </div>

          {pub.selectedTwo ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 10 }}>
              {room.activeMatch?.participantIds.map((pid) => {
                const pl = room.players.find((p) => p.id === pid);
                const pair = pub.selectedTwo?.[pid];
                const kept = pub.keptOne?.[pid];
                const isWin = pub.lastWinnerIds.includes(pid);
                return (
                  <motion.div
                    layout
                    key={pid}
                    className="dp-stone-card"
                    style={{
                      padding: 11,
                      borderColor: isWin ? 'var(--gold-border-strong)' : undefined,
                      background: isWin ? 'rgba(207,165,74,0.14)' : undefined,
                    }}
                  >
                    <div style={{ fontSize: '0.8rem', fontWeight: 800, marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
                      <span>{pl?.name}</span>
                      {isWin && <Sparkles size={14} color="var(--gold-300)" />}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                      {pair?.map((num) => {
                        const chosen = kept === num;
                        const discarded = kept !== undefined && kept !== num;
                        return (
                          <div
                            key={num}
                            className="font-mono"
                            style={{
                              height: 52,
                              borderRadius: 10,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '1.25rem',
                              fontWeight: 900,
                              background: chosen
                                ? 'linear-gradient(145deg, #f3d993, #b98b2d)'
                                : 'linear-gradient(160deg, #251e3a, #151024)',
                              color: chosen ? '#140e04' : 'var(--gold-100)',
                              border: chosen
                                ? '1.5px solid #fff5d6'
                                : '1px solid rgba(207,165,74,0.36)',
                              opacity: discarded ? 0.26 : 1,
                            }}
                          >
                            {num}
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <div style={{ padding: '20px 10px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              全場玩家正在從手牌秘密挑選 2 張候選數字牌…
            </div>
          )}

          {pub.subPhase === 'REVEAL' && (
            <div style={{ marginTop: 12, textAlign: 'center', color: 'var(--gold-300)', fontWeight: 900 }}>
              {pub.lastWinnerIds.length > 0
                ? `唯一最小勝出牌 [${pub.lastWinningCard}] — ${pub.lastWinnerIds
                    .map((id) => room.players.find((p) => p.id === id)?.name)
                    .join('、')} 得分。`
                : '全數撞號。'}
            </div>
          )}
        </div>
      )}

      {/* Tactile Engraved Hand Tiles */}
      {!isTv && canAct && pub.subPhase === 'PICK_TWO' && (
        priv.mySelectedTwo ? (
          <LockedBadge text={`已暗選 [${priv.mySelectedTwo.join(' , ')}]，等待全場同時翻開`} />
        ) : (
          <div className="dp-stone-card" style={{ padding: 15 }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
              點選 2 張手牌亮出（帶鎖牌為上輪未打出、本輪冷卻中）：
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 9 }}>
              {(priv.hand ?? []).map((num) => {
                const isLocked =
                  priv.lockedCard === num &&
                  (priv.playableCards?.length ?? 0) >= 2 &&
                  !priv.playableCards?.includes(num);
                const active = twoPick.includes(num);
                return (
                  <motion.button
                    key={num}
                    type="button"
                    whileTap={!isLocked ? { scale: 0.94 } : undefined}
                    animate={{ y: active ? -5 : 0 }}
                    disabled={isLocked}
                    onClick={() => {
                      soundEngine.play('flip');
                      setTwoPick((prev) =>
                        prev.includes(num)
                          ? prev.filter((x) => x !== num)
                          : prev.length < 2
                          ? [...prev, num]
                          : [prev[1], num]
                      );
                    }}
                    className="font-mono"
                    style={{
                      height: 68,
                      borderRadius: 12,
                      position: 'relative',
                      background: active
                        ? 'linear-gradient(155deg, rgba(207,165,74,0.34), rgba(142,107,35,0.22))'
                        : 'linear-gradient(160deg, #241d38, #140f22)',
                      border: active
                        ? '2px solid var(--gold-300)'
                        : '1px solid rgba(207,165,74,0.28)',
                      color: isLocked ? 'var(--text-muted)' : 'var(--gold-100)',
                      fontSize: '1.4rem',
                      fontWeight: 900,
                      cursor: isLocked ? 'not-allowed' : 'pointer',
                      boxShadow: active ? '0 8px 18px rgba(207,165,74,0.25)' : '0 4px 10px rgba(0,0,0,0.4)',
                    }}
                  >
                    {num}
                    {isLocked && (
                      <Lock
                        size={13}
                        style={{ position: 'absolute', top: 6, right: 6, color: 'var(--accent-crimson)' }}
                      />
                    )}
                  </motion.button>
                );
              })}
            </div>
            <button
              type="button"
              className="btn-dp-gold"
              disabled={twoPick.length !== 2}
              style={{ width: '100%', marginTop: 12 }}
              onClick={() => {
                soundEngine.play('lock');
                onAction({ cards: twoPick });
              }}
            >
              公開亮出這 2 張牌
            </button>
          </div>
        )
      )}

      {!isTv && canAct && pub.subPhase === 'KEEP_ONE' && priv.mySelectedTwo && (
        priv.myKeptOne ? (
          <LockedBadge text={`已決定最終打出 [${priv.myKeptOne}]`} />
        ) : (
          <div className="dp-gold-featured-card" style={{ padding: 16 }}>
            <div style={{ fontSize: '0.84rem', color: 'var(--gold-300)', fontWeight: 800, marginBottom: 10, textAlign: 'center' }}>
              觀察全場亮牌後，秘密決定你要打出的 1 張：
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {priv.mySelectedTwo.map((num) => (
                <button
                  key={num}
                  type="button"
                  className="btn-dp-gold font-mono"
                  style={{ height: 66, fontSize: '1.5rem' }}
                  onClick={() => {
                    soundEngine.play('lock');
                    onAction({ keep: num });
                  }}
                >
                  打出 [{num}]
                </button>
              ))}
            </div>
          </div>
        )
      )}
    </div>
  );
};

// ==================== G04: 算式金字塔 (Connected Architectural Gold-Stone Pyramid SVG!) ====================
const PYRAMID_COORDS = [
  { x: 180, y: 54 }, // 0: Apex
  { x: 132, y: 126 }, // 1: Mid-Left
  { x: 228, y: 126 }, // 2: Mid-Right
  { x: 84, y: 198 }, // 3: Base-Left
  { x: 180, y: 198 }, // 4: Base-Center
  { x: 276, y: 198 }, // 5: Base-Right
];

const PYRAMID_CONDUITS: Array<[number, number]> = [
  [0, 1],
  [0, 2],
  [1, 2],
  [1, 3],
  [1, 4],
  [2, 4],
  [2, 5],
  [3, 4],
  [4, 5],
];

export const EquationPyramidBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  onAction,
}) => {
  const pub = room.gamePublicView as {
    round: number;
    maxRounds: number;
    subPhase: 'PLAY' | 'REVEAL';
    digits: number[];
    target: number;
    solvedIds: string[];
    sampleSolution: string | null;
  };
  const priv = (room.gamePrivateView ?? {}) as { myFormula?: string | null };

  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [op1, setOp1] = useState<'+' | '-' | '*' | '/'>('*');
  const [op2, setOp2] = useState<'+' | '-' | '*' | '/'>('+');

  useEffect(() => {
    setPickedIndices([]);
  }, [pub?.round]);

  if (!pub) return null;

  const toggleIdx = (idx: number) => {
    if (isTv || !canAct || pub.subPhase !== 'PLAY' || priv.myFormula) return;
    soundEngine.play('click');
    setPickedIndices((prev) =>
      prev.includes(idx)
        ? prev.filter((i) => i !== idx)
        : prev.length < 3
        ? [...prev, idx]
        : prev
    );
  };

  const opLabel = (o: string) => (o === '*' ? '×' : o === '/' ? '÷' : o);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="dp-table-slate" style={{ padding: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
          <span>第 {pub.round} / {pub.maxRounds} 局 · 先乘除後加減</span>
          <span>已解出：{pub.solvedIds.length} 人</span>
        </div>

        {/* Illuminated Target Medallion */}
        <div style={{ textAlign: 'center', marginTop: 6 }}>
          <div className="font-serif-gold" style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.2em' }}>
            TARGET NUMBER
          </div>
          <div
            className="font-mono tabular"
            style={{
              display: 'inline-block',
              marginTop: 4,
              padding: '4px 24px',
              borderRadius: 999,
              background: 'radial-gradient(circle, rgba(207,165,74,0.24), rgba(15,11,24,0.9))',
              border: '1.5px solid var(--gold-border-strong)',
              fontSize: '2.25rem',
              fontWeight: 900,
              color: 'var(--gold-100)',
              boxShadow: '0 0 24px rgba(207,165,74,0.22)',
            }}
          >
            {pub.target}
          </div>
        </div>

        {/* Connected Architectural Pyramid SVG */}
        <svg
          viewBox="0 0 360 246"
          style={{ width: '100%', maxWidth: 400, display: 'block', margin: '4px auto 0' }}
        >
          <defs>
            <linearGradient id="pyrStone" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2a2240" />
              <stop offset="100%" stopColor="#171226" />
            </linearGradient>
            <linearGradient id="pyrGoldActive" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f7e2a4" />
              <stop offset="100%" stopColor="#b8892b" />
            </linearGradient>
          </defs>

          {/* Outer Pyramid Triangle Aura */}
          <polygon
            points="180,12 324,228 36,228"
            fill="rgba(207, 165, 74, 0.03)"
            stroke="rgba(207, 165, 74, 0.18)"
            strokeWidth="1.2"
          />

          {/* Golden Energy Conduits Between Pyramid Nodes */}
          {PYRAMID_CONDUITS.map(([a, b], idx) => {
            const bothActive = pickedIndices.includes(a) && pickedIndices.includes(b);
            return (
              <line
                key={idx}
                x1={PYRAMID_COORDS[a].x}
                y1={PYRAMID_COORDS[a].y}
                x2={PYRAMID_COORDS[b].x}
                y2={PYRAMID_COORDS[b].y}
                stroke={bothActive ? '#ebd089' : 'rgba(207, 165, 74, 0.28)'}
                strokeWidth={bothActive ? '3' : '1.6'}
              />
            );
          })}

          {/* 6 Carved Hexagonal / Diamond Rune Tiles */}
          {PYRAMID_COORDS.map((pt, idx) => {
            const orderPos = pickedIndices.indexOf(idx);
            const selected = orderPos >= 0;
            return (
              <g
                key={idx}
                onClick={() => toggleIdx(idx)}
                style={{ cursor: !isTv && canAct && pub.subPhase === 'PLAY' ? 'pointer' : 'default' }}
              >
                <rect
                  x={pt.x - 27}
                  y={pt.y - 27}
                  width={54}
                  height={54}
                  rx={13}
                  fill={selected ? 'url(#pyrGoldActive)' : 'url(#pyrStone)'}
                  stroke={selected ? '#fff7dc' : 'rgba(218, 176, 82, 0.48)'}
                  strokeWidth={selected ? '2.4' : '1.5'}
                />
                <rect
                  x={pt.x - 22}
                  y={pt.y - 22}
                  width={44}
                  height={44}
                  rx={9}
                  fill="none"
                  stroke={selected ? 'rgba(20,14,4,0.28)' : 'rgba(255,255,255,0.06)'}
                  strokeWidth="1"
                />
                <text
                  x={pt.x}
                  y={pt.y + 8}
                  textAnchor="middle"
                  fill={selected ? '#140e04' : '#fbf1d4'}
                  fontFamily="var(--font-mono)"
                  fontSize="24"
                  fontWeight="900"
                >
                  {pub.digits[idx]}
                </text>
                {selected && (
                  <g>
                    <circle cx={pt.x + 20} cy={pt.y - 20} r="10" fill="#140e22" stroke="#ebd089" strokeWidth="1.5" />
                    <text
                      x={pt.x + 20}
                      y={pt.y - 16}
                      textAnchor="middle"
                      fill="#ebd089"
                      fontSize="10"
                      fontWeight="800"
                    >
                      {orderPos + 1}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {pub.subPhase === 'REVEAL' && (
          <div style={{ marginTop: 8, textAlign: 'center', color: 'var(--gold-300)', fontWeight: 900 }}>
            參考正解：{pub.sampleSolution}
          </div>
        )}
      </div>

      {/* Brass Equation Assembly Console */}
      {!isTv && canAct && pub.subPhase === 'PLAY' && (
        priv.myFormula ? (
          <LockedBadge text={`已成功破解：${priv.myFormula}`} />
        ) : (
          <div className="dp-stone-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              className="font-mono"
              style={{
                padding: '10px 14px',
                borderRadius: 12,
                background: 'rgba(8, 6, 15, 0.85)',
                border: '1px solid var(--gold-border)',
                textAlign: 'center',
                fontSize: '1.25rem',
                fontWeight: 900,
              }}
            >
              <span>{pickedIndices[0] !== undefined ? pub.digits[pickedIndices[0]] : '_'}</span>
              <span style={{ color: 'var(--gold-300)', margin: '0 10px' }}>{opLabel(op1)}</span>
              <span>{pickedIndices[1] !== undefined ? pub.digits[pickedIndices[1]] : '_'}</span>
              <span style={{ color: 'var(--gold-300)', margin: '0 10px' }}>{opLabel(op2)}</span>
              <span>{pickedIndices[2] !== undefined ? pub.digits[pickedIndices[2]] : '_'}</span>
              <span style={{ color: 'var(--text-muted)', margin: '0 8px' }}>=</span>
              <span style={{ color: 'var(--gold-300)' }}>{pub.target}</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div className="segmented-bar" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                {(['+', '-', '*', '/'] as const).map((o) => (
                  <button
                    key={o}
                    type="button"
                    className={`segment-btn ${op1 === o ? 'active' : ''}`}
                    onClick={() => setOp1(o)}
                  >
                    {opLabel(o)}
                  </button>
                ))}
              </div>
              <div className="segmented-bar" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                {(['+', '-', '*', '/'] as const).map((o) => (
                  <button
                    key={o}
                    type="button"
                    className={`segment-btn ${op2 === o ? 'active' : ''}`}
                    onClick={() => setOp2(o)}
                  >
                    {opLabel(o)}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
              <button type="button" className="btn-dp-stone" onClick={() => setPickedIndices([])}>
                重選磚塊
              </button>
              <button
                type="button"
                className="btn-dp-gold"
                disabled={pickedIndices.length !== 3}
                onClick={() => {
                  soundEngine.play('lock');
                  onAction({ indices: pickedIndices, op1, op2 });
                }}
              >
                提交金字塔算式
              </button>
            </div>
          </div>
        )
      )}
    </div>
  );
};

// ==================== G05: 數長方形 (Stone Number Mosaic + Visual Golden Bounding Rectangles!) ====================
interface MarkedRect {
  key: string;
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

export const RectangleCountBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  onAction,
}) => {
  const pub = room.gamePublicView as {
    round: number;
    maxRounds: number;
    subPhase: 'PLAY' | 'REVEAL';
    rows: number;
    cols: number;
    grid: Array<Array<number | null>>;
    targetSum: number;
    submittedIds: string[];
    exactAnswer: number | null;
  };
  const priv = (room.gamePrivateView ?? {}) as {
    mySubmission?: { guess: number; correct: boolean } | null;
  };

  const [inputVal, setInputVal] = useState('');
  const [anchorCell, setAnchorCell] = useState<[number, number] | null>(null);
  const [markedRects, setMarkedRects] = useState<MarkedRect[]>([]);

  useEffect(() => {
    setInputVal('');
    setAnchorCell(null);
    setMarkedRects([]);
  }, [pub?.round]);

  if (!pub) return null;

  const lastRect = markedRects[markedRects.length - 1] ?? null;

  const handleCellTap = (r: number, c: number) => {
    if (isTv) return;
    soundEngine.play('click');
    if (!anchorCell) {
      setAnchorCell([r, c]);
      return;
    }
    const r1 = Math.min(anchorCell[0], r);
    const r2 = Math.max(anchorCell[0], r);
    const c1 = Math.min(anchorCell[1], c);
    const c2 = Math.max(anchorCell[1], c);
    let sum = 0;
    let hasNum = false;
    for (let rr = r1; rr <= r2; rr++) {
      for (let cc = c1; cc <= c2; cc++) {
        const v = pub.grid[rr]?.[cc];
        if (v !== null && v !== undefined) {
          sum += v;
          hasNum = true;
        }
      }
    }
    const key = `${r1},${c1}-${r2},${c2}`;
    if (hasNum && sum === pub.targetSum && !markedRects.some((m) => m.key === key)) {
      soundEngine.play('flip');
      setMarkedRects((prev) => [...prev, { key, r1, c1, r2, c2 }]);
    }
    setAnchorCell(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="dp-table-slate" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            第 {pub.round} / {pub.maxRounds} 題 · 已提交 {pub.submittedIds.length} 人
          </span>
          <span className="piece-chip" style={{ fontSize: '0.88rem', padding: '4px 12px' }}>
            TARGET = {pub.targetSum}
          </span>
        </div>

        {/* Carved Stone Number Matrix */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${pub.cols}, 1fr)`,
            gap: 8,
            maxWidth: 360,
            margin: '0 auto',
            padding: 10,
            borderRadius: 14,
            background: 'rgba(9, 7, 16, 0.72)',
            border: '1px solid rgba(207, 165, 74, 0.25)',
          }}
        >
          {pub.grid.map((row, rIdx) =>
            row.map((val, cIdx) => {
              const isAnchor = anchorCell?.[0] === rIdx && anchorCell?.[1] === cIdx;
              const inLastMarked =
                lastRect &&
                rIdx >= lastRect.r1 &&
                rIdx <= lastRect.r2 &&
                cIdx >= lastRect.c1 &&
                cIdx <= lastRect.c2;

              return (
                <motion.button
                  key={`${rIdx}-${cIdx}`}
                  type="button"
                  whileTap={!isTv ? { scale: 0.94 } : undefined}
                  onClick={() => handleCellTap(rIdx, cIdx)}
                  className="font-mono"
                  style={{
                    height: 56,
                    borderRadius: 10,
                    fontSize: '1.25rem',
                    fontWeight: 900,
                    background: isAnchor
                      ? 'rgba(207, 165, 74, 0.36)'
                      : inLastMarked
                      ? 'rgba(52, 211, 153, 0.2)'
                      : val === null
                      ? 'rgba(255, 255, 255, 0.02)'
                      : 'linear-gradient(160deg, #241d38, #161124)',
                    border: isAnchor
                      ? '2px solid var(--gold-300)'
                      : inLastMarked
                      ? '1.5px solid var(--accent-emerald)'
                      : val === null
                      ? '1px dashed rgba(196, 182, 235, 0.12)'
                      : '1px solid rgba(207, 165, 74, 0.28)',
                    color: val === null ? 'transparent' : 'var(--gold-100)',
                    cursor: isTv ? 'default' : 'pointer',
                  }}
                >
                  {val ?? '·'}
                </motion.button>
              );
            })
          )}
        </div>

        {/* Local Scratchpad Bar (matching devilsplan.jaehan.blog Rectangle Count!) */}
        {!isTv && pub.subPhase === 'PLAY' && (
          <div
            style={{
              marginTop: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
              padding: '9px 12px',
              borderRadius: 12,
              background: 'rgba(11, 8, 19, 0.72)',
              border: '1px solid var(--border-stone)',
              fontSize: '0.8rem',
            }}
          >
            <span>
              已標記矩形：
              <strong className="font-mono" style={{ color: 'var(--gold-300)', fontSize: '0.96rem', marginLeft: 5 }}>
                {markedRects.length}
              </strong>{' '}
              個 <span style={{ color: 'var(--text-muted)' }}>（點對角自動驗證總和）</span>
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn-dp-stone"
                style={{ minHeight: 30, padding: '3px 9px', fontSize: '0.74rem' }}
                onClick={() => setInputVal(String(markedRects.length))}
              >
                帶入答案
              </button>
              <button
                type="button"
                className="btn-dp-stone"
                style={{ minHeight: 30, padding: '3px 8px' }}
                onClick={() => setMarkedRects((p) => p.slice(0, -1))}
                title="復原上一個標記"
              >
                <RotateCcw size={13} />
              </button>
              <button
                type="button"
                className="btn-dp-stone"
                style={{ minHeight: 30, padding: '3px 8px' }}
                onClick={() => setMarkedRects([])}
                title="全部清除"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        )}

        {pub.subPhase === 'REVEAL' && (
          <div style={{ marginTop: 12, textAlign: 'center', fontSize: '1.3rem', fontWeight: 900, color: 'var(--gold-300)' }}>
            正解長方形總數：{pub.exactAnswer} 個
          </div>
        )}
      </div>

      {!isTv && canAct && pub.subPhase === 'PLAY' && (
        priv.mySubmission ? (
          <LockedBadge text={`已鎖定搶答：${priv.mySubmission.guess} 個長方形`} />
        ) : (
          <DockedNumericKeypad
            value={inputVal}
            onChange={setInputVal}
            maxLen={2}
            submitLabel="搶答提交長方形總數"
            onSubmit={() => {
              onAction({ guess: Number(inputVal) });
              setInputVal('');
            }}
          />
        )
      )}
    </div>
  );
};
