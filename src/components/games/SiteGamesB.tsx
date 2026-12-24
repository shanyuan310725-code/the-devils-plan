import React, { useEffect, useState } from 'react';
import {
  AlertTriangleIcon,
  BellRingIcon,
  CheckIcon,
  CrownIcon,
  FlagIcon,
  FlipVerticalIcon,
  LayersIcon,
  MinusIcon,
  PlusIcon,
  ShuffleIcon,
  TrashIcon,
  UndoIcon,
} from '@master/icons-react/20/soft';
import type { ProjectedRoomView } from '../../../shared/types.ts';
import { soundEngine } from '../../audio/soundEngine.ts';
import { LockedBadge } from '../DpUiKit.tsx';
import type { GameViewProps } from './BrainMassGames.tsx';

function getPlayerName(room: ProjectedRoomView, id: string | null | undefined): string {
  if (!id) return '參賽者';
  return room.players.find((p) => p.id === id)?.name ?? '參賽者';
}

function useCountdownSec(targetTs: number | null | undefined): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!targetTs) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [targetTs]);
  if (!targetTs) return null;
  return Math.max(0, Math.ceil((targetTs - now) / 1000));
}

// ============================================================================
// G18: 算式之塔 (Equation Tower)
// ============================================================================

type TowerBlockKind = 'num' | 'add' | 'sub' | 'mul';

interface TowerBlock {
  id: number;
  kind: TowerBlockKind;
  value: number;
  label: string;
}

interface TowerOutcome {
  playerId: string;
  success: boolean;
  delta: number;
  formulaText: string;
  resultValue: number | null;
}

interface EquationTowerPublicView {
  round: number;
  maxRounds: number;
  targetScore: number;
  subPhase: 'SEARCH' | 'EXTRA_SEARCH' | 'MANIPULATE' | 'REVEAL';
  phaseEndsAt: number;
  bases: TowerBlock[][];
  targetNumber: number;
  targetLayers: number;
  buzzerPlayerId: string | null;
  buzzerEndsAt: number | null;
  lowestBidderId: string | null;
  lowestMoves: number | null;
  isExtraBid: boolean;
  declaredIds: string[];
  gaveUpIds: string[];
  lockedOutIds: string[];
  movesUsed: number;
  lastOutcome: TowerOutcome | null;
  scores: Record<string, number>;
}

interface EquationTowerPrivateView {
  canDeclare?: boolean;
  hasGaveUp?: boolean;
  isManipulator?: boolean;
}

function blockStyle(kind: TowerBlockKind): {
  bg: string;
  ink: string;
  border: string;
} {
  switch (kind) {
    case 'num':
      return { bg: '#f5f3fa', ink: '#0b0b10', border: '#d8d2e6' };
    case 'add':
      return { bg: '#0284c7', ink: '#f8fafc', border: '#38bdf8' };
    case 'sub':
      return { bg: '#dc2626', ink: '#f8fafc', border: '#f87171' };
    case 'mul':
      return { bg: '#7c3aed', ink: '#f8fafc', border: '#a78bfa' };
  }
}

