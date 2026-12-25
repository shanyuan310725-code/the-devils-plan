import React, { useEffect, useState } from 'react';
import { CheckIcon } from '@master/icons-react/20/soft';
import type { ProjectedRoomView } from '../../../shared/types.ts';
import { soundEngine } from '../../audio/soundEngine.ts';
import { useColorblind } from '../../utils/colorVision.ts';
import type { GameViewProps } from './BrainMassGames.tsx';

type SecretCardColor = 'ivory' | 'cyan' | 'purple' | 'yellow' | 'lime';
type SecretCardShape = 'square' | 'circle' | 'triangle' | 'diamond' | 'star';

interface SecretCodeCard {
  letter: string;
  num: number;
  color: SecretCardColor;
  shape: SecretCardShape;
}

interface SecretCodeWrongNote {
  code: string[];
  failedConditions: number[];
}

interface SecretCodePublicView {
  round: number;
  maxRounds: number;
  subPhase: 'PLAY' | 'REVEAL';
  phaseEndsAt: number;
  cards: SecretCodeCard[];
  conditions: string[];
  buzzerPlayerId: string | null;
  buzzerEndsAt: number | null;
  solvedIds: string[];
  wrongIds: string[];
  scores: Record<string, number>;
  revealedCode: string[] | null;
}

interface SecretCodePrivateView {
  solved?: boolean;
  wrong?: boolean;
  wrongNote?: SecretCodeWrongNote | null;
}

type CardMemo = 'candidate' | 'excluded';

const CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥'];
const PLAYER_DOT_COLORS = ['#ef4444', '#f97316', '#eab308', '#10b981', '#38bdf8', '#a855f7'];

const SECRET_COLOR_ZH: Record<SecretCardColor, string> = {
  ivory: '象牙白',
  cyan: '青色',
  purple: '紫色',
  yellow: '黃色',
  lime: '萊姆綠',
};

const SECRET_COLOR_SHORT: Record<SecretCardColor, string> = {
  ivory: '白',
  cyan: '青',
  purple: '紫',
  yellow: '黃',
  lime: '綠',
};

const SECRET_CB_LEGEND: ReadonlyArray<{
  color: SecretCardColor;
  label: string;
  swatch: string;
}> = [
  { color: 'ivory', label: '象牙白', swatch: '#f8fafc' },
  { color: 'cyan', label: '青色', swatch: '#38bdf8' },
  { color: 'purple', label: '紫色', swatch: '#c084fc' },
  { color: 'yellow', label: '黃→橘', swatch: '#fb923c' },
  { color: 'lime', label: '萊姆→青綠', swatch: '#2dd4bf' },
];

const SECRET_SHAPE_ZH: Record<SecretCardShape, string> = {
  square: '方形',
  circle: '圓形',
  triangle: '三角形',
  diamond: '菱形',
  star: '星形',
};

