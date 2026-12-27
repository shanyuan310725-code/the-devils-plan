import React from 'react';
import type { CatalogGameId } from '../../shared/types.ts';
import { EXTRA_SITE_RULEBOOKS } from './rulebooksExtra.tsx';

export interface RulePageSpec {
  bar?: {
    num: string;
    title: string;
    meta?: string;
    secret?: boolean;
  };
  figure: React.ReactNode;
  text: string;
}

// ==================== Authentic Figure Primitives (#65638d Stage) ====================

const WhiteTile: React.FC<{
  children?: React.ReactNode;
  highlightGold?: boolean;
  tone?: 'white' | 'green' | 'yellow' | 'red' | 'dark';
  size?: number;
}> = ({ children, highlightGold, tone = 'white', size = 40 }) => {
  const bg =
    tone === 'green'
      ? '#22c55e'
      : tone === 'yellow'
      ? '#eab308'
      : tone === 'red'
      ? '#ef4444'
      : tone === 'dark'
      ? '#292844'
      : '#f5f3fa';
  const color = tone === 'white' ? '#0b0b10' : '#ffffff';
  return (
    <div
      className="font-mono"
      style={{
        width: size,
        height: size,
        borderRadius: 4,
        background: bg,
        color,
        fontWeight: 900,
        fontSize: size * 0.44,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        border: highlightGold ? '2.5px solid #f5d061' : '1px solid rgba(11,11,16,0.22)',
        boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
      }}
    >
      {children}
    </div>
  );
};

// 1. Rectangle Count Figures
const RectGridFigure: React.FC<{ highlightMode?: 'none' | 'pair' | 'triple'; buzzer?: boolean; scorePills?: boolean }> = ({
  highlightMode = 'none',
  buzzer,
  scorePills,
}) => {
  if (buzzer) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            padding: '10px 26px',
            borderRadius: 999,
            background: '#efedf0',
            color: '#202329',
            fontWeight: 900,
            fontSize: '1rem',
            boxShadow: '0 6px 18px rgba(0,0,0,0.35)',
          }}
        >
          搶答 · 10s
        </div>
        <div
          className="font-mono"
          style={{
            padding: '6px 16px',
            borderRadius: 6,
            background: '#202329',
            border: '1px solid #f5d061',
            color: '#f5d061',
            fontWeight: 800,
          }}
        >
          提交答案：5
        </div>
      </div>
    );
  }
  if (scorePills) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { dot: '#ef4444', text: 'A  1勝' },
            { dot: '#f97316', text: 'B  1勝' },
            { dot: '#3b82f6', text: 'C  0勝' },
          ].map((t, i) => (
            <span
              key={i}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 12px',
                borderRadius: 999,
                background: '#202329',
                color: '#efedf0',
                fontSize: '0.82rem',
                fontWeight: 800,
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: t.dot }} />
              {t.text}
            </span>
          ))}
        </div>
        <div
          style={{
            padding: '4px 14px',
            borderRadius: 999,
            background: 'rgba(239,68,68,0.2)',
            border: '1.5px solid #ef4444',
            color: '#fee2e2',
            fontWeight: 800,
            fontSize: '0.82rem',
          }}
        >
          ✕ 答錯本題鎖定
        </div>
      </div>
    );
  }

  const cells: Array<number | null> = [7, null, 2, null, 5, null, 3, null, 4];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
      <div
        style={{
          position: 'relative',
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 42px)',
          gap: 3,
          padding: 4,
          background: '#292844',
          border: '2px solid #292844',
          borderRadius: 6,
        }}
      >
        {cells.map((v, idx) => (
          <WhiteTile
            key={idx}
            size={42}
            tone={v === null ? 'dark' : 'white'}
            highlightGold={
              (highlightMode === 'pair' && (idx === 0 || idx === 1)) ||
              (highlightMode === 'triple' && (idx === 1 || idx === 2 || idx === 4 || idx === 5))
            }
          >
            {v ?? ''}
          </WhiteTile>
        ))}
      </div>

      <div
        style={{
          width: 74,
          border: '2px solid #292844',
          borderRadius: 6,
          overflow: 'hidden',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            background: '#292844',
            color: '#b6b5bd',
            fontSize: '0.64rem',
            fontWeight: 800,
            letterSpacing: '0.16em',
            padding: '3px 0',
          }}
        >
          TARGET
        </div>
        <div
          className="font-mono"
          style={{
            background: '#39374f',
            color: '#efedf0',
            fontSize: '1.45rem',
            fontWeight: 900,
            padding: '10px 0',
          }}
        >
          7
        </div>
      </div>
    </div>
  );
};

