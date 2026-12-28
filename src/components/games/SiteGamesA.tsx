import React, { useEffect, useState } from 'react';
import {
  ArrowRightIcon,
  BellIcon,
  CheckCircleIcon,
  CheckIcon,
  MinusIcon,
  PlusIcon,
  RefreshIcon,
  TrashIcon,
  XIcon,
} from '@master/icons-react/20/soft';
import type { ProjectedRoomView } from '../../../shared/types.ts';
import { soundEngine } from '../../audio/soundEngine.ts';
import { LockedBadge } from '../DpUiKit.tsx';
import type { GameViewProps } from './BrainMassGames.tsx';

// ==================== Shared Helpers ====================

function getPlayerName(room: ProjectedRoomView, playerId: string | null | undefined): string {
  if (!playerId) return '玩家';
  return room.players.find((p) => p.id === playerId)?.name ?? '玩家';
}

function useIntervalNow(active: boolean, intervalMs: number): number {
  const [nowTs, setNowTs] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      setNowTs(Date.now());
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [active, intervalMs]);
  return nowTs;
}

// SecretCodeBoard has been extracted to ./SecretCodeBoard.tsx (1:1 devilsplan.jaehan.blog UI)

// FenceLoopBoard has been extracted to ./FenceLoopBoard.tsx (1:1 devilsplan.jaehan.blog 3-view UI)

// ==================== G14: 小豬撲滿 (PiggyBankBoard) ====================

type CoinColor = 'black' | 'white';

interface PlayerPiggySlot {
  bottomPiggyId: number;
  topPiggyId: number | null;
}

interface PiggyInsertRecord {
  playerId: string;
  piggyId: number;
  addBlack: number;
  addWhite: number;
  toPlayerId: string;
}

interface PiggyClaimRecord {
  playerId: string;
  piggyId: number;
  color: CoinColor;
  count: number;
}

interface PiggyRevealRecord {
  piggyId: number;
  black: number;
  white: number;
  doubterId?: string;
  speakerId?: string;
  doubtSuccess?: boolean;
  summary: string;
}

interface PiggyBankPublicView {
  turn: number;
  targetScore: number;
  subPhase: 'INSERT_PASS' | 'SPEAK' | 'DOUBT_WINDOW' | 'CHALLENGE' | 'REVEAL';
  phaseEndsAt: number;
  activePlayerId: string;
  slots: Record<string, PlayerPiggySlot>;
  expectedColor: CoinColor;
  lastInsert: PiggyInsertRecord | null;
  currentClaim: PiggyClaimRecord | null;
  doubtPassedIds: string[];
  resetVoterIds: string[];
  challengePlayerId: string | null;
  lastReveal: PiggyRevealRecord | null;
  scores: Record<string, number>;
  historyLog: string[];
}

interface PiggyBankPrivateView {
  isMyTurn?: boolean;
  canDoubt?: boolean;
  hasVotedReset?: boolean;
}

const CoinDot: React.FC<{ color: CoinColor; size?: number }> = ({ color, size = 11 }) => (
  <span
    style={{
      width: size,
      height: size,
      borderRadius: 999,
      display: 'inline-block',
      flexShrink: 0,
      background: color === 'black' ? '#14141c' : '#f4f1fa',
      border: color === 'black' ? '1.5px solid #94a3b8' : '1.5px solid #cbd5e1',
      boxShadow: color === 'white' ? '0 0 6px rgba(244, 241, 250, 0.35)' : 'none',
    }}
  />
);

const PiggySlotBadge: React.FC<{
  piggyId: number | null;
  label: string;
  highlighted?: boolean;
}> = ({ piggyId, label, highlighted }) => (
  <div
    style={{
      padding: '8px 10px',
      borderRadius: 11,
      background: piggyId
        ? highlighted
          ? 'linear-gradient(160deg, rgba(214, 180, 106, 0.22) 0%, #171720 100%)'
          : '#171720'
        : 'rgba(11, 11, 16, 0.55)',
      border: piggyId
        ? highlighted
          ? '1.5px solid #d6b46a'
          : '1px solid #252530'
        : '1px dashed #252530',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      minHeight: 42,
    }}
  >
    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>{label}</span>
    {piggyId ? (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span
          className="font-mono tabular"
          style={{
            padding: '2px 7px',
            borderRadius: 6,
            background: highlighted ? 'rgba(214, 180, 106, 0.24)' : 'rgba(139, 92, 246, 0.16)',
            color: highlighted ? '#fbf1d4' : '#c4b5fd',
            fontSize: '0.78rem',
            fontWeight: 800,
          }}
        >
          #{piggyId}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
          <CoinDot color="black" size={9} />
          <CoinDot color="white" size={9} />
        </span>
      </div>
    ) : (
      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>空位</span>
    )}
  </div>
);

