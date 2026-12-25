import React, { useEffect, useRef, useState } from 'react';
import { BellRing, Delete, Eraser, Lock, Trophy, Undo2, XCircle } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import type { GameViewProps } from './BrainMassGames.tsx';

interface RectCoords {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

interface RectWrongAttempt {
  playerId: string;
  guess: number | null;
  at: number;
}

interface RectangleCountPublicView {
  round: number;
  maxRounds: number;
  subPhase: 'OPEN' | 'BUZZED' | 'REVEAL';
  phaseStartedAt?: number;
  phaseEndsAt: number;
  rows: number;
  cols: number;
  seedCode?: string;
  grid: Array<Array<number | null>>;
  targetSum: number;
  buzzerId: string | null;
  buzzStartedAt: number | null;
  buzzEndsAt: number | null;
  wrongAttempts: RectWrongAttempt[];
  wrongIds: string[];
  roundWinnerId: string | null;
  exactAnswer: number | null;
  solutionRects: RectCoords[] | null;
  scores: Record<string, number>;
}

interface RectangleCountPrivateView {
  lockedOut?: boolean;
  isBuzzer?: boolean;
  myWins?: number;
}

const PLAYER_DOTS = ['#ef4444', '#f97316', '#3b82f6', '#22c55e', '#a855f7', '#eab308', '#ec4899', '#14b8a6'];
const BUZZ_MS = 10_000;

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function rectKey(r: RectCoords): string {
  return `${r.r1},${r.c1}-${r.r2},${r.c2}`;
}

export const RectangleCountBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  controllerOnly,
  onAction,
}) => {
  const pub = room.gamePublicView as RectangleCountPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as RectangleCountPrivateView;

  const [nowMs, setNowMs] = useState(() => Date.now());

  // Round-keyed local rectangle scratchpad marks (zero useEffect setState!)
  const roundKey = `${pub?.round ?? 0}-${pub?.seedCode ?? ''}`;
  const [markState, setMarkState] = useState<{ key: string; marks: RectCoords[] }>({
    key: '',
    marks: [],
  });

  // Buzz-keyed numeric input state (zero useEffect setState!)
  const buzzKey = `${pub?.round ?? 0}-${pub?.buzzStartedAt ?? 0}-${pub?.buzzerId ?? ''}`;
  const [inputState, setInputState] = useState<{ key: string; digits: string }>({
    key: '',
    digits: '',
  });

  // Active pointer drag preview rectangle
  const [dragPreview, setDragPreview] = useState<RectCoords | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const dragOriginRef = useRef<{ r: number; c: number } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 120);
    return () => window.clearInterval(id);
  }, []);

  const marks = markState.key === roundKey ? markState.marks : [];
  const digits = inputState.key === buzzKey ? inputState.digits : '';

  const isOpen = pub?.subPhase === 'OPEN';
  const isBuzzed = pub?.subPhase === 'BUZZED';
  const isReveal = pub?.subPhase === 'REVEAL';
  const isMyBuzz = Boolean(!isTv && canAct && isBuzzed && priv.isBuzzer);
  const isLockedOut = Boolean(priv.lockedOut);
  const canBuzz = Boolean(!isTv && canAct && isOpen && !isLockedOut);
  const canMark = Boolean(!isTv && !controllerOnly && canAct && (isOpen || isBuzzed));

  const pushDigit = (d: string) => {
    if (!isMyBuzz) return;
    soundEngine.play('click');
    setInputState((prev) => {
      const base = prev.key === buzzKey ? prev.digits : '';
      if (base.length >= 3) return { key: buzzKey, digits: base };
      if (base === '0') return { key: buzzKey, digits: d };
      return { key: buzzKey, digits: base + d };
    });
  };

  const popDigit = () => {
    if (!isMyBuzz) return;
    soundEngine.play('click');
    setInputState((prev) => {
      const base = prev.key === buzzKey ? prev.digits : '';
      return { key: buzzKey, digits: base.slice(0, -1) };
    });
  };

  const clearDigits = () => {
    if (!isMyBuzz) return;
    soundEngine.play('click');
    setInputState({ key: buzzKey, digits: '' });
  };

  const submitAnswer = () => {
    if (!isMyBuzz || digits.length === 0) return;
    const val = Number(digits);
    if (!Number.isFinite(val)) return;
    soundEngine.play('lock');
    onAction({ type: 'ANSWER', guess: val });
    setInputState({ key: buzzKey, digits: '' });
  };

  // Physical keyboard support while answering the 10-second buzz
  useEffect(() => {
    if (!isMyBuzz) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Backspace') {
        e.preventDefault();
        soundEngine.play('click');
        setInputState((prev) => {
          const base = prev.key === buzzKey ? prev.digits : '';
          return { key: buzzKey, digits: base.slice(0, -1) };
        });
        return;
      }
      if (e.key === 'Enter' && digits.length > 0) {
        e.preventDefault();
        const val = Number(digits);
        if (Number.isFinite(val)) {
          soundEngine.play('lock');
          onAction({ type: 'ANSWER', guess: val });
          setInputState({ key: buzzKey, digits: '' });
        }
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        soundEngine.play('click');
        setInputState((prev) => {
          const base = prev.key === buzzKey ? prev.digits : '';
          if (base.length >= 3) return { key: buzzKey, digits: base };
          if (base === '0') return { key: buzzKey, digits: e.key };
          return { key: buzzKey, digits: base + e.key };
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMyBuzz, buzzKey, digits, onAction]);

  if (!pub) return null;

  const remainSec = Math.max(0, Math.ceil((pub.phaseEndsAt - nowMs) / 1000));
  const buzzRemainMs = pub.buzzEndsAt ? Math.max(0, pub.buzzEndsAt - nowMs) : 0;
  const buzzRemainSec = Math.ceil(buzzRemainMs / 1000);
  const buzzProgressPct = Math.max(0, Math.min(100, (buzzRemainMs / BUZZ_MS) * 100));

  const buzzerPlayer = pub.buzzerId
    ? room.players.find((p) => p.id === pub.buzzerId)
    : null;
  const winnerPlayer = pub.roundWinnerId
    ? room.players.find((p) => p.id === pub.roundWinnerId)
    : null;

  // During REVEAL, cycle through solutionRects every 750ms so spectators see each valid rectangle clearly
  const solutionRects = pub.solutionRects ?? [];
  const activeRevealIdx =
    isReveal && solutionRects.length > 0
      ? Math.max(0, Math.floor((nowMs - (pub.phaseStartedAt ?? nowMs)) / 750)) %
        solutionRects.length
      : -1;
  const activeRevealRect = activeRevealIdx >= 0 ? solutionRects[activeRevealIdx] : null;

  const rectContainsHole = (rect: RectCoords): boolean => {
    for (let r = rect.r1; r <= rect.r2; r++) {
      for (let c = rect.c1; c <= rect.c2; c++) {
        if (pub.grid[r]?.[c] === null) return true;
      }
    }
    return false;
  };
  const dragHasHole = dragPreview ? rectContainsHole(dragPreview) : false;

  // Pointer coordinate -> (row, col) cell lookup on the grid surface
  const pointerToCell = (clientX: number, clientY: number): { r: number; c: number } | null => {
    const el = gridRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    if (relX < 0 || relX > 1 || relY < 0 || relY > 1) return null;
    const c = Math.max(0, Math.min(pub.cols - 1, Math.floor(relX * pub.cols)));
    const r = Math.max(0, Math.min(pub.rows - 1, Math.floor(relY * pub.rows)));
    return { r, c };
  };

  const handleGridPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canMark || e.button !== 0) return;
    const cell = pointerToCell(e.clientX, e.clientY);
    if (!cell || pub.grid[cell.r]?.[cell.c] === null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragOriginRef.current = cell;
    setDragPreview({ r1: cell.r, c1: cell.c, r2: cell.r, c2: cell.c });
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOriginRef.current) return;
    const cell = pointerToCell(e.clientX, e.clientY);
    if (!cell) return;
    const o = dragOriginRef.current;
    setDragPreview({
      r1: Math.min(o.r, cell.r),
      c1: Math.min(o.c, cell.c),
      r2: Math.max(o.r, cell.r),
      c2: Math.max(o.c, cell.c),
    });
  };

  const handleGridPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOriginRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const finalRect = dragPreview;
    dragOriginRef.current = null;
    setDragPreview(null);
    if (!finalRect || rectContainsHole(finalRect)) return;

    soundEngine.play('click');
    setMarkState((prev) => {
      const base = prev.key === roundKey ? prev.marks : [];
      const k = rectKey(finalRect);
      // Tapping an already-marked identical rectangle toggles it off; otherwise adds it
      if (base.some((m) => rectKey(m) === k)) {
        return { key: roundKey, marks: base.filter((m) => rectKey(m) !== k) };
      }
      return { key: roundKey, marks: [...base, finalRect] };
    });
  };

  const handleUndoMark = () => {
    if (marks.length === 0) return;
    soundEngine.play('click');
    setMarkState({ key: roundKey, marks: marks.slice(0, -1) });
  };

  const handleClearMarks = () => {
    if (marks.length === 0) return;
    soundEngine.play('click');
    setMarkState({ key: roundKey, marks: [] });
  };

  const handleBuzz = () => {
    if (!canBuzz) return;
    soundEngine.play('lock');
    onAction({ type: 'BUZZ' });
  };

  const renderScorePills = () => (
    <div className="rc-score-pills" role="list" aria-label="各隊答對題數">
      {room.players.map((pl, idx) => {
        const isSelf = pl.id === room.selfId;
        const isBuzzerNow = isBuzzed && pub.buzzerId === pl.id;
        const isOut = pub.wrongIds.includes(pl.id);
        const isWin = isReveal && pub.roundWinnerId === pl.id;
        const dotColor = PLAYER_DOTS[idx % PLAYER_DOTS.length];
        const wins = pub.scores[pl.id] ?? 0;

        return (
          <div
            key={pl.id}
            role="listitem"
            className="rc-pill"
            data-self={isSelf ? 'true' : undefined}
            data-buzzing={isBuzzerNow ? 'true' : undefined}
            data-wrong={isOut ? 'true' : undefined}
            data-winner={isWin ? 'true' : undefined}
          >
            <span className="rc-pill-left">
              <span className="rc-pill-dot" style={{ background: dotColor }} />
              <span className="rc-pill-name">{pl.name}</span>
            </span>
            <span className="rc-pill-wins font-mono tabular">
              {isBuzzerNow ? '作答中' : isOut ? '✗' : `${wins} 勝`}
            </span>
          </div>
        );
      })}
    </div>
  );

  const renderWrongChips = () => {
    if (pub.wrongAttempts.length === 0) return null;
    return (
      <div className="rc-wrong-strip" aria-label="公開錯誤答案">
        {pub.wrongAttempts.map((att, idx) => {
          const pl = room.players.find((p) => p.id === att.playerId);
          return (
            <span key={`${att.playerId}-${idx}`} className="rc-wrong-chip">
              <XCircle size={13} aria-hidden="true" />
              <span>
                {pl?.name ?? '玩家'}：{att.guess === null ? '逾時' : att.guess}
              </span>
            </span>
          );
        })}
      </div>
    );
  };

  const renderGridBoard = (tvMode?: boolean) => (
    <div className="rc-board-outer" data-tv={tvMode ? 'true' : undefined}>
      <div
        ref={tvMode ? undefined : gridRef}
        className="rc-grid-surface"
        data-interactive={canMark && !tvMode ? 'true' : undefined}
        style={{
          gridTemplateColumns: `repeat(${pub.cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${pub.rows}, minmax(0, 1fr))`,
          aspectRatio: `${pub.cols} / ${pub.rows}`,
        }}
        onPointerDown={tvMode ? undefined : handleGridPointerDown}
        onPointerMove={tvMode ? undefined : handleGridPointerMove}
        onPointerUp={tvMode ? undefined : handleGridPointerUp}
        onPointerCancel={tvMode ? undefined : handleGridPointerUp}
      >
        {pub.grid.map((row, r) =>
          row.map((val, c) =>
            val === null ? (
              <div key={`${r}-${c}`} className="rc-cell-empty" aria-hidden="true" />
            ) : val === 0 ? (
              <div key={`${r}-${c}`} className="rc-cell rc-cell-blank" aria-label="空格" />
            ) : (
              <div key={`${r}-${c}`} className="rc-cell font-display tabular">
                {val}
              </div>
            )
          )
        )}

        {/* Local Personal Marked Rectangles Overlay (ALL_MOBILE only, never spoils sums!) */}
        {!tvMode && !isReveal && (
          <div className="rc-overlay-layer" aria-hidden="true">
            {marks.map((m, idx) => {
              const isLatest = idx === marks.length - 1;
              return (
                <div
                  key={rectKey(m)}
                  className="rc-mark-rect"
                  data-latest={isLatest ? 'true' : undefined}
                  style={{
                    left: `${(m.c1 / pub.cols) * 100}%`,
                    top: `${(m.r1 / pub.rows) * 100}%`,
                    width: `${((m.c2 - m.c1 + 1) / pub.cols) * 100}%`,
                    height: `${((m.r2 - m.r1 + 1) / pub.rows) * 100}%`,
                  }}
                />
              );
            })}

            {dragPreview && (
              <div
                className="rc-mark-preview"
                data-invalid={dragHasHole ? 'true' : undefined}
                style={{
                  left: `${(dragPreview.c1 / pub.cols) * 100}%`,
                  top: `${(dragPreview.r1 / pub.rows) * 100}%`,
                  width: `${((dragPreview.c2 - dragPreview.c1 + 1) / pub.cols) * 100}%`,
                  height: `${((dragPreview.r2 - dragPreview.r1 + 1) / pub.rows) * 100}%`,
                }}
              />
            )}
          </div>
        )}

        {!tvMode && !isReveal && dragHasHole && (
          <div className="rc-hole-pill" role="status">
            包含沒有格子的位置
          </div>
        )}

        {/* REVEAL Official Golden Solution Rectangle Highlight */}
        {isReveal && activeRevealRect && (
          <div className="rc-overlay-layer" aria-hidden="true">
            <div
              className="rc-solution-rect"
              style={{
                left: `${(activeRevealRect.c1 / pub.cols) * 100}%`,
                top: `${(activeRevealRect.r1 / pub.rows) * 100}%`,
                width: `${((activeRevealRect.c2 - activeRevealRect.c1 + 1) / pub.cols) * 100}%`,
                height: `${((activeRevealRect.r2 - activeRevealRect.r1 + 1) / pub.rows) * 100}%`,
              }}
            />
          </div>
        )}
      </div>
    </div>
  );

  const renderAnswerKeypad = () => (
    <div className="rc-keypad-body">
      {/* 10-Second Draining Danger Bar (1:1 devilsplan.jaehan.blog) */}
      <div className="rc-drain-track" aria-hidden="true">
        <div className="rc-drain-fill" style={{ width: `${buzzProgressPct}%` }} />
      </div>

      <output
        className="rc-display-box font-display tabular"
        data-empty={digits.length === 0 ? 'true' : undefined}
        aria-live="polite"
      >
        {digits.length > 0 ? digits : '個數'}
      </output>

      <div className="rc-numgrid">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button
            key={d}
            type="button"
            className="rc-numkey font-display"
            onClick={() => pushDigit(d)}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          className="rc-numkey rc-numkey-muted"
          disabled={digits.length === 0}
          onClick={clearDigits}
        >
          清除
        </button>
        <button
          type="button"
          className="rc-numkey font-display"
          onClick={() => pushDigit('0')}
        >
          0
        </button>
        <button
          type="button"
          className="rc-numkey rc-numkey-muted"
          aria-label="刪除一個數字"
          disabled={digits.length === 0}
          onClick={popDigit}
        >
          <Delete size={20} aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        className="rc-submit-btn"
        disabled={digits.length === 0}
        onClick={submitAnswer}
      >
        送出
      </button>
    </div>
  );

  const renderRevealBanner = () => (
    <div className="rc-reveal-card">
      <div className="rc-reveal-top">
        <span className="rc-reveal-eyebrow">本題正解</span>
        <strong className="rc-reveal-num font-display tabular">
          {pub.exactAnswer} 個
        </strong>
        {solutionRects.length > 0 && activeRevealIdx >= 0 && (
          <span className="rc-reveal-cycle font-mono tabular">
            圖示 {activeRevealIdx + 1} / {solutionRects.length}
          </span>
        )}
      </div>
      <div className="rc-reveal-sub">
        {winnerPlayer ? (
          <>
            <Trophy size={15} color="#f8d264" aria-hidden="true" />
            <span>{winnerPlayer.name} 搶答成功，獲得 1 勝！</span>
          </>
        ) : (
          <span>本題無人答對，即將進入下一題。</span>
        )}
      </div>
    </div>
  );

  // ==================== 1. TV PROJECTOR BROADCAST VIEW (/tv/:code 1440x900) ====================
  if (isTv) {
    return (
      <div className="rc-stage rc-tv-stage" data-tv="true" data-buzzed={isBuzzed ? 'true' : undefined}>
        <div className="rc-header-bar">
          <div className="rc-round-tag">
            第 {pub.round} / {pub.maxRounds} 題
          </div>
          <div className="rc-timer font-display tabular" data-alert={isBuzzed ? 'true' : undefined}>
            {isReveal ? '正解' : isBuzzed ? `${buzzRemainSec}s` : formatClock(remainSec)}
          </div>
          <div className="rc-header-right font-mono tabular">
            {pub.rows}×{pub.cols} 盤面
          </div>
        </div>

        {renderScorePills()}
        {renderWrongChips()}

        {/* Live Buzzing Broadcast Banner on TV */}
        {isBuzzed && buzzerPlayer && (
          <div className="rc-buzz-banner">
            <div className="rc-buzz-banner-top">
              <BellRing size={17} color="#fb7185" aria-hidden="true" />
              <strong>{buzzerPlayer.name} 搶答作答中（剩餘 {buzzRemainSec} 秒）</strong>
            </div>
            <div className="rc-drain-track">
              <div className="rc-drain-fill" style={{ width: `${buzzProgressPct}%` }} />
            </div>
          </div>
        )}

        {/* Centered Target + Giant Floating Ivory Matrix */}
        <div className="rc-target-block">
          <span className="rc-target-label">目標</span>
          <strong className="rc-target-value font-display tabular">{pub.targetSum}</strong>
        </div>

        {renderGridBoard(true)}
        {isReveal && renderRevealBanner()}
      </div>
    );
  }

  // ==================== 2. HANDHELD CONTROLLER VIEW (TV_AND_MOBILE Phone 390x844) ====================
  if (controllerOnly) {
    return (
      <div
        className="rc-controller"
        data-locked={isLockedOut && !isReveal ? 'true' : undefined}
        data-buzzed={isMyBuzz ? 'true' : undefined}
      >
        {/* Compact Status & Target Strip */}
        <div className="rc-ctrl-head">
          <div className="rc-ctrl-meta">
            <span className="rc-round-tag">
              第 {pub.round} / {pub.maxRounds} 題 · {priv.myWins ?? 0} 勝
            </span>
            <span className="rc-ctrl-target">
              目標總和 <strong className="font-display tabular">{pub.targetSum}</strong>
            </span>
          </div>
          <span className="rc-timer font-display tabular" data-alert={isBuzzed ? 'true' : undefined}>
            {isReveal ? '正解' : isBuzzed ? `${buzzRemainSec}s` : formatClock(remainSec)}
          </span>
        </div>

        {renderWrongChips()}

        {isReveal ? (
          renderRevealBanner()
        ) : isMyBuzz ? (
          <div className="rc-ctrl-pad-card">
            <div className="rc-ctrl-pad-head">
              <strong>輸入答案</strong>
              <span className="rc-ctrl-buzz-sec font-mono tabular">剩餘 {buzzRemainSec} 秒</span>
            </div>
            {renderAnswerKeypad()}
          </div>
        ) : isBuzzed && buzzerPlayer ? (
          <div className="rc-ctrl-wait-card">
            <BellRing size={26} color="#c4b5fd" aria-hidden="true" />
            <strong>{buzzerPlayer.name} 正在作答中…</strong>
            <div className="rc-drain-track" style={{ width: '100%' }}>
              <div className="rc-drain-fill" style={{ width: `${buzzProgressPct}%` }} />
            </div>
            <span>請觀看大螢幕結果；若對方答錯將立即重新開放搶答。</span>
          </div>
        ) : isLockedOut ? (
          <div className="rc-ctrl-locked-card">
            <Lock size={28} color="#f87171" aria-hidden="true" />
            <strong>本題答錯，暫無法再搶答</strong>
            <span>請觀看大螢幕等待本題結束或進入下一題。</span>
          </div>
        ) : (
          <div className="rc-ctrl-buzz-zone">
            <button
              type="button"
              className="rc-ctrl-big-buzzer font-display"
              disabled={!canBuzz}
              onClick={handleBuzz}
            >
              <BellRing size={34} aria-hidden="true" />
              <span>搶答</span>
              <small>按下後 10 秒內輸入長方形個數</small>
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== 3. FULL 1:1 ALL_MOBILE VIEW (Desktop 1440x900 + Mobile 390x844) ====================
  return (
    <div
      className="rc-stage"
      data-locked={isLockedOut && !isReveal ? 'true' : undefined}
      data-buzzed={isBuzzed ? 'true' : undefined}
    >
      {/* Top 3-Part Header Bar (第 X / 3 題 | 2:00 | Grid size) */}
      <div className="rc-header-bar">
        <div className="rc-round-tag">
          第 {pub.round} / {pub.maxRounds} 題
        </div>
        <div className="rc-timer font-display tabular" data-alert={isBuzzed ? 'true' : undefined}>
          {isReveal ? '正解' : isBuzzed ? `${buzzRemainSec}s` : formatClock(remainSec)}
        </div>
        <div className="rc-header-right font-mono tabular">
          {pub.rows}×{pub.cols}
        </div>
      </div>

      {/* Equal-Width Score Pills */}
      {renderScorePills()}

      {/* Public Wrong-Answer Chips */}
      {renderWrongChips()}

      {/* Opponent Buzzing Live Banner */}
      {isBuzzed && !isMyBuzz && buzzerPlayer && (
        <div className="rc-buzz-banner">
          <div className="rc-buzz-banner-top">
            <BellRing size={15} color="#fb7185" aria-hidden="true" />
            <span>{buzzerPlayer.name} 作答中（{buzzRemainSec}s）</span>
          </div>
          <div className="rc-drain-track">
            <div className="rc-drain-fill" style={{ width: `${buzzProgressPct}%` }} />
          </div>
        </div>
      )}

      {/* Centered Target Label & Glowing Lavender Numeral (1:1 final_step_40.png) */}
      <div className="rc-target-block">
        <span className="rc-target-label">目標</span>
        <strong className="rc-target-value font-display tabular">{pub.targetSum}</strong>
      </div>

      {/* Center Floating Ivory-White Number Grid with Touch/Mouse Drag Marking */}
      {renderGridBoard(false)}

      {/* Reveal Banner OR Local Mark Counter + Iconic 3-Button Footer (復原 / 全部清除 / 搶答) */}
      {isReveal ? (
        renderRevealBanner()
      ) : (
        canAct && (
          <div className="rc-footer-wrap">
            <div className="rc-mark-counter">已標記 {marks.length} 個</div>

            <div className="rc-action-bar">
              <button
                type="button"
                className="rc-tool-btn"
                disabled={marks.length === 0}
                onClick={handleUndoMark}
              >
                <Undo2 size={18} aria-hidden="true" />
                <span>復原</span>
              </button>

              <button
                type="button"
                className="rc-tool-btn"
                disabled={marks.length === 0}
                onClick={handleClearMarks}
              >
                <Eraser size={18} aria-hidden="true" />
                <span>全部清除</span>
              </button>

              <button
                type="button"
                className="rc-buzz-btn font-display"
                disabled={!canBuzz}
                onClick={handleBuzz}
              >
                {isLockedOut ? (
                  <>
                    <Lock size={17} aria-hidden="true" />
                    <span>本題已答錯</span>
                  </>
                ) : isBuzzed ? (
                  <span>作答中…</span>
                ) : (
                  <span>搶答</span>
                )}
              </button>
            </div>
          </div>
        )
      )}

      {/* 10-Second Exclusive Answer Modal / Mobile Bottom Drawer (1:1 devilsplan.jaehan.blog) */}
      {isMyBuzz && (
        <div
          className="rc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="輸入答案"
        >
          <div className="rc-modal-card">
            <div className="rc-modal-head">
              <strong>輸入答案</strong>
              <span className="rc-modal-sec font-mono tabular">剩餘 {buzzRemainSec} 秒</span>
            </div>
            {renderAnswerKeypad()}
          </div>
        </div>
      )}
    </div>
  );
};
