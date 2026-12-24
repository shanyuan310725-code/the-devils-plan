import React, { useEffect, useState } from 'react';
import { Check, ChevronRight, Delete, Dices, Eye, EyeOff, Lock, X } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import type { GameViewProps } from './BrainMassGames.tsx';

type LampColor = 'G' | 'Y' | 'R';

interface TrafficGuessRow {
  expr?: string;
  lamps: LampColor[];
  greenCount?: number;
}

interface TrafficLightPublicView {
  subPhase: 'SETUP' | 'GUESS' | 'REVEAL';
  turn: number;
  maxTurns: number;
  rematchCount?: number;
  phaseStartedAt?: number;
  phaseEndsAt: number;
  playerIds: string[];
  setupReadyIds: string[];
  guessReadyIds: string[];
  publicLampProgress: Record<string, TrafficGuessRow[]>;
  secrets: Record<string, string> | null;
  solvedTurn?: Record<string, number>;
}

interface TrafficLightPrivateView {
  mySecret?: string | null;
  myPendingGuess?: string | null;
  myHistory?: Array<{ expr: string; lamps: LampColor[]; greenCount?: number }>;
  presets?: string[];
}

const SLOT_LEN = 7;
const PLAYER_DOTS = ['#ef4444', '#f97316', '#3b82f6', '#22c55e'];

function toDisplayChar(ch: string): string {
  if (ch === '*') return '×';
  if (ch === '/') return '÷';
  if (ch === '-') return '−';
  return ch;
}

function toEngineChar(ch: string): string {
  if (ch === '×') return '*';
  if (ch === '÷') return '/';
  if (ch === '−') return '-';
  return ch;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
}

function evalSideClient(expr: string): number | null {
  if (!/^[0-9+\-*/^]+$/.test(expr)) return null;
  if (/^[+\-*/^]|[+\-*/^]$/.test(expr)) return null;
  if (/[+\-*/^]{2,}/.test(expr)) return null;
  const tokens = expr.match(/\d+|[+\-*/^]/g);
  if (!tokens) return null;
  for (const t of tokens) {
    if (/^\d+$/.test(t) && t.length > 1 && t.startsWith('0')) return null;
  }
  const values: Array<number | string> = tokens.map((t) => (/^\d+$/.test(t) ? Number(t) : t));
  for (let i = 0; i < values.length; i++) {
    if (values[i] === '^') {
      const base = Number(values[i - 1]);
      const exp = Number(values[i + 1]);
      if (!Number.isFinite(base) || !Number.isFinite(exp) || exp > 9) return null;
      values.splice(i - 1, 3, Math.pow(base, exp));
      i -= 1;
    }
  }
  for (let i = 0; i < values.length; i++) {
    if (values[i] === '*' || values[i] === '/') {
      const a = Number(values[i - 1]);
      const b = Number(values[i + 1]);
      if (values[i] === '/') {
        if (b === 0) return null;
        values.splice(i - 1, 3, a / b);
      } else {
        values.splice(i - 1, 3, a * b);
      }
      i -= 1;
    }
  }
  let acc = Number(values[0]);
  for (let i = 1; i < values.length; i += 2) {
    const op = values[i];
    const b = Number(values[i + 1]);
    acc = op === '+' ? acc + b : acc - b;
  }
  return Number.isFinite(acc) ? acc : null;
}

function validateSecretEquation7(raw: string): { ok: boolean; reason: string } {
  const norm = raw.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  if (norm.length < SLOT_LEN) {
    return { ok: false, reason: `尚需輸入 ${SLOT_LEN - norm.length} 格` };
  }
  if (!/^[0-9]/.test(norm)) {
    return { ok: false, reason: '算式必須以數字開頭' };
  }
  if (!norm.includes('=')) {
    return { ok: false, reason: '算式必須包含等號（=）' };
  }
  if (/[+\-*/^=]{2,}/.test(norm) || /[+\-*/^=]$/.test(norm)) {
    return { ok: false, reason: '符號不可相鄰或置於結尾' };
  }
  const parts = norm.split('=');
  if (parts.some((p) => p.length === 0)) {
    return { ok: false, reason: '等號兩側皆須為有效算式' };
  }
  const vals = parts.map(evalSideClient);
  if (vals.some((v) => v === null)) {
    return { ok: false, reason: '不可含 0 開頭多位數、除以零或非法運算' };
  }
  const first = vals[0] as number;
  if (!vals.every((v) => Math.abs((v as number) - first) < 1e-9)) {
    return { ok: false, reason: '等號兩側計算結果不相等' };
  }
  return { ok: true, reason: '算式成立，可提交鎖定' };
}