function formatClock(totalSec: number): string {
  const s = Math.max(0, totalSec);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function renderConditionWithBold(text: string): React.ReactNode {
  // Bold key numbers, color names, and shape names just like devilsplan.jaehan.blog
  const regex = /(\d+|象牙白|青色|天藍色|紫色|黃色|萊姆綠|黃綠色|方形|正方形|圓形|三角形|菱形|星形|奇數牌|偶數牌)/g;
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <b key={idx} style={{ color: '#f5f3fa', fontWeight: 700 }}>
        {part}
      </b>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

const SecretCardShapeSvg: React.FC<{ shape: SecretCardShape }> = ({ shape }) => {
  let d = '';
  switch (shape) {
    case 'square':
      d = 'M3 3h18v18H3z';
      break;
    case 'circle':
      d = 'M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19z';
      break;
    case 'triangle':
      d = 'M12 2.5 22 21H2z';
      break;
    case 'diamond':
      d = 'M12 1.5 22.5 12 12 22.5 1.5 12z';
      break;
    case 'star':
      d = 'M12 1.8l3 6.5 7.1.8-5.3 4.8 1.5 7-6.3-3.6-6.3 3.6 1.5-7L1.9 9.1l7.1-.8z';
      break;
  }
  return (
    <svg className="sc-card-shape" viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} fill="currentColor" />
    </svg>
  );
};

const SecretCodeInner: React.FC<{
  pub: SecretCodePublicView;
  priv: SecretCodePrivateView;
  room: ProjectedRoomView;
  isTv: boolean;
  canAct: boolean;
  controllerOnly?: boolean;
  onAction: (action: Record<string, unknown>) => void;
}> = ({ pub, priv, room, isTv, canAct, controllerOnly, onAction }) => {
  const [colorblind] = useColorblind();
  const [selectedLetters, setSelectedLetters] = useState<string[]>([]);
  const [memos, setMemos] = useState<Record<string, CardMemo>>({});
  const [checkedConds, setCheckedConds] = useState<Record<number, boolean>>({});
  const [mobileCondsOpen, setMobileCondsOpen] = useState(false);
  const [nowTs, setNowTs] = useState(() => Date.now());

  useEffect(() => {
    if (pub.subPhase !== 'PLAY') return;
    const id = window.setInterval(() => setNowTs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [pub.subPhase]);

  const roundSec = Math.max(0, Math.ceil((pub.phaseEndsAt - nowTs) / 1000));
  const buzzerSec = pub.buzzerEndsAt
    ? Math.max(0, Math.ceil((pub.buzzerEndsAt - nowTs) / 1000))
    : 0;

  const isReveal = pub.subPhase === 'REVEAL';
  const revealSet = new Set(pub.revealedCode ?? []);
  const failedSet = new Set(priv.wrongNote?.failedConditions ?? []);

  const iHoldBuzzer = Boolean(room.selfId && pub.buzzerPlayerId === room.selfId);
  const someoneElseBuzzer = Boolean(pub.buzzerPlayerId && pub.buzzerPlayerId !== room.selfId);
  const canInteractCards = !isTv && pub.subPhase === 'PLAY';
  const canBuzz =
    canAct &&
    !isTv &&
    pub.subPhase === 'PLAY' &&
    !priv.solved &&
    !priv.wrong &&
    pub.buzzerPlayerId === null;

  const toggleMemo = (letter: string, directExclude = false) => {
    setMemos((prev) => {
      const next = { ...prev };
      const cur = next[letter];
      if (directExclude) {
        if (cur === 'excluded') delete next[letter];
        else next[letter] = 'excluded';
      } else if (!cur) {
        next[letter] = 'candidate';
      } else if (cur === 'candidate') {
        next[letter] = 'excluded';
      } else {
        delete next[letter];
      }
      return next;
    });
  };

  const toggleAnswerLetter = (letter: string) => {
    setSelectedLetters((prev) => {
      if (prev.includes(letter)) {
        return prev.filter((l) => l !== letter);
      }
      if (prev.length >= 4) return prev;
      return [...prev, letter].sort((a, b) => a.localeCompare(b));
    });
  };

  // Keyboard typing support during active 10-second buzzer input (matching "點選卡牌或輸入字母")
  useEffect(() => {
    if (!iHoldBuzzer || pub.subPhase !== 'PLAY') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Backspace') {
        e.preventDefault();
        soundEngine.play('click');
        setSelectedLetters((prev) => prev.slice(0, -1));
        return;
      }
      if (e.key === 'Enter' && selectedLetters.length === 4) {
        e.preventDefault();
        soundEngine.play('lock');
        onAction({ type: 'SUBMIT_CODE', code: selectedLetters });
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        const upper = e.key.toUpperCase();
        soundEngine.play('click');
        setSelectedLetters((prev) => {
          if (prev.includes(upper)) return prev.filter((l) => l !== upper);
          if (prev.length >= 4) return prev;
          return [...prev, upper].sort((a, b) => a.localeCompare(b));
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [iHoldBuzzer, pub.subPhase, selectedLetters, onAction]);

  const handleCardClick = (letter: string) => {
    if (!canInteractCards) return;
    soundEngine.play('click');
    if (iHoldBuzzer) {
      toggleAnswerLetter(letter);
    } else {
      toggleMemo(letter, false);
    }
  };

  const handleCardContextMenu = (e: React.MouseEvent, letter: string) => {
    if (!canInteractCards || iHoldBuzzer) return;
    e.preventDefault();
    soundEngine.play('click');
    toggleMemo(letter, true);
  };

  const handleBuzz = () => {
    if (!canBuzz) return;
    soundEngine.play('urgent');
    // Pre-populate if user marked exactly 4 candidates so answering is effortless, else start empty
    const candidates = Object.entries(memos)
      .filter(([, state]) => state === 'candidate')
      .map(([ltr]) => ltr)
      .sort((a, b) => a.localeCompare(b));
    setSelectedLetters(candidates.length <= 4 ? candidates : []);
    onAction({ type: 'BUZZ' });
  };

  const handleSubmit = () => {
    if (!iHoldBuzzer || selectedLetters.length !== 4) return;
    soundEngine.play('lock');
    onAction({ type: 'SUBMIT_CODE', code: selectedLetters });
  };

  const buzzerHolderName =
    room.players.find((p) => p.id === pub.buzzerPlayerId)?.name ?? '玩家';

  // ==================== DEDICATED HANDHELD CONTROLLER (TV_AND_MOBILE Player Phone) ====================
  if (controllerOnly && !isTv) {
    return (
      <div className="sc-controller">
        <div className="sc-topbar">
          <div className="sc-round-label font-mono tabular">
            ROUND {pub.round} / {pub.maxRounds}
          </div>
          <div className="sc-timer font-display tabular" role="timer">
            {isReveal ? 'REVEAL' : formatClock(roundSec)}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            {Object.keys(memos).length > 0 && canInteractCards && !iHoldBuzzer && (
              <button
                type="button"
                className="btn-dp-stone"
                style={{ minHeight: 28, padding: '3px 10px', fontSize: '0.72rem' }}
                onClick={() => {
                  soundEngine.play('click');
                  setMemos({});
                }}
              >
                清除筆記
              </button>
            )}
          </div>
        </div>

        {/* Action Slot First on Phone Controller: Giant Buzzer OR 10s 4-Slot Input */}
        {pub.subPhase === 'PLAY' && (
          <div className="sc-action-area">
            {iHoldBuzzer ? (
              <div className="sc-input-panel">
                <div className="sc-input-header">
                  <span style={{ fontSize: '0.92rem', fontWeight: 700, color: '#f5f3fa' }}>
                    輸入四字母代碼
                  </span>
                  <span
                    className="font-display tabular"
                    style={{
                      fontSize: '1.2rem',
                      fontWeight: 800,
                      color: buzzerSec <= 3 ? '#ef4444' : '#f5f3fa',
                    }}
                  >
                    00:{buzzerSec.toString().padStart(2, '0')}
                  </span>
                </div>

                <div className="sc-slots-row">
                  {[0, 1, 2, 3].map((slotIdx) => {
                    const ltr = selectedLetters[slotIdx] ?? null;
                    const isActiveSlot = slotIdx === selectedLetters.length;
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        className="sc-slot-btn font-display"
                        data-active={isActiveSlot ? 'true' : undefined}
                        data-filled={ltr ? 'true' : undefined}
                        aria-label={
                          ltr ? `移除第 ${slotIdx + 1} 個字母 ${ltr}` : `第 ${slotIdx + 1} 個字母`
                        }
                        onClick={() => {
                          if (!ltr) return;
                          soundEngine.play('click');
                          setSelectedLetters((prev) => prev.filter((x) => x !== ltr));
                        }}
                      >
                        {ltr ?? ''}
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-dp-stone"
                    disabled={selectedLetters.length === 0}
                    onClick={() => {
                      soundEngine.play('click');
                      setSelectedLetters([]);
                    }}
                  >
                    清除
                  </button>
                  <button
                    type="button"
                    className="sc-submit-btn"
                    disabled={selectedLetters.length !== 4}
                    onClick={handleSubmit}
                  >
                    送出代碼
                  </button>
                </div>
              </div>
            ) : priv.solved ? (
              <div className="sc-status-banner sc-status-solved">
                已破譯成功，請觀看大螢幕等待其餘玩家。
              </div>
            ) : priv.wrong ? (
              <div className="sc-status-banner sc-status-wrong">
                答錯了，本回合無法再次作答。
              </div>
            ) : someoneElseBuzzer ? (
              <div className="sc-status-banner sc-status-busy">
                {buzzerHolderName} 搶答作答中（00:{buzzerSec.toString().padStart(2, '0')}）
              </div>
            ) : canAct ? (
              <button
                type="button"
                className="sc-buzzer-btn sc-buzzer-xl font-display"
                onClick={handleBuzz}
              >
                按下搶答鈕
              </button>
            ) : (
              <div className="sc-status-banner">觀戰中</div>
            )}
          </div>
        )}

        {isReveal && pub.revealedCode && (
          <div className="sc-reveal-box">
            <div className="sc-reveal-label">第 {pub.round} 回合正解代碼</div>
            <div className="sc-reveal-slots">
              {pub.revealedCode.map((ltr) => (
                <span key={ltr} className="sc-reveal-slot font-display">
                  {ltr}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Private A–Z Tactile Memo & Answer Keypad */}
        <div className="sc-ctrl-pad-card">
          <div className="sc-ctrl-pad-head">
            <span>
              {iHoldBuzzer
                ? '點選四個字母輸入答案'
                : '私密 A–Z 筆記鍵盤（點選標記候選／排除）'}
            </span>
          </div>
          <div className="sc-ctrl-az-grid">
            {pub.cards.map((card) => {
              const memo = memos[card.letter];
              const pickedPos = iHoldBuzzer ? selectedLetters.indexOf(card.letter) : -1;
              const isAnswer = isReveal && revealSet.has(card.letter);
              return (
                <button
                  key={card.letter}
                  type="button"
                  disabled={!canInteractCards}
                  className="sc-ctrl-key font-display"
                  data-memo={!iHoldBuzzer && !isReveal ? memo : undefined}
                  data-picked={pickedPos >= 0 ? 'true' : undefined}
                  data-answer={isAnswer ? 'true' : undefined}
                  onClick={() => handleCardClick(card.letter)}
                  onContextMenu={(e) => handleCardContextMenu(e, card.letter)}
                >
                  <span>{card.letter}</span>
                  {pickedPos >= 0 && <span className="sc-ctrl-key-pos">{pickedPos + 1}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {priv.wrong && priv.wrongNote && (
          <div className="sc-wrong-note">
            已提交：<span className="font-mono">{priv.wrongNote.code.join('')}</span>
            {priv.wrongNote.failedConditions.length > 0 && (
              <>
                {' · '}未符合條件：
                {priv.wrongNote.failedConditions.map((i) => CIRCLED_NUMS[i] ?? i + 1).join(' ')}
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="sc-root" data-tv={isTv ? 'true' : undefined}>
      {/* Top Round + Timer + Participant Status Strip (matching devilsplan.jaehan.blog top bar) */}
      <div className="sc-topbar">
        <div className="sc-round-label font-mono tabular">
          ROUND {pub.round} / {pub.maxRounds}
        </div>
        <div className="sc-timer font-display tabular" role="timer">
          {isReveal ? 'REVEAL' : formatClock(roundSec)}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
          {Object.keys(memos).length > 0 && canInteractCards && !iHoldBuzzer && (
            <button
              type="button"
              className="btn-dp-stone"
              style={{ minHeight: 28, padding: '3px 10px', fontSize: '0.72rem' }}
              onClick={() => {
                soundEngine.play('click');
                setMemos({});
              }}
            >
              清除標記
            </button>
          )}
        </div>
      </div>

      {/* Live Participant Status Pills (only current match/pod players) */}
      <div className="sc-player-row">
        {room.players.map((p, idx) => {
          const isMe = p.id === room.selfId;
          const solvedIdx = pub.solvedIds.indexOf(p.id);
          const isWrong = pub.wrongIds.includes(p.id);
          const isBuzzing = pub.buzzerPlayerId === p.id;
          const score = pub.scores[p.id] ?? 0;

          let statusText = '解題中';
          let statusColor = '#666575';
          if (solvedIdx >= 0) {
            statusText = `第 ${solvedIdx + 1} 名`;
            statusColor = '#10b981';
          } else if (isBuzzing) {
            statusText = '作答中';
            statusColor = '#d6b46a';
          } else if (isWrong) {
            statusText = '答錯';
            statusColor = '#ef4444';
          }

          return (
            <div
              key={p.id}
              className="sc-player-pill"
              data-self={isMe ? 'true' : undefined}
            >
              <span
                className="sc-player-dot"
                style={{ background: PLAYER_DOT_COLORS[idx % PLAYER_DOT_COLORS.length] }}
              />
              <span className="sc-player-name">{p.name}</span>
              <span className="sc-player-status" style={{ color: statusColor }}>
                {statusText}
              </span>
              {score > 0 && (
                <span className="sc-player-score font-mono tabular">{score}分</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Main 2-Column Stage: Left 26 Vintage Paper Cards | Right Bronze Conditions Plaque + Buzzer */}
      <div
        className="sc-stage"
        data-buzzing={iHoldBuzzer || isReveal ? 'true' : 'false'}
      >
        {/* Left: 6-Column 26-Card Board (Y & Z right-aligned in cols 5 & 6) */}
        <div
          className="sc-board-wrap"
          data-has-tab={!iHoldBuzzer && !isReveal ? 'true' : 'false'}
        >
          <div className="sc-board" role="grid" aria-label="秘密代碼 26 張卡牌">
            {pub.cards.map((card) => {
              const memo = memos[card.letter];
              const isAnswer = isReveal && revealSet.has(card.letter);
              const pickedPos = iHoldBuzzer ? selectedLetters.indexOf(card.letter) : -1;
              const isPicked = pickedPos >= 0;
              const colAttr =
                card.letter === 'Y' ? 5 : card.letter === 'Z' ? 6 : undefined;

              return (
                <button
                  key={card.letter}
                  type="button"
                  className="sc-card"
                  data-color={card.color}
                  data-memo={!isReveal && !iHoldBuzzer ? memo : undefined}
                  data-picked={isPicked ? 'true' : undefined}
                  data-answer={isAnswer ? 'true' : undefined}
                  style={colAttr ? { gridColumn: colAttr } : undefined}
                  disabled={!canInteractCards}
                  onClick={() => handleCardClick(card.letter)}
                  onContextMenu={(e) => handleCardContextMenu(e, card.letter)}
                  title={`${card.letter} (${card.num}) · ${SECRET_COLOR_ZH[card.color]} · ${SECRET_SHAPE_ZH[card.shape]}`}
                >
                  <div className="sc-card-face">
                    <div className="sc-card-ink">
                      <span className="sc-card-orn" data-at="a" aria-hidden="true">×</span>
                      <span className="sc-card-orn" data-at="b" aria-hidden="true">×</span>
                      <span className="sc-card-orn" data-at="c" aria-hidden="true">×</span>
                      <span className="sc-card-orn" data-at="d" aria-hidden="true">×</span>

                      <span className="sc-card-letter">{card.letter}</span>
                      <span className="sc-card-number">{card.num}</span>
                      <SecretCardShapeSvg shape={card.shape} />
                      {colorblind && (
                        <span className="sc-card-cb-tag" aria-hidden="true">
                          {SECRET_COLOR_SHORT[card.color]}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Candidate Checkmark Badge */}
                  {!isReveal && !iHoldBuzzer && memo === 'candidate' && (
                    <span className="sc-card-badge" aria-label="候選標記">
                      <CheckIcon />
                    </span>
                  )}

                  {/* Active Buzzer Selection Order Badge */}
                  {isPicked && (
                    <span className="sc-card-badge sc-card-badge-num font-mono tabular">
                      {pickedPos + 1}
                    </span>
                  )}

                  {/* Excluded X Overlay */}
                  {!isReveal && !iHoldBuzzer && memo === 'excluded' && (
                    <span className="sc-card-x" aria-hidden="true">
                      ×
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile Floating Right-Edge Condition Tab (hidden on TV, desktop >= 940px, and during buzzer/reveal) */}
        {!isTv && !iHoldBuzzer && !isReveal && (
          <button
            type="button"
            className="sc-conds-tab"
            aria-label="查看條件"
            aria-expanded={mobileCondsOpen}
            onClick={() => {
              soundEngine.play('click');
              setMobileCondsOpen(true);
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <line x1="4" y1="7" x2="20" y2="7" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="17" x2="20" y2="17" />
            </svg>
            <span className="font-mono tabular">
              {Object.values(checkedConds).filter(Boolean).length}/{pub.conditions.length}
            </span>
          </button>
        )}

        {/* Mobile Backdrop for Slide-Over Condition Plaque */}
        {!isTv && mobileCondsOpen && !iHoldBuzzer && !isReveal && (
          <div
            className="sc-conds-backdrop"
            aria-hidden="true"
            onClick={() => setMobileCondsOpen(false)}
          />
        )}

        {/* Right Sidebar: Antique Bronze Conditions Plaque + Buzzer / 10s Input Panel */}
        <aside className="sc-sidebar">
          <div
            role="region"
            aria-label="條件"
            className="sc-conds"
            data-mobile-drawer={!isTv && !iHoldBuzzer && !isReveal ? 'true' : 'false'}
            data-mobile-open={!isTv && mobileCondsOpen && !iHoldBuzzer && !isReveal ? 'true' : 'false'}
            data-docked={isTv || iHoldBuzzer || isReveal ? 'true' : 'false'}
          >
            <div className="sc-conds-in">
              <div className="sc-conds-head">
                <span>請依字母順序輸入符合下列條件的四字母代碼</span>
                {!isTv && !iHoldBuzzer && !isReveal && (
                  <button
                    type="button"
                    className="sc-conds-close"
                    aria-label="關閉條件"
                    onClick={() => {
                      soundEngine.play('click');
                      setMobileCondsOpen(false);
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                )}
              </div>

              {colorblind && (
                <div className="sc-cb-legend" aria-label="紅綠色弱配色對照">
                  {SECRET_CB_LEGEND.map((item) => (
                    <span key={item.color} className="sc-cb-legend-item">
                      <span
                        className="sc-cb-swatch"
                        style={{ background: item.swatch }}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                  ))}
                </div>
              )}

              <ol className="sc-cond-list">
                {pub.conditions.map((text, idx) => {
                  const checked = !isTv && Boolean(checkedConds[idx]);
                  const failed = !isTv && failedSet.has(idx);
                  return (
                    <li
                      key={idx}
                      className="sc-cond"
                      data-checked={checked ? 'true' : undefined}
                      data-failed={failed ? 'true' : undefined}
                      data-tv={isTv ? 'true' : undefined}
                    >
                      <span className="sc-cond-no font-display">
                        {CIRCLED_NUMS[idx] ?? `${idx + 1}.`}
                      </span>
                      <span className="sc-cond-text">{renderConditionWithBold(text)}</span>
                      {!isTv && (
                        <button
                          type="button"
                          className="sc-chk"
                          aria-label={`確認條件 ${idx + 1}`}
                          aria-pressed={checked}
                          data-checked={checked ? 'true' : undefined}
                          onClick={() => {
                            soundEngine.play('click');
                            setCheckedConds((prev) => ({ ...prev, [idx]: !prev[idx] }));
                          }}
                        >
                          {checked && (
                            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                              <path
                                d="M3 8.5L6.5 12L13 4.5"
                                stroke="#f5f3fa"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          )}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ol>

              {/* Wrong attempt diagnostic note inside bronze plaque */}
              {!isTv && priv.wrong && priv.wrongNote && (
                <div className="sc-wrong-note">
                  <div>
                    已提交：<span className="font-mono">{priv.wrongNote.code.join('')}</span>
                  </div>
                  {priv.wrongNote.failedConditions.length > 0 && (
                    <div>
                      未符合條件：
                      {priv.wrongNote.failedConditions.map((i) => CIRCLED_NUMS[i] ?? i + 1).join(' ')}
                    </div>
                  )}
                </div>
              )}

              {/* Round Reveal Answer Strip inside bronze plaque */}
              {isReveal && pub.revealedCode && (
                <div className="sc-reveal-box">
                  <div className="sc-reveal-label">第 {pub.round} 回合正解代碼</div>
                  <div className="sc-reveal-slots">
                    {pub.revealedCode.map((ltr) => (
                      <span key={ltr} className="sc-reveal-slot font-display">
                        {ltr}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom-Right Action Slot: Buzzer Button OR 10-Second Input Box */}
          {!isTv && pub.subPhase === 'PLAY' && (
            <div className="sc-action-area">
              {iHoldBuzzer ? (
                <div className="sc-input-panel">
                  <div className="sc-input-header">
                    <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#f5f3fa' }}>
                      輸入代碼
                    </span>
                    <span
                      className="font-display tabular"
                      style={{
                        fontSize: '1.15rem',
                        fontWeight: 700,
                        color: buzzerSec <= 3 ? '#ef4444' : '#f5f3fa',
                      }}
                    >
                      00:{buzzerSec.toString().padStart(2, '0')}
                    </span>
                  </div>

                  <div className="sc-slots-row">
                    {[0, 1, 2, 3].map((slotIdx) => {
                      const ltr = selectedLetters[slotIdx] ?? null;
                      const isActiveSlot = slotIdx === selectedLetters.length;
                      return (
                        <button
                          key={slotIdx}
                          type="button"
                          className="sc-slot-btn font-display"
                          data-active={isActiveSlot ? 'true' : undefined}
                          data-filled={ltr ? 'true' : undefined}
                          aria-label={ltr ? `移除第 ${slotIdx + 1} 個字母 ${ltr}` : `第 ${slotIdx + 1} 個字母`}
                          onClick={() => {
                            if (!ltr) return;
                            soundEngine.play('click');
                            setSelectedLetters((prev) => prev.filter((x) => x !== ltr));
                          }}
                        >
                          {ltr ?? ''}
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ fontSize: '0.76rem', color: '#a5a3b3', textAlign: 'center' }}>
                    點選卡牌或輸入字母
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 8 }}>
                    <button
                      type="button"
                      className="btn-dp-stone"
                      disabled={selectedLetters.length === 0}
                      onClick={() => {
                        soundEngine.play('click');
                        setSelectedLetters([]);
                      }}
                    >
                      清除
                    </button>
                    <button
                      type="button"
                      className="sc-submit-btn"
                      disabled={selectedLetters.length !== 4}
                      onClick={handleSubmit}
                    >
                      送出
                    </button>
                  </div>
                </div>
              ) : priv.solved ? (
                <div className="sc-status-banner sc-status-solved">
                  已破譯成功，等待其餘玩家結束本回合。
                </div>
              ) : priv.wrong ? (
                <div className="sc-status-banner sc-status-wrong">
                  答錯了，本回合無法再次作答。
                </div>
              ) : someoneElseBuzzer ? (
                <div className="sc-status-banner sc-status-busy">
                  {buzzerHolderName} 作答中（00:{buzzerSec.toString().padStart(2, '0')}）
                </div>
              ) : canAct ? (
                <button
                  type="button"
                  className="sc-buzzer-btn font-display"
                  onClick={handleBuzz}
                >
                  按下搶答鈕
                </button>
              ) : (
                <div className="sc-status-banner">觀戰中</div>
              )}
            </div>
          )}

          {isTv && pub.subPhase === 'PLAY' && (
            <div
              className={`sc-status-banner sc-tv-spotlight ${
                pub.buzzerPlayerId ? 'sc-status-busy' : ''
              }`}
            >
              {pub.buzzerPlayerId
                ? `${buzzerHolderName} 搶答作答中 · 00:${buzzerSec.toString().padStart(2, '0')}`
                : '全員解題中 — 請於手機終端按下搶答鈕'}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

export const SecretCodeBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  controllerOnly,
  onAction,
}) => {
  const pub = room.gamePublicView as SecretCodePublicView | null;
  const priv = (room.gamePrivateView ?? {}) as SecretCodePrivateView;
  if (!pub) return null;

  return (
    <SecretCodeInner
      key={`${pub.round}-${pub.subPhase}`}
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