// 2. Russian Roulette Revolver Cylinder Figure (1:1 replica of final_step_62.png!)
const RevolverRuleFigure: React.FC<{
  highlightChambers?: number[];
  liveChambers?: number[];
  barrelRotateDeg?: number;
  pointsBadge?: string;
  thresholdDots?: boolean;
}> = ({
  highlightChambers = [],
  liveChambers = [],
  barrelRotateDeg = 0,
  pointsBadge,
  thresholdDots,
}) => {
  if (thresholdDots) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {[
          { seats: '4 人局', lit: 2, total: 4 },
          { seats: '5 人局', lit: 3, total: 5 },
          { seats: '6 人局', lit: 3, total: 6 },
        ].map((r, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              background: '#202329',
              padding: '6px 14px',
              borderRadius: 6,
            }}
          >
            <span style={{ fontSize: '0.8rem', fontWeight: 800, width: 52 }}>{r.seats}</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {Array.from({ length: r.total }).map((_, idx) => (
                <span
                  key={idx}
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: '50%',
                    background: idx < r.lit ? '#f5d061' : '#39374f',
                    border: '2px solid #292844',
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Seats clockwise: bottom = 1 我 (90deg), then 2 (150deg), 3 (210deg), 4 (270deg/top), 5 (330deg), 6 (30deg)
  const seatAngles = [90, 150, 210, 270, 330, 30];
  const labels = ['A', 'B', 'C', 'D', 'E', 'F'];

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg viewBox="0 0 280 206" style={{ width: 230, height: 168, display: 'block' }}>
        {/* Outer Lug Notches */}
        {Array.from({ length: 6 }).map((_, i) => {
          const a = ((i * 60 + 60) * Math.PI) / 180;
          return (
            <circle
              key={`lug-${i}`}
              cx={140 + Math.cos(a) * 53}
              cy={103 + Math.sin(a) * 53}
              r="7.5"
              fill="#14161b"
            />
          );
        })}

        {/* Dark Revolver Cylinder */}
        <circle cx="140" cy="103" r="52" fill="#23252d" stroke="#393b47" strokeWidth="1.5" />

        {/* 6 Chambers A..F */}
        {seatAngles.map((deg, idx) => {
          const rad = (deg * Math.PI) / 180;
          const cx = 140 + Math.cos(rad) * 35;
          const cy = 103 + Math.sin(rad) * 35;
          const isHi = highlightChambers.includes(idx);
          const isLive = liveChambers.includes(idx);
          return (
            <g key={idx}>
              <circle
                cx={cx}
                cy={cy}
                r="13"
                fill={isLive ? '#dc2626' : '#15171d'}
                stroke={isHi ? '#f5d061' : '#383a47'}
                strokeWidth={isHi ? '2.2' : '1'}
              />
              <text
                x={cx}
                y={cy + 4}
                textAnchor="middle"
                fill="#efedf0"
                fontSize="10.5"
                fontWeight="800"
                fontFamily="serif"
              >
                {labels[idx]}
              </text>
            </g>
          );
        })}

        {/* Center Barrel / Hammer Pointer */}
        <g transform={`rotate(${barrelRotateDeg} 140 103)`}>
          <rect x="136" y="74" width="8" height="46" rx="4" fill="#d4d4dc" />
          <circle cx="140" cy="103" r="12" fill="#181a20" stroke="#e4e4ec" strokeWidth="2" />
          <circle cx="140" cy="103" r="2.4" fill="#ffffff" />
        </g>

        {/* 6 Dark Rectangular Seat Cards around Cylinder */}
        {seatAngles.map((deg, idx) => {
          const rad = (deg * Math.PI) / 180;
          const sx = 140 + Math.cos(rad) * 78;
          const sy = 103 + Math.sin(rad) * 74;
          const isMe = idx === 0;
          return (
            <g key={`seat-${idx}`}>
              <rect
                x={sx - 18}
                y={sy - 12}
                width="36"
                height="24"
                rx="4"
                fill="#171920"
                stroke={isMe ? '#7771a8' : '#2a2d38'}
                strokeWidth="1"
              />
              <text
                x={sx}
                y={isMe ? sy - 1 : sy + 3}
                textAnchor="middle"
                fill="#b6b5bd"
                fontSize="8.5"
                fontWeight="700"
              >
                {idx + 1}
              </text>
              {isMe && (
                <text
                  x={sx}
                  y={sy + 9}
                  textAnchor="middle"
                  fill="#efedf0"
                  fontSize="8.5"
                  fontWeight="800"
                >
                  我
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {pointsBadge && (
        <span
          className="font-mono"
          style={{
            position: 'absolute',
            right: 14,
            bottom: 10,
            padding: '4px 10px',
            borderRadius: 4,
            background: '#202329',
            border: '1px solid #f5d061',
            color: '#f5d061',
            fontWeight: 800,
            fontSize: '0.82rem',
          }}
        >
          {pointsBadge}
        </span>
      )}
    </div>
  );
};

// 3. Memory Poker Figures
const CardMini: React.FC<{ t: string; red?: boolean }> = ({ t, red }) => (
  <span
    className="font-mono"
    style={{
      width: 24,
      height: 34,
      borderRadius: 3,
      background: '#f5f3fa',
      color: red ? '#dc2626' : '#0b0b10',
      fontSize: '0.72rem',
      fontWeight: 900,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    {t}
  </span>
);

const PokerRuleFigure: React.FC<{ mode: 'grid_open' | 'grid_closed' | 'ranks' | 'tiebreak' | 'kicker' }> = ({
  mode,
}) => {
  if (mode === 'ranks') {
    const ranks = ['1 同花順', '2 四條', '3 葫蘆', '4 同花', '5 順子', '6 三條', '7 兩對', '8 一對', '9 高牌'];
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, width: 270 }}>
        {ranks.map((r) => (
          <div
            key={r}
            style={{
              padding: '6px 8px',
              borderRadius: 4,
              background: '#202329',
              color: '#efedf0',
              fontSize: '0.76rem',
              fontWeight: 800,
              textAlign: 'center',
            }}
          >
            {r}
          </div>
        ))}
      </div>
    );
  }
  if (mode === 'tiebreak') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', gap: 3, padding: 5, border: '1.5px solid #f5d061', borderRadius: 5 }}>
          <CardMini t="Q" red />
          <CardMini t="Q" />
          <CardMini t="Q" red />
          <CardMini t="10" />
          <CardMini t="J" />
        </div>
        <span style={{ fontWeight: 900, fontSize: '0.82rem' }}>VS</span>
        <div style={{ display: 'flex', gap: 3, padding: 5, border: '1px solid #292844', borderRadius: 5, opacity: 0.8 }}>
          <CardMini t="10" red />
          <CardMini t="10" />
          <CardMini t="10" />
          <CardMini t="Q" red />
          <CardMini t="J" />
        </div>
      </div>
    );
  }

  if (mode === 'kicker') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', gap: 3, padding: 5, border: '1.5px solid #f5d061', borderRadius: 5 }}>
          <CardMini t="Q" red />
          <CardMini t="Q" />
          <CardMini t="Q" red />
          <CardMini t="A" />
          <CardMini t="9" />
        </div>
        <span style={{ fontWeight: 900, fontSize: '0.82rem' }}>VS</span>
        <div style={{ display: 'flex', gap: 3, padding: 5, border: '1px solid #292844', borderRadius: 5, opacity: 0.8 }}>
          <CardMini t="Q" red />
          <CardMini t="Q" />
          <CardMini t="Q" red />
          <CardMini t="K" red />
          <CardMini t="9" />
        </div>
      </div>
    );
  }

  const openSample = ['♠4', '♥K', '♦9', '♣2', '♥A', '♠Q', '♣7', '♦Q', '♠10', '♥4', '♣K', '♦3', '♥8', '♠5', '♦A', '♣9'];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 28px)', gap: 4 }}>
        {Array.from({ length: 16 }).map((_, idx) => {
          const picked = mode === 'grid_closed' && (idx === 1 || idx === 10);
          return (
            <div
              key={idx}
              className="font-mono"
              style={{
                width: 28,
                height: 36,
                borderRadius: 3,
                background: mode === 'grid_open' ? '#f5f3fa' : '#202329',
                color:
                  mode === 'grid_open'
                    ? openSample[idx].startsWith('♥') || openSample[idx].startsWith('♦')
                      ? '#dc2626'
                      : '#0b0b10'
                    : '#efedf0',
                border: picked ? '2px solid #f5d061' : '1px solid #292844',
                fontSize: '0.68rem',
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {mode === 'grid_open' ? openSample[idx] : String.fromCharCode(65 + idx)}
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
        <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#efedf0' }}>公共牌</span>
        <div style={{ display: 'flex', gap: 4 }}>
          {['♠J', '♥6', '♦K'].map((c) => (
            <div
              key={c}
              className="font-mono"
              style={{
                width: 28,
                height: 38,
                borderRadius: 3,
                background: '#f5f3fa',
                color: c.startsWith('♥') || c.startsWith('♦') ? '#dc2626' : '#0b0b10',
                fontSize: '0.72rem',
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {c}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// 4. Heavy 13 Figures
const Heavy13RuleFigure: React.FC<{ mode: 'pedestals' | 'hand' | 'order' | 'bust' }> = ({
  mode,
}) => {
  if (mode === 'hand') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', gap: 5 }}>
          {[0, 1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="font-mono"
              style={{
                width: 28,
                height: 38,
                borderRadius: 4,
                background: '#d6d3d1',
                color: '#0b0b10',
                border: '1.5px solid #44403c',
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {n}
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 7 }}>
          {['#ef4444', '#ef4444', '#22c55e', '#22c55e', '#3b82f6', '#3b82f6', 'conic-gradient(#ef4444,#eab308,#22c55e,#3b82f6,#ef4444)'].map(
            (bg, i) => (
              <span
                key={i}
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: '50%',
                  background: bg,
                  border: '2px solid #202329',
                }}
              />
            )
          )}
        </div>
      </div>
    );
  }
  if (mode === 'order') {
    return (
      <div style={{ display: 'flex', gap: 8 }}>
        {[
          { ord: '1', name: 'A (彩虹)', rock: '3', hi: true },
          { ord: '2', name: 'B', rock: '6', hi: false },
          { ord: '3', name: 'C (先手)', rock: '4', hi: true },
          { ord: '4', name: 'D', rock: '4', hi: false },
        ].map((p) => (
          <div
            key={p.ord}
            style={{
              padding: '8px 10px',
              borderRadius: 6,
              background: '#202329',
              border: p.hi ? '1.5px solid #f5d061' : '1px solid #39374f',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '0.68rem', color: '#b6b5bd' }}>順位 {p.ord}</div>
            <div style={{ fontSize: '0.78rem', fontWeight: 800, margin: '3px 0' }}>{p.name}</div>
            <div className="font-mono" style={{ fontSize: '1rem', fontWeight: 900, color: '#f5d061' }}>
              [{p.rock}]
            </div>
          </div>
        ))}
      </div>
    );
  }

  const cols = [
    { c: '#b3122f', blocks: mode === 'bust' ? [6, 0, 5, 4] : [5, 0, 0, 1], bust: mode === 'bust' },
    { c: '#0f8f63', blocks: [0, 5, 4, 1, 0], bust: false },
    { c: '#1f4fd1', blocks: [3, 1, 1], bust: false },
  ];
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
      {cols.map((col, idx) => (
        <div
          key={idx}
          style={{
            width: 98,
            padding: '6px 4px',
            borderRadius: 8,
            background: 'rgba(23,23,32,0.85)',
            border: `1.5px solid ${col.c}`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <div
            style={{
              width: '100%',
              minHeight: 54,
              display: 'flex',
              flexWrap: 'wrap-reverse',
              alignContent: 'flex-start',
              justifyContent: 'center',
              gap: 2,
            }}
          >
            {col.blocks.map((b, bi) => (
              <div
                key={bi}
                className="font-mono"
                style={{
                  width: 24,
                  height: 24,
                  background: col.bust && bi < 3 ? '#ef4444' : '#ece4d0',
                  color: col.bust && bi < 3 ? '#ffffff' : '#0b0b10',
                  border: '1.5px solid #62626e',
                  fontSize: '0.74rem',
                  fontWeight: 900,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {b}
              </div>
            ))}
          </div>
          <div style={{ width: '92%', height: 10, borderRadius: '50%', background: col.c, border: '1.5px solid #62626e' }} />
          <span className="font-mono" style={{ fontSize: '0.7rem', fontWeight: 800, color: col.bust ? '#f87171' : '#d4d4df' }}>
            {col.bust ? '15 ≥ 13 (-3)' : `總和 ${col.blocks.reduce((a, b) => a + b, 0)}`}
          </span>
        </div>
      ))}
    </div>
  );
};

// 5. Wall Go II Figures
const WallGoRuleFigure: React.FC<{ mode: 'board' | 'pieces' | 'wallbreak' | 'separated' }> = ({ mode }) => {
  if (mode === 'pieces') {
    return (
      <div style={{ display: 'flex', gap: 22, alignItems: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: 40,
              height: 40,
              margin: '0 auto 6px',
              borderRadius: 7,
              background: 'radial-gradient(circle at 30% 30%, #fff6d6, #cfa54a)',
              boxShadow: '0 4px 10px rgba(0,0,0,0.45)',
            }}
          />
          <div style={{ fontSize: '0.8rem', fontWeight: 800 }}>方棋（直走 1–2 格）</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: 40,
              height: 40,
              margin: '0 auto 6px',
              borderRadius: '50%',
              background: 'radial-gradient(circle at 30% 30%, #bae6fd, #0284c7)',
              boxShadow: '0 4px 10px rgba(0,0,0,0.45)',
            }}
          />
          <div style={{ fontSize: '0.8rem', fontWeight: 800 }}>圓棋（直走＋轉向 1 格）</div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(5, 30px)',
        background: '#2b221a',
        border: '3px solid #9e7a32',
        borderRadius: 8,
        overflow: 'hidden',
      }}
    >
      {Array.from({ length: 25 }).map((_, idx) => {
        const r = Math.floor(idx / 5);
        const c = idx % 5;
        const isGoldPiece = r === 1 && c === 1;
        const isBluePiece = r === 3 && c === 3;
        const wallRight =
          (mode === 'separated' && r === 0 && c === 2) ||
          (r === 1 && c === 2) ||
          (r === 2 && c === 2);
        const wallBottom = r === 2 && (c === 0 || c === 1 || c === 2);
        return (
          <div
            key={idx}
            style={{
              width: 30,
              height: 30,
              borderTop: '1px solid rgba(235,208,137,0.14)',
              borderLeft: '1px solid rgba(235,208,137,0.14)',
              borderRight: wallRight
                ? mode === 'wallbreak' && r === 1
                  ? '3px dashed #ef4444'
                  : '3.5px solid #f5d061'
                : '1px solid rgba(235,208,137,0.14)',
              borderBottom: wallBottom ? '3.5px solid #f5d061' : '1px solid rgba(235,208,137,0.14)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isGoldPiece && (
              <span style={{ width: 19, height: 19, borderRadius: 4, background: '#ebd089' }} />
            )}
            {isBluePiece && (
              <span style={{ width: 19, height: 19, borderRadius: '50%', background: '#38bdf8' }} />
            )}
          </div>
        );
      })}
    </div>
  );
};

// 6. Equation Traffic Light Figures
const TrafficRuleFigure: React.FC<{
  chars: string[];
  tones?: Array<'white' | 'green' | 'yellow' | 'red'>;
}> = ({ chars, tones }) => (
  <div
    style={{
      display: 'flex',
      gap: 4,
      padding: 8,
      borderRadius: 7,
      background: '#202329',
      border: '1.5px solid #cfa54a',
    }}
  >
    {chars.map((ch, idx) => (
      <WhiteTile key={idx} size={34} tone={tones?.[idx] ?? 'white'}>
        {ch}
      </WhiteTile>
    ))}
  </div>
);

// 7. Cube Count Figure
const CubeRuleFigure: React.FC<{ badge?: string }> = ({ badge }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
    <svg viewBox="0 0 160 125" style={{ width: 148, height: 115 }}>
      {[
        [0, 0, 0],
        [0, 0, 1],
        [1, 0, 0],
        [0, 1, 0],
        [1, 1, 0],
      ].map(([r, c, z], idx) => {
        const tw = 22;
        const th = 12;
        const ch = 16;
        const x = 80 + (c - r) * tw;
        const y = 48 + (c + r) * th - z * ch;
        return (
          <g key={idx}>
            <polygon
              points={`${x},${y - th} ${x + tw},${y} ${x},${y + th} ${x - tw},${y}`}
              fill="#f5f3fa"
              stroke="#202329"
            />
            <polygon
              points={`${x - tw},${y} ${x},${y + th} ${x},${y + th + ch} ${x - tw},${y + ch}`}
              fill="#c4b5fd"
              stroke="#202329"
            />
            <polygon
              points={`${x},${y + th} ${x + tw},${y} ${x + tw},${y + ch} ${x},${y + th + ch}`}
              fill="#8b5cf6"
              stroke="#202329"
            />
          </g>
        );
      })}
    </svg>
    {badge && (
      <span
        className="font-mono"
        style={{
          padding: '6px 12px',
          borderRadius: 5,
          background: '#202329',
          color: '#f5d061',
          border: '1px solid #f5d061',
          fontWeight: 800,
          fontSize: '0.82rem',
        }}
      >
        {badge}
      </span>
    )}
  </div>
);

// 8. Generic Board / Card Figure for Remaining Games
const ClassicCardFigure: React.FC<{ tiles: string[]; accent?: string; caption?: string }> = ({
  tiles,
  accent = '#f5d061',
  caption,
}) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
      {tiles.map((t, i) => (
        <div
          key={i}
          className="font-mono"
          style={{
            minWidth: 44,
            height: 54,
            padding: '0 10px',
            borderRadius: 6,
            background: '#202329',
            border: `1.5px solid ${i === 0 ? accent : '#39374f'}`,
            color: i === 0 ? accent : '#efedf0',
            fontWeight: 900,
            fontSize: '1.05rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {t}
        </div>
      ))}
    </div>
    {caption && (
      <span
        style={{
          padding: '3px 12px',
          borderRadius: 999,
          background: '#39374f',
          color: '#efedf0',
          fontSize: '0.76rem',
          fontWeight: 700,
        }}
      >
        {caption}
      </span>
    )}
  </div>
);

// ==================== Verbatim devilsplan.jaehan.blog Rulebooks ====================

export const GAME_RULEBOOKS: Record<CatalogGameId, RulePageSpec[]> = {
  // 1. 數長方形 (6 verbatim pages from devilsplan.jaehan.blog)
  rectangle_count: [
    {
      figure: <RectGridFigure />,
      text: '數長方形是要算出盤面上數字總和等於目標數字的長方形有幾個的遊戲。',
    },
    {
      figure: <RectGridFigure highlightMode="pair" />,
      text: '題目開始後，會公開盤面與目標數字。',
    },
    {
      figure: <RectGridFigure highlightMode="triple" />,
      text: '數出內部數字總和等於目標數字的長方形有幾個。可以包含空格。',
    },
    {
      figure: <RectGridFigure buzzer />,
      text: '按下搶答鈕，在 10 秒內輸入答案。只有按下搶答鈕的隊伍可以作答。',
    },
    {
      figure: <RectGridFigure scorePills />,
      text: '送出的答案會公開，答錯就不能在該題再次作答。',
    },
    {
      figure: <RectGridFigure scorePills />,
      text: '勝利條件依房間設定而定。盡量多答對，爭取勝利。',
    },
  ],

  // 2. 俄羅斯輪盤 (All 19 verbatim pages from devilsplan.jaehan.blog!)
  russian_roulette: [
    {
      figure: <RevolverRuleFigure />,
      text: '俄羅斯輪盤是追蹤子彈位置、在最後擊發的瞬間避開子彈的遊戲。',
    },
    {
      figure: <RevolverRuleFigure />,
      text: '玩家以抽籤決定座位。從1號座位開始擔任先手，每輪依順時針輪替。',
    },
    {
      figure: <RevolverRuleFigure liveChambers={[1, 4]} />,
      text: '槍上的彈室數量和座位數相同，其中一部分彈室隨機裝有子彈。',
    },
    {
      figure: <RevolverRuleFigure pointsBadge="16 點" />,
      text: '遊戲開始時，每位玩家持有16點。',
    },
    {
      figure: <RevolverRuleFigure pointsBadge="行動選 1" />,
      text: '輪到自己時，從五種行動中選擇一種，並支付該行動所需的點數。',
    },
    {
      bar: { num: '1', title: '公開調查', meta: '1點' },
      figure: <RevolverRuleFigure highlightChambers={[2, 3]} liveChambers={[3]} />,
      text: '選擇兩個相鄰的彈室，確認是否裝有子彈。選擇的彈室和結果向所有玩家公開。',
    },
    {
      bar: { num: '2', title: '不公開調查', meta: '2點', secret: true },
      figure: <RevolverRuleFigure highlightChambers={[2, 3]} />,
      text: '調查方式與公開調查相同，但結果只有本人能確認。其他玩家也不會知道調查了哪些彈室。',
    },
    {
      bar: { num: '3', title: '轉1格', meta: '3點' },
      figure: <RevolverRuleFigure barrelRotateDeg={60} />,
      text: '槍口和彈室順時針旋轉1格。所有彈室都移到下一個座位，旋轉結果向所有玩家公開。',
    },
    {
      bar: { num: '4', title: '轉2格', meta: '4點' },
      figure: <RevolverRuleFigure barrelRotateDeg={120} />,
      text: '槍口和彈室順時針旋轉2格。旋轉結果向所有玩家公開。',
    },
    {
      bar: { num: '5', title: '動手腳', meta: '6點', secret: true },
      figure: <RevolverRuleFigure highlightChambers={[0, 1]} liveChambers={[0]} />,
      text: '以不公開方式交換兩個相鄰彈室的狀態。動手腳需要6點。',
    },
    {
      bar: { num: '5', title: '動手腳', meta: '6點', secret: true },
      figure: <RevolverRuleFigure pointsBadge="單次上限 3 點" />,
      text: '不能一次投滿6點，輪到自己時最多投入3點。',
    },
    {
      bar: { num: '5', title: '動手腳', meta: '6點', secret: true },
      figure: <RevolverRuleFigure pointsBadge="累積 ? / 6 點" />,
      text: '所有玩家投入的點數累積在一起，累積數量不向任何人公開。',
    },
    {
      bar: { num: '5', title: '動手腳', meta: '6點', secret: true },
      figure: <RevolverRuleFigure highlightChambers={[0, 1]} pointsBadge="滿 6 點發動！" />,
      text: '用自己投入的點數把累積補滿6點的玩家，選擇要動手腳的兩個彈室。超過6點的部分會消失，累積歸零。',
    },
    {
      bar: { num: '5', title: '動手腳', meta: '6點', secret: true },
      figure: <RevolverRuleFigure highlightChambers={[0, 1]} liveChambers={[1]} />,
      text: '選擇的兩個彈室中只有一個有子彈時，子彈位置會對調。兩個都有子彈或都是空的，則不會有任何變化。',
    },
    {
      figure: <RevolverRuleFigure pointsBadge="不公開行動" />,
      text: '不公開調查、動手腳和跳過，對其他玩家一律以「不公開行動」公布，無從分辨。動手腳是否發動也不會公布。',
    },
    {
      figure: <RevolverRuleFigure pointsBadge="剩餘 ? 點" />,
      text: '每位玩家的剩餘點數只有本人知道。用完點數的玩家輪到自己時會自動跳過。',
    },
    {
      figure: <RevolverRuleFigure pointsBadge="逾時 -1 點" />,
      text: '每次行動限時60秒。逾時會失去1點。',
    },
    {
      figure: <RevolverRuleFigure thresholdDots />,
      text: '用完點數的玩家達到規定人數時，立刻開始擊發。剩餘點數不公開，因此擊發會毫無預警地開始。',
    },
    {
      figure: <RevolverRuleFigure liveChambers={[1, 4]} barrelRotateDeg={60} />,
      text: '從槍口指向的玩家開始，順時針一發一發擊發。所在彈室有子彈的玩家落敗。',
    },
  ],

  // 3. 記憶撲克 (All 10 verbatim pages from devilsplan.jaehan.blog!)
  memory_poker: [
    {
      figure: <PokerRuleFigure mode="grid_open" />,
      text: '記憶撲克是先記住 16 張牌，再搭配公共牌組出最大牌型的遊戲。',
    },
    {
      figure: <PokerRuleFigure mode="grid_open" />,
      text: '遊戲開始後，從 52 張撲克牌中隨機抽出的 16 張牌會公開 20 秒。',
    },
    {
      figure: <PokerRuleFigure mode="grid_closed" />,
      text: '接著公開 3 張公共牌。',
    },
    {
      figure: <PokerRuleFigure mode="grid_closed" />,
      text: '玩家必須從記住的 16 張牌中，選出與 3 張公共牌搭配後能組成最強牌型的 2 張牌。',
    },
    {
      figure: <PokerRuleFigure mode="grid_closed" />,
      text: '選牌時，將棋子放在盤面上要選的 2 張牌所在的位置。',
    },
    {
      figure: <PokerRuleFigure mode="grid_open" />,
      text: '所有玩家選完牌後公開牌面。組出最大牌型的玩家獲勝。',
    },
    {
      figure: <PokerRuleFigure mode="ranks" />,
      text: '接下來由大到小說明記憶撲克採用的牌型。',
    },
    {
      figure: <PokerRuleFigure mode="tiebreak" />,
      text: '玩家的牌型相同時，組成牌型的點數較大的玩家獲勝。',
    },
    {
      figure: <PokerRuleFigure mode="kicker" />,
      text: '如果牌型的點數也相同，其餘的牌點數較大者獲勝。此時不比較花色。',
    },
    {
      figure: <ClassicCardFigure tiles={['1st 優勝', '3勝制']} caption="賽制結算" />,
      text: '一局定勝負時，不是第一名就淘汰，平手則重賽。三勝制時，先拿下 3 勝者優勝。',
    },
  ],

  // 4. 沉重的13 (All 27 verbatim pages from devilsplan.jaehan.blog!)
  heavy_13: [
    { figure: <Heavy13RuleFigure mode="pedestals" />, text: '沉重的13是提交數字牌、讓每個搬運工底座上的數字總和不達到 13，藉此避開罰分的遊戲。' },
    { figure: <Heavy13RuleFigure mode="hand" />, text: '每位玩家會拿到 7 張寫有 0 到 6 數字的岩石牌，紅色、綠色、藍色的顏色籌碼各 2 個，以及彩虹顏色籌碼 1 個。' },
    { figure: <Heavy13RuleFigure mode="pedestals" />, text: '沉重的13使用紅色、綠色、藍色共 3 個搬運工底座，玩家依序用岩石牌和顏色籌碼把岩石放上搬運工底座。' },
    { figure: <Heavy13RuleFigure mode="order" />, text: '第 1 輪的先手由隨機選出的一名玩家擔任，該玩家持有標記開始遊戲。' },
    { figure: <Heavy13RuleFigure mode="hand" />, text: '所有玩家必須在 3 分鐘的時限內，以不公開方式提交 1 張岩石牌和 1 個顏色籌碼。' },
    { figure: <Heavy13RuleFigure mode="hand" />, text: '顏色籌碼代表該顏色的搬運工底座，岩石牌上的數字則決定要放上多重的岩石方塊。' },
    { figure: <Heavy13RuleFigure mode="order" />, text: '提交完成後，先公開顏色籌碼，再公開岩石牌。' },
    { figure: <Heavy13RuleFigure mode="order" />, text: '公開的結果會決定玩家放置岩石方塊的順序。以下說明岩石方塊放置順序的決定方式。' },
    { figure: <Heavy13RuleFigure mode="order" />, text: '第一，提交彩虹顏色籌碼的玩家最優先。' },
    { figure: <Heavy13RuleFigure mode="order" />, text: '第二，提交數字較大的岩石牌的玩家排在其後。' },
    { figure: <Heavy13RuleFigure mode="order" />, text: '第三，提交相同數字岩石牌的玩家之中，由持有先手標記的玩家優先，再依順時針方向排序。' },
    { figure: <Heavy13RuleFigure mode="order" />, text: '依上述標準排序後仍屬同一順位的玩家，以持有先手標記的玩家為起點，依順時針方向決定順序。' },
    { figure: <Heavy13RuleFigure mode="pedestals" />, text: '放置順序決定後，荷官依照玩家提交的顏色籌碼和岩石牌，把岩石方塊放到對應的搬運工底座上。' },
    { figure: <Heavy13RuleFigure mode="pedestals" />, text: '如果提交的是彩虹顏色籌碼，可以從底座中選擇想要的顏色。' },
    { figure: <ClassicCardFigure tiles={['放置', '跳過 SKIP']} caption="每輪限跳過 1 次" />, text: '此時，輪到放置自己的岩石方塊時，玩家每輪可以跳過一次。' },
    { figure: <ClassicCardFigure tiles={['一般放置', '→', '跳過補放']} caption="延後放置" />, text: '跳過的玩家的岩石方塊，會在其他所有岩石方塊放置完畢後最後放置。' },
    { figure: <ClassicCardFigure tiles={['後跳過者', '→', '先跳過者']} caption="倒序進行 (LIFO)" />, text: '如果有多名玩家跳過，則依跳過的先後倒序進行。' },
    { figure: <ClassicCardFigure tiles={['第2位跳過', '→', '第1位跳過']} caption="最先跳過者最後放" />, text: '也就是說，最先跳過的玩家的岩石方塊最後才放置。' },
    { figure: <Heavy13RuleFigure mode="bust" />, text: '放置岩石方塊的過程中，如果放上的岩石方塊使搬運工底座上岩石方塊的數字總和達到 13 以上，岩石方塊會全部被收走，該玩家依被收走的岩石方塊數量被罰分。' },
    { figure: <Heavy13RuleFigure mode="bust" />, text: '此時，自己剛放上的那 1 個岩石方塊會留在底座上。' },
    { figure: <Heavy13RuleFigure mode="order" />, text: '所有玩家放置完畢後該輪結束，最後一個被罰分的玩家成為先手。' },
    { figure: <Heavy13RuleFigure mode="hand" />, text: '第 7 輪結束後，會再發放一組內容相同的岩石牌和顏色籌碼。' },
    { figure: <Heavy13RuleFigure mode="pedestals" />, text: '此時底座上原有的岩石方塊不會重置，遊戲維持原狀繼續進行。' },
    { figure: <ClassicCardFigure tiles={['ROUND 8', '···', 'ROUND 14']} />, text: '以相同方式進行到第 14 輪。' },
    { figure: <ClassicCardFigure tiles={['#1  0 罰分', '#2  -2 罰分', '#3  -5 罰分']} />, text: '遊戲結束時，依各玩家按岩石方塊數量累計的罰分決定最終名次。' },
    { figure: <ClassicCardFigure tiles={['同為 -5', '最近受罰者墊底']} />, text: '罰分最多的玩家為最後一名；如果罰分相同，最近一次被罰分的玩家名次較低。' },
    { figure: <Heavy13RuleFigure mode="pedestals" />, text: '在設定中開啟紅綠色弱模式後，底座和顏色籌碼會改為較容易分辨的顏色。' },
  ],

  // 5. 數方塊 (All 6 verbatim pages from devilsplan.jaehan.blog!)
  cube_count: [
    { figure: <CubeRuleFigure />, text: '數方塊是觀察題目中的立體圖形，判斷方塊數量的遊戲。' },
    { figure: <CubeRuleFigure badge="輸入：5" />, text: '題目公開後，數出方塊的數量並輸入。' },
    { figure: <CubeRuleFigure badge="無中空" />, text: '看不到的地方，方塊也一路堆到底。沒有中空的部分。' },
    { figure: <CubeRuleFigure badge="鎖定 20s" />, text: '若輸入的答案錯誤，20 秒內無法再輸入答案。' },
    { figure: <CubeRuleFigure badge="#1 → #2 → #3" />, text: '所有玩家都答對後遊戲結束，並依答對的先後順序決定名次。' },
    { figure: <CubeRuleFigure badge="驟死倒數！" />, text: '在驟死賽中，第 1 名確定後，其餘玩家必須在很短的時限內答對。' },
  ],

  // 6. 牆壁圍棋2 (All 23 verbatim pages from devilsplan.jaehan.blog!)
  wall_go: [
    { figure: <WallGoRuleFigure mode="board" />, text: '牆壁圍棋2是在棋盤上立牆，讓自己的領地最大的遊戲。' },
    { figure: <WallGoRuleFigure mode="pieces" />, text: '每位玩家各有方棋與圓棋各 1 個。' },
    { figure: <WallGoRuleFigure mode="pieces" />, text: '方棋只能朝上下左右其中一個方向移動 1 到 2 格。' },
    { figure: <WallGoRuleFigure mode="pieces" />, text: '圓棋可朝上下左右移動 1 格，並可向左或向右轉向再移動 1 格。' },
    { figure: <ClassicCardFigure tiles={['①', '②', '③']} caption="號碼球決定順序" />, text: '遊戲開始前抽號碼球決定遊戲順序。抽到 1 號的玩家為先手。' },
    { figure: <WallGoRuleFigure mode="board" />, text: '從先手開始依序在方棋與圓棋中擇一，放在棋盤上任意一格。之後第二個棋子依相反順序放置。' },
    { figure: <WallGoRuleFigure mode="board" />, text: '玩家在自己的回合選擇一個自己的棋子移動。此時不能移動到已有其他棋子的格子。' },
    { figure: <WallGoRuleFigure mode="board" />, text: '棋子移動完畢後，在該棋子周圍的 4 個面中擇一立牆。已經立牆的地方不能再立牆。' },
    { figure: <ClassicCardFigure tiles={['⏱ 90s', '逾時隨機立牆']} />, text: '必須在限時 90 秒內結束自己的回合，超過 90 秒則會隨機立一道牆。' },
    { figure: <WallGoRuleFigure mode="board" />, text: '若棋子移動的路徑被牆擋住，就不能朝該方向移動。' },
    { figure: <WallGoRuleFigure mode="wallbreak" />, text: '不過，每位玩家在自己的回合僅有 1 次機會可以破牆移動。此時必須破除移動路徑上的牆再移動。' },
    { figure: <WallGoRuleFigure mode="board" />, text: '沒有棋子可以移動的玩家會被跳過回合。所有玩家都無法移動時，遊戲結束。' },
    { figure: <WallGoRuleFigure mode="separated" />, text: '以同樣方式持續移動棋子與立牆，當各玩家的棋子被牆隔開、各自的領地分離時，遊戲立即結束。' },
    { figure: <WallGoRuleFigure mode="separated" />, text: '請注意，此時即使有玩家尚未使用破牆，遊戲仍會結束。' },
    { figure: <ClassicCardFigure tiles={['24 格', 'VS', '18 格']} caption="領地由大到小排名" />, text: '合計各玩家棋子所在領地的格數，依領地由大到小決定排名。' },
    { figure: <ClassicCardFigure tiles={['最大單塊 16 格', '>', '最大單塊 12 格']} />, text: '若合計的領地大小相同，則只比較這些玩家領地中較大的那一塊來決定排名。' },
    { figure: <ClassicCardFigure tiles={['平手重賽']} />, text: '若仍無法分出排名，同分的玩家再比一次。' },
    { figure: <ClassicCardFigure tiles={['#1 晉級', '#2 vs #3 加賽']} />, text: '領先者確定為第 1 名。其餘 2 位玩家再比一局牆壁圍棋。' },
    { figure: <WallGoRuleFigure mode="pieces" />, text: '兩位玩家各獲得方棋 2 個與圓棋 2 個，共 4 個棋子。' },
    { figure: <WallGoRuleFigure mode="board" />, text: '2 個圓棋的起始位置已事先指定，玩家只能自由擺放 2 個方棋。' },
    { figure: <WallGoRuleFigure mode="board" />, text: '這場遊戲不能使用破牆。' },
    { figure: <ClassicCardFigure tiles={['#2 勝者', '#3 敗者']} />, text: '遊戲結束時，領地較大的玩家為第 2 名，另一位玩家為第 3 名。' },
    { figure: <WallGoRuleFigure mode="pieces" />, text: '在設定中開啟紅綠色弱模式後，玩家的棋子和牆會改為較容易分辨的顏色。' },
  ],

  // 7. 算式紅綠燈 (All 22 verbatim pages from devilsplan.jaehan.blog!)
  traffic_light: [
    { figure: <TrafficRuleFigure chars={['1', '2', '+', '6', '=', '1', '8']} tones={['green', 'yellow', 'green', 'green', 'green', 'red', 'red']} />, text: '算式紅綠燈是透過顏色提示，猜出對手玩家所出算式的遊戲。' },
    { figure: <TrafficRuleFigure chars={['3', '×', '6', '-', '9', '=', '9']} />, text: '遊戲開始後，玩家需在 3 分鐘內秘密提交自己的算式。' },
    { figure: <TrafficRuleFigure chars={['0–9', '+', '-', '×', '÷', '=', '^']} />, text: '算式可使用的數字為 0 到 9，符號為加、減、乘、除、等號、次方。' },
    { figure: <TrafficRuleFigure chars={['2', '^', '3', '+', '1', '=', '9']} />, text: '數字與符號都可以重複使用。' },
    { figure: <TrafficRuleFigure chars={['1', '2', '+', '6', '=', '1', '8']} tones={['green', 'green', 'green', 'green', 'green', 'green', 'green']} />, text: '此時算式必須正確成立。' },
    { figure: <TrafficRuleFigure chars={['2', '^', '3', '=', '4', '×', '2']} />, text: '依次方、乘除、加減的順序計算，有多個等號時，每一邊的值都必須相等。' },
    { figure: <TrafficRuleFigure chars={['+', '1', '2', '+', '-', '3', '=']} tones={['red', 'white', 'white', 'red', 'red', 'white', 'red']} />, text: '符號不能相鄰連續使用，算式必須以數字開頭。' },
    { figure: <TrafficRuleFigure chars={['2', '^', '+', '3', '=', '1', '1']} tones={['white', 'white', 'red', 'white', 'white', 'white', 'white']} />, text: '不允許省略乘號，次方後面一定要接數字。' },
    { figure: <TrafficRuleFigure chars={['0', '8', '+', '4', '=', '1', '2']} tones={['red', 'red', 'white', 'white', 'white', 'white', 'white']} />, text: '此外，兩位數以上的數字開頭不能是 0。' },
    { figure: <TrafficRuleFigure chars={['2', '0', '-', '8', '=', '1', '2']} />, text: '算式提交完畢後，須在 5 分鐘內組合數字與符號，寫出對手算式的預測答案。' },
    { figure: <TrafficRuleFigure chars={['9', '+', '9', '=', '1', '2', '3']} />, text: '預測答案的算式不必實際成立。' },
    { figure: <TrafficRuleFigure chars={['0', '5', '+', '+', '=', '0', '9']} />, text: '預測答案也可以連續使用符號，或使用以 0 開頭的數。' },
    { figure: <TrafficRuleFigure chars={['7', '+', '8', '-', '6', '=', '9']} tones={['red', 'green', 'yellow', 'red', 'yellow', 'green', 'green']} />, text: '所有玩家寫完答案後，每一格會顯示顏色提示並公開。' },
    { figure: <TrafficRuleFigure chars={['7', '+', '8', '-', '6', '=', '9']} tones={['red', 'white', 'white', 'red', 'white', 'white', 'white']} />, text: '紅色表示該數字或符號不在正解算式中。' },
    { figure: <TrafficRuleFigure chars={['7', '+', '8', '-', '6', '=', '9']} tones={['white', 'white', 'yellow', 'white', 'yellow', 'white', 'white']} />, text: '黃色表示該數字或符號在正解算式中，但位置不對。' },
    { figure: <TrafficRuleFigure chars={['7', '+', '8', '-', '6', '=', '9']} tones={['white', 'green', 'white', 'white', 'white', 'green', 'green']} />, text: '綠色表示該數字或符號在正確的位置。' },
    { figure: <ClassicCardFigure tiles={['灰 (無)', '橘 (錯位)', '藍 (正確)']} caption="紅綠色弱模式" />, text: '在設定中開啟紅綠色弱模式後，紅、黃、綠會改為灰、橘、藍。' },
    { figure: <TrafficRuleFigure chars={['9', '+', '9', '-', '9', '=', '9']} tones={['red', 'white', 'red', 'white', 'red', 'white', 'green']} />, text: '若同一個數字或符號寫了好幾個，但正解算式中只有 1 個，其中一個會依位置顯示綠色或黃色，其餘全部顯示紅色。' },
    { figure: <ClassicCardFigure tiles={['00:00 逾時', '無顏色提示']} />, text: '若未在時限內寫出答案，就不會得到任何提示。' },
    { figure: <TrafficRuleFigure chars={['6', '×', '3', '-', '9', '=', '9']} tones={['yellow', 'green', 'yellow', 'green', 'green', 'green', 'green']} />, text: '玩家參考得到的提示，再次在 5 分鐘內修改並寫出預測算式。' },
    { figure: <TrafficRuleFigure chars={['3', '×', '6', '-', '9', '=', '9']} tones={['green', 'green', 'green', 'green', 'green', 'green', 'green']} />, text: '如此反覆作答，猜中對手正解算式的玩家獲勝。' },
    { figure: <ClassicCardFigure tiles={['同回雙雙命中', '→ 重新出題加賽']} />, text: '若雙方在同一回合都猜中正解算式，則重新出題再戰，直到分出勝負。' },
  ],

  // 8. 魔鬼的移除 (TDP S2 Day 1 Prison Match — styled identically to devilsplan.jaehan.blog manual!)
  remove_one: [
    { figure: <ClassicCardFigure tiles={['1', '2', '3', '4', '5', '6', '7', '8']} caption="起始手牌 1～8" />, text: '魔鬼的移除是透過兩階段選牌、以全場「唯一且最小的數字」奪取積分的心理博弈遊戲。' },
    { figure: <ClassicCardFigure tiles={['暗選 [2]', '暗選 [5]']} caption="第一階段：挑出 2 張" />, text: '每輪開始時，所有玩家從可用手牌中秘密挑出 2 張牌並同時公開在牌桌上。' },
    { figure: <ClassicCardFigure tiles={['打出 [2]', '收回 [5] 🔒']} caption="第二階段：二擇一出牌" />, text: '確認全場公開的兩張候選牌後，秘密決定最終打出其中 1 張。打出的牌永久移除，未打出的另 1 張於下一輪暫時鎖定無法使用。' },
    { figure: <ClassicCardFigure tiles={['1 撞號✕', '1 撞號✕', '2 唯一勝！']} caption="撞號作廢・最小獨贏" />, text: '開牌時，兩名以上玩家打出的相同數字全部撞號作廢；其餘未撞號數字中最小者獲勝得分。' },
  ],

  // 9. 算式金字塔 (TDP S2 Day 6 Prison Match — styled identically to devilsplan.jaehan.blog manual!)
  equation_pyramid: [
    { figure: <ClassicCardFigure tiles={['TARGET 23', '3', '5', '8']} caption="3 × 5 + 8 = 23" />, text: '算式金字塔是從 6 張數字磚中選出 3 張不重複牌，搭配 2 個四則運算符號湊出目標數的遊戲。' },
    { figure: <ClassicCardFigure tiles={['+', '-', '×', '÷']} caption="先乘除・後加減" />, text: '運算符號可以重複使用，計算順序一律遵循「先乘除、後加減」，且除法必須整除。' },
    { figure: <ClassicCardFigure tiles={['15 秒內命中', '+25% 速攻加成']} />, text: '精準命中目標數即可得分；在每局前 15 秒內快速解出可額外獲得速度紅利分數。' },
  ],

  // 10. 黃金估價師
  golden_appraiser: [
    { figure: <ClassicCardFigure tiles={['NT$ 5,990', '▲ 更高', '▼ 更低']} caption="高低鑑價模式" />, text: '黃金估價師是考驗台灣真實商品與服務官方定價直覺的估價對決遊戲。' },
    { figure: <ClassicCardFigure tiles={['精準命中 ×2', '不超標最接近勝']} caption="盲標競價模式" />, text: '盲標競價時，不超過真實售價且最接近者獲勝（完全命中獲雙倍分）；若全場皆超過原價，則超標最少者敗部復活獲得半額分。' },
  ],

  // 11. 終極問答
  ultimate_quiz: [
    { figure: <ClassicCardFigure tiles={['A', 'B', 'C', 'D']} caption="限時四選一作答" />, text: '終極問答是結合跨領域推理題庫與一次性求救王牌的生存問答遊戲。' },
    { figure: <ClassicCardFigure tiles={['1/2 刪去法', 'Call Out ×1.5']} caption="整場各限用 1 次" />, text: '每人整場握有 1 次「1/2 刪去法」（剔除兩個錯誤選項）與每題全場限搶 1 次的「Call Out」（延長作答時間並將本題積分加碼為 1.5 倍對賭）。' },
  ],

  // 12. 對稱謎題 (Verbatim 8-page rulebook from devilsplan.jaehan.blog)
  symmetry_puzzle: [
    { figure: <ClassicCardFigure tiles={['紅 •', '藍 ••', '綠 •••']} caption="同色拼片分組" />, text: '對稱謎題是將給定的拼片組合成一個圖形的遊戲。' },
    { figure: <ClassicCardFigure tiles={['◀ 軸線 ▶', '左右完全一致']} caption="線對稱圖形" />, text: '完成的拼圖必須是線對稱圖形，以一條對稱軸為準，左右完全一致。' },
    { figure: <ClassicCardFigure tiles={['正面圓點 ✓', '翻面使用 ✕']} caption="僅可平移與旋轉" />, text: '不過，拼片不能翻面使用。' },
    { figure: <ClassicCardFigure tiles={['紅 ✓', '藍 ✓', '綠 ✓', '搶答']} caption="全色完成後搶答" />, text: '完成所有顏色的拼圖後，按下搶答鈕進行判定。' },
    { figure: <ClassicCardFigure tiles={['答錯鎖定 20 秒', '仍可調整拼片']} />, text: '答錯後，20 秒內無法按搶答鈕。這段時間仍可移動拼片。' },
    { figure: <ClassicCardFigure tiles={['#1', '#2', '#3']} caption="依完成先後排名" />, text: '依完成的先後順序決定名次。' },
    { figure: <ClassicCardFigure tiles={['首名完成', '→ 45 秒驟死倒數']} />, text: '在驟死賽中，第 1 名確定後，其餘玩家必須在很短的時限內完成圖形。' },
    { figure: <ClassicCardFigure tiles={['橘 •', '天藍 ••', '洋紅 •••']} caption="紅綠色弱模式" />, text: '在設定中開啟紅綠色弱模式後，拼片會改為較容易分辨的顏色。' },
  ],

  ...EXTRA_SITE_RULEBOOKS,
};