/** 3D Beveled Glossy Traffic Light Tile (Red ✕ / Yellow ◆ / Green ●, plus Colorblind mode) */
const SignalTile: React.FC<{
  char: string;
  lamp: LampColor;
  size: 'xs' | 'md' | 'tv';
  colorblind?: boolean;
}> = ({ char, lamp, size, colorblind }) => {
  const cornerGlyph = lamp === 'G' ? '●' : lamp === 'Y' ? '◆' : '✕';
  return (
    <span
      className="etl-tile font-display"
      data-lamp={lamp}
      data-size={size}
      data-cb={colorblind ? 'true' : undefined}
    >
      <span className="etl-tile-mark" aria-hidden="true">
        {cornerGlyph}
      </span>
      <span className="etl-tile-char">{toDisplayChar(char)}</span>
    </span>
  );
};

/** Glowing Brass-Framed Ivory Secret Equation Strip (MY EQUATION) */
const SecretBrassStrip: React.FC<{
  expr: string;
  masked?: boolean;
  size?: 'sm' | 'md';
}> = ({ expr, masked, size = 'md' }) => {
  const chars = expr.split('');
  return (
    <div className="etl-brass-frame" data-size={size}>
      {Array.from({ length: SLOT_LEN }).map((_, i) => (
        <span key={i} className="etl-ivory-tile font-display" data-size={size}>
          {masked ? '•' : toDisplayChar(chars[i] ?? '')}
        </span>
      ))}
    </div>
  );
};

