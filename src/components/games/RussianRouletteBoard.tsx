import React, { useEffect, useState } from 'react';
import { Bot, ChevronDown, ChevronUp, Coins, Flag, Lock, X } from 'lucide-react';
import type { ProjectedRoomView } from '../../../shared/types.ts';
import { soundEngine } from '../../audio/soundEngine.ts';
import type { GameViewProps } from './BrainMassGames.tsx';
import {
  NumberBallDrawStage,
  type PublicDrawPouchView,
} from './NumberBallDrawStage.tsx';

interface RouletteLogEntry {
  id: number;
  seatNum: number;
  actorId: string;
  actorName: string;
  kind:
    | 'PUBLIC_SCAN'
    | 'PRIVATE_SCAN'
    | 'ROTATE_1'
    | 'ROTATE_2'
    | 'TAMPER'
    | 'PASS'
    | 'TIMEOUT'
    | 'FIRING';
  isPrivate: boolean;
  chambers?: Array<{ label: string; live: boolean }>;
  invest?: number;
  tamperTriggered?: boolean;
  tamperPair?: [string, string];
  summaryText?: string;
}

interface RussianRoulettePublicView {
  subPhase: 'DRAW_ORDER' | 'ACTION' | 'FIRING';
  drawPouch?: PublicDrawPouchView | null;
  phaseEndsAt: number;
  seatIds: string[];
  chamberCount: number;
  bulletCount?: number;
  barrelOffset: number;
  currentSeatIndex: number;
  turnsElapsed: number;
  publicLog: string[];
  publicTimeline?: RouletteLogEntry[];
  chambers: boolean[] | null;
  firingOutcomes: Record<string, boolean> | null;
}

interface RussianRoulettePrivateView {
  myDrawnBall?: number | null;
  mySecretPoints?: number;
  myPendingTamper?: boolean;
  myNotes?: string[];
  myTimeline?: RouletteLogEntry[];
}

type ChamberMemo = 'bullet' | 'empty';
type ActionMode = 'IDLE' | 'SELECT_PUBLIC_SCAN' | 'SELECT_PRIVATE_SCAN' | 'SELECT_TAMPER';

const TopDownRevolverSvg: React.FC = () => (
  <svg viewBox="0 0 120 120" className="rr-revolver-svg" aria-hidden="true">
    <defs>
      <linearGradient id="rrBarrelMetal" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#5c5e70" />
        <stop offset="32%" stopColor="#c7c9d8" />
        <stop offset="52%" stopColor="#eff1f8" />
        <stop offset="76%" stopColor="#86899e" />
        <stop offset="100%" stopColor="#3c3e4c" />
      </linearGradient>
      <linearGradient id="rrGripDark" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#1b1524" />
        <stop offset="45%" stopColor="#46345c" />
        <stop offset="75%" stopColor="#261c33" />
        <stop offset="100%" stopColor="#130f1a" />
      </linearGradient>
    </defs>
    {/* Barrel pointing UP (0 deg = -90deg screen top) */}
    <rect x="55.5" y="9" width="9" height="44" rx="2" fill="url(#rrBarrelMetal)" stroke="#232430" strokeWidth="1" />
    {/* Front sight rib */}
    <rect x="58.7" y="11" width="2.6" height="9" rx="1" fill="#2d2f3c" />
    {/* Frame & cylinder housing */}
    <rect x="51" y="50" width="18" height="24" rx="4" fill="url(#rrBarrelMetal)" stroke="#232430" strokeWidth="1.1" />
    {/* Cylinder side flutes */}
    <rect x="52.5" y="53" width="3" height="17" rx="1.5" fill="rgba(16,16,24,0.42)" />
    <rect x="64.5" y="53" width="3" height="17" rx="1.5" fill="rgba(16,16,24,0.42)" />
    {/* Hammer spur */}
    <rect x="58" y="72" width="4" height="8" rx="1.2" fill="#9ea1b5" stroke="#1e1f2a" strokeWidth="0.8" />
    {/* Grip */}
    <path
      d="M 54 76 L 66 76 L 64.5 107 C 64.2 110 55.8 110 55.5 107 Z"
      fill="url(#rrGripDark)"
      stroke="#1e1a28"
      strokeWidth="1.1"
    />
    <line x1="60" y1="80" x2="60" y2="106" stroke="rgba(196, 181, 253, 0.25)" strokeWidth="1" />
  </svg>
);