const PiggyInsertPanel: React.FC<{
  pub: PiggyBankPublicView;
  room: ProjectedRoomView;
  onAction: (action: Record<string, unknown>) => void;
}> = ({ pub, room, onAction }) => {
  const others = room.players.filter((p) => p.id !== room.selfId);
  const [addBlack, setAddBlack] = useState(1);
  const [addWhite, setAddWhite] = useState(0);
  const [targetPlayerId, setTargetPlayerId] = useState(others[0]?.id ?? '');

  const mySlot = room.selfId ? pub.slots[room.selfId] : undefined;
  const total = addBlack + addWhite;
  const valid = total >= 1 && total <= 5 && Boolean(targetPlayerId);

  const adjust = (which: CoinColor, delta: number) => {
    soundEngine.play('click');
    if (which === 'black') {
      const next = Math.max(0, Math.min(5, addBlack + delta));
      if (next + addWhite <= 5) setAddBlack(next);
    } else {
      const next = Math.max(0, Math.min(5, addWhite + delta));
      if (addBlack + next <= 5) setAddWhite(next);
    }
  };

  return (
    <div
      className="dp-gold-featured-card"
      style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: '0.92rem', fontWeight: 800, color: '#d6b46a' }}>
          向底部撲滿 {mySlot ? `#${mySlot.bottomPiggyId}` : ''} 投入硬幣並傳遞
        </span>
        <span className="font-mono tabular" style={{ fontSize: '0.78rem', color: total >= 1 && total <= 5 ? '#10b981' : '#ef4444' }}>
          合計 {total} / 5 枚（需 1–5 枚）
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
        {/* Black Coin Counter */}
        <div
          style={{
            background: '#171720',
            border: '1px solid #252530',
            borderRadius: 12,
            padding: '10px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: '0.86rem' }}>
            <CoinDot color="black" size={13} />
            <span>黑幣</span>
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn-dp-stone"
              style={{ minHeight: 34, width: 34, padding: 0 }}
              aria-label="減少黑幣"
              disabled={addBlack <= 0}
              onClick={() => adjust('black', -1)}
            >
              <MinusIcon />
            </button>
            <span className="font-mono tabular" style={{ minWidth: 20, textAlign: 'center', fontWeight: 900, fontSize: '1.05rem' }}>
              {addBlack}
            </span>
            <button
              type="button"
              className="btn-dp-stone"
              style={{ minHeight: 34, width: 34, padding: 0 }}
              aria-label="增加黑幣"
              disabled={total >= 5}
              onClick={() => adjust('black', 1)}
            >
              <PlusIcon />
            </button>
          </div>
        </div>

        {/* White Coin Counter */}
        <div
          style={{
            background: '#171720',
            border: '1px solid #252530',
            borderRadius: 12,
            padding: '10px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: '0.86rem' }}>
            <CoinDot color="white" size={13} />
            <span>白幣</span>
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn-dp-stone"
              style={{ minHeight: 34, width: 34, padding: 0 }}
              aria-label="減少白幣"
              disabled={addWhite <= 0}
              onClick={() => adjust('white', -1)}
            >
              <MinusIcon />
            </button>
            <span className="font-mono tabular" style={{ minWidth: 20, textAlign: 'center', fontWeight: 900, fontSize: '1.05rem' }}>
              {addWhite}
            </span>
            <button
              type="button"
              className="btn-dp-stone"
              style={{ minHeight: 34, width: 34, padding: 0 }}
              aria-label="增加白幣"
              disabled={total >= 5}
              onClick={() => adjust('white', 1)}
            >
              <PlusIcon />
            </button>
          </div>
        </div>
      </div>

      {/* Target Player Picker */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
          選擇傳遞對象
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
          {others.map((p) => {
            const active = targetPlayerId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                className="btn-dp-stone"
                style={{
                  minHeight: 38,
                  padding: '6px 13px',
                  borderColor: active ? '#8b5cf6' : '#252530',
                  background: active ? 'rgba(139, 92, 246, 0.24)' : '#171720',
                  color: active ? '#f4f1fa' : 'var(--text-secondary)',
                }}
                onClick={() => {
                  soundEngine.play('click');
                  setTargetPlayerId(p.id);
                }}
              >
                {p.name}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        className="btn-dp-gold"
        disabled={!valid}
        onClick={() => {
          soundEngine.play('lock');
          onAction({ type: 'INSERT_AND_PASS', addBlack, addWhite, targetPlayerId });
        }}
      >
        <ArrowRightIcon />
        <span>投入硬幣並傳遞給 {getPlayerName(room, targetPlayerId)}</span>
      </button>
    </div>
  );
};

const PiggySpeakPanel: React.FC<{
  pub: PiggyBankPublicView;
  room: ProjectedRoomView;
  onAction: (action: Record<string, unknown>) => void;
}> = ({ pub, room, onAction }) => {
  const [count, setCount] = useState(2);
  const mySlot = room.selfId ? pub.slots[room.selfId] : undefined;
  const targetPiggyId = mySlot ? (mySlot.topPiggyId ?? mySlot.bottomPiggyId) : null;
  const colorLabel = pub.expectedColor === 'black' ? '黑幣' : '白幣';

  return (
    <div
      className="dp-gold-featured-card"
      style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CoinDot color={pub.expectedColor} size={14} />
          <span style={{ fontSize: '0.94rem', fontWeight: 800, color: '#d6b46a' }}>
            請宣告 {targetPiggyId ? `#${targetPiggyId}` : ''} 撲滿內的「{colorLabel}」總數
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <button
          type="button"
          className="btn-dp-stone"
          style={{ minHeight: 40, padding: '6px 11px' }}
          onClick={() => setCount((c) => Math.max(0, c - 5))}
        >
          -5
        </button>
        <button
          type="button"
          className="btn-dp-stone"
          style={{ minHeight: 40, width: 40, padding: 0 }}
          aria-label="減少 1"
          onClick={() => setCount((c) => Math.max(0, c - 1))}
        >
          <MinusIcon />
        </button>
        <input
          type="number"
          min={0}
          max={200}
          value={count}
          onChange={(e) => {
            const v = Number.parseInt(e.target.value, 10);
            setCount(Number.isNaN(v) ? 0 : Math.max(0, Math.min(200, v)));
          }}
          className="font-mono tabular"
          style={{
            width: 84,
            height: 42,
            textAlign: 'center',
            borderRadius: 10,
            background: '#0b0b10',
            border: '1px solid #d6b46a',
            color: '#fbf1d4',
            fontSize: '1.15rem',
            fontWeight: 900,
          }}
        />
        <button
          type="button"
          className="btn-dp-stone"
          style={{ minHeight: 40, width: 40, padding: 0 }}
          aria-label="增加 1"
          onClick={() => setCount((c) => Math.min(200, c + 1))}
        >
          <PlusIcon />
        </button>
        <button
          type="button"
          className="btn-dp-stone"
          style={{ minHeight: 40, padding: '6px 11px' }}
          onClick={() => setCount((c) => Math.min(200, c + 5))}
        >
          +5
        </button>

        <button
          type="button"
          className="btn-dp-gold"
          style={{ marginLeft: 'auto' }}
          onClick={() => {
            soundEngine.play('lock');
            onAction({ type: 'SPEAK_CLAIM', count });
          }}
        >
          <CheckIcon />
          <span>宣告 {count} 枚{colorLabel}</span>
        </button>
      </div>
    </div>
  );
};

const PiggyChallengePanel: React.FC<{
  piggyIds: number[];
  onAction: (action: Record<string, unknown>) => void;
}> = ({ piggyIds, onAction }) => {
  const [guesses, setGuesses] = useState<Record<string, { black: number; white: number }>>(() => {
    const init: Record<string, { black: number; white: number }> = {};
    for (const id of piggyIds) {
      init[String(id)] = { black: 1, white: 1 };
    }
    return init;
  });

  const updateGuess = (id: number, field: CoinColor, val: number) => {
    const clamped = Number.isNaN(val) ? 0 : Math.max(0, Math.min(200, val));
    setGuesses((prev) => ({
      ...prev,
      [String(id)]: {
        ...(prev[String(id)] ?? { black: 1, white: 1 }),
        [field]: clamped,
      },
    }));
  };

  return (
    <div
      className="dp-gold-featured-card"
      style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}
    >
      <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#d6b46a' }}>
        重置表決已達門檻：可接受重置，或挑戰猜測場上所有撲滿內容（全對 +3 分，有誤 -2 分）
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
        {piggyIds.map((pid) => {
          const cur = guesses[String(pid)] ?? { black: 1, white: 1 };
          return (
            <div
              key={pid}
              style={{
                background: '#171720',
                border: '1px solid #252530',
                borderRadius: 11,
                padding: '9px 11px',
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
              }}
            >
              <span className="font-mono" style={{ fontSize: '0.82rem', fontWeight: 800, color: '#c4b5fd' }}>
                撲滿 #{pid}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.78rem' }}>
                  <CoinDot color="black" size={10} />
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={cur.black}
                    onChange={(e) => updateGuess(pid, 'black', Number.parseInt(e.target.value, 10))}
                    className="font-mono tabular"
                    style={{
                      width: 52,
                      height: 32,
                      textAlign: 'center',
                      borderRadius: 8,
                      background: '#0b0b10',
                      border: '1px solid #3a3a4c',
                      color: '#f4f1fa',
                      fontWeight: 800,
                    }}
                  />
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.78rem' }}>
                  <CoinDot color="white" size={10} />
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={cur.white}
                    onChange={(e) => updateGuess(pid, 'white', Number.parseInt(e.target.value, 10))}
                    className="font-mono tabular"
                    style={{
                      width: 52,
                      height: 32,
                      textAlign: 'center',
                      borderRadius: 8,
                      background: '#0b0b10',
                      border: '1px solid #3a3a4c',
                      color: '#f4f1fa',
                      fontWeight: 800,
                    }}
                  />
                </label>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'flex-end' }}>
        <button
          type="button"
          className="btn-dp-stone"
          onClick={() => {
            soundEngine.play('click');
            onAction({ type: 'ACCEPT_RESET' });
          }}
        >
          <RefreshIcon />
          <span>同意重置</span>
        </button>
        <button
          type="button"
          className="btn-dp-gold"
          onClick={() => {
            soundEngine.play('lock');
            onAction({ type: 'CHALLENGE_ALL', guesses });
          }}
        >
          <CheckIcon />
          <span>提交全場挑戰</span>
        </button>
      </div>
    </div>
  );
};

export const PiggyBankBoard: React.FC<GameViewProps> = ({ room, isTv, canAct, onAction }) => {
  const pub = room.gamePublicView as PiggyBankPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as PiggyBankPrivateView;
  const nowTs = useIntervalNow(Boolean(pub), 250);
  if (!pub) return null;

  const remainSec = Math.max(0, Math.ceil((pub.phaseEndsAt - nowTs) / 1000));
  const isUrgent = remainSec <= 10 && pub.subPhase !== 'REVEAL';

  const activePiggyIds = Array.from(
    new Set(
      Object.values(pub.slots).flatMap((slot) =>
        slot.topPiggyId !== null ? [slot.bottomPiggyId, slot.topPiggyId] : [slot.bottomPiggyId]
      )
    )
  ).sort((a, b) => a - b);

  const highlightPiggyId =
    pub.currentClaim?.piggyId ?? pub.lastInsert?.piggyId ?? pub.lastReveal?.piggyId ?? null;
  const resetThreshold = Math.max(1, room.players.length - 1);
  const canRequestReset =
    canAct &&
    !isTv &&
    !priv.hasVotedReset &&
    (pub.subPhase === 'INSERT_PASS' || pub.subPhase === 'SPEAK' || pub.subPhase === 'DOUBT_WINDOW');

  const phaseText: Record<PiggyBankPublicView['subPhase'], string> = {
    INSERT_PASS: `投入與傳遞（${getPlayerName(room, pub.activePlayerId)}）`,
    SPEAK: `宣告硬幣數量（${getPlayerName(room, pub.activePlayerId)}）`,
    DOUBT_WINDOW: '質疑判定窗口',
    CHALLENGE: `重置挑戰抉擇（${getPlayerName(room, pub.challengePlayerId)}）`,
    REVEAL: '開箱驗證結果',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        className="dp-table-metal"
        style={{
          padding: isTv ? '18px 22px' : '14px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        {/* Top Meta */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <span
              className="font-mono tabular"
              style={{
                padding: '3px 10px',
                borderRadius: 999,
                background: 'rgba(139, 92, 246, 0.18)',
                border: '1px solid rgba(196, 181, 253, 0.36)',
                color: '#c4b5fd',
                fontSize: '0.78rem',
                fontWeight: 800,
              }}
            >
              第 {pub.turn} 回合 · 目標 {pub.targetScore} 分
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '3px 10px',
                borderRadius: 999,
                background: '#171720',
                border: '1px solid #252530',
                fontSize: '0.78rem',
                fontWeight: 700,
              }}
            >
              <CoinDot color={pub.expectedColor} size={10} />
              <span>本輪宣告：{pub.expectedColor === 'black' ? '黑幣' : '白幣'}</span>
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '0.82rem', color: '#d6b46a', fontWeight: 700 }}>
              {phaseText[pub.subPhase]}
            </span>
            <span
              className="font-mono tabular"
              style={{
                padding: '3px 9px',
                borderRadius: 999,
                background: isUrgent ? 'rgba(239, 68, 68, 0.18)' : '#171720',
                border: isUrgent
                  ? '1px solid rgba(248, 113, 113, 0.55)'
                  : '1px solid rgba(214, 180, 106, 0.32)',
                color: isUrgent ? '#fca5a5' : '#fbf1d4',
                fontSize: '0.76rem',
                fontWeight: 800,
              }}
            >
              {remainSec}s
            </span>
          </div>
        </div>

        {/* Last Insert Banner */}
        {pub.lastInsert && (
          <div
            style={{
              padding: '9px 12px',
              borderRadius: 11,
              background: '#171720',
              border: '1px solid #252530',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              fontSize: '0.82rem',
            }}
          >
            <span>
              <strong style={{ color: '#c4b5fd' }}>{getPlayerName(room, pub.lastInsert.playerId)}</strong>{' '}
              向 <span className="font-mono">#{pub.lastInsert.piggyId}</span> 投入並傳遞給{' '}
              <strong style={{ color: '#fbf1d4' }}>{getPlayerName(room, pub.lastInsert.toPlayerId)}</strong>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }} className="font-mono tabular">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <CoinDot color="black" size={10} /> +{pub.lastInsert.addBlack}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <CoinDot color="white" size={10} /> +{pub.lastInsert.addWhite}
              </span>
            </span>
          </div>
        )}

        {/* Current Claim Banner */}
        {pub.currentClaim && (
          <div
            className="dp-gold-featured-card"
            style={{
              padding: '12px 15px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <CoinDot color={pub.currentClaim.color} size={15} />
              <span style={{ fontSize: isTv ? '1.06rem' : '0.94rem', fontWeight: 900, color: '#fbf1d4' }}>
                {getPlayerName(room, pub.currentClaim.playerId)} 宣稱 #{pub.currentClaim.piggyId} 撲滿內有{' '}
                <span className="font-mono tabular" style={{ color: '#d6b46a' }}>
                  {pub.currentClaim.count}
                </span>{' '}
                枚{pub.currentClaim.color === 'black' ? '黑幣' : '白幣'}
              </span>
            </div>
            {pub.subPhase === 'DOUBT_WINDOW' && (
              <span className="font-mono tabular" style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                已選擇不質疑：{pub.doubtPassedIds.length} / {Math.max(0, room.players.length - 1)}
              </span>
            )}
          </div>
        )}

        {/* Reveal Result Banner */}
        {pub.subPhase === 'REVEAL' && pub.lastReveal && (
          <div
            style={{
              padding: '12px 15px',
              borderRadius: 12,
              background: pub.lastReveal.doubtSuccess
                ? 'rgba(16, 185, 129, 0.14)'
                : 'rgba(239, 68, 68, 0.14)',
              border: `1px solid ${
                pub.lastReveal.doubtSuccess ? 'rgba(16, 185, 129, 0.48)' : 'rgba(239, 68, 68, 0.45)'
              }`,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#f4f1fa' }}>
              {pub.lastReveal.summary}
            </div>
            <div className="font-mono tabular" style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              <span>#{pub.lastReveal.piggyId} 實際內容：</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <CoinDot color="black" size={11} /> 黑幣 {pub.lastReveal.black} 枚
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <CoinDot color="white" size={11} /> 白幣 {pub.lastReveal.white} 枚
              </span>
            </div>
          </div>
        )}

        {/* Players & Piggy Slots Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isTv
              ? 'repeat(auto-fit, minmax(210px, 1fr))'
              : 'repeat(auto-fit, minmax(156px, 1fr))',
            gap: 9,
          }}
        >
          {room.players.map((p) => {
            const slot = pub.slots[p.id];
            const isActive =
              pub.subPhase === 'CHALLENGE'
                ? pub.challengePlayerId === p.id
                : pub.activePlayerId === p.id;
            const score = pub.scores[p.id] ?? 0;

            return (
              <div
                key={p.id}
                style={{
                  background: isActive ? 'rgba(139, 92, 246, 0.12)' : '#12121a',
                  border: isActive ? '1.5px solid #8b5cf6' : '1px solid #252530',
                  borderRadius: 14,
                  padding: '10px 11px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span
                    style={{
                      fontSize: '0.86rem',
                      fontWeight: 800,
                      color: isActive ? '#c4b5fd' : 'var(--text-primary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {p.name}
                    {p.id === room.selfId ? '（你）' : ''}
                  </span>
                  <span
                    className="font-mono tabular"
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      color: score > 0 ? '#d6b46a' : score < 0 ? '#fca5a5' : 'var(--text-secondary)',
                    }}
                  >
                    {score} 分
                  </span>
                </div>

                <PiggySlotBadge
                  piggyId={slot?.topPiggyId ?? null}
                  label="上層接收"
                  highlighted={slot?.topPiggyId !== null && slot?.topPiggyId === highlightPiggyId}
                />
                <PiggySlotBadge
                  piggyId={slot?.bottomPiggyId ?? null}
                  label="下層待傳"
                  highlighted={slot?.bottomPiggyId === highlightPiggyId}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Phase Interactive Controls */}
      {!isTv && canAct && pub.subPhase === 'INSERT_PASS' && priv.isMyTurn && (
        <PiggyInsertPanel
          key={`ins-${pub.turn}-${pub.activePlayerId}`}
          pub={pub}
          room={room}
          onAction={onAction}
        />
      )}

      {!isTv && canAct && pub.subPhase === 'SPEAK' && priv.isMyTurn && (
        <PiggySpeakPanel
          key={`spk-${pub.turn}-${pub.activePlayerId}`}
          pub={pub}
          room={room}
          onAction={onAction}
        />
      )}

      {!isTv && canAct && pub.subPhase === 'DOUBT_WINDOW' && priv.canDoubt && (
        <div
          className="dp-stone-card"
          style={{
            padding: '14px 16px',
            display: 'grid',
            gridTemplateColumns: '1.35fr 1fr',
            gap: 10,
          }}
        >
          <button
            type="button"
            style={{
              minHeight: 52,
              borderRadius: 12,
              border: '1px solid rgba(252, 165, 165, 0.5)',
              background: 'linear-gradient(135deg, #ef4444 0%, #991b1b 100%)',
              color: '#fff',
              fontSize: '0.98rem',
              fontWeight: 900,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              boxShadow: '0 8px 22px rgba(239, 68, 68, 0.3)',
            }}
            onClick={() => {
              soundEngine.play('boom');
              onAction({ type: 'DOUBT' });
            }}
          >
            <BellIcon />
            <span>按鈴質疑</span>
          </button>

          <button
            type="button"
            className="btn-dp-stone"
            style={{ minHeight: 52 }}
            onClick={() => {
              soundEngine.play('click');
              onAction({ type: 'PASS_DOUBT' });
            }}
          >
            <CheckIcon />
            <span>不質疑</span>
          </button>
        </div>
      )}

      {!isTv && canAct && pub.subPhase === 'CHALLENGE' && pub.challengePlayerId === room.selfId && (
        <PiggyChallengePanel
          key={`chl-${pub.turn}-${activePiggyIds.join('-')}`}
          piggyIds={activePiggyIds}
          onAction={onAction}
        />
      )}

      {/* Reset Vote Strip + History Log */}
      <div
        className="dp-stone-card"
        style={{
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-secondary)' }}>
            場上紀錄（每個新撲滿初始為黑 1、白 1）
          </span>
          {!isTv &&
            (pub.subPhase === 'INSERT_PASS' ||
              pub.subPhase === 'SPEAK' ||
              pub.subPhase === 'DOUBT_WINDOW') && (
              <button
                type="button"
                className="btn-dp-stone"
                style={{ minHeight: 34, padding: '5px 11px', fontSize: '0.76rem' }}
                disabled={!canRequestReset}
                onClick={() => {
                  soundEngine.play('click');
                  onAction({ type: 'REQUEST_RESET' });
                }}
              >
                <RefreshIcon />
                <span>
                  {priv.hasVotedReset
                    ? `已投票重置（${pub.resetVoterIds.length}/${resetThreshold}）`
                    : `請求重置（${pub.resetVoterIds.length}/${resetThreshold}）`}
                </span>
              </button>
            )}
        </div>

        <div
          style={{
            maxHeight: 145,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 5,
            paddingRight: 4,
          }}
        >
          {[...pub.historyLog].reverse().map((line, i) => (
            <div
              key={i}
              style={{
                fontSize: '0.78rem',
                lineHeight: 1.45,
                color: i === 0 ? 'var(--text-primary)' : 'var(--text-secondary)',
                padding: '5px 8px',
                borderRadius: 8,
                background: i === 0 ? 'rgba(139, 92, 246, 0.1)' : 'rgba(11, 11, 16, 0.5)',
              }}
            >
              {line}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ==================== G16: 隱藏詞 (HiddenWordBoard) ====================

interface HiddenWordHint {
  stage: number;
  word: string;
  similarity: number;
  auto?: boolean;
}

interface HiddenWordGuessResult {
  playerId: string;
  word: string;
  correct: boolean;
}

interface HiddenWordPublicView {
  round: number;
  maxRounds: number;
  multiplier: number;
  subPhase: 'PICK_WORD' | 'HINT' | 'GUESS' | 'STAGE_REVEAL';
  phaseEndsAt: number;
  presenterId: string | null;
  stage: number;
  maxStages: number;
  maxHints: number;
  hints: HiddenWordHint[];
  pickedWordIds: string[];
  guessedIds: string[];
  revealedGuesses: HiddenWordGuessResult[] | null;
  revealedSecret: string | null;
  scores: Record<string, number>;
  turnIndex: number;
  totalTurns: number;
}

interface HiddenWordPrivateView {
  envelope?: string[];
  chosenWords?: string[];
  myHiddenWord?: string | null;
  myGuess?: string | null;
}

const HiddenWordPickerInner: React.FC<{
  envelope: string[];
  onSubmit: (words: string[]) => void;
}> = ({ envelope, onSubmit }) => {
  const [selected, setSelected] = useState<string[]>([]);

  const toggleWord = (w: string) => {
    soundEngine.play('click');
    setSelected((prev) => {
      if (prev.includes(w)) return prev.filter((x) => x !== w);
      if (prev.length >= 2) return [prev[1], w];
      return [...prev, w];
    });
  };

  return (
    <div
      className="dp-gold-featured-card"
      style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 13 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: '0.92rem', fontWeight: 800, color: '#d6b46a' }}>
          請從信封的 5 個詞彙中，依序選出第 1 回合與第 2 回合的隱藏詞
        </span>
        <span className="font-mono tabular" style={{ fontSize: '0.78rem', color: '#c4b5fd' }}>
          已選 {selected.length} / 2
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 9 }}>
        {envelope.map((word) => {
          const orderIdx = selected.indexOf(word);
          const isPicked = orderIdx >= 0;
          return (
            <button
              key={word}
              type="button"
              onClick={() => toggleWord(word)}
              style={{
                position: 'relative',
                minHeight: 62,
                padding: '12px 10px',
                borderRadius: 12,
                background: isPicked
                  ? 'linear-gradient(155deg, rgba(139, 92, 246, 0.28) 0%, #171720 100%)'
                  : '#171720',
                border: isPicked ? '1.5px solid #d6b46a' : '1px solid #252530',
                color: isPicked ? '#fbf1d4' : 'var(--text-primary)',
                fontSize: '1.02rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
              }}
            >
              <span>{word}</span>
              {isPicked && (
                <span
                  style={{
                    fontSize: '0.68rem',
                    padding: '1px 7px',
                    borderRadius: 999,
                    background: 'rgba(214, 180, 106, 0.22)',
                    color: '#d6b46a',
                    fontWeight: 800,
                  }}
                >
                  第 {orderIdx + 1} 回合
                </span>
              )}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="btn-dp-gold"
        disabled={selected.length !== 2}
        onClick={() => {
          soundEngine.play('lock');
          onSubmit(selected);
        }}
      >
        <CheckIcon />
        <span>確認兩個隱藏詞</span>
      </button>
    </div>
  );
};

const HiddenWordHintInput: React.FC<{
  secret: string | null;
  usedHints: HiddenWordHint[];
  stage: number;
  maxHints: number;
  onSubmitHint: (word: string) => void;
  onFinishHints: () => void;
}> = ({ secret, usedHints, stage, maxHints, onSubmitHint, onFinishHints }) => {
  const [hintText, setHintText] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const stageManualCount = usedHints.filter((h) => h.stage === stage && !h.auto).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = hintText.trim();
    if (!cleaned) return;
    if (secret && (cleaned === secret || cleaned.includes(secret))) {
      setLocalError('提示詞不可與隱藏詞相同或包含隱藏詞本身。');
      soundEngine.play('error');
      return;
    }
    if (usedHints.some((h) => h.word === cleaned)) {
      setLocalError('此提示詞已使用過，請更換其他詞彙。');
      soundEngine.play('error');
      return;
    }
    setLocalError(null);
    setHintText('');
    soundEngine.play('click');
    onSubmitHint(cleaned);
  };

  return (
    <div
      className="dp-gold-featured-card"
      style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 11 }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
            你本回合的秘密隱藏詞
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#fbf1d4', marginTop: 2 }}>
            {secret ?? '—'}
          </div>
        </div>
        <span className="font-mono tabular" style={{ fontSize: '0.8rem', color: '#c4b5fd', fontWeight: 800 }}>
          本階段提示 {stageManualCount} / {maxHints}
        </span>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <input
          type="text"
          value={hintText}
          maxLength={16}
          placeholder="輸入提示詞（相似度達 95% 將立即進入猜題）"
          onChange={(e) => {
            setHintText(e.target.value);
            if (localError) setLocalError(null);
          }}
          style={{
            flex: '1 1 200px',
            minHeight: 44,
            padding: '0 13px',
            borderRadius: 11,
            background: '#0b0b10',
            border: '1px solid #3a3a4c',
            color: '#f4f1fa',
            fontSize: '0.92rem',
          }}
        />
        <button
          type="submit"
          className="btn-dp-gold"
          disabled={!hintText.trim() || stageManualCount >= maxHints}
        >
          送出提示詞
        </button>
        <button
          type="button"
          className="btn-dp-stone"
          disabled={stageManualCount < 1}
          onClick={() => {
            soundEngine.play('lock');
            onFinishHints();
          }}
        >
          結束提示
        </button>
      </form>

      {localError && (
        <div style={{ fontSize: '0.8rem', color: '#fca5a5', fontWeight: 700 }}>{localError}</div>
      )}
    </div>
  );
};

const HiddenWordGuessInput: React.FC<{
  onSubmitGuess: (word: string) => void;
}> = ({ onSubmitGuess }) => {
  const [guessText, setGuessText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = guessText.trim();
    if (!cleaned) return;
    soundEngine.play('lock');
    setGuessText('');
    onSubmitGuess(cleaned);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="dp-gold-featured-card"
      style={{ padding: '14px 16px', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}
    >
      <input
        type="text"
        value={guessText}
        maxLength={20}
        placeholder="輸入你推測的隱藏詞"
        onChange={(e) => setGuessText(e.target.value)}
        style={{
          flex: '1 1 200px',
          minHeight: 46,
          padding: '0 14px',
          borderRadius: 11,
          background: '#0b0b10',
          border: '1px solid rgba(214, 180, 106, 0.5)',
          color: '#f4f1fa',
          fontSize: '0.95rem',
        }}
      />
      <button type="submit" className="btn-dp-gold" disabled={!guessText.trim()}>
        <CheckIcon />
        <span>送出答案</span>
      </button>
    </form>
  );
};

export const HiddenWordBoard: React.FC<GameViewProps> = ({ room, isTv, canAct, onAction }) => {
  const pub = room.gamePublicView as HiddenWordPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as HiddenWordPrivateView;
  if (!pub) return null;

  const isPresenter = Boolean(room.selfId && pub.presenterId === room.selfId);
  const chosenWords = priv.chosenWords ?? [];
  const envelope = priv.envelope ?? [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        className="dp-table-cipher"
        style={{
          padding: isTv ? '18px 22px' : '14px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        {/* Top Meta Strip */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <span
              className="font-mono tabular"
              style={{
                padding: '3px 10px',
                borderRadius: 999,
                background: 'rgba(139, 92, 246, 0.18)',
                border: '1px solid rgba(196, 181, 253, 0.36)',
                color: '#c4b5fd',
                fontSize: '0.78rem',
                fontWeight: 800,
              }}
            >
              第 {pub.round} / {pub.maxRounds} 回合
            </span>
            <span
              className="font-mono"
              style={{
                padding: '3px 9px',
                borderRadius: 999,
                background: pub.multiplier > 1 ? 'rgba(214, 180, 106, 0.22)' : '#171720',
                border: `1px solid ${pub.multiplier > 1 ? '#d6b46a' : '#252530'}`,
                color: pub.multiplier > 1 ? '#fbf1d4' : 'var(--text-secondary)',
                fontSize: '0.76rem',
                fontWeight: 800,
              }}
            >
              ×{pub.multiplier} 倍積分
            </span>
            {pub.subPhase !== 'PICK_WORD' && (
              <span className="font-mono tabular" style={{ fontSize: '0.8rem', color: '#d6b46a', fontWeight: 800 }}>
                階段 {pub.stage} / {pub.maxStages} · 出題者：{getPlayerName(room, pub.presenterId)}
              </span>
            )}
          </div>

          {/* Player Scores */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {room.players.map((p) => {
              const done =
                pub.subPhase === 'PICK_WORD'
                  ? pub.pickedWordIds.includes(p.id)
                  : pub.subPhase === 'GUESS'
                    ? pub.guessedIds.includes(p.id)
                    : false;
              const isPres = pub.subPhase !== 'PICK_WORD' && pub.presenterId === p.id;
              return (
                <span
                  key={p.id}
                  className="font-mono tabular"
                  style={{
                    fontSize: '0.74rem',
                    padding: '3px 8px',
                    borderRadius: 8,
                    background: isPres
                      ? 'rgba(214, 180, 106, 0.18)'
                      : done
                        ? 'rgba(16, 185, 129, 0.14)'
                        : '#171720',
                    border: `1px solid ${
                      isPres ? '#d6b46a' : done ? 'rgba(16, 185, 129, 0.4)' : '#252530'
                    }`,
                    color: isPres ? '#fbf1d4' : done ? '#10b981' : 'var(--text-secondary)',
                    fontWeight: 700,
                  }}
                >
                  {p.name} {pub.scores[p.id] ?? 0}分
                </span>
              );
            })}
          </div>
        </div>

        {/* PICK_WORD Status */}
        {pub.subPhase === 'PICK_WORD' && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 12,
              background: '#171720',
              border: '1px solid #252530',
              fontSize: '0.86rem',
              color: 'var(--text-secondary)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span>各玩家正在秘密挑選第 1、2 回合的隱藏詞</span>
            <span className="font-mono tabular" style={{ color: '#c4b5fd', fontWeight: 800 }}>
              已完成 {pub.pickedWordIds.length} / {room.players.length}
            </span>
          </div>
        )}

        {/* Hints & Similarity Bars (HINT / GUESS / STAGE_REVEAL) */}
        {pub.subPhase !== 'PICK_WORD' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-secondary)' }}>
              已公開提示詞與語意相似度
            </div>
            {pub.hints.length === 0 ? (
              <div
                style={{
                  padding: '18px 14px',
                  borderRadius: 12,
                  background: '#12121a',
                  border: '1px dashed #252530',
                  textAlign: 'center',
                  fontSize: '0.84rem',
                  color: 'var(--text-muted)',
                }}
              >
                等待出題者 {getPlayerName(room, pub.presenterId)} 提交提示詞
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {pub.hints.map((h, idx) => {
                  const isHigh = h.similarity >= 95;
                  const pct = Math.max(0, Math.min(100, h.similarity));
                  return (
                    <div
                      key={`${h.stage}-${h.word}-${idx}`}
                      style={{
                        padding: '9px 12px',
                        borderRadius: 11,
                        background: isHigh ? 'rgba(214, 180, 106, 0.12)' : '#171720',
                        border: `1px solid ${isHigh ? '#d6b46a' : '#252530'}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span
                            className="font-mono"
                            style={{
                              fontSize: '0.7rem',
                              padding: '2px 6px',
                              borderRadius: 6,
                              background: '#0b0b10',
                              color: '#c4b5fd',
                              fontWeight: 700,
                            }}
                          >
                            階段 {h.stage}
                          </span>
                          <span style={{ fontSize: isTv ? '1.05rem' : '0.94rem', fontWeight: 800, color: isHigh ? '#fbf1d4' : '#f4f1fa' }}>
                            {h.word}
                          </span>
                          {h.auto && (
                            <span
                              style={{
                                fontSize: '0.68rem',
                                padding: '1px 6px',
                                borderRadius: 6,
                                background: 'rgba(139, 92, 246, 0.2)',
                                color: '#c4b5fd',
                                fontWeight: 700,
                              }}
                            >
                              系統公開
                            </span>
                          )}
                        </div>
                        <span
                          className="font-mono tabular"
                          style={{
                            fontSize: '0.88rem',
                            fontWeight: 900,
                            color: isHigh ? '#d6b46a' : pct >= 80 ? '#c4b5fd' : 'var(--text-secondary)',
                          }}
                        >
                          {h.similarity.toFixed(1)}%
                        </span>
                      </div>

                      <div
                        style={{
                          width: '100%',
                          height: 6,
                          borderRadius: 999,
                          background: '#0b0b10',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${pct}%`,
                            height: '100%',
                            borderRadius: 999,
                            background: isHigh
                              ? 'linear-gradient(90deg, #b98b2d 0%, #f3d68b 100%)'
                              : pct >= 80
                                ? 'linear-gradient(90deg, #6d28d9 0%, #c4b5fd 100%)'
                                : 'linear-gradient(90deg, #3730a3 0%, #6366f1 100%)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STAGE_REVEAL Results */}
        {pub.subPhase === 'STAGE_REVEAL' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {pub.revealedSecret ? (
              <div
                className="dp-gold-featured-card"
                style={{
                  padding: '12px 15px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontSize: '0.86rem', color: '#d6b46a', fontWeight: 800 }}>
                  本輪隱藏詞揭曉
                </span>
                <span style={{ fontSize: '1.25rem', fontWeight: 900, color: '#fbf1d4' }}>
                  {pub.revealedSecret}
                </span>
              </div>
            ) : (
              <div
                style={{
                  padding: '10px 13px',
                  borderRadius: 11,
                  background: 'rgba(139, 92, 246, 0.14)',
                  border: '1px solid rgba(196, 181, 253, 0.35)',
                  color: '#c4b5fd',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                }}
              >
                本階段無人猜中，出題者得分並準備進入第 {pub.stage + 1} 階段。
              </div>
            )}

            {pub.revealedGuesses && pub.revealedGuesses.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
                {pub.revealedGuesses.map((g) => (
                  <div
                    key={g.playerId}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 11,
                      background: g.correct ? 'rgba(16, 185, 129, 0.14)' : '#171720',
                      border: `1px solid ${g.correct ? 'rgba(16, 185, 129, 0.5)' : '#252530'}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
                        {getPlayerName(room, g.playerId)}
                      </div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, marginTop: 2 }}>
                        {g.word || '未作答'}
                      </div>
                    </div>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: g.correct ? '#10b981' : '#ef4444',
                      }}
                    >
                      {g.correct ? <CheckCircleIcon /> : <XIcon />}
                      <span>{g.correct ? '命中' : '未中'}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Player Action Area */}
      {!isTv && canAct && pub.subPhase === 'PICK_WORD' && (
        chosenWords.length === 2 ? (
          <LockedBadge text={`已選定隱藏詞：第 1 回合「${chosenWords[0]}」、第 2 回合「${chosenWords[1]}」`} />
        ) : (
          <HiddenWordPickerInner
            key={envelope.join('-')}
            envelope={envelope}
            onSubmit={(words) => onAction({ type: 'PICK_WORDS', words })}
          />
        )
      )}

      {!isTv && canAct && pub.subPhase === 'HINT' && (
        isPresenter ? (
          <HiddenWordHintInput
            key={`hint-${pub.round}-${pub.turnIndex}-${pub.stage}`}
            secret={priv.myHiddenWord ?? null}
            usedHints={pub.hints}
            stage={pub.stage}
            maxHints={pub.maxHints}
            onSubmitHint={(word) => onAction({ type: 'SUBMIT_HINT', word })}
            onFinishHints={() => onAction({ type: 'FINISH_HINTS' })}
          />
        ) : (
          <LockedBadge text={`出題者 ${getPlayerName(room, pub.presenterId)} 正在撰寫提示詞`} />
        )
      )}

      {!isTv && canAct && pub.subPhase === 'GUESS' && (
        isPresenter ? (
          <LockedBadge
            text={`等待猜題者提交答案（${pub.guessedIds.length} / ${Math.max(0, room.players.length - 1)}）`}
          />
        ) : priv.myGuess !== null && priv.myGuess !== undefined ? (
          <LockedBadge text={`已提交答案：「${priv.myGuess}」，等待結算`} />
        ) : (
          <HiddenWordGuessInput
            key={`guess-${pub.round}-${pub.turnIndex}-${pub.stage}`}
            onSubmitGuess={(word) => onAction({ type: 'SUBMIT_GUESS', word })}
          />
        )
      )}
    </div>
  );
};

// ==================== G17: 萬國旗 (WorldFlagsBoard) ====================

type FlagLayout =
  | 'h3'
  | 'v3'
  | 'h2'
  | 'cross'
  | 'nordic'
  | 'canton'
  | 'circle'
  | 'diag'
  | 'triangle';

interface PublicFlagSpec {
  code: string;
  nameZh: string;
  layout: FlagLayout;
  colors: string[];
  accent?: string;
}

interface WorldFlagsPublicView {
  round: number;
  maxRounds: number;
  difficulty: 'easy' | 'normal' | 'hard';
  subPhase: 'SHOW' | 'PICK' | 'REVEAL';
  phaseEndsAt: number;
  showStartedAt: number;
  eachMs: number;
  repeats: number;
  shownFlags: PublicFlagSpec[] | null;
  gridFlags: PublicFlagSpec[] | null;
  answerCodes: string[] | null;
  submittedIds: string[];
  roundHits: Record<string, number> | null;
  scores: Record<string, number>;
}

interface WorldFlagsPrivateView {
  submitted?: boolean;
  myCodes?: string[];
}

function starPoints(cx: number, cy: number, outerR: number, innerR: number, points = 5): string {
  const coords: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    coords.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return coords.join(' ');
}

const FlagSvg: React.FC<{ flag: PublicFlagSpec; width?: number | string }> = ({
  flag,
  width = '100%',
}) => {
  const c0 = flag.colors[0] ?? '#1f2937';
  const c1 = flag.colors[1] ?? '#ffffff';
  const c2 = flag.colors[2] ?? c0;
  const accent = flag.accent;
  const code = flag.code;

  const renderFlagGraphic = (): React.ReactNode => {
    // Specific iconic national motifs for unmistakable fidelity
    if (code === 'gb') {
      return (
        <>
          <rect width="60" height="40" fill="#012169" />
          <path d="M0,0 L60,40 M60,0 L0,40" stroke="#FFFFFF" strokeWidth="7" />
          <path d="M0,0 L60,40 M60,0 L0,40" stroke="#C8102E" strokeWidth="3.2" />
          <path d="M30,0 V40 M0,20 H60" stroke="#FFFFFF" strokeWidth="11" />
          <path d="M30,0 V40 M0,20 H60" stroke="#C8102E" strokeWidth="6" />
        </>
      );
    }

    if (code === 'ch') {
      return (
        <>
          <rect width="60" height="40" fill="#FF0000" />
          <rect x="26" y="8" width="8" height="24" fill="#FFFFFF" />
          <rect x="18" y="16" width="24" height="8" fill="#FFFFFF" />
        </>
      );
    }

    if (code === 'us') {
      return (
        <>
          <rect width="60" height="40" fill="#FFFFFF" />
          {[0, 2, 4, 6, 8, 10, 12].map((i) => (
            <rect key={i} x="0" y={(i * 40) / 13} width="60" height={40 / 13 + 0.1} fill="#B22234" />
          ))}
          <rect x="0" y="0" width="26" height={(7 * 40) / 13} fill="#3C3B6E" />
          {[4, 10, 16, 22].map((x) =>
            [4, 10, 16].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.15" fill="#FFFFFF" />)
          )}
        </>
      );
    }

    if (code === 'tw') {
      return (
        <>
          <rect width="60" height="40" fill="#FE0000" />
          <rect x="0" y="0" width="30" height="20" fill="#000095" />
          <polygon points={starPoints(15, 10, 7.2, 4.1, 12)} fill="#FFFFFF" />
          <circle cx="15" cy="10" r="3.9" fill="#000095" />
          <circle cx="15" cy="10" r="3.2" fill="#FFFFFF" />
        </>
      );
    }

    if (code === 'au' || code === 'nz') {
      const starFill = code === 'nz' ? '#CC142B' : '#FFFFFF';
      const starStroke = code === 'nz' ? '#FFFFFF' : 'none';
      return (
        <>
          <rect width="60" height="40" fill={c0} />
          <g>
            <rect x="0" y="0" width="28" height="20" fill="#012169" />
            <path d="M0,0 L28,20 M28,0 L0,20" stroke="#FFFFFF" strokeWidth="3.5" />
            <path d="M0,0 L28,20 M28,0 L0,20" stroke="#C8102E" strokeWidth="1.6" />
            <path d="M14,0 V20 M0,10 H28" stroke="#FFFFFF" strokeWidth="5.4" />
            <path d="M14,0 V20 M0,10 H28" stroke="#C8102E" strokeWidth="3" />
          </g>
          {code === 'au' && (
            <polygon points={starPoints(14, 30, 4.2, 1.8, 7)} fill="#FFFFFF" />
          )}
          <polygon points={starPoints(46, 10, 2.5, 1.1, 5)} fill={starFill} stroke={starStroke} strokeWidth="0.6" />
          <polygon points={starPoints(52, 18, 2.3, 1.0, 5)} fill={starFill} stroke={starStroke} strokeWidth="0.6" />
          <polygon points={starPoints(40, 20, 2.3, 1.0, 5)} fill={starFill} stroke={starStroke} strokeWidth="0.6" />
          <polygon points={starPoints(46, 30, 2.8, 1.2, 5)} fill={starFill} stroke={starStroke} strokeWidth="0.6" />
        </>
      );
    }

    if (code === 'my') {
      return (
        <>
          <rect width="60" height="40" fill="#FFFFFF" />
          {[0, 2, 4, 6, 8, 10, 12].map((i) => (
            <rect key={i} x="0" y={(i * 40) / 14} width="60" height={40 / 14 + 0.1} fill="#CC0001" />
          ))}
          <rect x="0" y="0" width="28" height={(8 * 40) / 14} fill="#010066" />
          <circle cx="11.5" cy="11.4" r="5.6" fill="#FFCC00" />
          <circle cx="13.5" cy="11.4" r="4.6" fill="#010066" />
          <polygon points={starPoints(19.5, 11.4, 3.6, 1.8, 8)} fill="#FFCC00" />
        </>
      );
    }

    if (code === 'gr') {
      return (
        <>
          <rect width="60" height="40" fill="#FFFFFF" />
          {[0, 2, 4, 6, 8].map((i) => (
            <rect key={i} x="0" y={(i * 40) / 9} width="60" height={40 / 9 + 0.1} fill="#0D5EAF" />
          ))}
          <rect x="0" y="0" width="22.2" height={(5 * 40) / 9} fill="#0D5EAF" />
          <rect x="8.8" y="0" width="4.6" height={(5 * 40) / 9} fill="#FFFFFF" />
          <rect x="0" y="8.8" width="22.2" height="4.6" fill="#FFFFFF" />
        </>
      );
    }

    if (code === 'cl') {
      return (
        <>
          <rect x="0" y="0" width="60" height="20" fill="#FFFFFF" />
          <rect x="0" y="20" width="60" height="20" fill="#D52B1E" />
          <rect x="0" y="0" width="20" height="20" fill="#0039A6" />
          <polygon points={starPoints(10, 10, 5.2, 2.1, 5)} fill="#FFFFFF" />
        </>
      );
    }

    if (code === 'kr') {
      return (
        <>
          <rect width="60" height="40" fill="#FFFFFF" />
          <circle cx="30" cy="20" r="9.5" fill="#0047A0" />
          <path d="M20.5,20 A9.5,9.5 0 0,1 39.5,20 A4.75,4.75 0 0,1 30,20 A4.75,4.75 0 0,0 20.5,20 Z" fill="#CD2E3A" />
          <g stroke="#111827" strokeWidth="1.6">
            <line x1="10" y1="12" x2="16" y2="6" />
            <line x1="12.5" y1="14.5" x2="18.5" y2="8.5" />
            <line x1="44" y1="6" x2="50" y2="12" />
            <line x1="41.5" y1="8.5" x2="47.5" y2="14.5" />
            <line x1="10" y1="28" x2="16" y2="34" />
            <line x1="12.5" y1="25.5" x2="18.5" y2="31.5" />
            <line x1="44" y1="34" x2="50" y2="28" />
            <line x1="41.5" y1="31.5" x2="47.5" y2="25.5" />
          </g>
        </>
      );
    }

    if (code === 'br') {
      return (
        <>
          <rect width="60" height="40" fill="#009C3B" />
          <polygon points="30,4 54,20 30,36 6,20" fill="#FFDF00" />
          <circle cx="30" cy="20" r="8.2" fill="#002776" />
          <path d="M22.2,18.2 Q30,15.5 37.8,21.5" stroke="#FFFFFF" strokeWidth="1.7" fill="none" />
        </>
      );
    }

    if (code === 'vn') {
      return (
        <>
          <rect width="60" height="40" fill="#DA251D" />
          <polygon points={starPoints(30, 20, 10.5, 4.1, 5)} fill="#FFFF00" />
        </>
      );
    }

    if (code === 'tr') {
      return (
        <>
          <rect width="60" height="40" fill="#E30A17" />
          <circle cx="24" cy="20" r="9" fill="#FFFFFF" />
          <circle cx="26.5" cy="20" r="7.2" fill="#E30A17" />
          <polygon points={starPoints(37.5, 20, 4.4, 1.8, 5)} fill="#FFFFFF" />
        </>
      );
    }

    if (code === 'sg') {
      return (
        <>
          <rect x="0" y="0" width="60" height="20" fill="#EF3340" />
          <rect x="0" y="20" width="60" height="20" fill="#FFFFFF" />
          <circle cx="13" cy="10" r="6" fill="#FFFFFF" />
          <circle cx="15.2" cy="10" r="5" fill="#EF3340" />
          {[
            [20, 6.2],
            [23.2, 8.8],
            [22, 12.8],
            [18, 12.8],
            [16.8, 8.8],
          ].map(([x, y], idx) => (
            <circle key={idx} cx={x} cy={y} r="1.25" fill="#FFFFFF" />
          ))}
        </>
      );
    }

    if (code === 'ca') {
      return (
        <>
          <rect x="0" y="0" width="15" height="40" fill="#FF0000" />
          <rect x="15" y="0" width="30" height="40" fill="#FFFFFF" />
          <rect x="45" y="0" width="15" height="40" fill="#FF0000" />
          <polygon
            points="30,9 32.5,15 37.5,13.5 35.5,19 39.5,21 35,24.5 36,27.5 31,26.5 31,32 29,32 29,26.5 24,27.5 25,24.5 20.5,21 24.5,19 22.5,13.5 27.5,15"
            fill="#FF0000"
          />
        </>
      );
    }

    if (code === 'th') {
      return (
        <>
          <rect x="0" y="0" width="60" height="6.7" fill="#A51931" />
          <rect x="0" y="6.7" width="60" height="6.7" fill="#FFFFFF" />
          <rect x="0" y="13.4" width="60" height="13.2" fill="#2D2A4A" />
          <rect x="0" y="26.6" width="60" height="6.7" fill="#FFFFFF" />
          <rect x="0" y="33.3" width="60" height="6.7" fill="#A51931" />
        </>
      );
    }

    if (code === 'ae') {
      return (
        <>
          <rect x="0" y="0" width="16" height="40" fill="#FF0000" />
          <rect x="16" y="0" width="44" height="13.4" fill="#00732F" />
          <rect x="16" y="13.4" width="44" height="13.3" fill="#FFFFFF" />
          <rect x="16" y="26.7" width="44" height="13.3" fill="#000000" />
        </>
      );
    }

    if (code === 'il') {
      return (
        <>
          <rect width="60" height="40" fill="#FFFFFF" />
          <rect x="0" y="4" width="60" height="5" fill="#0038B8" />
          <rect x="0" y="31" width="60" height="5" fill="#0038B8" />
          <polygon points="30,12 36.5,23.5 23.5,23.5" fill="none" stroke="#0038B8" strokeWidth="1.5" />
          <polygon points="30,28 36.5,16.5 23.5,16.5" fill="none" stroke="#0038B8" strokeWidth="1.5" />
        </>
      );
    }

    if (code === 'es') {
      return (
        <>
          <rect x="0" y="0" width="60" height="10" fill="#AA151B" />
          <rect x="0" y="10" width="60" height="20" fill="#F1BF00" />
          <rect x="0" y="30" width="60" height="10" fill="#AA151B" />
          <rect x="16" y="15" width="7" height="10" rx="2" fill="#8B1A1A" />
        </>
      );
    }

    if (code === 'co') {
      return (
        <>
          <rect x="0" y="0" width="60" height="20" fill="#FCD116" />
          <rect x="0" y="20" width="60" height="10" fill="#003893" />
          <rect x="0" y="30" width="60" height="10" fill="#CE1126" />
        </>
      );
    }

    if (code === 'pt') {
      return (
        <>
          <rect x="0" y="0" width="24" height="40" fill="#006600" />
          <rect x="24" y="0" width="36" height="40" fill="#FF0000" />
          <circle cx="24" cy="20" r="7" fill="#FFCC00" />
          <rect x="21" y="16.5" width="6" height="7" rx="2" fill="#FF0000" />
        </>
      );
    }

    if (code === 'za') {
      return (
        <>
          <rect x="0" y="0" width="60" height="20" fill="#E03C31" />
          <rect x="0" y="20" width="60" height="20" fill="#001489" />
          <path d="M0,0 L28,20 L0,40 M28,20 H60" stroke="#FFFFFF" strokeWidth="12" fill="none" />
          <path d="M0,0 L28,20 L0,40 M28,20 H60" stroke="#007749" strokeWidth="7.6" fill="none" />
          <polygon points="0,6 20,20 0,34" fill="#FFB81C" />
          <polygon points="0,9.5 15,20 0,30.5" fill="#000000" />
        </>
      );
    }

    if (code === 'ph') {
      return (
        <>
          <rect x="0" y="0" width="60" height="20" fill="#0038A8" />
          <rect x="0" y="20" width="60" height="20" fill="#CE1126" />
          <polygon points="0,0 26,20 0,40" fill="#FFFFFF" />
          <circle cx="9.5" cy="20" r="4.2" fill="#FCD116" />
          <circle cx="3.8" cy="7.5" r="1.4" fill="#FCD116" />
          <circle cx="3.8" cy="32.5" r="1.4" fill="#FCD116" />
          <circle cx="20" cy="20" r="1.4" fill="#FCD116" />
        </>
      );
    }

    if (code === 'sa') {
      return (
        <>
          <rect width="60" height="40" fill="#006C35" />
          <rect x="13" y="13" width="34" height="5" rx="2" fill="#FFFFFF" opacity="0.92" />
          <rect x="17" y="20" width="26" height="2.4" rx="1" fill="#FFFFFF" opacity="0.88" />
          <line x1="15" y1="27" x2="45" y2="27" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          <line x1="42" y1="25" x2="42" y2="29" stroke="#FFFFFF" strokeWidth="1.6" />
        </>
      );
    }

    if (code === 'ke') {
      return (
        <>
          <rect x="0" y="0" width="60" height="12" fill="#000000" />
          <rect x="0" y="12" width="60" height="2" fill="#FFFFFF" />
          <rect x="0" y="14" width="60" height="12" fill="#BB0000" />
          <rect x="0" y="26" width="60" height="2" fill="#FFFFFF" />
          <rect x="0" y="28" width="60" height="12" fill="#006600" />
          <ellipse cx="30" cy="20" rx="5.2" ry="9" fill="#BB0000" stroke="#FFFFFF" strokeWidth="1.1" />
          <ellipse cx="30" cy="20" rx="1.7" ry="6.2" fill="#000000" />
        </>
      );
    }

    // Generic Layout Renderers (covering all 9 FlagLayout types cleanly)
    switch (flag.layout) {
      case 'h3':
        return (
          <>
            <rect x="0" y="0" width="60" height="13.4" fill={c0} />
            <rect x="0" y="13.4" width="60" height="13.3" fill={c1} />
            <rect x="0" y="26.7" width="60" height="13.3" fill={c2} />
            {accent && <circle cx="30" cy="20" r="4.5" fill={accent} />}
          </>
        );
      case 'v3':
        return (
          <>
            <rect x="0" y="0" width="20" height="40" fill={c0} />
            <rect x="20" y="0" width="20" height="40" fill={c1} />
            <rect x="40" y="0" width="20" height="40" fill={c2} />
            {accent && <circle cx="30" cy="20" r="4.5" fill={accent} />}
          </>
        );
      case 'h2':
        return (
          <>
            <rect x="0" y="0" width="60" height="20" fill={c0} />
            <rect x="0" y="20" width="60" height="20" fill={c1} />
            {accent && <circle cx="14" cy="10" r="4" fill={accent} />}
          </>
        );
      case 'nordic':
        return (
          <>
            <rect width="60" height="40" fill={c0} />
            {accent && (
              <>
                <rect x="17" y="0" width="10" height="40" fill={accent} />
                <rect x="0" y="15" width="60" height="10" fill={accent} />
              </>
            )}
            <rect x="19" y="0" width="6" height="40" fill={c1} />
            <rect x="0" y="17" width="60" height="6" fill={c1} />
          </>
        );
      case 'cross':
        return (
          <>
            <rect width="60" height="40" fill={c0} />
            <rect x="25" y="0" width="10" height="40" fill={c1} />
            <rect x="0" y="15" width="60" height="10" fill={c1} />
            {accent && (
              <>
                <rect x="27.5" y="0" width="5" height="40" fill={accent} />
                <rect x="0" y="17.5" width="60" height="5" fill={accent} />
              </>
            )}
          </>
        );
      case 'canton':
        return (
          <>
            <rect width="60" height="40" fill={c0} />
            <rect x="0" y="0" width="28" height="20" fill={c1} />
            {accent && <polygon points={starPoints(14, 10, 5, 2, 5)} fill={accent} />}
          </>
        );
      case 'circle':
        return (
          <>
            <rect width="60" height="40" fill={c0} />
            <circle cx="30" cy="20" r="10.5" fill={c1} />
            {accent && <circle cx="30" cy="20" r="5" fill={accent} />}
          </>
        );
      case 'diag':
        return (
          <>
            <rect width="60" height="40" fill={c0} />
            <polygon points="0,40 60,0 60,40" fill={c1} />
            {accent && <line x1="0" y1="40" x2="60" y2="0" stroke={accent} strokeWidth="6" />}
          </>
        );
      case 'triangle':
        return (
          <>
            <rect x="0" y="0" width="60" height="20" fill={c0} />
            <rect x="0" y="20" width="60" height="20" fill={c1} />
            <polygon points="0,0 28,20 0,40" fill={c2} />
            {accent && <circle cx="10" cy="20" r="3.5" fill={accent} />}
          </>
        );
    }
  };

  return (
    <div
      style={{
        width,
        aspectRatio: '3 / 2',
        borderRadius: 6,
        overflow: 'hidden',
        border: '1px solid rgba(255, 255, 255, 0.16)',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
        background: '#171720',
      }}
    >
      <svg
        viewBox="0 0 60 40"
        style={{ width: '100%', height: '100%', display: 'block' }}
        role="img"
        aria-label={flag.nameZh}
      >
        {renderFlagGraphic()}
      </svg>
    </div>
  );
};

const WorldFlagsPickInner: React.FC<{
  pub: WorldFlagsPublicView;
  priv: WorldFlagsPrivateView;
  isTv: boolean;
  canAct: boolean;
  onAction: (action: Record<string, unknown>) => void;
}> = ({ pub, priv, isTv, canAct, onAction }) => {
  const [selectedCodes, setSelectedCodes] = useState<string[]>(() => priv.myCodes ?? []);

  const gridFlags = pub.gridFlags ?? [];
  const isReveal = pub.subPhase === 'REVEAL';
  const answerSet = new Set(pub.answerCodes ?? []);
  const mySubmittedSet = new Set(priv.submitted ? (priv.myCodes ?? []) : selectedCodes);
  const interactive = canAct && !isTv && pub.subPhase === 'PICK' && !priv.submitted;

  const toggleFlag = (code: string) => {
    if (!interactive) return;
    soundEngine.play('click');
    setSelectedCodes((prev) => {
      if (prev.includes(code)) return prev.filter((c) => c !== code);
      if (prev.length >= 5) return prev;
      return [...prev, code];
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* 5x5 Responsive Flag Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
          gap: isTv ? 9 : 7,
          maxWidth: isTv ? 760 : 650,
          width: '100%',
          margin: '0 auto',
        }}
      >
        {gridFlags.map((flag) => {
          const isAnswer = isReveal && answerSet.has(flag.code);
          const isPicked = mySubmittedSet.has(flag.code);
          const pickIdx = selectedCodes.indexOf(flag.code);

          let borderColor = '#252530';
          let bg = '#171720';
          if (isReveal) {
            if (isAnswer && isPicked) {
              borderColor = '#10b981';
              bg = 'rgba(16, 185, 129, 0.2)';
            } else if (isAnswer) {
              borderColor = '#d6b46a';
              bg = 'rgba(214, 180, 106, 0.2)';
            } else if (isPicked) {
              borderColor = 'rgba(239, 68, 68, 0.65)';
              bg = 'rgba(239, 68, 68, 0.14)';
            }
          } else if (isPicked) {
            borderColor = '#d6b46a';
            bg = 'rgba(214, 180, 106, 0.18)';
          }

          return (
            <button
              key={flag.code}
              type="button"
              disabled={!interactive}
              onClick={() => toggleFlag(flag.code)}
              style={{
                position: 'relative',
                padding: isTv ? '8px 7px' : '6px 5px',
                borderRadius: 11,
                background: bg,
                border: `1.5px solid ${borderColor}`,
                boxShadow:
                  isAnswer || (!isReveal && isPicked)
                    ? `0 0 14px ${isAnswer && isPicked ? 'rgba(16, 185, 129, 0.35)' : 'rgba(214, 180, 106, 0.32)'}`
                    : 'none',
                cursor: interactive ? 'pointer' : 'default',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 5,
                color: 'var(--text-primary)',
                opacity: isReveal && !isAnswer && !isPicked ? 0.38 : 1,
                transition: 'border-color 0.14s ease, transform 0.12s ease, opacity 0.14s ease',
              }}
            >
              <FlagSvg flag={flag} />
              {isReveal && (
                <span
                  style={{
                    fontSize: isTv ? '0.76rem' : '0.64rem',
                    fontWeight: 700,
                    color: isAnswer ? '#fbf1d4' : 'var(--text-secondary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: '100%',
                  }}
                >
                  {flag.nameZh}
                </span>
              )}

              {!isReveal && isPicked && (
                <span
                  className="font-mono tabular"
                  style={{
                    position: 'absolute',
                    top: -6,
                    right: -6,
                    width: 20,
                    height: 20,
                    borderRadius: 999,
                    background: '#d6b46a',
                    color: '#130e04',
                    fontSize: '0.72rem',
                    fontWeight: 900,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {pickIdx >= 0 ? pickIdx + 1 : '✓'}
                </span>
              )}

              {isReveal && isAnswer && (
                <span
                  style={{
                    position: 'absolute',
                    top: -6,
                    right: -6,
                    width: 20,
                    height: 20,
                    borderRadius: 999,
                    background: isPicked ? '#10b981' : '#d6b46a',
                    color: '#0b0b10',
                    fontSize: '0.72rem',
                    fontWeight: 900,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Submit Bar */}
      {!isTv && pub.subPhase === 'PICK' && (
        priv.submitted ? (
          <LockedBadge text="已提交 5 面國旗，等待其餘玩家作答" />
        ) : (
          <div
            className="dp-stone-card"
            style={{
              padding: '12px 14px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <span className="font-mono tabular" style={{ fontSize: '0.86rem', fontWeight: 800, color: '#d6b46a' }}>
              已選擇 {selectedCodes.length} / 5 面國旗
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn-dp-stone"
                disabled={selectedCodes.length === 0}
                onClick={() => {
                  soundEngine.play('click');
                  setSelectedCodes([]);
                }}
              >
                <TrashIcon />
                <span>重選</span>
              </button>
              <button
                type="button"
                className="btn-dp-gold"
                disabled={!interactive || selectedCodes.length !== 5}
                onClick={() => {
                  soundEngine.play('lock');
                  onAction({ type: 'SUBMIT_FLAGS', codes: selectedCodes });
                }}
              >
                <CheckIcon />
                <span>提交 5 面國旗</span>
              </button>
            </div>
          </div>
        )
      )}
    </div>
  );
};

export const WorldFlagsBoard: React.FC<GameViewProps> = ({ room, isTv, canAct, onAction }) => {
  const pub = room.gamePublicView as WorldFlagsPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as WorldFlagsPrivateView;

  const isShow = pub?.subPhase === 'SHOW';
  const nowTs = useIntervalNow(true, isShow ? 100 : 250);

  if (!pub) return null;

  const diffLabel: Record<WorldFlagsPublicView['difficulty'], string> = {
    easy: '初階',
    normal: '進階',
    hard: '高難度',
  };

  const shownFlags = pub.shownFlags ?? [];
  const count = Math.max(1, shownFlags.length);
  const eachMs = Math.max(200, pub.eachMs || 1000);
  const repeats = Math.max(1, pub.repeats || 3);
  const totalSteps = count * repeats;
  const elapsed = Math.max(0, nowTs - pub.showStartedAt);
  const step = Math.min(totalSteps - 1, Math.floor(elapsed / eachMs));
  const flagIdx = step % count;
  const repeatNum = Math.min(repeats, Math.floor(step / count) + 1);
  const currentFlag = shownFlags[flagIdx] ?? null;
  const stepProgressPct = Math.min(100, ((elapsed % eachMs) / eachMs) * 100);
  const remainSec = Math.max(0, Math.ceil((pub.phaseEndsAt - nowTs) / 1000));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div
        className="dp-table-cipher"
        style={{
          padding: isTv ? '16px 20px' : '12px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        {/* Top Meta Bar with In-Board Countdown */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              className="font-mono tabular"
              style={{
                padding: '3px 10px',
                borderRadius: 999,
                background: 'rgba(139, 92, 246, 0.18)',
                border: '1px solid rgba(196, 181, 253, 0.36)',
                color: '#c4b5fd',
                fontSize: '0.78rem',
                fontWeight: 800,
              }}
            >
              第 {pub.round} / {pub.maxRounds} 回合 · {diffLabel[pub.difficulty]}
            </span>
            <span
              className="font-mono tabular"
              style={{
                padding: '3px 9px',
                borderRadius: 999,
                background: remainSec <= 5 ? 'rgba(244, 63, 94, 0.18)' : 'rgba(214, 180, 106, 0.14)',
                border: `1px solid ${remainSec <= 5 ? 'rgba(244, 63, 94, 0.5)' : 'rgba(214, 180, 106, 0.38)'}`,
                color: remainSec <= 5 ? '#fda4af' : '#ebd089',
                fontSize: '0.78rem',
                fontWeight: 800,
              }}
            >
              {remainSec}s
            </span>
            <span style={{ fontSize: '0.82rem', color: '#d6b46a', fontWeight: 800 }}>
              {pub.subPhase === 'SHOW'
                ? '專注記憶展示國旗'
                : pub.subPhase === 'PICK'
                  ? '從 25 面國旗中選出方才出現過的 5 面'
                  : '本回合答案揭曉'}
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {room.players.map((p) => {
              const submitted = pub.subPhase === 'PICK' && pub.submittedIds.includes(p.id);
              const hits = pub.roundHits?.[p.id];
              return (
                <span
                  key={p.id}
                  className="font-mono tabular"
                  style={{
                    fontSize: '0.74rem',
                    padding: '3px 8px',
                    borderRadius: 8,
                    background: submitted ? 'rgba(16, 185, 129, 0.14)' : '#171720',
                    border: `1px solid ${submitted ? 'rgba(16, 185, 129, 0.45)' : '#252530'}`,
                    color: submitted ? '#10b981' : 'var(--text-secondary)',
                    fontWeight: 700,
                  }}
                >
                  {p.name} {pub.scores[p.id] ?? 0}分
                  {hits !== undefined ? `（+${hits}）` : ''}
                </span>
              );
            })}
          </div>
        </div>

        {/* SHOW Phase: Large Centered Flag Flash (Pure Visual Memory — No Country Name) */}
        {pub.subPhase === 'SHOW' && currentFlag && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
              padding: isTv ? '22px 16px' : '16px 10px',
              borderRadius: 16,
              background: '#0b0b10',
              border: '1px solid rgba(214, 180, 106, 0.36)',
            }}
          >
            <div className="font-mono tabular" style={{ fontSize: '0.92rem', fontWeight: 800, color: '#c4b5fd' }}>
              第 {flagIdx + 1} / {count} 面 · 第 {repeatNum} / {repeats} 輪
            </div>

            <div style={{ width: '100%', maxWidth: isTv ? 380 : 300 }}>
              <FlagSvg flag={currentFlag} />
            </div>

            <div
              style={{
                width: '100%',
                maxWidth: 280,
                height: 5,
                borderRadius: 999,
                background: '#171720',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${stepProgressPct}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #8b5cf6 0%, #d6b46a 100%)',
                  transition: 'width 90ms linear',
                }}
              />
            </div>
          </div>
        )}

        {/* PICK & REVEAL Phase: 5x5 Flag Grid */}
        {pub.subPhase !== 'SHOW' && (
          <WorldFlagsPickInner
            key={`${pub.round}-${pub.subPhase}`}
            pub={pub}
            priv={priv}
            isTv={isTv}
            canAct={canAct}
            onAction={onAction}
          />
        )}

        {/* REVEAL Score Breakdown */}
        {pub.subPhase === 'REVEAL' && pub.roundHits && (
          <div
            className="dp-gold-featured-card"
            style={{
              padding: '12px 15px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <span style={{ fontSize: '0.86rem', fontWeight: 800, color: '#d6b46a' }}>
              第 {pub.round} 回合命中統計
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {room.players.map((p) => (
                <span key={p.id} className="font-mono tabular" style={{ fontSize: '0.82rem', color: '#fbf1d4', fontWeight: 800 }}>
                  {p.name}：{pub.roundHits?.[p.id] ?? 0} / 5（總計 {pub.scores[p.id] ?? 0}）
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