const EquationTowerDeclareControls: React.FC<{
  subPhase: 'SEARCH' | 'EXTRA_SEARCH';
  lowestMoves: number | null;
  buzzerPlayerId: string | null;
  selfId: string | null;
  canDeclare: boolean;
  hasGaveUp: boolean;
  onAction: (action: Record<string, unknown>) => void;
}> = ({
  subPhase,
  lowestMoves,
  buzzerPlayerId,
  selfId,
  canDeclare,
  hasGaveUp,
  onAction,
}) => {
  const maxAllowed =
    subPhase === 'EXTRA_SEARCH' && lowestMoves !== null
      ? Math.max(0, lowestMoves - 1)
      : 12;
  const [selectedMoves, setSelectedMoves] = useState<number>(() =>
    maxAllowed > 0 ? Math.min(3, maxAllowed) : 1
  );

  const clampedMoves =
    maxAllowed > 0 ? Math.max(1, Math.min(maxAllowed, selectedMoves)) : 1;

  if (hasGaveUp) {
    return <LockedBadge text="已放棄追加宣告，等待其餘玩家決定" />;
  }

  if (!canDeclare) {
    if (subPhase === 'SEARCH' && buzzerPlayerId && buzzerPlayerId !== selfId) {
      return <LockedBadge text="對手正在搶答宣告步數，請稍候" />;
    }
    return <LockedBadge text="本階段無法再宣告步數，等待階段推進" />;
  }

  const moveOptions = Array.from({ length: maxAllowed }, (_, idx) => idx + 1);
  const canBuzz = subPhase === 'SEARCH' && buzzerPlayerId === null;

  return (
    <div className="dp-stone-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--gold-300)' }}>
          {subPhase === 'SEARCH'
            ? '探索階段：可先按搶答鈴鎖定 10 秒，或直接宣告步數'
            : `追加探索：須宣告低於 ${lowestMoves ?? '-'} 步（挑戰成敗皆 ±2 分）`}
        </span>
        {canBuzz && (
          <button
            type="button"
            className="btn-dp-gold"
            style={{ minHeight: 40, padding: '7px 14px', fontSize: '0.86rem' }}
            onClick={() => {
              soundEngine.play('click');
              onAction({ type: 'BUZZ' });
            }}
          >
            <BellRingIcon aria-hidden="true" />
            <span>搶答</span>
          </button>
        )}
      </div>

      {moveOptions.length > 0 ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 6 }}>
            {moveOptions.map((m) => {
              const active = clampedMoves === m;
              return (
                <button
                  key={m}
                  type="button"
                  className={active ? 'btn-dp-gold font-mono tabular' : 'btn-dp-stone font-mono tabular'}
                  style={{
                    minHeight: 40,
                    padding: '6px 0',
                    fontSize: '0.92rem',
                  }}
                  onClick={() => {
                    soundEngine.play('click');
                    setSelectedMoves(m);
                  }}
                >
                  {m}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-dp-gold"
              style={{ flex: 1 }}
              onClick={() => {
                soundEngine.play('lock');
                onAction({ type: 'DECLARE', moves: clampedMoves });
              }}
            >
              <CheckIcon aria-hidden="true" />
              <span>宣告步數（{clampedMoves} 步）</span>
            </button>
            {subPhase === 'EXTRA_SEARCH' && (
              <button
                type="button"
                className="btn-dp-stone"
                onClick={() => {
                  soundEngine.play('click');
                  onAction({ type: 'GIVE_UP' });
                }}
              >
                <FlagIcon aria-hidden="true" />
                <span>放棄宣告</span>
              </button>
            )}
          </div>
        </>
      ) : (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            目前最低步數已達下限，無法宣告更低步數。
          </span>
          {subPhase === 'EXTRA_SEARCH' && (
            <button
              type="button"
              className="btn-dp-stone"
              onClick={() => {
                soundEngine.play('click');
                onAction({ type: 'GIVE_UP' });
              }}
            >
              <span>放棄宣告</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

const EquationTowerManipulateStage: React.FC<{
  bases: TowerBlock[][];
  isManipulator: boolean;
  canAct: boolean;
  movesUsed: number;
  lowestMoves: number | null;
  targetLayers: number;
  onAction: (action: Record<string, unknown>) => void;
}> = ({
  bases,
  isManipulator,
  canAct,
  movesUsed,
  lowestMoves,
  targetLayers,
  onAction,
}) => {
  const [selection, setSelection] = useState<{ from: number; count: number } | null>(null);
  const [flip, setFlip] = useState(false);

  const activeManipulator = canAct && isManipulator;

  const handleSelectBlock = (baseIdx: number, blockIdx: number, stackLen: number) => {
    if (!activeManipulator) return;
    soundEngine.play('click');
    const count = stackLen - blockIdx;
    if (selection && selection.from === baseIdx && selection.count === count) {
      setSelection(null);
      return;
    }
    setSelection({ from: baseIdx, count });
  };

  const handleMoveTo = (toIdx: number) => {
    if (!activeManipulator || !selection) return;
    if (selection.from === toIdx && !flip) return;
    soundEngine.play('lock');
    onAction({
      type: 'MOVE',
      from: selection.from,
      count: selection.count,
      to: toIdx,
      flip,
    });
    setSelection(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="dp-table-slate" style={{ padding: '16px 12px 14px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            marginBottom: 12,
            fontSize: '0.78rem',
            color: 'var(--text-secondary)',
            flexWrap: 'wrap',
          }}
        >
          <span>算式由上而下讀取，先乘後加減（頂端須為白底數字積木）</span>
          {lowestMoves !== null && (
            <span className="font-mono tabular" style={{ color: 'var(--gold-300)', fontWeight: 700 }}>
              已移動 {movesUsed} / {lowestMoves} 步
            </span>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }}>
          {bases.map((stack, baseIdx) => {
            const isSource = selection?.from === baseIdx;
            const canDropHere =
              activeManipulator &&
              selection !== null &&
              (selection.from !== baseIdx || flip);
            const matchesLayerCount = stack.length === targetLayers;

            return (
              <div
                key={baseIdx}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  minHeight: 220,
                  padding: '8px 6px 6px',
                  borderRadius: 14,
                  background: isSource
                    ? 'rgba(207, 165, 74, 0.08)'
                    : canDropHere
                      ? 'rgba(52, 211, 153, 0.06)'
                      : 'rgba(13, 10, 22, 0.45)',
                  border: isSource
                    ? '1px solid var(--gold-border-strong)'
                    : canDropHere
                      ? '1px dashed rgba(52, 211, 153, 0.5)'
                      : '1px solid rgba(192, 178, 232, 0.1)',
                }}
              >
                <div
                  style={{
                    width: '100%',
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column-reverse',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    gap: 5,
                    paddingBottom: 8,
                  }}
                >
                  {stack.map((block, idx) => {
                    const style = blockStyle(block.kind);
                    const isPicked =
                      isSource &&
                      selection !== null &&
                      idx >= stack.length - selection.count;

                    return (
                      <button
                        key={`${baseIdx}-${block.id}-${idx}`}
                        type="button"
                        disabled={!activeManipulator}
                        onClick={() => handleSelectBlock(baseIdx, idx, stack.length)}
                        className="font-mono tabular"
                        style={{
                          width: '100%',
                          maxWidth: 88,
                          height: 30,
                          borderRadius: 7,
                          background: style.bg,
                          color: style.ink,
                          border: isPicked
                            ? '2px solid var(--gold-300)'
                            : `1.5px solid ${style.border}`,
                          fontWeight: 800,
                          fontSize: '0.94rem',
                          cursor: activeManipulator ? 'pointer' : 'default',
                          opacity: 1,
                          transform: isPicked ? 'translateY(-3px) scale(1.03)' : 'none',
                          boxShadow: isPicked
                            ? '0 0 14px rgba(235, 208, 137, 0.55)'
                            : '0 3px 6px rgba(0, 0, 0, 0.42)',
                          transition: 'transform 0.14s ease, box-shadow 0.14s ease',
                        }}
                      >
                        {block.label}
                      </button>
                    );
                  })}
                </div>

                {/* Sculpted Stone Pedestal Base */}
                <button
                  type="button"
                  disabled={!canDropHere}
                  onClick={() => handleMoveTo(baseIdx)}
                  style={{
                    width: '100%',
                    minHeight: 36,
                    borderRadius: 8,
                    border: canDropHere
                      ? '1px solid var(--accent-emerald)'
                      : matchesLayerCount
                        ? '1px solid var(--gold-border)'
                        : '1px solid rgba(192, 178, 232, 0.18)',
                    background: canDropHere
                      ? 'rgba(52, 211, 153, 0.18)'
                      : 'linear-gradient(180deg, #2d2642 0%, #1a1528 100%)',
                    color: canDropHere ? 'var(--accent-emerald)' : 'var(--text-primary)',
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    cursor: canDropHere ? 'pointer' : 'default',
                    opacity: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '4px 2px',
                  }}
                >
                  <span>{canDropHere ? `移至底座 ${baseIdx + 1}` : `底座 ${baseIdx + 1}`}</span>
                  <span className="font-mono tabular" style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                    {stack.length} 層
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {activeManipulator && (
        <div
          className="dp-gold-featured-card"
          style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--gold-300)' }}>
              {selection
                ? `已選取底座 ${selection.from + 1} 頂部 ${selection.count} 塊積木，請點擊目標底座`
                : '點擊任一積木以選取該積木及其上方全部積木'}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className={flip ? 'btn-dp-gold' : 'btn-dp-stone'}
                style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.82rem' }}
                onClick={() => {
                  soundEngine.play('click');
                  setFlip((prev) => !prev);
                }}
              >
                <FlipVerticalIcon aria-hidden="true" />
                <span>上下翻轉：{flip ? '開啟' : '關閉'}</span>
              </button>
              {selection && (
                <button
                  type="button"
                  className="btn-dp-stone"
                  style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.82rem' }}
                  onClick={() => {
                    soundEngine.play('click');
                    setSelection(null);
                  }}
                >
                  <span>取消選取</span>
                </button>
              )}
            </div>
          </div>

          {selection && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
              {[0, 1, 2, 3].map((toIdx) => {
                const blockedSame = selection.from === toIdx && !flip;
                return (
                  <button
                    key={toIdx}
                    type="button"
                    className="btn-dp-stone"
                    disabled={blockedSame}
                    style={{ minHeight: 40, fontSize: '0.8rem', padding: '6px 8px' }}
                    onClick={() => handleMoveTo(toIdx)}
                  >
                    {blockedSame ? `底座 ${toIdx + 1}（須翻轉）` : `放至底座 ${toIdx + 1}`}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const EquationTowerBoard: React.FC<GameViewProps> = ({
  room,
  canAct,
  onAction,
}) => {
  const pub = room.gamePublicView as EquationTowerPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as EquationTowerPrivateView;
  const buzzerSec = useCountdownSec(pub?.buzzerEndsAt);

  if (!pub) return null;

  const phaseLabel =
    pub.subPhase === 'SEARCH'
      ? '探索階段'
      : pub.subPhase === 'EXTRA_SEARCH'
        ? '追加宣告階段'
        : pub.subPhase === 'MANIPULATE'
          ? '積木移動階段'
          : '回合結算';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Target & Bid Status Header */}
      <div className="dp-gold-featured-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
          <span>第 {pub.round} / {pub.maxRounds} 回合 · 先達 {pub.targetScore} 分獲勝</span>
          <span style={{ color: 'var(--gold-300)', fontWeight: 800 }}>{phaseLabel}</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          <div className="dp-stone-card" style={{ padding: '10px 12px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>目標數字</div>
            <div className="font-mono tabular" style={{ fontSize: '1.55rem', fontWeight: 900, color: 'var(--gold-300)' }}>
              {pub.targetNumber}
            </div>
          </div>
          <div className="dp-stone-card" style={{ padding: '10px 12px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>目標層數</div>
            <div className="font-mono tabular" style={{ fontSize: '1.55rem', fontWeight: 900, color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <LayersIcon aria-hidden="true" />
              <span>{pub.targetLayers}</span>
            </div>
          </div>
          <div className="dp-stone-card" style={{ padding: '10px 12px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>目前最低宣告</div>
            <div className="font-mono tabular" style={{ fontSize: '1.15rem', fontWeight: 800, color: pub.lowestMoves !== null ? 'var(--accent-emerald)' : 'var(--text-muted)' }}>
              {pub.lowestMoves !== null ? `${pub.lowestMoves} 步` : '尚未宣告'}
            </div>
            {pub.lowestBidderId && (
              <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                {getPlayerName(room, pub.lowestBidderId)}
                {pub.isExtraBid ? '（追加）' : ''}
              </div>
            )}
          </div>
        </div>

        {pub.buzzerPlayerId && pub.subPhase === 'SEARCH' && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 10,
              background: 'rgba(207, 165, 74, 0.16)',
              border: '1px solid var(--gold-border-strong)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.84rem',
              fontWeight: 700,
              color: 'var(--gold-100)',
            }}
          >
            <span>{getPlayerName(room, pub.buzzerPlayerId)} 已按下搶答鈴</span>
            {buzzerSec !== null && <span className="font-mono tabular">剩餘 {buzzerSec} 秒</span>}
          </div>
        )}

        {/* Compact Score Strip */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {Object.entries(pub.scores).map(([pid, score]) => {
            const isBidder = pid === pub.lowestBidderId;
            const isLocked = pub.lockedOutIds.includes(pid);
            const gaveUp = pub.gaveUpIds.includes(pid);
            return (
              <div
                key={pid}
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  background: isBidder ? 'rgba(207, 165, 74, 0.18)' : 'rgba(22, 18, 35, 0.85)',
                  border: isBidder ? '1px solid var(--gold-border)' : '1px solid var(--border-stone)',
                  fontSize: '0.76rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span style={{ fontWeight: 700 }}>{getPlayerName(room, pid)}</span>
                <span className="font-mono tabular" style={{ color: 'var(--gold-300)', fontWeight: 800 }}>
                  {score} 分
                </span>
                {isLocked && <span style={{ color: 'var(--accent-crimson)', fontSize: '0.68rem' }}>鎖定</span>}
                {gaveUp && <span style={{ color: 'var(--text-muted)', fontSize: '0.68rem' }}>放棄</span>}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4 Stone Pedestals & Manipulation Controls */}
      <EquationTowerManipulateStage
        key={`${pub.round}-${pub.subPhase}-${pub.movesUsed}`}
        bases={pub.bases}
        isManipulator={Boolean(priv.isManipulator)}
        canAct={canAct && pub.subPhase === 'MANIPULATE'}
        movesUsed={pub.movesUsed}
        lowestMoves={pub.lowestMoves}
        targetLayers={pub.targetLayers}
        onAction={onAction}
      />

      {/* Phase-Specific Controls */}
      {canAct && (pub.subPhase === 'SEARCH' || pub.subPhase === 'EXTRA_SEARCH') && (
        <EquationTowerDeclareControls
          key={`${pub.round}-${pub.subPhase}-${pub.lowestMoves ?? 'none'}`}
          subPhase={pub.subPhase}
          lowestMoves={pub.lowestMoves}
          buzzerPlayerId={pub.buzzerPlayerId}
          selfId={room.selfId}
          canDeclare={Boolean(priv.canDeclare)}
          hasGaveUp={Boolean(priv.hasGaveUp)}
          onAction={onAction}
        />
      )}

      {pub.subPhase === 'MANIPULATE' && !priv.isManipulator && (
        <LockedBadge
          text={`由 ${getPlayerName(room, pub.lowestBidderId)} 操作積木（${pub.movesUsed} / ${pub.lowestMoves ?? 0} 步）`}
        />
      )}

      {pub.subPhase === 'REVEAL' && (
        <div className="dp-gold-featured-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
            本回合結算結果
          </div>
          {pub.lastOutcome ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontWeight: 800, fontSize: '0.96rem' }}>
                  {getPlayerName(room, pub.lastOutcome.playerId)}{' '}
                  {pub.lastOutcome.success ? '挑戰成功' : '挑戰失敗'}
                </span>
                <span
                  className="font-mono tabular"
                  style={{
                    fontWeight: 900,
                    fontSize: '1.05rem',
                    color: pub.lastOutcome.delta >= 0 ? 'var(--accent-emerald)' : 'var(--accent-crimson)',
                  }}
                >
                  {pub.lastOutcome.delta >= 0 ? `+${pub.lastOutcome.delta}` : pub.lastOutcome.delta} 分
                </span>
              </div>
              <div className="font-mono tabular" style={{ fontSize: '0.94rem', color: 'var(--gold-100)' }}>
                算式：{pub.lastOutcome.formulaText}
                {pub.lastOutcome.resultValue !== null ? `（計算值 ${pub.lastOutcome.resultValue}）` : ''}
              </div>
            </>
          ) : (
            <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              本回合無人宣告步數，分數不變。
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// G19: 點數五子棋 (Point Gomoku)
// ============================================================================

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
  subPhase: 'SELECT' | 'BID' | 'REVEAL';
  phaseEndsAt: number;
  seatIds: string[];
  chooserId: string;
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

const GOMOKU_LABELS = ['A', 'B', 'C'] as const;
const GOMOKU_STAR_COORDS = [3, 9, 15] as const;

function isValidThreeLineClient(cells: GridPoint[]): boolean {
  if (cells.length !== 3) return false;
  const sorted = [...cells].sort((a, b) => a.x - b.x || a.y - b.y);
  const dx = sorted[1].x - sorted[0].x;
  const dy = sorted[1].y - sorted[0].y;
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || (dx === 0 && dy === 0)) return false;
  return sorted[2].x - sorted[1].x === dx && sorted[2].y - sorted[1].y === dy;
}

const PointGomokuBidPanel: React.FC<{
  selectedCells: GridPoint[];
  myPoints: number;
  myCarryover: number;
  isChooser: boolean;
  onAction: (action: Record<string, unknown>) => void;
}> = ({ selectedCells, myPoints, myCarryover, isChooser, onAction }) => {
  const [bids, setBids] = useState<[number, number, number]>([1, 1, 1]);

  const totalSpent = bids[0] + bids[1] + bids[2];
  const remaining = Math.max(0, myPoints - totalSpent);
  const nextCarry = Math.floor(remaining / 2);
  const valid =
    bids[0] >= 1 &&
    bids[1] >= 1 &&
    bids[2] >= 1 &&
    totalSpent <= myPoints;

  const adjustBid = (idx: 0 | 1 | 2, delta: number) => {
    soundEngine.play('click');
    setBids((prev) => {
      const next: [number, number, number] = [prev[0], prev[1], prev[2]];
      const proposed = next[idx] + delta;
      if (proposed < 1) return prev;
      const otherSum = prev[0] + prev[1] + prev[2] - prev[idx];
      if (otherSum + proposed > myPoints) return prev;
      next[idx] = proposed;
      return next;
    });
  };

  return (
    <div className="dp-gold-featured-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <div>
          <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--gold-300)' }}>
            秘密點數下注（{isChooser ? '選點者：平手判敗' : '非選點者：平手獲勝'}）
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
            可用點數 <span className="font-mono tabular" style={{ color: 'var(--gold-100)', fontWeight: 800 }}>{myPoints}</span>
            {myCarryover > 0 ? `（含上回合結轉 +${myCarryover}）` : ''}
          </div>
        </div>
        <div style={{ textAlign: 'right', fontSize: '0.76rem' }}>
          <div className="font-mono tabular" style={{ color: 'var(--text-primary)', fontWeight: 700 }}>
            剩餘點數：{remaining}
          </div>
          <div className="font-mono tabular" style={{ color: 'var(--accent-emerald)', fontWeight: 700 }}>
            下回合結轉：+{nextCarry}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
        {([0, 1, 2] as const).map((idx) => {
          const pt = selectedCells[idx];
          return (
            <div
              key={idx}
              className="dp-stone-card"
              style={{
                padding: '10px 8px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--gold-300)' }}>
                點 {GOMOKU_LABELS[idx]}
                {pt ? ` (${pt.x + 1},${pt.y + 1})` : ''}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  className="btn-dp-stone"
                  aria-label={`減少點 ${GOMOKU_LABELS[idx]} 下注`}
                  disabled={bids[idx] <= 1}
                  style={{ minHeight: 36, width: 36, padding: 0 }}
                  onClick={() => adjustBid(idx, -1)}
                >
                  <MinusIcon aria-hidden="true" />
                </button>
                <span className="font-mono tabular" style={{ minWidth: 26, textAlign: 'center', fontSize: '1.15rem', fontWeight: 900 }}>
                  {bids[idx]}
                </span>
                <button
                  type="button"
                  className="btn-dp-stone"
                  aria-label={`增加點 ${GOMOKU_LABELS[idx]} 下注`}
                  disabled={remaining <= 0}
                  style={{ minHeight: 36, width: 36, padding: 0 }}
                  onClick={() => adjustBid(idx, 1)}
                >
                  <PlusIcon aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="btn-dp-gold"
        disabled={!valid}
        onClick={() => {
          soundEngine.play('lock');
          onAction({ type: 'SUBMIT_BIDS', bids });
        }}
      >
        <CheckIcon aria-hidden="true" />
        <span>提交下注（合計 {totalSpent} / {myPoints}）</span>
      </button>
    </div>
  );
};

const PointGomokuSelectBoard: React.FC<{
  pub: PointGomokuPublicView;
  canSelect: boolean;
  onAction: (action: Record<string, unknown>) => void;
}> = ({ pub, canSelect, onAction }) => {
  const [draftCells, setDraftCells] = useState<GridPoint[]>([]);
  const [zoomed, setZoomed] = useState(false);

  const size = pub.size || 19;
  const redId = pub.seatIds[0] ?? '';
  const blueId = pub.seatIds[1] ?? '';

  const winningKeySet = new Set<string>();
  for (const line of pub.winningLines ?? []) {
    for (const c of line.cells) {
      winningKeySet.add(`${c.x},${c.y}`);
    }
  }

  const lastPlacementKeySet = new Set<string>();
  for (const p of pub.lastPlacements ?? []) {
    lastPlacementKeySet.add(`${p.x},${p.y}`);
  }

  const handleCellClick = (x: number, y: number) => {
    if (!canSelect) return;
    if (pub.board[y * size + x] !== null) return;
    soundEngine.play('click');
    setDraftCells((prev) => {
      const existsIdx = prev.findIndex((c) => c.x === x && c.y === y);
      if (existsIdx >= 0) {
        return prev.filter((_, i) => i !== existsIdx);
      }
      if (prev.length >= 3) return prev;
      return [...prev, { x, y }];
    });
  };

  const validDraft = isValidThreeLineClient(draftCells);
  const pad = 22;
  const step = 22;
  const viewDim = pad * 2 + step * (size - 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="dp-table-wood" style={{ padding: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
          <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
            {canSelect
              ? '請於棋盤點擊連續 3 個空位（橫、直或斜向皆可）'
              : '精準五連獲勝（超過 5 顆不計勝）'}
          </span>
          <button
            type="button"
            className="btn-dp-stone"
            style={{ minHeight: 32, padding: '4px 10px', fontSize: '0.74rem' }}
            onClick={() => setZoomed((z) => !z)}
          >
            {zoomed ? '全景檢視' : '放大棋盤'}
          </button>
        </div>

        <div
          style={{
            width: '100%',
            overflowX: 'auto',
            borderRadius: 12,
            border: '2px solid rgba(207, 165, 74, 0.45)',
            background: '#171720',
            boxShadow: 'inset 0 0 28px rgba(0, 0, 0, 0.72)',
          }}
        >
          <svg
            viewBox={`0 0 ${viewDim} ${viewDim}`}
            style={{
              width: zoomed ? '155%' : '100%',
              minWidth: zoomed ? 540 : undefined,
              maxWidth: zoomed ? 'none' : 540,
              height: 'auto',
              display: 'block',
              margin: '0 auto',
            }}
          >
            <defs>
              <radialGradient id="gomokuRedStone" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#fca5a5" />
                <stop offset="42%" stopColor="#ef4444" />
                <stop offset="100%" stopColor="#7f1d1d" />
              </radialGradient>
              <radialGradient id="gomokuBlueStone" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#bae6fd" />
                <stop offset="42%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#0c4a6e" />
              </radialGradient>
            </defs>

            {/* Grid Lines */}
            {Array.from({ length: size }, (_, i) => {
              const pos = pad + i * step;
              return (
                <g key={`grid-${i}`}>
                  <line
                    x1={pad}
                    y1={pos}
                    x2={viewDim - pad}
                    y2={pos}
                    stroke="rgba(196, 186, 224, 0.24)"
                    strokeWidth="0.9"
                  />
                  <line
                    x1={pos}
                    y1={pad}
                    x2={pos}
                    y2={viewDim - pad}
                    stroke="rgba(196, 186, 224, 0.24)"
                    strokeWidth="0.9"
                  />
                </g>
              );
            })}

            {/* Star Points */}
            {GOMOKU_STAR_COORDS.map((sy) =>
              GOMOKU_STAR_COORDS.map((sx) => (
                <circle
                  key={`star-${sx}-${sy}`}
                  cx={pad + sx * step}
                  cy={pad + sy * step}
                  r={2.8}
                  fill="rgba(235, 208, 137, 0.52)"
                />
              ))
            )}

            {/* Winning Line Connectors */}
            {(pub.winningLines ?? []).map((line, idx) => {
              const first = line.cells[0];
              const last = line.cells[line.cells.length - 1];
              if (!first || !last) return null;
              return (
                <line
                  key={`winline-${idx}`}
                  x1={pad + first.x * step}
                  y1={pad + first.y * step}
                  x2={pad + last.x * step}
                  y2={pad + last.y * step}
                  stroke="#ebd089"
                  strokeWidth="4"
                  strokeLinecap="round"
                  opacity="0.72"
                />
              );
            })}

            {/* Intersections & Stones */}
            {Array.from({ length: size }, (_, y) =>
              Array.from({ length: size }, (_, x) => {
                const owner = pub.board[y * size + x];
                const cx = pad + x * step;
                const cy = pad + y * step;
                const key = `${x},${y}`;
                const isLast = lastPlacementKeySet.has(key);
                const isWin = winningKeySet.has(key);
                const draftIdx = draftCells.findIndex((c) => c.x === x && c.y === y);
                const selectedIdx =
                  pub.subPhase === 'BID' && pub.selectedCells
                    ? pub.selectedCells.findIndex((c) => c.x === x && c.y === y)
                    : -1;

                return (
                  <g
                    key={key}
                    onClick={() => handleCellClick(x, y)}
                    style={{ cursor: canSelect && owner === null ? 'pointer' : 'default' }}
                  >
                    {/* Generous Hit Target */}
                    <rect
                      x={cx - step / 2}
                      y={cy - step / 2}
                      width={step}
                      height={step}
                      fill="transparent"
                    />

                    {owner !== null && (
                      <>
                        {isLast && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={10.5}
                            fill="none"
                            stroke={owner === redId ? 'rgba(248, 113, 113, 0.85)' : 'rgba(56, 189, 248, 0.85)'}
                            strokeWidth="2.2"
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={8.4}
                          fill={
                            owner === redId
                              ? 'url(#gomokuRedStone)'
                              : owner === blueId
                                ? 'url(#gomokuBlueStone)'
                                : '#cbd5e1'
                          }
                          stroke={isWin ? '#fbf1d4' : 'rgba(10, 8, 18, 0.7)'}
                          strokeWidth={isWin ? '2.2' : '1'}
                        />
                      </>
                    )}

                    {/* Draft Selection (SELECT Phase) */}
                    {draftIdx >= 0 && owner === null && (
                      <>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={9.2}
                          fill="rgba(207, 165, 74, 0.24)"
                          stroke="#ebd089"
                          strokeWidth="1.8"
                          strokeDasharray="3 2"
                        />
                        <text
                          x={cx}
                          y={cy + 3.5}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="800"
                          fill="#fbf1d4"
                        >
                          {draftIdx + 1}
                        </text>
                      </>
                    )}

                    {/* Confirmed A/B/C Markers (BID Phase) */}
                    {selectedIdx >= 0 && owner === null && (
                      <>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={9.6}
                          fill="rgba(207, 165, 74, 0.28)"
                          stroke="#ebd089"
                          strokeWidth="2"
                        />
                        <text
                          x={cx}
                          y={cy + 3.8}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="900"
                          fill="#fbf1d4"
                        >
                          {GOMOKU_LABELS[selectedIdx]}
                        </text>
                      </>
                    )}
                  </g>
                );
              })
            )}
          </svg>
        </div>
      </div>

      {canSelect && (
        <div className="dp-stone-card" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ fontSize: '0.82rem', color: draftCells.length === 3 && !validDraft ? 'var(--accent-crimson)' : 'var(--text-secondary)' }}>
            {draftCells.length === 0
              ? '尚未選點（0 / 3）'
              : draftCells.length < 3
                ? `已選 ${draftCells.length} / 3 點`
                : validDraft
                  ? '已構成有效三連空位，可確認送出'
                  : '所選 3 點須為相連直線或斜線'}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn-dp-stone"
              disabled={draftCells.length === 0}
              style={{ minHeight: 40, padding: '6px 12px' }}
              onClick={() => {
                soundEngine.play('click');
                setDraftCells([]);
              }}
            >
              <TrashIcon aria-hidden="true" />
              <span>清除</span>
            </button>
            <button
              type="button"
              className="btn-dp-gold"
              disabled={!validDraft}
              style={{ minHeight: 40, padding: '6px 14px' }}
              onClick={() => {
                soundEngine.play('lock');
                onAction({ type: 'SELECT_LINE', cells: draftCells });
              }}
            >
              <CheckIcon aria-hidden="true" />
              <span>確認 3 個點</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const PointGomokuBoard: React.FC<GameViewProps> = ({
  room,
  canAct,
  onAction,
}) => {
  const pub = room.gamePublicView as PointGomokuPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as PointGomokuPrivateView;

  if (!pub) return null;

  const redId = pub.seatIds[0] ?? '';
  const blueId = pub.seatIds[1] ?? '';
  const isSeat = Boolean(room.selfId && pub.seatIds.includes(room.selfId));
  const isChooser = Boolean(room.selfId && pub.chooserId === room.selfId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Match Score & Roles Header */}
      <div className="dp-stone-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
          <span>第 {pub.round} 回合 · 19×19 點數五子棋</span>
          <span style={{ color: 'var(--gold-300)', fontWeight: 800 }}>
            {pub.subPhase === 'SELECT'
              ? '選點階段'
              : pub.subPhase === 'BID'
                ? '秘密競標階段'
                : '落子結算'}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
          {[
            { id: redId, color: '#ef4444', label: '紅棋' },
            { id: blueId, color: '#38bdf8', label: '藍棋' },
          ].map((seat) => {
            const chooser = seat.id === pub.chooserId;
            const submitted = pub.bidSubmittedIds.includes(seat.id);
            return (
              <div
                key={seat.id || seat.label}
                style={{
                  padding: '8px 10px',
                  borderRadius: 12,
                  background: chooser ? 'rgba(207, 165, 74, 0.12)' : 'rgba(15, 12, 24, 0.7)',
                  border: chooser ? '1px solid var(--gold-border)' : '1px solid var(--border-stone)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <span
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: '50%',
                      background: seat.color,
                      flexShrink: 0,
                      boxShadow: `0 0 8px ${seat.color}`,
                    }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {getPlayerName(room, seat.id)}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                      {chooser ? '本回合選點者' : '非選點者（平手勝）'}
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div className="font-mono tabular" style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--gold-300)' }}>
                    {pub.stoneCounts[seat.id] ?? 0} 子
                  </div>
                  {pub.subPhase === 'BID' && (
                    <div style={{ fontSize: '0.68rem', color: submitted ? 'var(--accent-emerald)' : 'var(--text-muted)' }}>
                      {submitted ? '已下注' : '思考中'}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 19x19 Interactive Board */}
      <PointGomokuSelectBoard
        key={`gomoku-select-${pub.round}-${pub.subPhase}`}
        pub={pub}
        canSelect={canAct && pub.subPhase === 'SELECT' && isChooser}
        onAction={onAction}
      />

      {/* SELECT Wait Notice */}
      {pub.subPhase === 'SELECT' && !(canAct && isChooser) && (
        <LockedBadge text={`等待選點者 ${getPlayerName(room, pub.chooserId)} 選定相連 3 點`} />
      )}

      {/* BID Controls */}
      {pub.subPhase === 'BID' && canAct && isSeat && !priv.hasBid && pub.selectedCells && (
        <PointGomokuBidPanel
          key={`gomoku-bid-${pub.round}`}
          selectedCells={pub.selectedCells}
          myPoints={priv.myPoints ?? 10}
          myCarryover={priv.myCarryover ?? 0}
          isChooser={isChooser}
          onAction={onAction}
        />
      )}

      {pub.subPhase === 'BID' && isSeat && priv.hasBid && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <LockedBadge text="已完成本回合秘密下注，等待對手提交" />
          {priv.myBids && (
            <div className="dp-stone-card font-mono tabular" style={{ padding: '8px 12px', textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              您的下注：A = {priv.myBids[0]}、B = {priv.myBids[1]}、C = {priv.myBids[2]}
            </div>
          )}
        </div>
      )}

      {/* REVEAL Outcome (Winner per cell, no bids exposed) */}
      {pub.subPhase === 'REVEAL' && pub.lastPlacements && (
        <div className="dp-gold-featured-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--gold-300)' }}>
            第 {pub.round} 回合棋位歸屬（下注數不公開）
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
            {pub.lastPlacements.map((p, idx) => {
              const isRed = p.winnerId === redId;
              return (
                <div
                  key={`${p.x}-${p.y}`}
                  className="dp-stone-card"
                  style={{ padding: '8px 10px', textAlign: 'center' }}
                >
                  <div className="font-mono tabular" style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    點 {GOMOKU_LABELS[idx] ?? idx + 1} ({p.x + 1},{p.y + 1})
                  </div>
                  <div
                    style={{
                      marginTop: 4,
                      fontSize: '0.84rem',
                      fontWeight: 800,
                      color: isRed ? '#f87171' : '#38bdf8',
                    }}
                  >
                    {getPlayerName(room, p.winnerId)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// G20: HitStayBoard has been extracted to ./HitStayBoard.tsx (1:1 devilsplan.jaehan.blog UI)

// ============================================================================
// G21: 漸層 (Gradation)
// ============================================================================

type GradationCupColor = 'black' | 'dark' | 'light' | 'white';

interface GradationReveal {
  firstId: string;
  firstColor: GradationCupColor;
  firstVal: number;
  secondId: string;
  secondColor: GradationCupColor;
  secondVal: number;
  winnerId: string | null;
}

interface GradationPublicView {
  duelNumber: number;
  duelRound: number;
  subPhase: 'PLACE' | 'FIRST_PICK' | 'SECOND_PICK' | 'ROUND_REVEAL' | 'DUEL_END';
  phaseEndsAt: number;
  cupColors: GradationCupColor[];
  seatIds: string[];
  duelistIds: [string, string];
  waitingId: string | null;
  firstPlayerId: string;
  activePlayerId: string | null;
  placedIds: string[];
  usedColors: Record<string, GradationCupColor[]>;
  currentSubmitted: {
    firstColor: GradationCupColor | null;
    secondColor: GradationCupColor | null;
  };
  lastReveal: GradationReveal | null;
  duelScores: Record<string, number>;
  totalDuelWins: Record<string, number>;
  consecutiveWins: Record<string, number>;
}

interface GradationPrivateView {
  myCups?: number[] | null;
  myUsedIndices?: number[];
  isDuelist?: boolean;
}

const GRADATION_CUP_HEX = [
  '#14141c',
  '#3c3c4c',
  '#8e8ea4',
  '#f5f3fa',
  '#8e8ea4',
  '#3c3c4c',
  '#14141c',
] as const;

const GRADATION_COLOR_META: Record<
  GradationCupColor,
  { hex: string; ink: string; label: string }
> = {
  black: { hex: '#14141c', ink: '#f4f1fa', label: '黑杯' },
  dark: { hex: '#3c3c4c', ink: '#f4f1fa', label: '深灰杯' },
  light: { hex: '#8e8ea4', ink: '#0b0b10', label: '淺灰杯' },
  white: { hex: '#f5f3fa', ink: '#0b0b10', label: '白杯' },
};

function generateRandomValidCups(): number[] {
  const pool: number[] = [];
  for (let d = 0; d <= 9; d++) {
    pool.push(d, d);
  }
  for (let attempt = 0; attempt < 200; attempt++) {
    const copy = [...pool];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    const picked = copy.slice(0, 7).sort((a, b) => a - b);
    const sum = picked.reduce((acc, v) => acc + v, 0);
    if (sum >= 24 && sum <= 30) return picked;
  }
  return [0, 1, 3, 5, 6, 7, 8];
}

const GradationCupVisual: React.FC<{
  hex: string;
  ink: string;
  label?: string;
  selected?: boolean;
  used?: boolean;
  clickable?: boolean;
  large?: boolean;
  onClick?: () => void;
}> = ({ hex, ink, label, selected, used, clickable, large, onClick }) => (
  <button
    type="button"
    disabled={!clickable || used}
    onClick={onClick}
    style={{
      width: large ? 74 : '100%',
      minHeight: large ? 82 : 66,
      padding: '8px 4px',
      borderRadius: '10px 10px 18px 18px',
      background: hex,
      color: ink,
      border: selected
        ? '2px solid var(--gold-300)'
        : '1.5px solid rgba(207, 165, 74, 0.35)',
      opacity: used ? 0.28 : 1,
      cursor: clickable && !used ? 'pointer' : 'default',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: selected
        ? '0 0 16px rgba(235, 208, 137, 0.5)'
        : 'inset 0 2px 6px rgba(255, 255, 255, 0.14), 0 6px 14px rgba(0, 0, 0, 0.48)',
      transition: 'transform 0.12s ease, box-shadow 0.12s ease',
    }}
  >
    <span className="font-mono tabular" style={{ fontSize: large ? '1.45rem' : '1.15rem', fontWeight: 900 }}>
      {label ?? '?'}
    </span>
  </button>
);

const GradationPlaceBuilder: React.FC<{
  onAction: (action: Record<string, unknown>) => void;
}> = ({ onAction }) => {
  const [slots, setSlots] = useState<Array<number | null>>([null, null, null, null, null, null, null]);
  const [activeSlot, setActiveSlot] = useState<number>(0);

  const digitCounts: Record<number, number> = {};
  let sum = 0;
  let filledCount = 0;
  for (const v of slots) {
    if (v !== null) {
      digitCounts[v] = (digitCounts[v] ?? 0) + 1;
      sum += v;
      filledCount += 1;
    }
  }

  let isNonDecreasing = true;
  let lastSeen: number | null = null;
  for (const v of slots) {
    if (v === null) continue;
    if (lastSeen !== null && v < lastSeen) {
      isNonDecreasing = false;
      break;
    }
    lastSeen = v;
  }

  const allValid = filledCount === 7 && sum <= 30 && isNonDecreasing;

  const assignDigit = (digit: number) => {
    soundEngine.play('click');
    setSlots((prev) => {
      const next = [...prev];
      const existing = next[activeSlot];
      const usedCount = prev.filter((x) => x === digit).length - (existing === digit ? 1 : 0);
      if (usedCount >= 2) return prev;
      next[activeSlot] = digit;
      return next;
    });
    setActiveSlot((prev) => (prev < 6 ? prev + 1 : prev));
  };

  return (
    <div className="dp-gold-featured-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <span style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--gold-300)' }}>
          配置 7 個漸層杯數字磚（每數字最多 2 枚）
        </span>
        <div style={{ display: 'flex', gap: 8, fontSize: '0.78rem', fontWeight: 800 }}>
          <span className="font-mono tabular" style={{ color: sum > 30 ? 'var(--accent-crimson)' : 'var(--accent-emerald)' }}>
            總和 {sum} / 30
          </span>
          <span style={{ color: isNonDecreasing ? 'var(--accent-emerald)' : 'var(--accent-crimson)' }}>
            {isNonDecreasing ? '由左至右遞增合法' : '由左至右須遞增或相等'}
          </span>
        </div>
      </div>

      {/* 7 Symmetric Gradient Cup Slots */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
        {GRADATION_CUP_HEX.map((hex, idx) => {
          const val = slots[idx];
          const ink = idx === 2 || idx === 3 || idx === 4 ? '#0b0b10' : '#f4f1fa';
          return (
            <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <GradationCupVisual
                hex={hex}
                ink={ink}
                label={val !== null ? String(val) : '—'}
                selected={activeSlot === idx}
                clickable
                onClick={() => {
                  soundEngine.play('click');
                  if (activeSlot === idx && val !== null) {
                    setSlots((prev) => prev.map((x, i) => (i === idx ? null : x)));
                  } else {
                    setActiveSlot(idx);
                  }
                }}
              />
              <span className="font-mono tabular" style={{ fontSize: '0.68rem', color: activeSlot === idx ? 'var(--gold-300)' : 'var(--text-muted)' }}>
                #{idx + 1}
              </span>
            </div>
          );
        })}
      </div>

      {/* 20-Tile Digit Pool (0..9, 2 each) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
          const used = digitCounts[d] ?? 0;
          const rem = 2 - used;
          return (
            <button
              key={d}
              type="button"
              className="btn-dp-stone font-mono tabular"
              disabled={rem <= 0}
              style={{
                minHeight: 42,
                padding: '6px 4px',
                display: 'flex',
                flexDirection: 'column',
                gap: 1,
              }}
              onClick={() => assignDigit(d)}
            >
              <span style={{ fontSize: '1rem', fontWeight: 900 }}>{d}</span>
              <span style={{ fontSize: '0.66rem', color: 'var(--text-secondary)' }}>剩 {rem}</span>
            </button>
          );
        })}
      </div>

      {/* Helper & Submit Buttons */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn-dp-stone"
          style={{ minHeight: 42 }}
          onClick={() => {
            soundEngine.play('click');
            setSlots(generateRandomValidCups());
          }}
        >
          <ShuffleIcon aria-hidden="true" />
          <span>隨機合法配置</span>
        </button>

        <button
          type="button"
          className="btn-dp-stone"
          style={{ minHeight: 42 }}
          onClick={() => {
            soundEngine.play('click');
            setSlots([null, null, null, null, null, null, null]);
            setActiveSlot(0);
          }}
        >
          <TrashIcon aria-hidden="true" />
          <span>清空</span>
        </button>

        <button
          type="button"
          className="btn-dp-gold"
          style={{ flex: 1, minHeight: 42 }}
          disabled={!allValid}
          onClick={() => {
            if (!allValid) return;
            soundEngine.play('lock');
            onAction({ type: 'SUBMIT_CUPS', cups: slots as number[] });
          }}
        >
          <CheckIcon aria-hidden="true" />
          <span>確認配置</span>
        </button>
      </div>
    </div>
  );
};

export const GradationBoard: React.FC<GameViewProps> = ({
  room,
  canAct,
  onAction,
}) => {
  const pub = room.gamePublicView as GradationPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as GradationPrivateView;

  if (!pub) return null;

  const [d0, d1] = pub.duelistIds;
  const secondId = pub.firstPlayerId === d0 ? d1 : d0;
  const hasPlaced = Boolean(room.selfId && pub.placedIds.includes(room.selfId));
  const isMyPickTurn =
    canAct &&
    (pub.subPhase === 'FIRST_PICK' || pub.subPhase === 'SECOND_PICK') &&
    pub.activePlayerId === room.selfId;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Duel Banner & Consecutive Win Indicators */}
      <div className="dp-stone-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', flexWrap: 'wrap', gap: 6 }}>
          <span style={{ fontWeight: 800, color: 'var(--gold-300)' }}>
            第 {pub.duelNumber} 場對決 · 第 {pub.duelRound} / 7 回合
          </span>
          <span style={{ color: 'var(--text-secondary)' }}>目標：2 連勝</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
          {[d0, d1].map((pid) => {
            const isFirst = pid === pub.firstPlayerId;
            const isActive = pid === pub.activePlayerId;
            const streak = pub.consecutiveWins[pid] ?? 0;
            const usedColors = pub.usedColors[pid] ?? [];

            return (
              <div
                key={pid}
                className={isActive ? 'dp-gold-featured-card' : 'dp-stone-card'}
                style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontWeight: 800, fontSize: '0.86rem' }}>
                    {getPlayerName(room, pid)}
                    {isFirst && <span style={{ marginLeft: 5, fontSize: '0.68rem', color: 'var(--gold-300)' }}>先手</span>}
                  </span>
                  <span className="font-mono tabular" style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--gold-300)' }}>
                    {pub.duelScores[pid] ?? 0}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                  <span>連勝：{streak} / 2</span>
                  <span>累計勝場：{pub.totalDuelWins[pid] ?? 0}</span>
                </div>

                <div style={{ display: 'flex', gap: 4, alignItems: 'center', minHeight: 14 }}>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>已出：</span>
                  {usedColors.length === 0 ? (
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>無</span>
                  ) : (
                    usedColors.map((c, idx) => (
                      <span
                        key={`${c}-${idx}`}
                        title={GRADATION_COLOR_META[c].label}
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: 3,
                          background: GRADATION_COLOR_META[c].hex,
                          border: '1px solid rgba(207, 165, 74, 0.5)',
                          display: 'inline-block',
                        }}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {pub.waitingId && (
          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
            待命觀戰：{getPlayerName(room, pub.waitingId)}（連勝 {pub.consecutiveWins[pub.waitingId] ?? 0} / 2 · 勝場 {pub.totalDuelWins[pub.waitingId] ?? 0}）
          </div>
        )}
      </div>

      {/* PLACE Phase */}
      {pub.subPhase === 'PLACE' && canAct && priv.isDuelist && !hasPlaced && (
        <GradationPlaceBuilder key={`grad-place-${pub.duelNumber}`} onAction={onAction} />
      )}

      {pub.subPhase === 'PLACE' && (!priv.isDuelist || hasPlaced) && (
        <LockedBadge
          text={
            hasPlaced
              ? '已完成漸層杯配置，等待對手送出'
              : `雙方對決者正在配置漸層杯（${pub.placedIds.length} / 2 完成）`
          }
        />
      )}

      {/* Center Arena for FIRST_PICK / SECOND_PICK / ROUND_REVEAL / DUEL_END */}
      {pub.subPhase !== 'PLACE' && (
        <div className="dp-table-wood" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ textAlign: 'center', fontSize: '0.8rem', fontWeight: 700, color: 'var(--gold-300)' }}>
            {pub.subPhase === 'FIRST_PICK'
              ? `先手 ${getPlayerName(room, pub.firstPlayerId)} 選擇出杯`
              : pub.subPhase === 'SECOND_PICK'
                ? `先手已出杯（僅公開杯色），輪由後手 ${getPlayerName(room, secondId)} 應戰`
                : pub.subPhase === 'ROUND_REVEAL'
                  ? '本回合開杯結果'
                  : '本場對決結束'}
          </div>

          {(pub.subPhase === 'FIRST_PICK' || pub.subPhase === 'SECOND_PICK') && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 24 }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                  先手：{getPlayerName(room, pub.firstPlayerId)}
                </span>
                {pub.currentSubmitted.firstColor ? (
                  <>
                    <GradationCupVisual
                      hex={GRADATION_COLOR_META[pub.currentSubmitted.firstColor].hex}
                      ink={GRADATION_COLOR_META[pub.currentSubmitted.firstColor].ink}
                      label="?"
                      large
                    />
                    <span style={{ fontSize: '0.72rem', color: 'var(--gold-300)', fontWeight: 700 }}>
                      {GRADATION_COLOR_META[pub.currentSubmitted.firstColor].label}
                    </span>
                  </>
                ) : (
                  <div className="dp-stone-card" style={{ width: 74, height: 82, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    待出杯
                  </div>
                )}
              </div>

              <span style={{ fontWeight: 900, color: 'var(--text-muted)' }}>VS</span>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                  後手：{getPlayerName(room, secondId)}
                </span>
                <div className="dp-stone-card" style={{ width: 74, height: 82, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  待出杯
                </div>
              </div>
            </div>
          )}

          {(pub.subPhase === 'ROUND_REVEAL' || pub.subPhase === 'DUEL_END') && pub.lastReveal && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 24 }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: '0.76rem', fontWeight: 700 }}>
                    {getPlayerName(room, pub.lastReveal.firstId)}
                  </span>
                  <GradationCupVisual
                    hex={GRADATION_COLOR_META[pub.lastReveal.firstColor].hex}
                    ink={GRADATION_COLOR_META[pub.lastReveal.firstColor].ink}
                    label={String(pub.lastReveal.firstVal)}
                    selected={pub.lastReveal.winnerId === pub.lastReveal.firstId}
                    large
                  />
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                    {GRADATION_COLOR_META[pub.lastReveal.firstColor].label}
                  </span>
                </div>

                <span style={{ fontWeight: 900, color: 'var(--gold-300)' }}>VS</span>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: '0.76rem', fontWeight: 700 }}>
                    {getPlayerName(room, pub.lastReveal.secondId)}
                  </span>
                  <GradationCupVisual
                    hex={GRADATION_COLOR_META[pub.lastReveal.secondColor].hex}
                    ink={GRADATION_COLOR_META[pub.lastReveal.secondColor].ink}
                    label={String(pub.lastReveal.secondVal)}
                    selected={pub.lastReveal.winnerId === pub.lastReveal.secondId}
                    large
                  />
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                    {GRADATION_COLOR_META[pub.lastReveal.secondColor].label}
                  </span>
                </div>
              </div>

              <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--gold-100)' }}>
                {pub.lastReveal.winnerId
                  ? `${getPlayerName(room, pub.lastReveal.winnerId)} 贏得本回合`
                  : '雙方數字相同，本回合平手'}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Duelist's Own 7 Cups Rack (Visible after placement, clickable on turn) */}
      {priv.isDuelist && priv.myCups && (
        <div className={isMyPickTurn ? 'dp-gold-featured-card' : 'dp-stone-card'} style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
            <span style={{ fontWeight: 800, color: isMyPickTurn ? 'var(--gold-300)' : 'var(--text-primary)' }}>
              {isMyPickTurn ? '輪到您出杯：請點擊下方未使用的漸層杯' : '我的 7 個漸層杯配置'}
            </span>
            <span className="font-mono tabular" style={{ color: 'var(--text-secondary)' }}>
              剩餘 {7 - (priv.myUsedIndices?.length ?? 0)} / 7 杯
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
            {priv.myCups.map((val, idx) => {
              const used = (priv.myUsedIndices ?? []).includes(idx);
              const hex = GRADATION_CUP_HEX[idx];
              const ink = idx === 2 || idx === 3 || idx === 4 ? '#0b0b10' : '#f4f1fa';
              return (
                <GradationCupVisual
                  key={idx}
                  hex={hex}
                  ink={ink}
                  label={String(val)}
                  used={used}
                  clickable={isMyPickTurn && !used}
                  onClick={() => {
                    if (!isMyPickTurn || used) return;
                    soundEngine.play('lock');
                    onAction({ type: 'PICK_CUP', cupIndex: idx });
                  }}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// G22: 卡牌韓國象棋 (Card Janggi)
// ============================================================================

type JanggiSide = 'red' | 'blue';
type AnimalCard = 'rat' | 'monkey' | 'elephant' | 'giraffe' | 'horse';

interface JanggiPiece {
  id: string;
  side: JanggiSide;
  kind: 'big' | 'small';
  col: number;
  row: number;
}

interface JanggiLegalMove {
  pieceId: string;
  col: number;
  row: number;
}

interface JanggiLastMove {
  playerId: string;
  card: AnimalCard;
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
  captured: boolean;
}

interface CardJanggiPublicView {
  gameNumber: number;
  maxGames: number;
  targetWins: number;
  subPhase: 'ORDER_INIT' | 'MOVE' | 'REORDER' | 'GAME_REVEAL';
  phaseEndsAt: number;
  cols: number;
  rows: number;
  redPlayerId: string;
  bluePlayerId: string;
  firstPlayerId: string;
  activePlayerId: string;
  reorderPlayerId: string | null;
  stepCount: number;
  maxSteps: number;
  pieces: JanggiPiece[];
  revealedCards: Record<string, AnimalCard | null>;
  remainingCardCounts: Record<string, number>;
  orderSubmittedIds: string[];
  gameWins: Record<string, number>;
  lastMove: JanggiLastMove | null;
  lastGameSummary: string | null;
}

interface CardJanggiPrivateView {
  mySide?: JanggiSide;
  myQueue?: AnimalCard[];
  myNeededCount?: number;
  hasOrdered?: boolean;
  legalMoves?: JanggiLegalMove[];
}

const ALL_ANIMAL_CARDS: readonly AnimalCard[] = [
  'rat',
  'monkey',
  'elephant',
  'giraffe',
  'horse',
];

const ANIMAL_META: Record<
  AnimalCard,
  { name: string; desc: string; targets: ReadonlyArray<readonly [number, number]> }
> = {
  rat: {
    name: '老鼠',
    desc: '十字 1 格',
    targets: [
      [2, 1],
      [2, 3],
      [1, 2],
      [3, 2],
    ],
  },
  monkey: {
    name: '猴子',
    desc: '周圍 8 格',
    targets: [
      [1, 1],
      [2, 1],
      [3, 1],
      [1, 2],
      [3, 2],
      [1, 3],
      [2, 3],
      [3, 3],
    ],
  },
  elephant: {
    name: '大象',
    desc: '斜向 1–2 格',
    targets: [
      [0, 0],
      [1, 1],
      [4, 0],
      [3, 1],
      [0, 4],
      [1, 3],
      [4, 4],
      [3, 3],
    ],
  },
  giraffe: {
    name: '長頸鹿',
    desc: '直線剛好 2 格',
    targets: [
      [2, 0],
      [2, 4],
      [0, 2],
      [4, 2],
    ],
  },
  horse: {
    name: '馬',
    desc: '日字跳躍',
    targets: [
      [1, 0],
      [3, 0],
      [0, 1],
      [4, 1],
      [0, 3],
      [4, 3],
      [1, 4],
      [3, 4],
    ],
  },
};

const AnimalCardTile: React.FC<{
  card: AnimalCard;
  orderBadge?: number;
  selected?: boolean;
  compact?: boolean;
  clickable?: boolean;
  onClick?: () => void;
}> = ({ card, orderBadge, selected, compact, clickable, onClick }) => {
  const meta = ANIMAL_META[card];
  const targetSet = new Set(meta.targets.map(([x, y]) => `${x},${y}`));

  return (
    <button
      type="button"
      disabled={!clickable}
      onClick={onClick}
      className={selected ? 'dp-gold-featured-card' : 'dp-stone-card'}
      style={{
        position: 'relative',
        padding: compact ? '7px 6px' : '10px 8px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: compact ? 4 : 6,
        cursor: clickable ? 'pointer' : 'default',
        opacity: 1,
        width: '100%',
      }}
    >
      {orderBadge !== undefined && (
        <span
          className="font-mono tabular"
          style={{
            position: 'absolute',
            top: 5,
            right: 5,
            width: 20,
            height: 20,
            borderRadius: '50%',
            background: 'var(--gold-500)',
            color: '#130e04',
            fontSize: '0.72rem',
            fontWeight: 900,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {orderBadge}
        </span>
      )}

      {/* Mini 5x5 Movement Diagram */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          gap: 2,
          width: compact ? 46 : 56,
          height: compact ? 46 : 56,
          padding: 3,
          borderRadius: 6,
          background: 'rgba(9, 7, 15, 0.82)',
          border: '1px solid rgba(192, 178, 232, 0.14)',
        }}
      >
        {Array.from({ length: 25 }, (_, idx) => {
          const x = idx % 5;
          const y = Math.floor(idx / 5);
          const isCenter = x === 2 && y === 2;
          const isTarget = targetSet.has(`${x},${y}`);
          return (
            <span
              key={idx}
              style={{
                borderRadius: isCenter ? '50%' : 2,
                background: isCenter
                  ? '#ebd089'
                  : isTarget
                    ? '#34d399'
                    : 'rgba(192, 178, 232, 0.12)',
              }}
            />
          );
        })}
      </div>

      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: compact ? '0.78rem' : '0.86rem', fontWeight: 800, color: 'var(--text-primary)' }}>
          {meta.name}
        </div>
        {!compact && (
          <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginTop: 1 }}>
            {meta.desc}
          </div>
        )}
      </div>
    </button>
  );
};

const CardJanggiOrderBuilder: React.FC<{
  neededCount: number;
  isReorder: boolean;
  onAction: (action: Record<string, unknown>) => void;
}> = ({ neededCount, isReorder, onAction }) => {
  const [order, setOrder] = useState<AnimalCard[]>([]);

  const toggleCard = (card: AnimalCard) => {
    soundEngine.play('click');
    setOrder((prev) => {
      if (prev.includes(card)) {
        return prev.filter((c) => c !== card);
      }
      if (prev.length >= neededCount) return prev;
      return [...prev, card];
    });
  };

  return (
    <div className="dp-gold-featured-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <span style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--gold-300)' }}>
          {isReorder
            ? '手牌已用盡，請重新排列 5 張動物移動卡順序'
            : `請依序點選 ${neededCount} 張動物移動卡（${neededCount === 4 ? '後手首輪排 4 張' : '先手排 5 張'}）`}
        </span>
        <span className="font-mono tabular" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
          {order.length} / {neededCount}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
        {ALL_ANIMAL_CARDS.map((card) => {
          const idx = order.indexOf(card);
          return (
            <AnimalCardTile
              key={card}
              card={card}
              orderBadge={idx >= 0 ? idx + 1 : undefined}
              selected={idx >= 0}
              clickable
              onClick={() => toggleCard(card)}
            />
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          className="btn-dp-stone"
          disabled={order.length === 0}
          onClick={() => {
            soundEngine.play('click');
            setOrder([]);
          }}
        >
          <TrashIcon aria-hidden="true" />
          <span>清除</span>
        </button>
        <button
          type="button"
          className="btn-dp-gold"
          style={{ flex: 1 }}
          disabled={order.length !== neededCount}
          onClick={() => {
            soundEngine.play('lock');
            onAction({ type: 'SUBMIT_ORDER', order });
          }}
        >
          <CheckIcon aria-hidden="true" />
          <span>確認排序</span>
        </button>
      </div>
    </div>
  );
};

const CardJanggiGrid: React.FC<{
  pub: CardJanggiPublicView;
  canMove: boolean;
  mySide: JanggiSide | undefined;
  legalMoves: JanggiLegalMove[];
  onAction: (action: Record<string, unknown>) => void;
}> = ({ pub, canMove, mySide, legalMoves, onAction }) => {
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);

  const pieceByCell = new Map<string, JanggiPiece>();
  for (const p of pub.pieces) {
    pieceByCell.set(`${p.col},${p.row}`, p);
  }

  const movablePieceIds = new Set(legalMoves.map((m) => m.pieceId));
  const activeTargets = new Set(
    legalMoves
      .filter((m) => m.pieceId === selectedPieceId)
      .map((m) => `${m.col},${m.row}`)
  );

  const handleCellClick = (col: number, row: number) => {
    if (!canMove) return;
    const key = `${col},${row}`;
    if (selectedPieceId && activeTargets.has(key)) {
      soundEngine.play('lock');
      onAction({ type: 'MOVE_PIECE', pieceId: selectedPieceId, col, row });
      setSelectedPieceId(null);
      return;
    }

    const occ = pieceByCell.get(key);
    if (occ && occ.side === mySide && movablePieceIds.has(occ.id)) {
      soundEngine.play('click');
      setSelectedPieceId((prev) => (prev === occ.id ? null : occ.id));
    }
  };

  return (
    <div className="dp-table-wood" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
        <span>捕獲對方大棋，或己方大棋進入對方本營即獲勝</span>
        <span className="font-mono tabular" style={{ color: 'var(--gold-300)', fontWeight: 700 }}>
          步數 {pub.stepCount} / {pub.maxSteps}
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${pub.cols}, minmax(0, 1fr))`,
          gap: 5,
          maxWidth: 460,
          width: '100%',
          margin: '0 auto',
        }}
      >
        {Array.from({ length: pub.rows }, (_, row) =>
          Array.from({ length: pub.cols }, (_, col) => {
            const key = `${col},${row}`;
            const piece = pieceByCell.get(key);
            const isRedHome = col === 0 && row === 2;
            const isBlueHome = col === 5 && row === 2;
            const isLegalTarget = activeTargets.has(key);
            const isSelectedPiece = Boolean(piece && piece.id === selectedPieceId);
            const isMovableOwn = Boolean(
              canMove && piece && piece.side === mySide && movablePieceIds.has(piece.id)
            );
            const isLastMoveCell =
              pub.lastMove !== null &&
              ((pub.lastMove.toCol === col && pub.lastMove.toRow === row) ||
                (pub.lastMove.fromCol === col && pub.lastMove.fromRow === row));

            return (
              <button
                key={key}
                type="button"
                disabled={!canMove || (!isLegalTarget && !isMovableOwn)}
                onClick={() => handleCellClick(col, row)}
                style={{
                  position: 'relative',
                  aspectRatio: '1',
                  borderRadius: 10,
                  padding: 0,
                  background: isLegalTarget
                    ? 'rgba(52, 211, 153, 0.22)'
                    : isRedHome
                      ? 'rgba(239, 68, 68, 0.14)'
                      : isBlueHome
                        ? 'rgba(56, 189, 248, 0.14)'
                        : isLastMoveCell
                          ? 'rgba(207, 165, 74, 0.12)'
                          : 'rgba(18, 14, 29, 0.85)',
                  border: isLegalTarget
                    ? '2px solid var(--accent-emerald)'
                    : isSelectedPiece
                      ? '2px solid var(--gold-300)'
                      : isRedHome
                        ? '1.5px solid rgba(239, 68, 68, 0.5)'
                        : isBlueHome
                          ? '1.5px solid rgba(56, 189, 248, 0.5)'
                          : '1px solid rgba(192, 178, 232, 0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: isLegalTarget || isMovableOwn ? 'pointer' : 'default',
                  opacity: 1,
                }}
              >
                {(isRedHome || isBlueHome) && !piece && (
                  <span
                    style={{
                      fontSize: '0.66rem',
                      fontWeight: 800,
                      color: isRedHome ? '#fca5a5' : '#7dd3fc',
                      opacity: 0.85,
                    }}
                  >
                    {isRedHome ? '紅營' : '藍營'}
                  </span>
                )}

                {piece && (
                  <div
                    style={{
                      width: piece.kind === 'big' ? '78%' : '56%',
                      height: piece.kind === 'big' ? '78%' : '56%',
                      borderRadius: '50%',
                      background:
                        piece.side === 'red'
                          ? 'radial-gradient(circle at 35% 30%, #fca5a5 0%, #ef4444 55%, #991b1b 100%)'
                          : 'radial-gradient(circle at 35% 30%, #bae6fd 0%, #38bdf8 55%, #075985 100%)',
                      border:
                        piece.kind === 'big'
                          ? '2.5px solid #fbf1d4'
                          : isMovableOwn
                            ? '2px solid rgba(235, 208, 137, 0.75)'
                            : '1.5px solid rgba(10, 8, 18, 0.65)',
                      boxShadow: isSelectedPiece
                        ? '0 0 16px rgba(235, 208, 137, 0.8)'
                        : '0 4px 10px rgba(0, 0, 0, 0.55)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#130e04',
                    }}
                  >
                    {piece.kind === 'big' && <CrownIcon aria-hidden="true" />}
                  </div>
                )}

                {isLegalTarget && !piece && (
                  <span
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: '50%',
                      background: 'var(--accent-emerald)',
                      boxShadow: '0 0 10px rgba(52, 211, 153, 0.8)',
                    }}
                  />
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export const CardJanggiBoard: React.FC<GameViewProps> = ({
  room,
  canAct,
  onAction,
}) => {
  const pub = room.gamePublicView as CardJanggiPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as CardJanggiPrivateView;

  if (!pub) return null;

  const isMyMoveTurn =
    canAct && pub.subPhase === 'MOVE' && pub.activePlayerId === room.selfId;
  const needsOrder =
    canAct &&
    (pub.subPhase === 'ORDER_INIT' || pub.subPhase === 'REORDER') &&
    !priv.hasOrdered &&
    (priv.myNeededCount ?? 0) > 0;
  const legalMoves = priv.legalMoves ?? [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Series Scoreboard & Revealed Top Cards */}
      <div className="dp-stone-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
          <span>第 {pub.gameNumber} / {pub.maxGames} 局（先得 {pub.targetWins} 勝）</span>
          <span style={{ color: 'var(--gold-300)', fontWeight: 800 }}>
            {pub.subPhase === 'ORDER_INIT'
              ? '開局排牌'
              : pub.subPhase === 'REORDER'
                ? '重新排牌'
                : pub.subPhase === 'MOVE'
                  ? '行棋階段'
                  : '單局結算'}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
          {[
            { id: pub.redPlayerId, sideLabel: '紅方', accent: '#ef4444' },
            { id: pub.bluePlayerId, sideLabel: '藍方', accent: '#38bdf8' },
          ].map((seat) => {
            const topCard = pub.revealedCards[seat.id];
            const active = pub.subPhase === 'MOVE' && pub.activePlayerId === seat.id;
            return (
              <div
                key={seat.id}
                className={active ? 'dp-gold-featured-card' : 'dp-stone-card'}
                style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: seat.accent, flexShrink: 0 }} />
                    <span style={{ fontSize: '0.82rem', fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {getPlayerName(room, seat.id)}
                    </span>
                  </div>
                  <span className="font-mono tabular" style={{ fontSize: '0.82rem', fontWeight: 900, color: 'var(--gold-300)' }}>
                    {pub.gameWins[seat.id] ?? 0} 勝
                  </span>
                </div>

                {topCard ? (
                  <AnimalCardTile card={topCard} compact />
                ) : (
                  <div
                    style={{
                      height: 76,
                      borderRadius: 10,
                      border: '1px dashed var(--border-stone)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.74rem',
                      color: 'var(--text-muted)',
                    }}
                  >
                    尚未公開卡牌
                  </div>
                )}

                <div className="font-mono tabular" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
                  剩餘卡牌：{pub.remainingCardCounts[seat.id] ?? 0} 張
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 6x5 Board */}
      <CardJanggiGrid
        key={`janggi-${pub.gameNumber}-${pub.stepCount}-${pub.activePlayerId}`}
        pub={pub}
        canMove={isMyMoveTurn}
        mySide={priv.mySide}
        legalMoves={legalMoves}
        onAction={onAction}
      />

      {/* Order Builder (ORDER_INIT / REORDER) */}
      {needsOrder && (
        <CardJanggiOrderBuilder
          key={`janggi-order-${pub.gameNumber}-${pub.subPhase}-${pub.stepCount}`}
          neededCount={priv.myNeededCount ?? 5}
          isReorder={pub.subPhase === 'REORDER'}
          onAction={onAction}
        />
      )}

      {(pub.subPhase === 'ORDER_INIT' || pub.subPhase === 'REORDER') && !needsOrder && (
        <LockedBadge
          text={
            pub.subPhase === 'REORDER'
              ? `等待 ${getPlayerName(room, pub.reorderPlayerId)} 重新排列卡牌`
              : '已完成排牌，等待對手送出順序'
          }
        />
      )}

      {/* Move Controls */}
      {isMyMoveTurn && (
        <div className="dp-stone-card" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.82rem', color: 'var(--gold-300)', fontWeight: 700 }}>
            {legalMoves.length > 0
              ? '請點擊己方棋子，再點擊高亮格移動'
              : '目前動物卡無任何合法步可走'}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            {legalMoves.length === 0 && (
              <button
                type="button"
                className="btn-dp-gold"
                style={{ minHeight: 40 }}
                onClick={() => {
                  soundEngine.play('lock');
                  onAction({ type: 'PASS_NO_MOVE' });
                }}
              >
                <span>無合法步跳過</span>
              </button>
            )}
            <button
              type="button"
              className="btn-dp-stone"
              style={{ minHeight: 40, borderColor: 'rgba(244, 63, 94, 0.45)', color: '#fda4af' }}
              onClick={() => {
                soundEngine.play('click');
                onAction({ type: 'SURRENDER_GAME' });
              }}
            >
              <FlagIcon aria-hidden="true" />
              <span>棄權本局</span>
            </button>
          </div>
        </div>
      )}

      {pub.subPhase === 'MOVE' && !isMyMoveTurn && (
        <LockedBadge text={`等待 ${getPlayerName(room, pub.activePlayerId)} 行棋`} />
      )}

      {/* Private Queue Preview */}
      {priv.myQueue && priv.myQueue.length > 0 && pub.subPhase === 'MOVE' && (
        <div className="dp-stone-card" style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 700 }}>我的待出牌序：</span>
          {priv.myQueue.map((c, idx) => (
            <span
              key={`${c}-${idx}`}
              style={{
                padding: '3px 9px',
                borderRadius: 999,
                fontSize: '0.74rem',
                fontWeight: 800,
                background: idx === 0 ? 'rgba(207, 165, 74, 0.2)' : 'rgba(255, 255, 255, 0.06)',
                border: idx === 0 ? '1px solid var(--gold-border)' : '1px solid var(--border-stone)',
                color: idx === 0 ? 'var(--gold-300)' : 'var(--text-secondary)',
              }}
            >
              {idx + 1}. {ANIMAL_META[c].name}
            </span>
          ))}
        </div>
      )}

      {/* GAME_REVEAL Summary */}
      {pub.subPhase === 'GAME_REVEAL' && pub.lastGameSummary && (
        <div className="dp-gold-featured-card" style={{ padding: 14, textAlign: 'center', fontWeight: 800, color: 'var(--gold-100)' }}>
          {pub.lastGameSummary}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// G23: 色彩連線 (Color Link)
// ============================================================================

interface ColorLinkPublicView {
  round: number;
  maxRounds: number;
  targetScore: number;
  size: number;
  subPhase: 'CHOOSE_FIRST' | 'PLACE' | 'PROVE' | 'ROUND_REVEAL';
  phaseEndsAt: number;
  seatIds: string[];
  activePlayerId: string;
  lastPlacerId: string | null;
  turnNumber: number;
  requiredPlacements: 1 | 2;
  board: Array<string | null>;
  colorCounts: Record<string, number>;
  proofPaths: Record<string, number[]> | null;
  lastOutcome: string | null;
  scores: Record<string, number>;
}

interface ColorLinkPrivateView {
  isMyTurn?: boolean;
  canDeclareImpossible?: boolean;
  isProver?: boolean;
  availableColors?: string[];
}

const COLOR_LINK_PALETTE: Record<string, { bg: string; ink: string }> = {
  A: { bg: '#ef4444', ink: '#ffffff' },
  B: { bg: '#38bdf8', ink: '#082f49' },
  C: { bg: '#22c55e', ink: '#052e16' },
  D: { bg: '#facc15', ink: '#1c1917' },
  E: { bg: '#a855f7', ink: '#ffffff' },
  F: { bg: '#f97316', ink: '#1c1917' },
  G: { bg: '#ec4899', ink: '#ffffff' },
  H: { bg: '#14b8a6', ink: '#042f2e' },
  I: { bg: '#6366f1', ink: '#ffffff' },
  J: { bg: '#84cc16', ink: '#1a2e05' },
  K: { bg: '#fb7185', ink: '#1f0910' },
  L: { bg: '#06b6d4', ink: '#083344' },
  M: { bg: '#d97706', ink: '#ffffff' },
  N: { bg: '#e2e8f0', ink: '#0f172a' },
};

const ALL_LINK_COLORS = Object.keys(COLOR_LINK_PALETTE);

function isOrthAdjacent7(a: number, b: number, size: number): boolean {
  const ra = Math.floor(a / size);
  const ca = a % size;
  const rb = Math.floor(b / size);
  const cb = b % size;
  return Math.abs(ra - rb) + Math.abs(ca - cb) === 1;
}

function getPresentColorMap(board: Array<string | null>): Map<string, number[]> {
  const map = new Map<string, number[]>();
  board.forEach((col, idx) => {
    if (!col) return;
    const arr = map.get(col);
    if (arr) arr.push(idx);
    else map.set(col, [idx]);
  });
  return map;
}

function isColorPathComplete(
  board: Array<string | null>,
  color: string,
  anchors: number[],
  path: number[] | undefined,
  size: number
): boolean {
  if (!path || path.length < 6) return false;
  for (let i = 1; i < path.length; i++) {
    if (!isOrthAdjacent7(path[i - 1], path[i], size)) return false;
  }
  for (let i = 1; i < path.length - 1; i++) {
    if (board[path[i]] !== null) return false;
  }
  const first = path[0];
  const last = path[path.length - 1];
  if (anchors.length === 2) {
    return (
      (first === anchors[0] && last === anchors[1]) ||
      (first === anchors[1] && last === anchors[0])
    );
  }
  if (anchors.length === 1) {
    const a = anchors[0];
    if (first === a) return board[last] === null;
    if (last === a) return board[first] === null;
  }
  void color;
  return false;
}

const ColorLinkGridSvg: React.FC<{
  size: number;
  board: Array<string | null>;
  staged?: Array<{ cell: number; color: string }>;
  paths?: Record<string, number[]> | null;
  activeColor?: string | null;
  clickable?: boolean;
  onCellClick?: (cell: number) => void;
}> = ({ size, board, staged, paths, activeColor, clickable, onCellClick }) => {
  const stagedMap = new Map<number, string>();
  for (const s of staged ?? []) {
    stagedMap.set(s.cell, s.color);
  }

  return (
    <div style={{ position: 'relative', width: '100%', maxWidth: 420, margin: '0 auto' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gap: 4,
          padding: 8,
          borderRadius: 14,
          background: '#130f20',
          border: '1.5px solid rgba(207, 165, 74, 0.36)',
        }}
      >
        {Array.from({ length: size * size }, (_, cell) => {
          const boardColor = board[cell];
          const stagedColor = stagedMap.get(cell);
          const color = boardColor ?? stagedColor ?? null;
          const palette = color ? COLOR_LINK_PALETTE[color] : null;
          const isActiveAnchor = Boolean(activeColor && boardColor === activeColor);

          return (
            <button
              key={cell}
              type="button"
              disabled={!clickable}
              onClick={() => onCellClick?.(cell)}
              style={{
                aspectRatio: '1',
                borderRadius: 8,
                padding: 0,
                background: 'rgba(26, 21, 42, 0.88)',
                border: isActiveAnchor
                  ? '2px solid var(--gold-300)'
                  : stagedColor
                    ? '2px dashed var(--gold-300)'
                    : '1px solid rgba(192, 178, 232, 0.14)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: clickable ? 'pointer' : 'default',
                opacity: 1,
                position: 'relative',
              }}
            >
              {color && palette && (
                <span
                  className="font-mono"
                  style={{
                    width: '74%',
                    height: '74%',
                    borderRadius: '50%',
                    background: palette.bg,
                    color: palette.ink,
                    fontWeight: 900,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: stagedColor
                      ? '0 0 12px rgba(235, 208, 137, 0.7)'
                      : '0 2px 6px rgba(0, 0, 0, 0.5)',
                    zIndex: 2,
                  }}
                >
                  {color}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Crisp SVG Polyline Overlay for Proof Paths */}
      {paths && Object.keys(paths).length > 0 && (
        <svg
          viewBox={`0 0 ${size * 100} ${size * 100}`}
          style={{
            position: 'absolute',
            inset: 8,
            width: 'calc(100% - 16px)',
            height: 'calc(100% - 16px)',
            pointerEvents: 'none',
            zIndex: 3,
          }}
        >
          {Object.entries(paths).map(([color, cells]) => {
            if (cells.length < 2) return null;
            const pal = COLOR_LINK_PALETTE[color] ?? { bg: '#ebd089', ink: '#000' };
            const points = cells
              .map((cell) => {
                const r = Math.floor(cell / size);
                const c = cell % size;
                return `${c * 100 + 50},${r * 100 + 50}`;
              })
              .join(' ');
            const isActive = activeColor === color;

            return (
              <g key={color}>
                <polyline
                  points={points}
                  fill="none"
                  stroke={pal.bg}
                  strokeWidth={isActive ? 22 : 16}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={isActive ? 0.92 : 0.72}
                />
                <polyline
                  points={points}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth={isActive ? 4 : 2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.55}
                />
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
};

const ColorLinkPlaceWorkspace: React.FC<{
  pub: ColorLinkPublicView;
  availableColors: string[];
  canDeclareImpossible: boolean;
  onAction: (action: Record<string, unknown>) => void;
}> = ({ pub, availableColors, canDeclareImpossible, onAction }) => {
  const [selectedColor, setSelectedColor] = useState<string>(
    () => availableColors[0] ?? 'A'
  );
  const [staged, setStaged] = useState<Array<{ cell: number; color: string }>>([]);

  const stagedColorSet = new Set(staged.map((s) => s.color));
  const usableColors = availableColors.filter((c) => !stagedColorSet.has(c));
  const effectiveColor = usableColors.includes(selectedColor)
    ? selectedColor
    : (usableColors[0] ?? '');

  const handleCellClick = (cell: number) => {
    if (pub.board[cell] !== null) return;
    soundEngine.play('click');
    const existingIdx = staged.findIndex((s) => s.cell === cell);
    if (existingIdx >= 0) {
      setStaged((prev) => prev.filter((_, idx) => idx !== existingIdx));
      return;
    }
    if (staged.length >= pub.requiredPlacements || !effectiveColor) return;
    setStaged((prev) => [...prev, { cell, color: effectiveColor }]);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="dp-table-slate" style={{ padding: 12 }}>
        <ColorLinkGridSvg
          size={pub.size}
          board={pub.board}
          staged={staged}
          clickable
          onCellClick={handleCellClick}
        />
      </div>

      <div className="dp-gold-featured-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <span style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--gold-300)' }}>
            第 {pub.turnNumber} 手：請放置 {pub.requiredPlacements} 枚棋子
            {pub.requiredPlacements === 2 ? '（須不同色）' : ''}
          </span>
          <span className="font-mono tabular" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            已暫存 {staged.length} / {pub.requiredPlacements}
          </span>
        </div>

        {/* 14-Color Palette Selector */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
          {ALL_LINK_COLORS.map((color) => {
            const pal = COLOR_LINK_PALETTE[color];
            const onBoardCount = pub.colorCounts[color] ?? 0;
            const isAvailable = usableColors.includes(color);
            const isSelected = effectiveColor === color && isAvailable;

            return (
              <button
                key={color}
                type="button"
                disabled={!isAvailable}
                onClick={() => {
                  soundEngine.play('click');
                  setSelectedColor(color);
                }}
                className="font-mono tabular"
                style={{
                  minHeight: 40,
                  borderRadius: 9,
                  background: pal.bg,
                  color: pal.ink,
                  border: isSelected ? '2.5px solid #fbf1d4' : '1px solid rgba(0, 0, 0, 0.35)',
                  boxShadow: isSelected ? '0 0 12px rgba(251, 241, 212, 0.7)' : 'none',
                  fontWeight: 900,
                  fontSize: '0.84rem',
                  cursor: isAvailable ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '2px 0',
                }}
              >
                <span>{color}</span>
                <span style={{ fontSize: '0.62rem', opacity: 0.85 }}>{onBoardCount}/2</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-dp-stone"
            disabled={staged.length === 0}
            onClick={() => {
              soundEngine.play('click');
              setStaged([]);
            }}
          >
            <TrashIcon aria-hidden="true" />
            <span>清除</span>
          </button>

          <button
            type="button"
            className="btn-dp-gold"
            style={{ flex: 1 }}
            disabled={staged.length !== pub.requiredPlacements}
            onClick={() => {
              soundEngine.play('lock');
              onAction({ type: 'PLACE_PIECES', placements: staged });
            }}
          >
            <CheckIcon aria-hidden="true" />
            <span>確認落子</span>
          </button>

          {canDeclareImpossible && (
            <button
              type="button"
              className="btn-dp-stone"
              style={{
                background: 'rgba(220, 38, 38, 0.22)',
                borderColor: 'rgba(248, 113, 113, 0.65)',
                color: '#fecaca',
              }}
              onClick={() => {
                soundEngine.play('lock');
                onAction({ type: 'DECLARE_IMPOSSIBLE' });
              }}
            >
              <AlertTriangleIcon aria-hidden="true" />
              <span>宣告不可能</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

const ColorLinkProveWorkspace: React.FC<{
  pub: ColorLinkPublicView;
  onAction: (action: Record<string, unknown>) => void;
}> = ({ pub, onAction }) => {
  const presentMap = getPresentColorMap(pub.board);
  const presentColors = Array.from(presentMap.keys());
  const [activeColor, setActiveColor] = useState<string>(() => presentColors[0] ?? 'A');
  const [paths, setPaths] = useState<Record<string, number[]>>({});

  const currentColor = presentColors.includes(activeColor)
    ? activeColor
    : (presentColors[0] ?? '');
  const currentAnchors = presentMap.get(currentColor) ?? [];
  const currentPath = paths[currentColor] ?? [];

  const otherUsedCells = new Set<number>();
  for (const [col, cells] of Object.entries(paths)) {
    if (col === currentColor) continue;
    for (const cell of cells) otherUsedCells.add(cell);
  }

  const handleCellClick = (cell: number) => {
    if (!currentColor) return;
    soundEngine.play('click');

    setPaths((prev) => {
      const path = prev[currentColor] ?? [];

      // If path is empty, start from an anchor of this color (or adjacent to single anchor)
      if (path.length === 0) {
        if (pub.board[cell] === currentColor && !otherUsedCells.has(cell)) {
          return { ...prev, [currentColor]: [cell] };
        }
        if (
          currentAnchors.length === 1 &&
          pub.board[cell] === null &&
          !otherUsedCells.has(cell) &&
          isOrthAdjacent7(currentAnchors[0], cell, pub.size)
        ) {
          return { ...prev, [currentColor]: [currentAnchors[0], cell] };
        }
        return prev;
      }

      // Clicking last cell steps back; clicking earlier cell trims back to it
      const existingIdx = path.indexOf(cell);
      if (existingIdx >= 0) {
        if (existingIdx === path.length - 1) {
          const popped = path.slice(0, -1);
          return { ...prev, [currentColor]: popped };
        }
        return { ...prev, [currentColor]: path.slice(0, existingIdx + 1) };
      }

      // Stop extending if 2-stone pair already connected
      if (
        currentAnchors.length === 2 &&
        path.length >= 2 &&
        pub.board[path[path.length - 1]] === currentColor
      ) {
        return prev;
      }

      const last = path[path.length - 1];
      if (!isOrthAdjacent7(last, cell, pub.size)) return prev;
      if (otherUsedCells.has(cell)) return prev;

      const cellColor = pub.board[cell];
      const canEnter =
        cellColor === null ||
        (currentAnchors.length === 2 && cellColor === currentColor);
      if (!canEnter) return prev;

      return { ...prev, [currentColor]: [...path, cell] };
    });
  };

  const allComplete =
    presentColors.length > 0 &&
    presentColors.every((col) =>
      isColorPathComplete(
        pub.board,
        col,
        presentMap.get(col) ?? [],
        paths[col],
        pub.size
      )
    );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="dp-table-slate" style={{ padding: 12 }}>
        <ColorLinkGridSvg
          size={pub.size}
          board={pub.board}
          paths={paths}
          activeColor={currentColor}
          clickable
          onCellClick={handleCellClick}
        />
      </div>

      <div className="dp-gold-featured-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <span style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--gold-300)' }}>
            證明模式：為場上每一種色彩繪製長度至少 6 格的不相交路徑
          </span>
          <span className="font-mono tabular" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            目前色彩 {currentColor}：長度 {currentPath.length} / ≥6
          </span>
        </div>

        {/* Color Selector Tabs with Completion Check */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {presentColors.map((col) => {
            const pal = COLOR_LINK_PALETTE[col];
            const len = (paths[col] ?? []).length;
            const ok = isColorPathComplete(
              pub.board,
              col,
              presentMap.get(col) ?? [],
              paths[col],
              pub.size
            );
            const active = col === currentColor;

            return (
              <button
                key={col}
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  setActiveColor(col);
                }}
                className="font-mono tabular"
                style={{
                  minHeight: 38,
                  padding: '4px 10px',
                  borderRadius: 9,
                  background: active ? pal.bg : 'rgba(24, 19, 38, 0.9)',
                  color: active ? pal.ink : 'var(--text-primary)',
                  border: active
                    ? '2px solid #fbf1d4'
                    : ok
                      ? '1.5px solid var(--accent-emerald)'
                      : '1px solid var(--border-stone)',
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: pal.bg,
                    border: '1px solid rgba(0,0,0,0.35)',
                  }}
                />
                <span>{col} ({len}/6)</span>
                {ok && <CheckIcon aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
          先點擊所選色彩的棋子起點，再逐步點擊上下左右相鄰空格延伸路徑；點擊末端格可退回一步。
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-dp-stone"
            disabled={currentPath.length === 0}
            onClick={() => {
              soundEngine.play('click');
              setPaths((prev) => ({
                ...prev,
                [currentColor]: (prev[currentColor] ?? []).slice(0, -1),
              }));
            }}
          >
            <UndoIcon aria-hidden="true" />
            <span>退一步</span>
          </button>

          <button
            type="button"
            className="btn-dp-stone"
            disabled={currentPath.length === 0}
            onClick={() => {
              soundEngine.play('click');
              setPaths((prev) => ({ ...prev, [currentColor]: [] }));
            }}
          >
            <TrashIcon aria-hidden="true" />
            <span>清除此色路徑</span>
          </button>

          <button
            type="button"
            className="btn-dp-gold"
            style={{ flex: 1 }}
            disabled={!allComplete}
            onClick={() => {
              soundEngine.play('lock');
              onAction({ type: 'SUBMIT_PROOF', paths });
            }}
          >
            <CheckIcon aria-hidden="true" />
            <span>送出證明</span>
          </button>

          <button
            type="button"
            className="btn-dp-stone"
            style={{ borderColor: 'rgba(244, 63, 94, 0.5)', color: '#fda4af' }}
            onClick={() => {
              soundEngine.play('click');
              onAction({ type: 'CONCEDE_PROOF' });
            }}
          >
            <span>無法證明（放棄）</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const ColorLinkBoard: React.FC<GameViewProps> = ({
  room,
  canAct,
  onAction,
}) => {
  const pub = room.gamePublicView as ColorLinkPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as ColorLinkPrivateView;
  const remainSec = useCountdownSec(pub?.subPhase === 'PROVE' ? pub.phaseEndsAt : null);

  if (!pub) return null;

  const isPlaceTurn = Boolean(canAct && pub.subPhase === 'PLACE' && priv.isMyTurn);
  const isProveTurn = Boolean(canAct && pub.subPhase === 'PROVE' && priv.isProver);
  const isChooseTurn = Boolean(canAct && pub.subPhase === 'CHOOSE_FIRST' && priv.isMyTurn);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Header & Match Scores */}
      <div className="dp-stone-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
          <span>第 {pub.round} / {pub.maxRounds} 回合 · 先達 {pub.targetScore} 分獲勝</span>
          <span style={{ color: 'var(--gold-300)', fontWeight: 800 }}>
            {pub.subPhase === 'CHOOSE_FIRST'
              ? '選擇攻守'
              : pub.subPhase === 'PLACE'
                ? `落子階段（第 ${pub.turnNumber} 手）`
                : pub.subPhase === 'PROVE'
                  ? '連線證明階段'
                  : '回合結算'}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
          {pub.seatIds.map((pid) => {
            const active = pub.activePlayerId === pid && pub.subPhase !== 'ROUND_REVEAL';
            return (
              <div
                key={pid}
                className={active ? 'dp-gold-featured-card' : 'dp-stone-card'}
                style={{
                  padding: '8px 12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: '0.84rem', fontWeight: 800 }}>
                  {getPlayerName(room, pid)}
                </span>
                <span className="font-mono tabular" style={{ fontSize: '1.1rem', fontWeight: 900, color: 'var(--gold-300)' }}>
                  {pub.scores[pid] ?? 0} 分
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* CHOOSE_FIRST */}
      {pub.subPhase === 'CHOOSE_FIRST' && (
        isChooseTurn ? (
          <div className="dp-gold-featured-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--gold-300)', textAlign: 'center' }}>
              請決定本回合先攻（首手放 1 枚）或後攻
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              <button
                type="button"
                className="btn-dp-gold"
                onClick={() => {
                  soundEngine.play('lock');
                  onAction({ type: 'CHOOSE_ORDER', goFirst: true });
                }}
              >
                <span>選擇先攻</span>
              </button>
              <button
                type="button"
                className="btn-dp-stone"
                onClick={() => {
                  soundEngine.play('lock');
                  onAction({ type: 'CHOOSE_ORDER', goFirst: false });
                }}
              >
                <span>選擇後攻</span>
              </button>
            </div>
          </div>
        ) : (
          <LockedBadge text={`等待 ${getPlayerName(room, pub.activePlayerId)} 選擇先攻或後攻`} />
        )
      )}

      {/* PLACE Phase */}
      {pub.subPhase === 'PLACE' && isPlaceTurn && (
        <ColorLinkPlaceWorkspace
          key={`cl-place-${pub.round}-${pub.turnNumber}`}
          pub={pub}
          availableColors={priv.availableColors ?? ALL_LINK_COLORS}
          canDeclareImpossible={Boolean(priv.canDeclareImpossible)}
          onAction={onAction}
        />
      )}

      {pub.subPhase === 'PLACE' && !isPlaceTurn && (
        <>
          <div className="dp-table-slate" style={{ padding: 12 }}>
            <ColorLinkGridSvg size={pub.size} board={pub.board} />
          </div>
          <LockedBadge
            text={`等待 ${getPlayerName(room, pub.activePlayerId)} 落子（本手須放 ${pub.requiredPlacements} 枚）`}
          />
        </>
      )}

      {/* PROVE Phase */}
      {pub.subPhase === 'PROVE' && isProveTurn && (
        <ColorLinkProveWorkspace
          key={`cl-prove-${pub.round}-${pub.turnNumber}`}
          pub={pub}
          onAction={onAction}
        />
      )}

      {pub.subPhase === 'PROVE' && !isProveTurn && (
        <>
          <div className="dp-table-slate" style={{ padding: 12 }}>
            <ColorLinkGridSvg size={pub.size} board={pub.board} />
          </div>
          <LockedBadge
            text={`${getPlayerName(room, pub.activePlayerId)} 正在繪製不相交連線證明${remainSec !== null ? `（剩餘 ${remainSec} 秒）` : ''}`}
          />
        </>
      )}

      {/* ROUND_REVEAL Phase */}
      {pub.subPhase === 'ROUND_REVEAL' && (
        <>
          <div className="dp-table-slate" style={{ padding: 12 }}>
            <ColorLinkGridSvg
              size={pub.size}
              board={pub.board}
              paths={pub.proofPaths}
            />
          </div>
          {pub.lastOutcome && (
            <div className="dp-gold-featured-card" style={{ padding: 14, textAlign: 'center', fontWeight: 800, color: 'var(--gold-100)' }}>
              {pub.lastOutcome}
            </div>
          )}
        </>
      )}
    </div>
  );
};