const RussianRouletteInner: React.FC<{
  pub: RussianRoulettePublicView;
  priv: RussianRoulettePrivateView;
  room: ProjectedRoomView;
  isTv: boolean;
  canAct: boolean;
  controllerOnly?: boolean;
  onAction: (action: Record<string, unknown>) => void;
}> = ({ pub, priv, room, isTv, canAct, controllerOnly, onAction }) => {
  const n = Math.max(2, pub.chamberCount);
  const [memos, setMemos] = useState<Record<number, ChamberMemo>>({});
  const [actionMode, setActionMode] = useState<ActionMode>('IDLE');
  const [selectedPairStart, setSelectedPairStart] = useState<number | null>(null);
  const [dismissedPopupId, setDismissedPopupId] = useState<number>(0);
  const [mobileLogExpanded, setMobileLogExpanded] = useState<boolean>(false);
  const [hidePoints, setHidePoints] = useState<boolean>(false);
  const [nowTs, setNowTs] = useState(() => Date.now());

  useEffect(() => {
    if (pub.subPhase !== 'ACTION') return;
    const id = window.setInterval(() => setNowTs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [pub.subPhase]);

  const timeline = (!isTv && priv.myTimeline ? priv.myTimeline : pub.publicTimeline) ?? [];
  const latestScanEntry = [...timeline]
    .reverse()
    .find(
      (entry) =>
        (entry.kind === 'PUBLIC_SCAN' || (!isTv && entry.kind === 'PRIVATE_SCAN')) &&
        Array.isArray(entry.chambers) &&
        entry.chambers.length === 2
    );

  const latestScanId = latestScanEntry?.id ?? 0;
  const showScanPopup = Boolean(
    latestScanEntry &&
      latestScanId !== dismissedPopupId &&
      pub.subPhase === 'ACTION' &&
      pub.turnsElapsed > 0
  );

  // Auto-dismiss scan reveal popup / TV banner after 4.2s (keyed on primitive ID so WS updates never reset it)
  useEffect(() => {
    if (!showScanPopup || !latestScanId) return;
    const t = window.setTimeout(() => setDismissedPopupId(latestScanId), 4200);
    return () => window.clearTimeout(t);
  }, [showScanPopup, latestScanId]);

  const activePid = pub.seatIds[pub.currentSeatIndex];
  const activePlayer = room.players.find((p) => p.id === activePid);
  const isMyTurn = !isTv && canAct && activePid === room.selfId && pub.subPhase === 'ACTION';
  const isPendingTamperPick = !isTv && canAct && Boolean(priv.myPendingTamper) && pub.subPhase === 'ACTION';
  const myPts = priv.mySecretPoints ?? 0;
  const roundNum = Math.floor(pub.turnsElapsed / n) + 1;
  const secLeft = Math.max(0, Math.ceil((pub.phaseEndsAt - nowTs) / 1000));

  // Orient seat wheel so self is pinned at bottom (90deg) when playing on /r; TV pins seat 0 at top (-90deg)
  const mySeatIdx = !isTv && room.selfId ? pub.seatIds.indexOf(room.selfId) : -1;
  const stepDeg = 360 / n;
  const seatAngleDeg = (seatIdx: number): number => {
    if (mySeatIdx >= 0) {
      return 90 + (seatIdx - mySeatIdx) * stepDeg;
    }
    return -90 + seatIdx * stepDeg;
  };

  // For chamber chIdx, which seat is it aligned with right now?
  // Server invariant: seat i faces chamber (i + barrelOffset) % n  =>  chamber c aligns with seat (c - barrelOffset + n) % n
  const chamberSeatIdx = (chIdx: number) => (chIdx - pub.barrelOffset + n * 10) % n;

  // Target pointer angle (screen degrees where 0 = right, 90 = bottom, -90 = top)
  const activeTargetDeg = seatAngleDeg(pub.currentSeatIndex);
  // Revolver SVG barrel naturally points UP (-90deg), so rotate by (activeTargetDeg + 90)
  const revolverRotateDeg = activeTargetDeg + 90;

  const isSelectingScan =
    isPendingTamperPick ||
    (isMyTurn && (actionMode === 'SELECT_PUBLIC_SCAN' || actionMode === 'SELECT_PRIVATE_SCAN'));
  const isSelectingTamper = !isPendingTamperPick && isMyTurn && actionMode === 'SELECT_TAMPER';

  const handleChamberClick = (chIdx: number) => {
    soundEngine.play('click');
    if (isSelectingScan) {
      // Allow clicking first chamber to select (chIdx, chIdx+1); clicking predecessor selects (chIdx-1, chIdx)
      if (selectedPairStart === null) {
        setSelectedPairStart(chIdx);
      } else if ((chIdx + 1) % n === selectedPairStart) {
        setSelectedPairStart(chIdx);
      } else if (chIdx === selectedPairStart) {
        setSelectedPairStart(null);
      } else {
        setSelectedPairStart(chIdx);
      }
      return;
    }
    if (isTv || pub.subPhase !== 'ACTION') return;
    setMemos((prev) => {
      const next = { ...prev };
      const cur = next[chIdx];
      if (!cur) next[chIdx] = 'bullet';
      else if (cur === 'bullet') next[chIdx] = 'empty';
      else delete next[chIdx];
      return next;
    });
  };

  const confirmScan = () => {
    if (selectedPairStart === null) return;
    if (isPendingTamperPick) {
      soundEngine.play('lock');
      onAction({ kind: 'TAMPER_SWAP', chamber: selectedPairStart });
      setActionMode('IDLE');
      setSelectedPairStart(null);
      return;
    }
    if (!isMyTurn) return;
    const kind = actionMode === 'SELECT_PUBLIC_SCAN' ? 'PUBLIC_SCAN' : 'PRIVATE_SCAN';
    soundEngine.play(kind === 'PRIVATE_SCAN' ? 'lock' : 'click');
    onAction({ kind, chamber: selectedPairStart });
    setActionMode('IDLE');
    setSelectedPairStart(null);
  };

  const submitTamper = (invest: number) => {
    if (!isMyTurn || myPts < invest) return;
    soundEngine.play('lock');
    onAction({ kind: 'TAMPER', invest });
    setActionMode('IDLE');
    setSelectedPairStart(null);
  };

  const reversedTimeline = [...timeline].reverse();
  const myAlignedChamberIdx = mySeatIdx >= 0 ? (mySeatIdx + pub.barrelOffset) % n : null;
  const myAlignedLabel =
    myAlignedChamberIdx !== null ? String.fromCharCode(65 + myAlignedChamberIdx) : '—';

  // ==================== DEDICATED HANDHELD CONTROLLER (TV_AND_MOBILE Player Phone) ====================
  if (controllerOnly && !isTv) {
    return (
      <div className="rr-controller">
        {/* Top Round / Turn / Countdown Bar */}
        <div className="rr-side-head">
          <span className="rr-round-text">第{roundNum}輪</span>
          <span
            className="rr-turn-text"
            style={{
              color:
                pub.subPhase === 'FIRING'
                  ? '#ef4444'
                  : isMyTurn
                  ? '#c4b5fd'
                  : '#a5a3b3',
            }}
          >
            {pub.subPhase === 'FIRING'
              ? '開槍結算'
              : isMyTurn
              ? '輪到我'
              : `${activePlayer?.name ?? '玩家'} 行動中`}
          </span>
          <span className="rr-clock font-display tabular">
            {pub.subPhase === 'FIRING' ? '—' : secLeft}
          </span>
        </div>

        {/* Privacy-Shielded Secret Points + Current Chamber Alignment */}
        <div className="rr-ctrl-meta-row">
          <button
            type="button"
            className="rr-ctrl-pts-btn"
            onClick={() => {
              soundEngine.play('click');
              setHidePoints((v) => !v);
            }}
            aria-label={hidePoints ? '顯示秘密點數' : '隱藏秘密點數'}
          >
            <Coins size={16} color="#d6b46a" />
            <span className="rr-points-label">秘密點數</span>
            <span className="rr-points-val font-display tabular">
              {hidePoints ? '••' : myPts}
            </span>
            <span className="rr-ctrl-peek-hint">{hidePoints ? '點擊顯示' : '防窺點擊遮蔽'}</span>
          </button>

          <div className="rr-ctrl-align-pill">
            <span>面前彈室</span>
            <strong className="font-display">{myAlignedLabel}</strong>
          </div>
        </div>

        {/* Compact Private Chamber Strip (A..F memo / scan pair picker) */}
        <div className="rr-ctrl-chambers-card">
          <div className="rr-ctrl-chambers-head">
            <span>
              {isPendingTamperPick
                ? '動手腳已發動（已補滿 6 點）！請點選相鄰兩格彈室秘密交換'
                : isSelectingScan
                ? '請點選相鄰兩個彈室進行調查'
                : '私密彈室筆記（點選切換 有子彈 / 空彈 / 未知）'}
            </span>
          </div>
          <div className="rr-ctrl-chambers-row">
            {Array.from({ length: n }).map((_, chIdx) => {
              const label = String.fromCharCode(65 + chIdx);
              const memo = memos[chIdx];
              const isSelectedForScan =
                isSelectingScan &&
                selectedPairStart !== null &&
                (chIdx === selectedPairStart || chIdx === (selectedPairStart + 1) % n);
              const isRevealedLive = pub.chambers ? pub.chambers[chIdx] : null;
              const isFacingMe = myAlignedChamberIdx === chIdx;

              return (
                <button
                  key={`ctrl-ch-${chIdx}`}
                  type="button"
                  className="rr-ctrl-chamber-btn"
                  data-memo={!isRevealedLive && pub.subPhase === 'ACTION' ? memo : undefined}
                  data-selected={isSelectedForScan ? 'true' : undefined}
                  data-facing={isFacingMe ? 'true' : undefined}
                  data-revealed={
                    isRevealedLive === true
                      ? 'live'
                      : isRevealedLive === false
                      ? 'empty'
                      : undefined
                  }
                  onClick={() => handleChamberClick(chIdx)}
                >
                  <span className="rr-chamber-letter">{label}</span>
                  {isFacingMe && <span className="rr-ctrl-facing-tag">我</span>}
                  {pub.subPhase === 'ACTION' && memo === 'bullet' && (
                    <span className="rr-chamber-dot" aria-label="標記有子彈" />
                  )}
                  {pub.subPhase === 'ACTION' && memo === 'empty' && (
                    <span className="rr-chamber-x" aria-label="標記沒有子彈">
                      ✕
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 5 Action Buttons / Subpanels */}
        {pub.subPhase === 'ACTION' && canAct && (
          <div className="rr-actions-wrap">
            {isSelectingScan ? (
              <div className="rr-subpanel">
                <div className="rr-subpanel-title">
                  {isPendingTamperPick
                    ? '動手腳發動 · 選擇交換的相鄰彈室'
                    : actionMode === 'SELECT_PUBLIC_SCAN'
                    ? '公開調查（1 點）'
                    : '不公開調查（2 點）'}
                </div>
                <div className="rr-subpanel-hint">
                  {selectedPairStart !== null ? (
                    <>
                      已選彈室{' '}
                      <strong className="font-mono" style={{ color: '#c4b5fd' }}>
                        {String.fromCharCode(65 + selectedPairStart)}
                        {isPendingTamperPick ? ' ↔ ' : '、'}
                        {String.fromCharCode(65 + ((selectedPairStart + 1) % n))}
                      </strong>
                      {isPendingTamperPick ? '（交換結果連本人也無法確認）' : null}
                    </>
                  ) : isPendingTamperPick ? (
                    '請點選上方任一彈室選擇要秘密交換的相鄰兩格。'
                  ) : (
                    '請點選上方任一彈室選擇相鄰兩格。'
                  )}
                </div>
                <div className="rr-subpanel-btns">
                  {!isPendingTamperPick && (
                    <button
                      type="button"
                      className="btn-dp-stone"
                      onClick={() => {
                        soundEngine.play('click');
                        setActionMode('IDLE');
                        setSelectedPairStart(null);
                      }}
                    >
                      取消
                    </button>
                  )}
                  <button
                    type="button"
                    className="sc-submit-btn"
                    disabled={selectedPairStart === null}
                    onClick={confirmScan}
                  >
                    {isPendingTamperPick ? '確認秘密交換' : '確認調查'}
                  </button>
                </div>
              </div>
            ) : isSelectingTamper ? (
              <div className="rr-subpanel">
                <div className="rr-subpanel-title">動手腳（私密投入 1–3 點）</div>
                <div className="rr-subpanel-hint">
                  全員累積補滿 6 點時，由觸發者自選相鄰兩格彈室秘密交換，結果不公開。
                </div>
                <div className="rr-tamper-row">
                  <button
                    type="button"
                    className="btn-dp-stone"
                    onClick={() => {
                      soundEngine.play('click');
                      setActionMode('IDLE');
                    }}
                  >
                    取消
                  </button>
                  {[1, 2, 3].map((pts) => (
                    <button
                      key={pts}
                      type="button"
                      className="rr-tamper-pt-btn font-display"
                      disabled={myPts < pts}
                      onClick={() => submitTamper(pts)}
                    >
                      {pts}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rr-action-grid">
                <button
                  type="button"
                  className="rr-action-btn"
                  disabled={!isMyTurn || myPts < 1}
                  onClick={() => {
                    soundEngine.play('click');
                    setActionMode('SELECT_PUBLIC_SCAN');
                    setSelectedPairStart(null);
                  }}
                >
                  <span className="rr-action-name">公開調查</span>
                  <span className="rr-action-foot">
                    <span className="rr-cost">
                      <Coins size={12} color="#d6b46a" />
                      <span>1</span>
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  className="rr-action-btn"
                  disabled={!isMyTurn || myPts < 2}
                  onClick={() => {
                    soundEngine.play('click');
                    setActionMode('SELECT_PRIVATE_SCAN');
                    setSelectedPairStart(null);
                  }}
                >
                  <span className="rr-action-name">不公開調查</span>
                  <span className="rr-action-foot">
                    <span className="rr-cost">
                      <Coins size={12} color="#d6b46a" />
                      <span>2</span>
                    </span>
                    <span className="rr-private-tag">
                      <Lock size={11} />
                      <span>不公開</span>
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  className="rr-action-btn"
                  disabled={!isMyTurn || myPts < 3}
                  onClick={() => {
                    soundEngine.play('flip');
                    onAction({ kind: 'ROTATE_1' });
                  }}
                >
                  <span className="rr-action-name">轉1格</span>
                  <span className="rr-action-foot">
                    <span className="rr-cost">
                      <Coins size={12} color="#d6b46a" />
                      <span>3</span>
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  className="rr-action-btn"
                  disabled={!isMyTurn || myPts < 4}
                  onClick={() => {
                    soundEngine.play('flip');
                    onAction({ kind: 'ROTATE_2' });
                  }}
                >
                  <span className="rr-action-name">轉2格</span>
                  <span className="rr-action-foot">
                    <span className="rr-cost">
                      <Coins size={12} color="#d6b46a" />
                      <span>4</span>
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  className="rr-action-btn rr-action-wide"
                  disabled={!isMyTurn || myPts < 1}
                  onClick={() => {
                    soundEngine.play('click');
                    setActionMode('SELECT_TAMPER');
                  }}
                >
                  <span className="rr-action-name">動手腳</span>
                  <span className="rr-action-foot">
                    <span className="rr-cost">
                      <Coins size={12} color="#d6b46a" />
                      <span>1–3</span>
                    </span>
                    <span className="rr-private-tag">
                      <Lock size={11} />
                      <span>不公開</span>
                    </span>
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Personal Private + Public Intel Log */}
        <div
          className="rr-log-card"
          data-mobile-expanded={mobileLogExpanded ? 'true' : 'false'}
        >
          <button
            type="button"
            className="rr-log-head-btn"
            aria-expanded={mobileLogExpanded}
            onClick={() => {
              soundEngine.play('click');
              setMobileLogExpanded((v) => !v);
            }}
          >
            <span className="rr-log-title">個人情報紀錄（含不公開調查）</span>
            <span className="rr-log-chevron" aria-hidden="true">
              {mobileLogExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </span>
          </button>
          <ol className="rr-log-list">
            {reversedTimeline.length === 0 ? (
              <li className="rr-log-empty">
                裝填 {pub.bulletCount ?? Math.max(1, Math.floor(n / 2))} 發實彈，請觀看大螢幕輪盤。
              </li>
            ) : (
              reversedTimeline.map((entry, idx) => {
                const isOtherPrivate = entry.isPrivate && entry.actorId !== room.selfId;
                return (
                  <li
                    key={entry.id}
                    className="rr-log-item"
                    data-muted={isOtherPrivate ? 'true' : undefined}
                    data-extra={idx > 0 ? 'true' : undefined}
                  >
                    <span className="rr-log-seat font-mono">
                      {entry.seatNum > 0 ? entry.seatNum : '•'}
                    </span>
                    <span className="rr-log-actor">{entry.actorName}</span>
                    <span className="rr-log-detail">
                      {isOtherPrivate ? (
                        <span className="rr-log-private">
                          <Lock size={12} />
                          <span>不公開行動</span>
                        </span>
                      ) : entry.chambers ? (
                        <span className="rr-log-scan">
                          {entry.kind === 'PRIVATE_SCAN' && <Lock size={12} color="#a5a3b3" />}
                          <span>{entry.kind === 'PRIVATE_SCAN' ? '不公開調查' : '公開調查'}</span>
                          {entry.chambers.map((c) => (
                            <span key={c.label} className="rr-log-chamber">
                              <b>{c.label}</b>
                              <span style={{ color: c.live ? '#10b981' : '#d6b46a' }}>
                                {c.live ? '●' : '✕'}
                              </span>
                            </span>
                          ))}
                        </span>
                      ) : entry.kind === 'TAMPER' ? (
                        <span className="rr-log-private" style={{ color: '#ddd9e6' }}>
                          <Lock size={12} />
                          <span>
                            {entry.tamperPair
                              ? `動手腳發動 ${entry.tamperPair[0]} ↔ ${entry.tamperPair[1]}（投入${entry.invest}點）`
                              : `動手腳 · 投入${entry.invest}點`}
                          </span>
                        </span>
                      ) : (
                        <span>{entry.summaryText ?? entry.kind}</span>
                      )}
                    </span>
                  </li>
                );
              })
            )}
          </ol>
        </div>

        {/* Private Scan Result Modal */}
        {showScanPopup && latestScanEntry && latestScanEntry.chambers && (
          <div
            className="rr-popup-backdrop"
            onClick={() => setDismissedPopupId(latestScanEntry.id)}
          >
            <div className="rr-popup-card" onClick={(e) => e.stopPropagation()}>
              <div className="rr-popup-head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {latestScanEntry.isPrivate && <Lock size={14} color="#c4b5fd" />}
                  <span>
                    {latestScanEntry.actorName}{' '}
                    {latestScanEntry.isPrivate ? '不公開調查' : '公開調查'}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label="關閉調查結果"
                  className="rr-popup-close"
                  onClick={() => setDismissedPopupId(latestScanEntry.id)}
                >
                  <X size={15} />
                </button>
              </div>
              <div className="rr-popup-grid">
                {latestScanEntry.chambers.map((c) => (
                  <div key={c.label} className="rr-popup-cell">
                    <span className="rr-popup-chamber font-display">{c.label}</span>
                    <span
                      className="rr-popup-result"
                      style={{ color: c.live ? '#10b981' : '#ef4444' }}
                    >
                      {c.live ? '● 有子彈' : '✕ 沒有子彈'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rr-root" data-tv={isTv ? 'true' : undefined}>
      {/* Mobile-Only Top Header above Revolver Wheel (matches devilsplan.jaehan.blog 390x844) */}
      <div className="rr-side-head rr-mobile-head">
        <span className="rr-round-text">第{roundNum}輪</span>
        <span
          className="rr-turn-text"
          style={{
            color:
              pub.subPhase === 'FIRING'
                ? '#ef4444'
                : isMyTurn
                ? '#c4b5fd'
                : '#a5a3b3',
          }}
        >
          {pub.subPhase === 'FIRING'
            ? '開槍結算'
            : isMyTurn
            ? '輪到我'
            : `${activePlayer?.name ?? '玩家'} 行動中`}
        </span>
        <span className="rr-clock font-display tabular">
          {pub.subPhase === 'FIRING' ? '—' : secLeft}
        </span>
      </div>

      <div className="rr-stage">
        {/* LEFT: Machined Rotating Revolver Cylinder + Center Revolver + Seat Badges */}
        <div className="rr-wheel-col">
          <div className="rr-wheel-box">
            {/* Background SVG Drum, Inner Bore, Diagonal Flutes & Active Target Triangle */}
            <svg viewBox="0 0 100 100" className="rr-drum-svg" aria-hidden="true">
              <defs>
                <radialGradient id="rrDrumGrad" cx="50%" cy="48%" r="52%">
                  <stop offset="0%" stopColor="#252530" />
                  <stop offset="68%" stopColor="#171720" />
                  <stop offset="100%" stopColor="#0e0e15" />
                </radialGradient>
              </defs>

              {/* Outer Machined Drum Ring */}
              <circle
                cx="50"
                cy="50"
                r="37"
                fill="url(#rrDrumGrad)"
                stroke="#30303d"
                strokeWidth="0.65"
              />
              {/* Inner Bore */}
              <circle
                cx="50"
                cy="50"
                r="22"
                fill="rgba(11, 11, 16, 0.72)"
                stroke="#30303d"
                strokeWidth="0.55"
              />

              {/* Machined Dark Scallop Flutes between Chambers */}
              {Array.from({ length: n }).map((_, idx) => {
                const rad = ((seatAngleDeg(idx) + stepDeg / 2) * Math.PI) / 180;
                const fx = 50 + Math.cos(rad) * 35.5;
                const fy = 50 + Math.sin(rad) * 35.5;
                return (
                  <circle
                    key={`flute-${idx}`}
                    cx={fx}
                    cy={fy}
                    r="4.4"
                    fill="#0b0b10"
                    stroke="#30303d"
                    strokeWidth="0.55"
                  />
                );
              })}

              {/* Outer Target Pointer Triangle pointing toward active seat */}
              <g
                style={{
                  transformOrigin: '50px 50px',
                  transform: `rotate(${activeTargetDeg}deg)`,
                  transition: 'transform 0.55s cubic-bezier(0.215, 0.61, 0.355, 1)',
                }}
              >
                <path d="M 92.2 50 L 88.2 47.4 L 88.2 52.6 Z" fill="#a5a3b3" />
              </g>
            </svg>

            {/* Center Top-Down Metallic Revolver rotating to aim at current seat */}
            <div
              className="rr-revolver-center"
              style={{
                transform: `translate(-50%, -50%) rotate(${revolverRotateDeg}deg)`,
              }}
            >
              <TopDownRevolverSvg />
            </div>

            {/* Rotating Chamber Buttons (A..F) */}
            {Array.from({ length: n }).map((_, chIdx) => {
              const alignedSeat = chamberSeatIdx(chIdx);
              const rad = (seatAngleDeg(alignedSeat) * Math.PI) / 180;
              const leftPct = 50 + Math.cos(rad) * 28.8;
              const topPct = 50 + Math.sin(rad) * 28.8;
              const label = String.fromCharCode(65 + chIdx);
              const memo = memos[chIdx];
              const isSelectedForScan =
                isSelectingScan &&
                selectedPairStart !== null &&
                (chIdx === selectedPairStart || chIdx === (selectedPairStart + 1) % n);
              const isRevealedLive = pub.chambers ? pub.chambers[chIdx] : null;

              return (
                <button
                  key={`chamber-${chIdx}`}
                  type="button"
                  className="rr-chamber-btn"
                  disabled={isTv}
                  data-memo={!isTv && !isRevealedLive && pub.subPhase === 'ACTION' ? memo : undefined}
                  data-selected={isSelectedForScan ? 'true' : undefined}
                  data-revealed={
                    isRevealedLive === true
                      ? 'live'
                      : isRevealedLive === false
                      ? 'empty'
                      : undefined
                  }
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                  onClick={isTv ? undefined : () => handleChamberClick(chIdx)}
                  title={
                    isTv
                      ? undefined
                      : isSelectingScan
                      ? `選擇彈室 ${label} 與 ${String.fromCharCode(65 + ((chIdx + 1) % n))}`
                      : `彈室 ${label}（點擊切換個人標記：不明／有子彈／沒有）`
                  }
                >
                  <span className="rr-chamber-letter">{label}</span>
                  {!isTv && pub.subPhase === 'ACTION' && memo === 'bullet' && (
                    <span className="rr-chamber-dot" aria-label="標記有子彈" />
                  )}
                  {!isTv && pub.subPhase === 'ACTION' && memo === 'empty' && (
                    <span className="rr-chamber-x" aria-label="標記沒有子彈">
                      ✕
                    </span>
                  )}
                  {isRevealedLive === true && (
                    <span className="rr-chamber-live-primer" aria-label="實彈" />
                  )}
                </button>
              );
            })}

            {/* Outer Seat Badges */}
            {pub.seatIds.map((pid, seatIdx) => {
              const rad = (seatAngleDeg(seatIdx) * Math.PI) / 180;
              const leftPct = 50 + Math.cos(rad) * 45.8;
              const topPct = 50 + Math.sin(rad) * 45.8;
              const pl = room.players.find((p) => p.id === pid);
              const isMe = pid === room.selfId;
              const isActive = seatIdx === pub.currentSeatIndex && pub.subPhase === 'ACTION';
              const isHit = pub.firingOutcomes?.[pid] === true;
              const isSurvived = pub.firingOutcomes?.[pid] === false;

              return (
                <div
                  key={pid}
                  className="rr-seat-badge"
                  data-self={isMe ? 'true' : undefined}
                  data-active={isActive ? 'true' : undefined}
                  data-hit={isHit ? 'true' : undefined}
                  data-survived={isSurvived ? 'true' : undefined}
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                >
                  <div className="rr-seat-meta">
                    <span className="font-mono">{seatIdx + 1}</span>
                    {pl?.isBot && <Bot size={11} />}
                    {seatIdx === 0 && <Flag size={10} color="#c4b5fd" />}
                  </div>
                  <div className="rr-seat-name">
                    {isMe ? '我' : (pl?.name ?? '玩家').slice(0, 6)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN (380px): Round/Turn/Timer -> Points -> TV Scan Spotlight -> Unified Log -> 5 Action Buttons */}
        <aside className="rr-sidebar">
          {/* Row 1 (Desktop): Round / Turn Status / Countdown */}
          <div className="rr-side-head rr-desktop-head">
            <span className="rr-round-text">第{roundNum}輪</span>
            <span
              className="rr-turn-text"
              style={{
                color:
                  pub.subPhase === 'FIRING'
                    ? '#ef4444'
                    : isMyTurn
                    ? '#c4b5fd'
                    : '#a5a3b3',
              }}
            >
              {pub.subPhase === 'FIRING'
                ? '開槍結算'
                : isMyTurn
                ? '輪到我'
                : `${activePlayer?.name ?? '玩家'} 行動中`}
            </span>
            <span className="rr-clock font-display tabular">
              {pub.subPhase === 'FIRING' ? '—' : secLeft}
            </span>
          </div>

          {/* TV Broadcast Non-Blocking Public Scan Spotlight (auto-dismisses in 4.2s, zero manual X, never covers drum) */}
          {isTv && showScanPopup && latestScanEntry && latestScanEntry.chambers && (
            <div key={`tv-scan-${latestScanEntry.id}`} className="rr-tv-scan-banner" role="status" aria-live="polite">
              <div className="rr-tv-scan-head">
                <span className="rr-tv-scan-badge">公開調查</span>
                <span className="rr-tv-scan-actor">{latestScanEntry.actorName}</span>
              </div>
              <div className="rr-tv-scan-grid">
                {latestScanEntry.chambers.map((c) => (
                  <div key={c.label} className="rr-tv-scan-cell">
                    <span className="rr-tv-scan-chamber font-display">{c.label}</span>
                    <span
                      className="rr-tv-scan-result"
                      style={{ color: c.live ? '#10b981' : '#ef4444' }}
                    >
                      {c.live ? '● 有子彈' : '✕ 沒有子彈'}
                    </span>
                  </div>
                ))}
              </div>
              <div className="rr-tv-scan-track" aria-hidden="true">
                <div className="rr-tv-scan-fill" />
              </div>
            </div>
          )}

          {/* Row 2: Personal Secret Points */}
          {!isTv && canAct && (
            <div className="rr-points-row">
              <Coins size={16} color="#d6b46a" />
              <span className="rr-points-label">點數</span>
              <span className="rr-points-val font-display tabular">{myPts}</span>
            </div>
          )}

          {/* Row 3: Unified Reverse-Chronological Log Panel (Collapsible on mobile, static broadcast panel on TV) */}
          <div
            className="rr-log-card"
            data-mobile-expanded={isTv || mobileLogExpanded ? 'true' : 'false'}
          >
            {isTv ? (
              <div className="rr-log-head-static">
                <span className="rr-log-title">公開紀錄</span>
              </div>
            ) : (
              <button
                type="button"
                className="rr-log-head-btn"
                aria-expanded={mobileLogExpanded}
                onClick={() => {
                  soundEngine.play('click');
                  setMobileLogExpanded((v) => !v);
                }}
              >
                <span className="rr-log-title">紀錄</span>
                <span className="rr-log-chevron" aria-hidden="true">
                  {mobileLogExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </span>
              </button>
            )}
            <ol className="rr-log-list">
              {reversedTimeline.length === 0 ? (
                <li className="rr-log-empty">
                  裝填 {pub.bulletCount ?? Math.max(1, Math.floor(n / 2))} 發實彈，等待第一位玩家行動。
                </li>
              ) : (
                reversedTimeline.map((entry, idx) => {
                  const isOtherPrivate = entry.isPrivate && entry.actorId !== room.selfId;
                  return (
                    <li
                      key={entry.id}
                      className="rr-log-item"
                      data-muted={isOtherPrivate ? 'true' : undefined}
                      data-extra={idx > 0 ? 'true' : undefined}
                    >
                      <span className="rr-log-seat font-mono">
                        {entry.seatNum > 0 ? entry.seatNum : '•'}
                      </span>
                      <span className="rr-log-actor">{entry.actorName}</span>
                      <span className="rr-log-detail">
                        {isOtherPrivate ? (
                          <span className="rr-log-private">
                            <Lock size={12} />
                            <span>不公開行動</span>
                          </span>
                        ) : entry.kind === 'PUBLIC_SCAN' && entry.chambers ? (
                          <span className="rr-log-scan">
                            <span>公開調查</span>
                            {entry.chambers.map((c) => (
                              <span key={c.label} className="rr-log-chamber">
                                <b>{c.label}</b>
                                <span style={{ color: c.live ? '#10b981' : '#d6b46a' }}>
                                  {c.live ? '●' : '✕'}
                                </span>
                              </span>
                            ))}
                          </span>
                        ) : entry.kind === 'PRIVATE_SCAN' && entry.chambers ? (
                          <span className="rr-log-scan">
                            <Lock size={12} color="#a5a3b3" />
                            <span>不公開調查</span>
                            {entry.chambers.map((c) => (
                              <span key={c.label} className="rr-log-chamber">
                                <b>{c.label}</b>
                                <span style={{ color: c.live ? '#10b981' : '#d6b46a' }}>
                                  {c.live ? '●' : '✕'}
                                </span>
                              </span>
                            ))}
                          </span>
                        ) : entry.kind === 'TAMPER' ? (
                          <span className="rr-log-private" style={{ color: '#ddd9e6' }}>
                            <Lock size={12} />
                            <span>
                              {entry.tamperPair
                                ? `動手腳發動 ${entry.tamperPair[0]} ↔ ${entry.tamperPair[1]}（投入${entry.invest}點）`
                                : `動手腳 · 投入${entry.invest}點`}
                            </span>
                          </span>
                        ) : (
                          <span>{entry.summaryText ?? entry.kind}</span>
                        )}
                      </span>
                    </li>
                  );
                })
              )}
            </ol>
          </div>

          {/* Row 4: 5-Action Grid OR Sub-Panel (Select Adjacent Chambers / Select Tamper Points) */}
          {!isTv && canAct && pub.subPhase === 'ACTION' && (
            <div className="rr-actions-wrap">
              {isSelectingScan ? (
                <div className="rr-subpanel">
                  <div className="rr-subpanel-title">
                    {isPendingTamperPick
                      ? '動手腳發動 · 選擇交換的相鄰彈室'
                      : actionMode === 'SELECT_PUBLIC_SCAN'
                      ? '公開調查（1點）'
                      : '不公開調查（2點）'}
                  </div>
                  <div className="rr-subpanel-hint">
                    {selectedPairStart !== null
                      ? isPendingTamperPick
                        ? `已選秘密交換：${String.fromCharCode(65 + selectedPairStart)} ↔ ${String.fromCharCode(65 + ((selectedPairStart + 1) % n))}（結果不公開）`
                        : `已選相鄰彈室：${String.fromCharCode(65 + selectedPairStart)}、${String.fromCharCode(65 + ((selectedPairStart + 1) % n))}`
                      : isPendingTamperPick
                      ? '已補滿 6 點！請在左側彈巢點選兩個相鄰彈室秘密交換。'
                      : '請在左側彈巢點選兩個相鄰的彈室。'}
                  </div>
                  <div className="rr-subpanel-btns">
                    {!isPendingTamperPick && (
                      <button
                        type="button"
                        className="btn-dp-stone"
                        onClick={() => {
                          soundEngine.play('click');
                          setActionMode('IDLE');
                          setSelectedPairStart(null);
                        }}
                      >
                        取消
                      </button>
                    )}
                    <button
                      type="button"
                      className="sc-submit-btn"
                      disabled={selectedPairStart === null}
                      onClick={confirmScan}
                    >
                      {isPendingTamperPick ? '確認交換' : '確認'}
                    </button>
                  </div>
                </div>
              ) : isSelectingTamper ? (
                <div className="rr-subpanel">
                  <div className="rr-subpanel-title">要投入的點數（累積滿 6 點發動）</div>
                  <div className="rr-tamper-row">
                    <button
                      type="button"
                      className="btn-dp-stone"
                      style={{ minHeight: 44 }}
                      onClick={() => {
                        soundEngine.play('click');
                        setActionMode('IDLE');
                      }}
                    >
                      取消
                    </button>
                    {[1, 2, 3].map((pt) => (
                      <button
                        key={pt}
                        type="button"
                        className="rr-tamper-pt-btn font-display"
                        disabled={myPts < pt}
                        onClick={() => submitTamper(pt)}
                      >
                        {pt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rr-action-grid">
                  <button
                    type="button"
                    className="rr-action-btn"
                    disabled={!isMyTurn || myPts < 1}
                    onClick={() => {
                      soundEngine.play('click');
                      setSelectedPairStart(mySeatIdx >= 0 ? (mySeatIdx + pub.barrelOffset) % n : 0);
                      setActionMode('SELECT_PUBLIC_SCAN');
                    }}
                  >
                    <span className="rr-action-name">公開調查</span>
                    <span className="rr-action-foot">
                      <span className="rr-cost">
                        <Coins size={12} color="#d6b46a" />
                        <span>1</span>
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    className="rr-action-btn"
                    disabled={!isMyTurn || myPts < 2}
                    onClick={() => {
                      soundEngine.play('click');
                      setSelectedPairStart(mySeatIdx >= 0 ? (mySeatIdx + pub.barrelOffset) % n : 0);
                      setActionMode('SELECT_PRIVATE_SCAN');
                    }}
                  >
                    <span className="rr-action-name">不公開調查</span>
                    <span className="rr-action-foot">
                      <span className="rr-cost">
                        <Coins size={12} color="#d6b46a" />
                        <span>2</span>
                      </span>
                      <span className="rr-private-tag">
                        <Lock size={11} />
                        <span>不公開</span>
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    className="rr-action-btn"
                    disabled={!isMyTurn || myPts < 3}
                    onClick={() => {
                      soundEngine.play('flip');
                      onAction({ kind: 'ROTATE_1' });
                    }}
                  >
                    <span className="rr-action-name">轉1格</span>
                    <span className="rr-action-foot">
                      <span className="rr-cost">
                        <Coins size={12} color="#d6b46a" />
                        <span>3</span>
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    className="rr-action-btn"
                    disabled={!isMyTurn || myPts < 4}
                    onClick={() => {
                      soundEngine.play('flip');
                      onAction({ kind: 'ROTATE_2' });
                    }}
                  >
                    <span className="rr-action-name">轉2格</span>
                    <span className="rr-action-foot">
                      <span className="rr-cost">
                        <Coins size={12} color="#d6b46a" />
                        <span>4</span>
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    className="rr-action-btn rr-action-wide"
                    disabled={!isMyTurn || myPts < 1}
                    onClick={() => {
                      soundEngine.play('click');
                      setActionMode('SELECT_TAMPER');
                    }}
                  >
                    <span className="rr-action-name">動手腳</span>
                    <span className="rr-action-foot">
                      <span className="rr-cost">
                        <Coins size={12} color="#d6b46a" />
                        <span>1–3</span>
                      </span>
                      <span className="rr-private-tag">
                        <Lock size={11} />
                        <span>不公開</span>
                      </span>
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {pub.subPhase === 'FIRING' && (
            <div className="sc-status-banner sc-status-wrong">
              左輪擊發結算完成，即將公布本局名次。
            </div>
          )}
        </aside>
      </div>

      {/* Centered Glowing Purple Scan Result Modal (player devices only; TV uses non-blocking broadcast banner) */}
      {!isTv && showScanPopup && latestScanEntry && latestScanEntry.chambers && (
        <div
          className="rr-popup-backdrop"
          onClick={() => setDismissedPopupId(latestScanEntry.id)}
        >
          <div className="rr-popup-card" onClick={(e) => e.stopPropagation()}>
            <div className="rr-popup-head">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {latestScanEntry.isPrivate && <Lock size={14} color="#c4b5fd" />}
                <span>
                  {latestScanEntry.actorName}{' '}
                  {latestScanEntry.isPrivate ? '不公開調查' : '公開調查'}
                </span>
              </span>
              <button
                type="button"
                aria-label="關閉調查結果"
                className="rr-popup-close"
                onClick={() => setDismissedPopupId(latestScanEntry.id)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="rr-popup-grid">
              {latestScanEntry.chambers.map((c) => (
                <div key={c.label} className="rr-popup-cell">
                  <span className="rr-popup-chamber font-display">{c.label}</span>
                  <span
                    className="rr-popup-result"
                    style={{ color: c.live ? '#10b981' : '#ef4444' }}
                  >
                    {c.live ? '● 有子彈' : '✕ 沒有子彈'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const RussianRouletteBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  controllerOnly,
  onAction,
}) => {
  const pub = room.gamePublicView as RussianRoulettePublicView | null;
  const priv = (room.gamePrivateView ?? {}) as RussianRoulettePrivateView;
  if (!pub) return null;

  if (pub.subPhase === 'DRAW_ORDER' && pub.drawPouch) {
    return (
      <NumberBallDrawStage
        title="決定座位"
        revealHeadline="1 號座位為先手"
        accentTheme="obsidian"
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

  return (
    <RussianRouletteInner
      key={`${pub.seatIds.join('-')}-${pub.subPhase}`}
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
