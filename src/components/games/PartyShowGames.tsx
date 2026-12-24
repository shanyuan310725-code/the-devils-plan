import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp, Megaphone, Scissors } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine.ts';
import { DockedNumericKeypad } from '../DockedKeypad.tsx';
import { LockedBadge } from '../DpUiKit.tsx';
import type { GameViewProps } from './BrainMassGames.tsx';

// ==================== G06: 黃金估價師 (Auction Vault Showcase) ====================
export const GoldenAppraiserBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  controllerOnly,
  onAction,
}) => {
  const pub = room.gamePublicView as {
    round: number;
    maxRounds: number;
    mode: 'HIGHER_LOWER' | 'EXACT_BID';
    subPhase: 'PLAY' | 'REVEAL';
    item: {
      name: string;
      category: string;
      emoji: string;
      unitNote: string;
      realPrice: number | null;
    };
    decoyPrice: number;
    submittedIds: string[];
  };
  const priv = (room.gamePrivateView ?? {}) as {
    myChoice?: 'H' | 'L' | null;
    myBid?: number | null;
  };

  const [bidVal, setBidVal] = useState('');

  useEffect(() => {
    setBidVal('');
  }, [pub?.round]);

  if (!pub) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {!controllerOnly && (
        <div className="dp-table-metal" style={{ padding: 20, textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
            <span>
              第 {pub.round} / {pub.maxRounds} 品項 ·{' '}
              {pub.mode === 'HIGHER_LOWER' ? '高低鑑價' : '盲標競價（不超標最接近勝）'}
            </span>
            <span>已出價：{pub.submittedIds.length} 人</span>
          </div>

          <div
            style={{
              width: 84,
              height: 84,
              margin: '6px auto 10px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(207,165,74,0.22), rgba(14,11,24,0.9))',
              border: '1.5px solid var(--gold-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '2.5rem',
              boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
            }}
          >
            {pub.item.emoji}
          </div>

          <div className="font-serif-gold" style={{ fontSize: '0.74rem', fontWeight: 800 }}>
            {pub.item.category}
          </div>
          <h3 style={{ margin: '4px 0', fontSize: '1.32rem', fontWeight: 900 }}>{pub.item.name}</h3>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{pub.item.unitNote}</div>

          {pub.mode === 'HIGHER_LOWER' && (
            <div
              className="dp-stone-card"
              style={{
                display: 'inline-block',
                marginTop: 14,
                padding: '10px 24px',
                borderColor: 'var(--gold-border)',
              }}
            >
              <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>鑑定基準價</div>
              <div className="font-mono tabular" style={{ fontSize: '1.85rem', fontWeight: 900, color: 'var(--gold-100)' }}>
                NT$ {pub.decoyPrice.toLocaleString()}
              </div>
            </div>
          )}

          {pub.subPhase === 'REVEAL' && pub.item.realPrice !== null && (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              style={{
                marginTop: 14,
                padding: 12,
                borderRadius: 14,
                background: 'rgba(207,165,74,0.16)',
                border: '1px solid var(--gold-border-strong)',
              }}
            >
              <div style={{ fontSize: '0.76rem', color: 'var(--gold-300)', fontWeight: 800 }}>
                台灣官方真實定價
              </div>
              <div className="font-mono tabular" style={{ fontSize: '2rem', fontWeight: 900, color: 'var(--gold-100)' }}>
                NT$ {pub.item.realPrice.toLocaleString()}
              </div>
            </motion.div>
          )}
        </div>
      )}

      {!isTv && canAct && pub.subPhase === 'PLAY' && (
        pub.mode === 'HIGHER_LOWER' ? (
          priv.myChoice ? (
            <LockedBadge
              text={`已舉牌：${priv.myChoice === 'H' ? '真實售價更高 ▲' : '真實售價更低 ▼'}`}
            />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button
                type="button"
                className="btn-dp-gold"
                style={{ minHeight: 68, fontSize: '1.05rem' }}
                onClick={() => {
                  soundEngine.play('lock');
                  onAction({ choice: 'H' });
                }}
              >
                <ArrowUp size={20} />
                <span>真實售價更高</span>
              </button>
              <button
                type="button"
                className="btn-dp-stone"
                style={{
                  minHeight: 68,
                  fontSize: '1.05rem',
                  borderColor: 'rgba(56, 189, 248, 0.45)',
                  color: 'var(--accent-cobalt)',
                }}
                onClick={() => {
                  soundEngine.play('lock');
                  onAction({ choice: 'L' });
                }}
              >
                <ArrowDown size={20} />
                <span>真實售價更低</span>
              </button>
            </div>
          )
        ) : priv.myBid ? (
          <LockedBadge text={`已密封投標：NT$ ${priv.myBid.toLocaleString()}`} />
        ) : (
          <DockedNumericKeypad
            value={bidVal}
            onChange={setBidVal}
            maxLen={6}
            submitLabel="密封送出估價 (NT$)"
            onSubmit={() => {
              onAction({ bid: Number(bidVal) });
              setBidVal('');
            }}
          />
        )
      )}
    </div>
  );
};

// ==================== G07: 終極問答 (Engraved Cipher Plaques) ====================
export const UltimateQuizBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  controllerOnly,
  onAction,
}) => {
  const pub = room.gamePublicView as {
    round: number;
    maxRounds: number;
    subPhase: 'PLAY' | 'REVEAL';
    category: string;
    question: string;
    options: [string, string, string, string];
    answerIndex: number | null;
    explanation: string | null;
    submittedIds: string[];
    callOutOwnerId: string | null;
  };
  const priv = (room.gamePrivateView ?? {}) as {
    myAnswer?: number | null;
    usedFiftyFifty?: boolean;
    usedCallOut?: boolean;
    hiddenOptions?: number[];
  };

  if (!pub) return null;

  const caller = pub.callOutOwnerId
    ? room.players.find((p) => p.id === pub.callOutOwnerId)
    : null;

  return (
    <div className="dp-table-cipher" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
        <span>第 {pub.round} / {pub.maxRounds} 題 · {pub.category}</span>
        <span>已鎖定：{pub.submittedIds.length} 人</span>
      </div>

      {caller && (
        <div
          style={{
            padding: '7px 12px',
            borderRadius: 10,
            background: 'rgba(207,165,74,0.16)',
            border: '1px solid var(--gold-border)',
            color: 'var(--gold-300)',
            fontWeight: 800,
            fontSize: '0.82rem',
          }}
        >
          {caller.name} 已宣告 Call Out（本題 1.5 倍計分）。
        </div>
      )}

      {!controllerOnly && (
        <h3 style={{ margin: '2px 0 6px', fontSize: isTv ? '1.35rem' : '1.12rem', lineHeight: 1.58 }}>
          {pub.question}
        </h3>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: isTv ? '1fr 1fr' : '1fr', gap: 9 }}>
        {pub.options.map((opt, idx) => {
          const isHidden = priv.hiddenOptions?.includes(idx);
          const isMyAns = priv.myAnswer === idx;
          const isTruth = pub.answerIndex === idx;
          const letter = ['A', 'B', 'C', 'D'][idx];

          return (
            <motion.button
              key={idx}
              type="button"
              whileTap={!isTv && canAct && priv.myAnswer === null ? { scale: 0.98 } : undefined}
              disabled={
                isTv ||
                !canAct ||
                pub.subPhase !== 'PLAY' ||
                priv.myAnswer !== null ||
                Boolean(isHidden)
              }
              onClick={() => {
                soundEngine.play('lock');
                onAction({ option: idx });
              }}
              className="dp-stone-card"
              style={{
                minHeight: 56,
                padding: '11px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                textAlign: 'left',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.94rem',
                background: isTruth
                  ? 'rgba(52, 211, 153, 0.22)'
                  : isMyAns
                  ? 'rgba(207, 165, 74, 0.24)'
                  : undefined,
                borderColor: isTruth
                  ? 'var(--accent-emerald)'
                  : isMyAns
                  ? 'var(--gold-300)'
                  : undefined,
                opacity: isHidden ? 0.2 : 1,
                cursor:
                  !isTv && canAct && pub.subPhase === 'PLAY' && priv.myAnswer === null
                    ? 'pointer'
                    : 'default',
              }}
            >
              <span
                className="font-mono"
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  background: isMyAns ? 'var(--gold-300)' : 'rgba(207,165,74,0.14)',
                  color: isMyAns ? '#140e04' : 'var(--gold-300)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 900,
                  flexShrink: 0,
                }}
              >
                {letter}
              </span>
              <span>{isHidden ? '已由刪去法排除' : opt}</span>
            </motion.button>
          );
        })}
      </div>

      {!isTv && canAct && pub.subPhase === 'PLAY' && priv.myAnswer === null && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 4 }}>
          <button
            type="button"
            className="btn-dp-stone"
            disabled={Boolean(priv.usedFiftyFifty)}
            onClick={() => {
              soundEngine.play('flip');
              onAction({ lifeline: 'FIFTY_FIFTY' });
            }}
          >
            <Scissors size={15} />
            <span>1/2 刪去法 {priv.usedFiftyFifty ? '(已用)' : ''}</span>
          </button>
          <button
            type="button"
            className="btn-dp-stone"
            disabled={Boolean(priv.usedCallOut) || Boolean(pub.callOutOwnerId)}
            onClick={() => {
              soundEngine.play('fanfare');
              onAction({ lifeline: 'CALL_OUT' });
            }}
          >
            <Megaphone size={15} />
            <span>Call Out {priv.usedCallOut ? '(已用)' : ''}</span>
          </button>
        </div>
      )}

      {pub.subPhase === 'REVEAL' && pub.explanation && (
        <div
          className="dp-stone-card"
          style={{
            padding: 12,
            background: 'rgba(9, 7, 15, 0.72)',
            fontSize: '0.83rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.58,
          }}
        >
          解析：{pub.explanation}
        </div>
      )}
    </div>
  );
};