export const TrafficLightBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  controllerOnly,
  onAction,
}) => {
  const pub = room.gamePublicView as TrafficLightPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as TrafficLightPrivateView;

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [colorblind, setColorblind] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [oppDrawerOpen, setOppDrawerOpen] = useState(false);
  const [secretRevealedOnCtrl, setSecretRevealedOnCtrl] = useState(false);
  const [ctrlHistoryExpanded, setCtrlHistoryExpanded] = useState(false);

  // Turn-keyed input state (zero useEffect setState!)
  const inputKey = `${pub?.subPhase ?? ''}-${pub?.turn ?? 0}-${pub?.rematchCount ?? 0}`;
  const [inputState, setInputState] = useState<{ key: string; chars: string[] }>({
    key: '',
    chars: [],
  });

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const currentChars = inputState.key === inputKey ? inputState.chars : [];
  const currentExpr = currentChars.join('');

  const selfId = room.selfId;
  const isSetup = pub?.subPhase === 'SETUP';
  const isGuess = pub?.subPhase === 'GUESS';
  const isReveal = pub?.subPhase === 'REVEAL';

  const alreadySubmitted = Boolean(
    (isSetup && priv.mySecret) || (isGuess && priv.myPendingGuess)
  );
  const canEdit = Boolean(
    !isTv && canAct && (isSetup || isGuess) && !alreadySubmitted
  );

  const pushChar = (ch: string) => {
    if (!canEdit) return;
    soundEngine.play('click');
    setInputState((prev) => {
      const base = prev.key === inputKey ? prev.chars : [];
      if (base.length >= SLOT_LEN) return { key: inputKey, chars: base };
      return { key: inputKey, chars: [...base, toEngineChar(ch)] };
    });
  };

  const popChar = () => {
    if (!canEdit) return;
    soundEngine.play('click');
    setInputState((prev) => {
      const base = prev.key === inputKey ? prev.chars : [];
      return { key: inputKey, chars: base.slice(0, -1) };
    });
  };

  const clearChars = () => {
    if (!canEdit) return;
    soundEngine.play('click');
    setInputState({ key: inputKey, chars: [] });
  };

  const setupValidation = validateSecretEquation7(currentExpr);
  const canSubmit = isSetup
    ? canEdit && setupValidation.ok
    : canEdit && currentChars.length === SLOT_LEN;

  const submitExpr = () => {
    if (!canSubmit) return;
    soundEngine.play('lock');
    onAction({ expr: currentExpr });
    setInputState({ key: inputKey, chars: [] });
    setMobileSheetOpen(false);
  };

  // Physical keyboard support for desktop typing
  useEffect(() => {
    if (!canEdit) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Backspace') {
        e.preventDefault();
        soundEngine.play('click');
        setInputState((prev) => {
          const base = prev.key === inputKey ? prev.chars : [];
          return { key: inputKey, chars: base.slice(0, -1) };
        });
        return;
      }
      if (e.key === 'Escape') {
        setMobileSheetOpen(false);
        return;
      }
      if (e.key === 'Enter') {
        if (
          (isSetup && validateSecretEquation7(currentExpr).ok) ||
          (isGuess && currentChars.length === SLOT_LEN)
        ) {
          e.preventDefault();
          soundEngine.play('lock');
          onAction({ expr: currentExpr });
          setInputState({ key: inputKey, chars: [] });
          setMobileSheetOpen(false);
        }
        return;
      }
      if (/^[0-9+\-*/^=]$/.test(e.key)) {
        e.preventDefault();
        soundEngine.play('click');
        setInputState((prev) => {
          const base = prev.key === inputKey ? prev.chars : [];
          if (base.length >= SLOT_LEN) return { key: inputKey, chars: base };
          return { key: inputKey, chars: [...base, e.key] };
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canEdit, inputKey, isSetup, isGuess, currentExpr, currentChars.length, onAction]);

  if (!pub) return null;

  const remainSec = Math.max(0, Math.ceil((pub.phaseEndsAt - nowMs) / 1000));
  const roundStr = String(pub.turn).padStart(2, '0');

  const selfPlayer = room.players.find((p) => p.id === selfId) ?? room.players[0];
  const oppId =
    pub.playerIds.find((id) => id !== selfId) ??
    pub.playerIds[1] ??
    pub.playerIds[0];
  const oppPlayer = room.players.find((p) => p.id === oppId);

  const isPlayerReady = (pid: string) =>
    isSetup ? pub.setupReadyIds.includes(pid) : pub.guessReadyIds.includes(pid);

  const myHistory: TrafficGuessRow[] =
    (priv.myHistory && priv.myHistory.length > 0
      ? priv.myHistory
      : selfId
      ? pub.publicLampProgress[selfId] ?? []
      : []);
  const oppHistory: TrafficGuessRow[] = oppId ? pub.publicLampProgress[oppId] ?? [] : [];
  const latestOppRow = oppHistory.length > 0 ? oppHistory[oppHistory.length - 1] : null;

  /** Shared 3D Mechanical Calculator Keypad + 7 Input Slots + Actions */
  const renderCalculatorBlock = (compact?: boolean) => (
    <div className="etl-input-section" data-compact={compact ? 'true' : undefined}>
      <div className="etl-input-meta">
        <span className="etl-input-label">
          {isSetup ? '設定我的 7 格正解算式' : '目前的答案'}
        </span>
        <div className="etl-input-meta-right">
          {isSetup && canEdit && (
            <button
              type="button"
              className="etl-random-btn"
              onClick={() => {
                soundEngine.play('click');
                const list = priv.presets ?? ['12+6=18', '3*6-9=9', '2^3+1=9'];
                const pick = list[Math.floor(Math.random() * list.length)];
                setInputState({ key: inputKey, chars: pick.split('') });
              }}
            >
              <Dices size={13} aria-hidden="true" />
              <span>隨機範例</span>
            </button>
          )}
          <span className="etl-char-count font-mono tabular">
            {currentChars.length}/{SLOT_LEN}
          </span>
        </div>
      </div>

      {/* 7 Recessed Input Slots with Glowing Violet Cursor */}
      <div className="etl-slots-frame" role="group" aria-label="輸入算式">
        {Array.from({ length: SLOT_LEN }).map((_, idx) => {
          const ch = currentChars[idx];
          const isCursor = canEdit && idx === currentChars.length;
          return (
            <div
              key={idx}
              className="etl-slot font-display"
              data-active={isCursor ? 'true' : undefined}
              data-filled={ch ? 'true' : undefined}
              aria-label={`第 ${idx + 1} 格 ${ch ? toDisplayChar(ch) : '空'}`}
            >
              {ch ? (
                toDisplayChar(ch)
              ) : isCursor ? (
                <span className="etl-cursor" aria-hidden="true" />
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Live Setup Equation Validator Hint */}
      {isSetup && !alreadySubmitted && (
        <div
          className="etl-valid-hint"
          data-ok={setupValidation.ok ? 'true' : undefined}
        >
          {setupValidation.reason}
        </div>
      )}

      {/* Iconic 5-Column 3D Mechanical Calculator Keypad */}
      <div className="etl-keypad">
        {/* Left 3 cols: Ivory Digit Keys */}
        <div className="etl-numpad">
          {['7', '8', '9', '4', '5', '6', '1', '2', '3'].map((d) => (
            <button
              key={d}
              type="button"
              disabled={!canEdit}
              className="etl-key etl-key-num font-display"
              onClick={() => pushChar(d)}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            disabled={!canEdit}
            className="etl-key etl-key-num etl-key-zero font-display"
            onClick={() => pushChar('0')}
          >
            0
          </button>
        </div>

        {/* Right 2 cols: Metallic Slate Operator Keys (with 2-row tall =) */}
        <div className="etl-oppad">
          <button
            type="button"
            disabled={!canEdit}
            className="etl-key etl-key-op font-display"
            aria-label="除號"
            onClick={() => pushChar('/')}
          >
            ÷
          </button>
          <button
            type="button"
            disabled={!canEdit || currentChars.length === 0}
            className="etl-key etl-key-op"
            aria-label="刪除一格"
            onClick={popChar}
          >
            <Delete size={18} aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={!canEdit}
            className="etl-key etl-key-op font-display"
            aria-label="乘號"
            onClick={() => pushChar('*')}
          >
            ×
          </button>
          <button
            type="button"
            disabled={!canEdit}
            className="etl-key etl-key-op font-display"
            aria-label="次方"
            onClick={() => pushChar('^')}
          >
            ^
          </button>

          <button
            type="button"
            disabled={!canEdit}
            className="etl-key etl-key-op font-display"
            aria-label="減號"
            onClick={() => pushChar('-')}
          >
            −
          </button>
          <button
            type="button"
            disabled={!canEdit}
            className="etl-key etl-key-op etl-key-eq font-display"
            aria-label="等號"
            onClick={() => pushChar('=')}
          >
            =
          </button>

          <button
            type="button"
            disabled={!canEdit}
            className="etl-key etl-key-op font-display"
            aria-label="加號"
            onClick={() => pushChar('+')}
          >
            +
          </button>
        </div>
      </div>

      {/* Bottom Action Row: 清除 + 提交答案 */}
      <div className="etl-act-row">
        <button
          type="button"
          className="etl-clear-btn"
          disabled={!canEdit || currentChars.length === 0}
          onClick={clearChars}
        >
          清除
        </button>
        <button
          type="button"
          className="etl-submit-btn"
          disabled={!canSubmit}
          onClick={submitExpr}
        >
          {isSetup ? '鎖定正解算式' : '提交答案'}
        </button>
      </div>
    </div>
  );

  const renderLegend = () => (
    <div className="etl-legend">
      <span className="etl-leg-item">
        <span className="etl-leg-swatch" data-lamp="R" data-cb={colorblind ? 'true' : undefined} />
        <span>不包含</span>
      </span>
      <span className="etl-leg-item">
        <span className="etl-leg-swatch" data-lamp="Y" data-cb={colorblind ? 'true' : undefined} />
        <span>位置不符</span>
      </span>
      <span className="etl-leg-item">
        <span className="etl-leg-swatch" data-lamp="G" data-cb={colorblind ? 'true' : undefined} />
        <span>位置正確</span>
      </span>
      <button
        type="button"
        className="etl-cb-btn"
        aria-pressed={colorblind}
        aria-label="紅綠色弱模式"
        title={colorblind ? '關閉紅綠色弱模式' : '開啟紅綠色弱模式（灰／橘／藍）'}
        onClick={() => {
          soundEngine.play('click');
          setColorblind((v) => !v);
        }}
      >
        {colorblind ? <EyeOff size={15} /> : <Eye size={15} />}
      </button>
    </div>
  );

  // ==================== 1. TV PROJECTOR BROADCAST VIEW (/tv/:code 1440x900) ====================
  if (isTv) {
    const p1Id = pub.playerIds[0];
    const p2Id = pub.playerIds[1];
    const p1 = room.players.find((p) => p.id === p1Id);
    const p2 = room.players.find((p) => p.id === p2Id);

    return (
      <div className="etl-stage etl-tv-stage" data-tv="true">
        {/* Broadcast Top 3-Part Player & Timer Strip */}
        <div className="etl-header-strip">
          <div className="etl-pcard" data-ready={p1Id && isPlayerReady(p1Id) ? 'true' : undefined}>
            <div className="etl-pcard-top">
              <span className="etl-pdot" style={{ background: PLAYER_DOTS[0] }} />
              <span className="etl-pname">{p1?.name ?? '玩家 1'}</span>
            </div>
            <div className="etl-pstatus" data-ready={p1Id && isPlayerReady(p1Id) ? 'true' : undefined}>
              {isReveal
                ? pub.solvedTurn?.[p1Id]
                  ? `第 ${pub.solvedTurn[p1Id]} 回合破解`
                  : '結算中'
                : p1Id && isPlayerReady(p1Id)
                ? '✓ 答案已提交'
                : '作答中'}
            </div>
          </div>

          <div className="etl-timer-center">
            <span className="etl-round-tag font-mono">
              {isSetup ? 'SETUP' : isReveal ? 'RESULT' : `ROUND ${roundStr}`}
            </span>
            <span className="etl-clock font-display tabular">
              {isReveal ? '公開' : formatClock(remainSec)}
            </span>
            <span className="etl-clock-sub">
              {isSetup ? '秘密出題階段' : isReveal ? '正解算式公開' : '剩餘時間'}
            </span>
          </div>

          <div className="etl-pcard" data-ready={p2Id && isPlayerReady(p2Id) ? 'true' : undefined}>
            <div className="etl-pcard-top">
              <span className="etl-pdot" style={{ background: PLAYER_DOTS[1] }} />
              <span className="etl-pname">{p2?.name ?? '玩家 2'}</span>
            </div>
            <div className="etl-pstatus" data-ready={p2Id && isPlayerReady(p2Id) ? 'true' : undefined}>
              {isReveal
                ? pub.solvedTurn?.[p2Id]
                  ? `第 ${pub.solvedTurn[p2Id]} 回合破解`
                  : '結算中'
                : p2Id && isPlayerReady(p2Id)
                ? '✓ 答案已提交'
                : '作答中'}
            </div>
          </div>
        </div>

        {/* Twin Giant Public Inference Boards Side-by-Side */}
        <div className="etl-tv-boards">
          {[
            { pid: p1Id, pl: p1, dot: PLAYER_DOTS[0] },
            { pid: p2Id, pl: p2, dot: PLAYER_DOTS[1] },
          ]
            .filter((x) => Boolean(x.pid))
            .map(({ pid, pl, dot }) => {
              const rows = pub.publicLampProgress[pid] ?? [];
              const secret = isReveal && pub.secrets ? pub.secrets[pid] : null;
              const solved = Boolean(pub.solvedTurn?.[pid]);

              return (
                <section
                  key={pid}
                  className="etl-tv-col"
                  data-winner={solved ? 'true' : undefined}
                >
                  <div className="etl-tv-col-head">
                    <span className="etl-pcard-top">
                      <span className="etl-pdot" style={{ background: dot }} />
                      <span>{pl?.name ?? '玩家'} 的推理紀錄</span>
                    </span>
                    <span className="etl-count-sub">已公開 {rows.length} 次</span>
                  </div>

                  {secret && (
                    <div className="etl-tv-reveal-secret">
                      <span className="etl-secret-label">正解算式</span>
                      <SecretBrassStrip expr={secret} size="md" />
                    </div>
                  )}

                  <div className="etl-tv-rows">
                    {rows.length === 0 ? (
                      <div className="etl-empty-hint">
                        {isSetup
                          ? '正在手機終端秘密設定 7 格正解算式…'
                          : '等待雙方完成本回合推理提交…'}
                      </div>
                    ) : (
                      rows.map((row, rIdx) => {
                        const chars = (row.expr ?? '???????').split('');
                        return (
                          <div key={rIdx} className="etl-history-row etl-tv-row">
                            <span className="etl-row-no font-mono tabular">
                              {String(rIdx + 1).padStart(2, '0')}
                            </span>
                            <div className="etl-row-tiles">
                              {row.lamps.map((lamp, cIdx) => (
                                <SignalTile
                                  key={cIdx}
                                  char={chars[cIdx] ?? '?'}
                                  lamp={lamp}
                                  size="tv"
                                  colorblind={colorblind}
                                />
                              ))}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
        </div>

        {renderLegend()}
      </div>
    );
  }

  // ==================== 2. HANDHELD CONTROLLER VIEW (TV_AND_MOBILE Player Phone 390x844) ====================
  if (controllerOnly) {
    const latestMyRow = myHistory.length > 0 ? myHistory[myHistory.length - 1] : null;
    const shownRows = ctrlHistoryExpanded ? myHistory : latestMyRow ? [latestMyRow] : [];

    return (
      <div className="etl-controller">
        {/* Compact Status & Timer Header */}
        <div className="etl-ctrl-head">
          <div className="etl-ctrl-phase">
            <span className="etl-round-tag font-mono">
              {isSetup ? 'SETUP' : isReveal ? 'RESULT' : `ROUND ${roundStr}`}
            </span>
            <span className="etl-ctrl-opp-state">
              {oppPlayer?.name ?? '對手'}：
              {oppId && isPlayerReady(oppId) ? '✓ 已提交' : '思考中'}
            </span>
          </div>
          <span className="etl-clock font-display tabular">
            {isReveal ? '公開' : formatClock(remainSec)}
          </span>
        </div>

        {/* Anti-Peek Private MY EQUATION Card */}
        {priv.mySecret && (
          <div className="etl-ctrl-secret-bar">
            <button
              type="button"
              className="etl-ctrl-secret-toggle"
              onClick={() => {
                soundEngine.play('click');
                setSecretRevealedOnCtrl((v) => !v);
              }}
            >
              <Lock size={13} color="#d6b46a" aria-hidden="true" />
              <span>MY EQUATION</span>
              <span className="etl-ctrl-peek-pill">
                {secretRevealedOnCtrl ? '點擊遮蔽' : '防窺點擊查看'}
              </span>
            </button>
            <SecretBrassStrip
              expr={priv.mySecret}
              masked={!secretRevealedOnCtrl && !isReveal}
              size="sm"
            />
          </div>
        )}

        {/* Latest Feedback Row (expandable) */}
        {myHistory.length > 0 && (
          <div className="etl-ctrl-latest-card">
            <button
              type="button"
              className="etl-ctrl-latest-head"
              onClick={() => setCtrlHistoryExpanded((v) => !v)}
            >
              <span>我的推理紀錄（已提交 {myHistory.length} 次）</span>
              <span style={{ color: '#c4b5fd' }}>
                {ctrlHistoryExpanded ? '收合' : '展開全部'}
              </span>
            </button>
            <div className="etl-ctrl-latest-rows">
              {shownRows.map((row, i) => {
                const roundIdx = ctrlHistoryExpanded ? i + 1 : myHistory.length;
                const chars = (row.expr ?? '???????').split('');
                return (
                  <div key={roundIdx} className="etl-history-row">
                    <span className="etl-row-no font-mono tabular">
                      {String(roundIdx).padStart(2, '0')}
                    </span>
                    <div className="etl-row-tiles">
                      {row.lamps.map((lamp, cIdx) => (
                        <SignalTile
                          key={cIdx}
                          char={chars[cIdx] ?? '?'}
                          lamp={lamp}
                          size="md"
                          colorblind={colorblind}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Submitted Waiting Banner OR Always-Open Calculator Keypad */}
        {isReveal && pub.secrets ? (
          <div className="etl-reveal-box">
            {pub.playerIds.map((pid) => {
              const pl = room.players.find((p) => p.id === pid);
              return (
                <div key={pid} className="etl-reveal-item">
                  <span>{pl?.name ?? '玩家'} 的正解算式</span>
                  <SecretBrassStrip expr={pub.secrets?.[pid] ?? ''} size="sm" />
                </div>
              );
            })}
          </div>
        ) : alreadySubmitted ? (
          <div className="etl-submitted-banner">
            <Check size={18} color="#34d399" aria-hidden="true" />
            <span>
              {isSetup
                ? '正解算式已鎖定，等待對手完成設定。'
                : `本回合已提交 ${Array.from(priv.myPendingGuess ?? '').map(toDisplayChar).join('')}，請觀看大螢幕揭曉提示。`}
            </span>
          </div>
        ) : (
          renderCalculatorBlock(true)
        )}
      </div>
    );
  }

  // ==================== 3. FULL 1:1 ALL_MOBILE VIEW (Desktop 1440x900 + Mobile 390x844) ====================
  return (
    <div className="etl-stage">
      {/* Top 3-Part Player & Timer Strip (matching final_step_22.png & final_step_48.png) */}
      <div className="etl-header-strip">
        <div
          className="etl-pcard"
          data-self="true"
          data-ready={selfId && isPlayerReady(selfId) ? 'true' : undefined}
        >
          <div className="etl-pcard-top">
            <span className="etl-pdot" style={{ background: PLAYER_DOTS[0] }} />
            <span className="etl-pname">{selfPlayer?.name ?? '我'}</span>
            <span className="etl-self-tag">我</span>
          </div>
          <div
            className="etl-pstatus"
            data-ready={selfId && isPlayerReady(selfId) ? 'true' : undefined}
          >
            {selfId && isPlayerReady(selfId) ? '✓ 答案已提交' : '作答中'}
          </div>
        </div>

        <div className="etl-timer-center">
          <span className="etl-round-tag font-mono">
            {isSetup ? 'SETUP' : isReveal ? 'RESULT' : `ROUND ${roundStr}`}
          </span>
          <span className="etl-clock font-display tabular">
            {isReveal ? '公開' : formatClock(remainSec)}
          </span>
          <span className="etl-clock-sub">
            {isSetup ? '設定正解' : isReveal ? '勝負揭曉' : '剩餘時間'}
          </span>
        </div>

        <div className="etl-pcard" data-ready={oppId && isPlayerReady(oppId) ? 'true' : undefined}>
          <div className="etl-pcard-top">
            <span className="etl-pdot" style={{ background: PLAYER_DOTS[1] }} />
            <span className="etl-pname">{oppPlayer?.name ?? '對手'}</span>
          </div>
          <div
            className="etl-pstatus"
            data-ready={oppId && isPlayerReady(oppId) ? 'true' : undefined}
          >
            {oppId && isPlayerReady(oppId) ? '✓ 答案已提交' : '作答中'}
          </div>
        </div>
      </div>

      {/* Mobile-Only Collapsed Opponent Summary Bar (tapping opens bottom drawer, matching final_step_48.png) */}
      {!isSetup && (
        <button
          type="button"
          className="etl-mobile-opp-bar"
          onClick={() => {
            soundEngine.play('click');
            setOppDrawerOpen(true);
          }}
        >
          <div className="etl-mobile-opp-label">
            <strong>對手的推理</strong>
            <span>
              {oppHistory.length > 0
                ? `第${String(oppHistory.length).padStart(2, '0')}回合`
                : '尚無紀錄'}
            </span>
          </div>
          <div className="etl-mobile-opp-tiles">
            {latestOppRow ? (
              latestOppRow.lamps.map((lamp, idx) => (
                <SignalTile
                  key={idx}
                  char={(latestOppRow.expr ?? '???????')[idx] ?? '?'}
                  lamp={lamp}
                  size="xs"
                  colorblind={colorblind}
                />
              ))
            ) : (
              <span className="etl-mobile-opp-empty">等待首回合公開</span>
            )}
          </div>
          <ChevronRight size={16} color="#8a8899" aria-hidden="true" />
        </button>
      )}

      {/* Main 2-Column Stage on Desktop (676px Left | 300px Right), Single Column on Mobile */}
      <div className="etl-main-grid">
        {/* LEFT COLUMN */}
        <div className="etl-left-col">
          {/* MY EQUATION Brass Plaque (visible once secret is locked) */}
          {priv.mySecret && (
            <div className="etl-secret-box">
              <div className="etl-secret-head">
                <span className="etl-secret-title">
                  <Lock size={13} color="#d6b46a" aria-hidden="true" />
                  <span>MY EQUATION</span>
                  <span className="etl-secret-sub">· 我的正解算式</span>
                </span>
                <Lock size={14} color="#d6b46a" className="etl-secret-lock-right" aria-hidden="true" />
              </div>
              <SecretBrassStrip expr={priv.mySecret} size="md" />
            </div>
          )}

          {/* REVEAL Both Secrets Banner */}
          {isReveal && pub.secrets && (
            <div className="etl-reveal-box">
              {pub.playerIds.map((pid) => {
                const pl = room.players.find((p) => p.id === pid);
                return (
                  <div key={pid} className="etl-reveal-item">
                    <span>
                      {pl?.name ?? '玩家'} 的正解算式
                      {pub.solvedTurn?.[pid] ? `（第 ${pub.solvedTurn[pid]} 回合破解）` : ''}
                    </span>
                    <SecretBrassStrip expr={pub.secrets?.[pid] ?? ''} size="sm" />
                  </div>
                );
              })}
            </div>
          )}

          {/* Inference History (推理紀錄) */}
          {!isSetup && (
            <div className="etl-history-section">
              <div className="etl-sec-head">
                <span>推理紀錄</span>
                <span className="etl-count-sub">已提交 {myHistory.length} 次</span>
              </div>

              <div className="etl-history-scroll">
                {myHistory.length === 0 ? (
                  <div className="etl-empty-hint">
                    輸入 7 格預測算式以取得紅、黃、綠提示（預測算式不必實際成立）。
                  </div>
                ) : (
                  myHistory.map((row, rIdx) => {
                    const chars = (row.expr ?? '???????').split('');
                    return (
                      <div key={rIdx} className="etl-history-row">
                        <span className="etl-row-no font-mono tabular">
                          {String(rIdx + 1).padStart(2, '0')}
                        </span>
                        <div className="etl-row-tiles">
                          {row.lamps.map((lamp, cIdx) => (
                            <SignalTile
                              key={cIdx}
                              char={chars[cIdx] ?? '?'}
                              lamp={lamp}
                              size="md"
                              colorblind={colorblind}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {renderLegend()}
            </div>
          )}

          {/* Desktop Inline Input & Mechanical Calculator Keypad (also inline on Mobile during SETUP) */}
          {!isReveal && (
            alreadySubmitted ? (
              <div className="etl-submitted-banner">
                <Check size={18} color="#34d399" aria-hidden="true" />
                <span>
                  {isSetup
                    ? '已鎖定秘密正解算式，等待對手完成設定…'
                    : `本回合已提交 ${Array.from(priv.myPendingGuess ?? '').map(toDisplayChar).join('')}，等待對手送出…`}
                </span>
              </div>
            ) : (
              <>
                <div
                  className="etl-desktop-keypad-wrap"
                  data-force-inline={isSetup ? 'true' : undefined}
                >
                  {renderCalculatorBlock(false)}
                </div>

                {/* Mobile-Only Bottom Trigger Button during GUESS (opens fixed keypad drawer) */}
                {isGuess && (
                  <button
                    type="button"
                    className="etl-mobile-trigger-btn"
                    onClick={() => {
                      soundEngine.play('click');
                      setMobileSheetOpen(true);
                    }}
                  >
                    <span>填寫答案</span>
                    <span className="font-mono tabular">
                      {currentChars.length}/{SLOT_LEN}
                    </span>
                  </button>
                )}
              </>
            )
          )}
        </div>

        {/* RIGHT COLUMN (Desktop 300px): Opponent Inference History (對手的推理) */}
        {!isSetup && (
          <aside className="etl-right-col">
            <div className="etl-opp-card">
              <div className="etl-opp-head">
                <strong>對手的推理</strong>
                <span>推理我的正解算式</span>
              </div>
              <div className="etl-opp-scroll">
                {oppHistory.length === 0 ? (
                  <div className="etl-empty-hint" style={{ padding: '14px 4px' }}>
                    尚未公開對手推理
                  </div>
                ) : (
                  oppHistory.map((row, rIdx) => {
                    const chars = (row.expr ?? '???????').split('');
                    return (
                      <div key={rIdx} className="etl-opp-row">
                        <span className="etl-row-no font-mono tabular">
                          {String(rIdx + 1).padStart(2, '0')}
                        </span>
                        <div className="etl-opp-tiles">
                          {row.lamps.map((lamp, cIdx) => (
                            <SignalTile
                              key={cIdx}
                              char={chars[cIdx] ?? '?'}
                              lamp={lamp}
                              size="xs"
                              colorblind={colorblind}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Mobile Fixed Bottom-Sheet Keypad Drawer (matching final_step_48.png) */}
      {mobileSheetOpen && isGuess && !alreadySubmitted && (
        <div
          className="etl-sheet-backdrop"
          data-keypad="true"
          onClick={() => setMobileSheetOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="輸入算式"
        >
          <div className="etl-sheet-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="etl-sheet-handle"
              aria-label="收合輸入鍵盤"
              onClick={() => setMobileSheetOpen(false)}
            >
              <span />
            </button>
            {renderCalculatorBlock(true)}
          </div>
        </div>
      )}

      {/* Mobile Opponent History Drawer */}
      {oppDrawerOpen && (
        <div
          className="etl-sheet-backdrop"
          onClick={() => setOppDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="對手的推理"
        >
          <div className="etl-sheet-card" onClick={(e) => e.stopPropagation()}>
            <div className="etl-drawer-head">
              <div>
                <strong>對手的推理</strong>
                <span className="etl-count-sub" style={{ marginLeft: 8 }}>
                  已公開 {oppHistory.length} 次
                </span>
              </div>
              <button
                type="button"
                className="etl-drawer-close"
                aria-label="關閉"
                onClick={() => setOppDrawerOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="etl-opp-scroll" style={{ maxHeight: '46vh' }}>
              {oppHistory.length === 0 ? (
                <div className="etl-empty-hint">尚無已公開紀錄</div>
              ) : (
                oppHistory.map((row, rIdx) => {
                  const chars = (row.expr ?? '???????').split('');
                  return (
                    <div key={rIdx} className="etl-opp-row">
                      <span className="etl-row-no font-mono tabular">
                        {String(rIdx + 1).padStart(2, '0')}
                      </span>
                      <div className="etl-opp-tiles">
                        {row.lamps.map((lamp, cIdx) => (
                          <SignalTile
                            key={cIdx}
                            char={chars[cIdx] ?? '?'}
                            lamp={lamp}
                            size="xs"
                            colorblind={colorblind}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
