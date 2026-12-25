/* oxlint-disable react/only-export-components */
import type React from 'react';
import type { RulePageSpec } from './rulebooks.tsx';

// ==================== Shared Tabletop Primitives (#65638d Stage) ====================

const Pill: React.FC<{
  children: React.ReactNode;
  bg?: string;
  color?: string;
  border?: string;
  mono?: boolean;
}> = ({ children, bg = '#202329', color = '#efedf0', border = '#39374f', mono }) => (
  <span
    className={mono ? 'font-mono' : undefined}
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      padding: '3px 10px',
      borderRadius: 999,
      background: bg,
      color,
      border: `1.5px solid ${border}`,
      fontSize: '0.74rem',
      fontWeight: 800,
      whiteSpace: 'nowrap',
      boxShadow: '0 2px 6px rgba(0,0,0,0.22)',
    }}
  >
    {children}
  </span>
);

const CasinoChip: React.FC<{
  label?: string;
  color?: string;
  size?: number;
  dim?: boolean;
}> = ({ label, color = '#d6b46a', size = 34, dim }) => (
  <div
    className="font-mono"
    style={{
      width: size,
      height: size,
      borderRadius: '50%',
      background: dim ? '#292844' : color,
      border: `3px dashed ${dim ? '#4b4a66' : '#202329'}`,
      boxShadow: '0 3px 8px rgba(0,0,0,0.35)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: dim ? '#9ca3af' : '#14161b',
      fontWeight: 900,
      fontSize: size * 0.36,
      opacity: dim ? 0.65 : 1,
    }}
  >
    {label}
  </div>
);

const MiniCard: React.FC<{
  top?: string;
  main: string;
  bottom?: string;
  bg?: string;
  fg?: string;
  border?: string;
  w?: number;
  h?: number;
  faceDown?: boolean;
  dim?: boolean;
  glow?: boolean;
}> = ({
  top,
  main,
  bottom,
  bg = '#202329',
  fg = '#f5f3fa',
  border = '#4b4a66',
  w = 40,
  h = 56,
  faceDown,
  dim,
  glow,
}) => (
  <div
    className="font-mono"
    style={{
      width: w,
      height: h,
      borderRadius: 6,
      background: faceDown
        ? 'repeating-linear-gradient(135deg, #292844 0 5px, #353357 5px 10px)'
        : bg,
      color: faceDown ? '#c4b5fd' : fg,
      border: `2px solid ${glow ? '#f5d061' : border}`,
      boxShadow: glow ? '0 0 12px rgba(245,208,97,0.45)' : '0 3px 8px rgba(0,0,0,0.32)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: top || bottom ? 'space-between' : 'center',
      padding: top || bottom ? '3px 2px' : 0,
      opacity: dim ? 0.45 : 1,
      flexShrink: 0,
    }}
  >
    {faceDown ? (
      <span style={{ fontSize: w * 0.42, fontWeight: 900 }}>?</span>
    ) : (
      <>
        {top && <span style={{ fontSize: '0.58rem', fontWeight: 800, opacity: 0.82, lineHeight: 1 }}>{top}</span>}
        <span style={{ fontSize: w >= 42 ? '1rem' : '0.86rem', fontWeight: 900, lineHeight: 1 }}>{main}</span>
        {bottom && <span style={{ fontSize: '0.58rem', fontWeight: 800, opacity: 0.85, lineHeight: 1 }}>{bottom}</span>}
      </>
    )}
  </div>
);

const ColorblindToggle: React.FC<{
  title: string;
  before: Array<{ label: string; color: string }>;
  after: Array<{ label: string; color: string }>;
}> = ({ title, before, after }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '4px 12px',
        borderRadius: 999,
        background: '#202329',
        border: '1.5px solid #39374f',
        fontSize: '0.74rem',
        fontWeight: 800,
        color: '#efedf0',
      }}
    >
      <span>{title}</span>
      <span
        style={{
          width: 30,
          height: 16,
          borderRadius: 999,
          background: '#22c55e',
          padding: 2,
          display: 'inline-flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
        }}
      >
        <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#ffffff' }} />
      </span>
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <div style={{ display: 'flex', gap: 5, padding: '8px 10px', borderRadius: 8, background: 'rgba(32,35,41,0.7)', border: '1px solid #39374f' }}>
        {before.map((b, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
            <span style={{ width: 22, height: 22, borderRadius: 5, background: b.color, border: '1.5px solid #14161b' }} />
            <span style={{ fontSize: '0.62rem', color: '#b6b5bd', fontWeight: 700 }}>{b.label}</span>
          </div>
        ))}
      </div>
      <span style={{ color: '#f5d061', fontWeight: 900, fontSize: '1.05rem' }}>→</span>
      <div style={{ display: 'flex', gap: 5, padding: '8px 10px', borderRadius: 8, background: '#202329', border: '1.5px solid #f5d061' }}>
        {after.map((a, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
            <span style={{ width: 22, height: 22, borderRadius: 5, background: a.color, border: '1.5px solid #14161b' }} />
            <span style={{ fontSize: '0.62rem', color: '#f5f3fa', fontWeight: 800 }}>{a.label}</span>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const PadlockSvg: React.FC<{ color?: string; size?: number }> = ({ color = '#9ca3af', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M5 7V5a3 3 0 0 1 6 0v2" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    <rect x="3" y="7" width="10" height="7" rx="2" fill={color} />
  </svg>
);

const CoinFlipBadge: React.FC<{ left: string; right: string; note?: string }> = ({ left, right, note }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <Pill bg="#202329" border="#d6b46a" color="#f5d061">{left}</Pill>
      <svg width="46" height="46" viewBox="0 0 46 46">
        <circle cx="23" cy="23" r="20" fill="#d6b46a" stroke="#202329" strokeWidth="2.5" />
        <circle cx="23" cy="23" r="15" fill="none" stroke="#855f1e" strokeWidth="1.5" strokeDasharray="3 2" />
        <text x="23" y="27" textAnchor="middle" fill="#202329" fontSize="13" fontWeight="900">COIN</text>
      </svg>
      <Pill bg="#202329" border="#38bdf8" color="#bae6fd">{right}</Pill>
    </div>
    {note && <Pill bg="#39374f" border="#4b4a66">{note}</Pill>}
  </div>
);

// ==================== 8. Secret Code Figures ====================

type SecretCodeMode =
  | 'checklist'
  | 'deck26'
  | 'az_map'
  | 'az_examples'
  | 'attrs'
  | 'code_order'
  | 'buzzer'
  | 'buzzer_lock'
  | 'wrong_lock'
  | 'pass_rank'
  | 'rounds'
  | 'total_score'
  | 'colorblind';

const SecretCodeFigure: React.FC<{ mode: SecretCodeMode }> = ({ mode }) => {
  if (mode === 'checklist') {
    const code = [
      { l: 'B', n: '2', c: '#38bdf8', s: '●' },
      { l: 'G', n: '7', c: '#a855f7', s: '▲' },
      { l: 'N', n: '14', c: '#38bdf8', s: '★' },
      { l: 'V', n: '22', c: '#facc15', s: '■' },
    ];
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            padding: '8px 10px',
            borderRadius: 8,
            background: '#202329',
            border: '1.5px solid #39374f',
            display: 'flex',
            flexDirection: 'column',
            gap: 5,
            fontSize: '0.72rem',
            fontWeight: 700,
            color: '#efedf0',
          }}
        >
          <span style={{ color: '#c4b5fd', fontWeight: 900, fontSize: '0.68rem', letterSpacing: '0.08em' }}>條件清單</span>
          <span><strong style={{ color: '#22c55e' }}>✓</strong> 藍色卡牌 2 張</span>
          <span><strong style={{ color: '#22c55e' }}>✓</strong> 包含星形 ★</span>
          <span><strong style={{ color: '#22c55e' }}>✓</strong> 數字總和 = 45</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <div style={{ display: 'flex', gap: 5 }}>
            {code.map((card) => (
              <MiniCard key={card.l} top={card.n} main={card.l} bottom={card.s} border={card.c} fg={card.c} w={38} h={56} />
            ))}
          </div>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>CODE: BGNV</Pill>
        </div>
      </div>
    );
  }

  if (mode === 'deck26') {
    const colors = ['#f5f3fa', '#38bdf8', '#a855f7', '#facc15', '#a3e635'];
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(9, 26px)',
            gap: 4,
            padding: 8,
            borderRadius: 8,
            background: '#202329',
            border: '1.5px solid #39374f',
          }}
        >
          {letters.map((ch, idx) => (
            <div
              key={ch}
              className="font-mono"
              style={{
                width: 26,
                height: 30,
                borderRadius: 4,
                background: '#292844',
                border: `1.5px solid ${colors[idx % colors.length]}`,
                color: colors[idx % colors.length],
                fontSize: '0.72rem',
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {ch}
            </div>
          ))}
        </div>
        <Pill bg="#39374f" border="#4b4a66" mono>A ～ Z · 共 26 張卡牌</Pill>
      </div>
    );
  }

  if (mode === 'az_map') {
    const items = [
      { l: 'A', n: '1' },
      { l: 'B', n: '2' },
      { l: 'C', n: '3' },
      { l: '···', n: '···' },
      { l: 'X', n: '24' },
      { l: 'Y', n: '25' },
      { l: 'Z', n: '26' },
    ];
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', gap: 5, padding: 8, borderRadius: 8, background: '#202329', border: '1.5px solid #39374f' }}>
          {items.map((it, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <div
                className="font-mono"
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 5,
                  background: it.l === '···' ? 'transparent' : '#f5f3fa',
                  color: it.l === '···' ? '#b6b5bd' : '#0b0b10',
                  fontWeight: 900,
                  fontSize: '0.88rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {it.l}
              </div>
              <span style={{ color: '#f5d061', fontSize: '0.68rem', fontWeight: 900 }}>{it.l === '···' ? '' : '↕'}</span>
              <div
                className="font-mono"
                style={{
                  width: 32,
                  height: 24,
                  borderRadius: 4,
                  background: it.l === '···' ? 'transparent' : '#39374f',
                  color: '#f5d061',
                  fontWeight: 900,
                  fontSize: '0.78rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {it.n}
              </div>
            </div>
          ))}
        </div>
        <Pill bg="#39374f" border="#f5d061" color="#f5d061">固定字母編號對照</Pill>
      </div>
    );
  }

  if (mode === 'az_examples') {
    const sample = [
      { l: 'A', n: '1', c: '#f5f3fa', s: '■' },
      { l: 'B', n: '2', c: '#38bdf8', s: '●' },
      { l: 'Z', n: '26', c: '#a3e635', s: '★' },
    ];
    return (
      <div style={{ display: 'flex', gap: 14 }}>
        {sample.map((card) => (
          <div key={card.l} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <MiniCard top={card.n} main={card.l} bottom={card.s} border={card.c} fg={card.c} w={50} h={68} />
            <Pill bg="#202329" border={card.c} color={card.c} mono>{`${card.l} = ${card.n}`}</Pill>
          </div>
        ))}
      </div>
    );
  }

  if (mode === 'attrs') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <MiniCard top="7" main="G" bottom="▲" border="#38bdf8" fg="#38bdf8" w={54} h={76} glow />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: '0.7rem', color: '#efedf0', fontWeight: 800, width: 42 }}>5 顏色</span>
            {['#f5f3fa', '#38bdf8', '#a855f7', '#facc15', '#a3e635'].map((c, i) => (
              <span key={i} style={{ width: 20, height: 20, borderRadius: '50%', background: c, border: '2px solid #202329' }} />
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: '0.7rem', color: '#efedf0', fontWeight: 800, width: 42 }}>5 圖形</span>
            {['■', '●', '▲', '◆', '★'].map((sh, i) => (
              <span
                key={i}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 4,
                  background: '#202329',
                  color: '#efedf0',
                  fontSize: '0.82rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {sh}
              </span>
            ))}
          </div>
          <Pill bg="#39374f" border="#c4b5fd" color="#c4b5fd">每題顏色與圖形皆重置</Pill>
        </div>
      </div>
    );
  }

  if (mode === 'code_order') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {['B', 'G', 'N', 'V'].map((ch, idx) => (
            <span key={ch} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <MiniCard main={ch} bg="#202329" border="#22c55e" fg="#f5f3fa" w={38} h={46} />
              {idx < 3 && <span style={{ color: '#22c55e', fontWeight: 900 }}>{'<'}</span>}
            </span>
          ))}
          <span style={{ color: '#22c55e', fontWeight: 900, marginLeft: 4 }}>✓</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, opacity: 0.72 }}>
          {['G', 'B', 'V', 'N'].map((ch) => (
            <MiniCard key={ch} main={ch} bg="#202329" border="#ef4444" fg="#fca5a5" w={30} h={36} />
          ))}
          <span style={{ color: '#ef4444', fontWeight: 900, fontSize: '0.8rem' }}>✕ 順序錯誤</span>
        </div>
      </div>
    );
  }

  if (mode === 'buzzer') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              padding: '10px 24px',
              borderRadius: 999,
              background: '#efedf0',
              color: '#202329',
              fontWeight: 900,
              fontSize: '0.96rem',
              border: '3px solid #f5d061',
              boxShadow: '0 6px 18px rgba(0,0,0,0.35)',
            }}
          >
            搶答 · 10s
          </div>
          <div
            className="font-mono"
            style={{
              padding: '7px 14px',
              borderRadius: 8,
              background: '#202329',
              border: '1.5px solid #f5d061',
              color: '#f5d061',
              fontWeight: 900,
              fontSize: '0.9rem',
            }}
          >
            “B - G - N - V”
          </div>
        </div>
        <div style={{ width: 220, height: 7, borderRadius: 999, background: '#202329', overflow: 'hidden' }}>
          <div style={{ width: '68%', height: '100%', background: 'linear-gradient(90deg, #f5d061, #f97316)' }} />
        </div>
      </div>
    );
  }

  if (mode === 'buzzer_lock') {
    return (
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 8,
            background: '#202329',
            border: '2px solid #f5d061',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <span style={{ fontSize: '0.78rem', fontWeight: 900, color: '#f5d061' }}>玩家 A</span>
          <Pill bg="#f5d061" color="#14161b" border="#f5d061" mono>作答中 07s</Pill>
        </div>
        {['玩家 B', '玩家 C'].map((p) => (
          <div
            key={p}
            style={{
              padding: '10px 12px',
              borderRadius: 8,
              background: 'rgba(32,35,41,0.7)',
              border: '1.5px solid #39374f',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 5,
              opacity: 0.72,
            }}
          >
            <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#b6b5bd' }}>{p}</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.7rem', color: '#ef4444', fontWeight: 800 }}>
              <PadlockSvg color="#ef4444" size={12} /> 搶答鎖定
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (mode === 'wrong_lock') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', gap: 5 }}>
          {['B', 'G', 'N', 'X'].map((ch, i) => (
            <MiniCard key={i} main={ch} bg="#202329" border={i === 3 ? '#ef4444' : '#4b4a66'} fg={i === 3 ? '#ef4444' : '#efedf0'} w={38} h={46} />
          ))}
        </div>
        <Pill bg="rgba(239,68,68,0.22)" border="#ef4444" color="#fee2e2">
          <PadlockSvg color="#fee2e2" size={12} /> ✕ 答錯 · 本題不可再答
        </Pill>
      </div>
    );
  }

  if (mode === 'pass_rank') {
    const ranks = [
      { pos: '#1', name: 'A', dot: '#f5d061', time: '0:28' },
      { pos: '#2', name: 'B', dot: '#cbd5e1', time: '0:41' },
      { pos: '#3', name: 'C', dot: '#d97706', time: '0:55' },
      { pos: '#4', name: 'D', dot: '#64748b', time: '1:12' },
    ];
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">✓ 正確代碼 · 當場過關</Pill>
        <div style={{ display: 'flex', gap: 7 }}>
          {ranks.map((r) => (
            <div
              key={r.pos}
              style={{
                padding: '7px 10px',
                borderRadius: 7,
                background: '#202329',
                border: `1.5px solid ${r.pos === '#1' ? '#f5d061' : '#39374f'}`,
                textAlign: 'center',
              }}
            >
              <div className="font-mono" style={{ fontSize: '0.72rem', fontWeight: 900, color: r.dot }}>{r.pos}</div>
              <div style={{ fontSize: '0.82rem', fontWeight: 900, color: '#efedf0' }}>{r.name}</div>
              <div className="font-mono" style={{ fontSize: '0.66rem', color: '#b6b5bd' }}>{r.time}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'rounds') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {[1, 2, 3].map((r) => (
          <div key={r} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 78,
                padding: '10px 8px',
                borderRadius: 8,
                background: '#202329',
                border: `2px solid ${r === 1 ? '#f5d061' : '#39374f'}`,
                textAlign: 'center',
              }}
            >
              <div className="font-mono" style={{ fontSize: '0.66rem', color: '#b6b5bd', fontWeight: 800 }}>ROUND</div>
              <div className="font-mono" style={{ fontSize: '1.25rem', fontWeight: 900, color: r === 1 ? '#f5d061' : '#efedf0' }}>{r}</div>
              <div style={{ fontSize: '0.64rem', color: '#c4b5fd', marginTop: 2 }}>新題目</div>
            </div>
            {r < 3 && <span style={{ color: '#efedf0', fontWeight: 900 }}>→</span>}
          </div>
        ))}
      </div>
    );
  }

  if (mode === 'total_score') {
    const rows = [
      { rank: '1st', name: '玩家 A', scores: '3 + 2 + 3', total: 8, gold: true },
      { rank: '2nd', name: '玩家 B', scores: '2 + 3 + 1', total: 6, gold: false },
      { rank: '3rd', name: '玩家 C', scores: '1 + 1 + 2', total: 4, gold: false },
    ];
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, width: 256 }}>
        {rows.map((row) => (
          <div
            key={row.rank}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '6px 12px',
              borderRadius: 6,
              background: '#202329',
              border: `1.5px solid ${row.gold ? '#f5d061' : '#39374f'}`,
              fontSize: '0.78rem',
            }}
          >
            <span className="font-mono" style={{ fontWeight: 900, color: row.gold ? '#f5d061' : '#b6b5bd', width: 32 }}>{row.rank}</span>
            <span style={{ fontWeight: 800, color: '#efedf0' }}>{row.name}</span>
            <span className="font-mono" style={{ fontSize: '0.7rem', color: '#b6b5bd' }}>{row.scores}</span>
            <span className="font-mono" style={{ fontWeight: 900, color: row.gold ? '#f5d061' : '#efedf0' }}>{row.total} 分</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <ColorblindToggle
      title="紅綠色弱模式"
      before={[
        { label: '白', color: '#f5f3fa' },
        { label: '藍', color: '#38bdf8' },
        { label: '紫', color: '#a855f7' },
        { label: '黃', color: '#facc15' },
        { label: '綠', color: '#a3e635' },
      ]}
      after={[
        { label: '白', color: '#f5f3fa' },
        { label: '藍', color: '#2563eb' },
        { label: '紫', color: '#a855f7' },
        { label: '橘', color: '#f97316' },
        { label: '青', color: '#2dd4bf' },
      ]}
    />
  );
};

// ==================== 9. Fence Loop Figures ====================

type FenceMode =
  | 'intro'
  | 'origin'
  | 'clue_anatomy'
  | 'blank_area'
  | 'single_loop'
  | 'invalid_split'
  | 'all_clues'
  | 'buzzer'
  | 'lockout'
  | 'rank'
  | 'sudden_death';

const FenceMiniBoard: React.FC<{
  loop?: boolean;
  showChecks?: boolean;
  showBlankQ?: boolean;
  showArrows?: boolean;
  size?: number;
}> = ({ loop, showChecks, showBlankQ, showArrows, size = 148 }) => (
  <svg width={size} height={size} viewBox="0 0 164 164">
    <rect x="6" y="6" width="152" height="152" rx="10" fill="#202329" stroke="#39374f" strokeWidth="2" />
    {loop && (
      <path
        d="M34 34 L98 34 L98 66 L130 66 L130 130 L98 130 L98 98 L66 98 L66 66 L34 66 Z"
        fill="rgba(196,181,253,0.14)"
        stroke="#c4b5fd"
        strokeWidth="4"
        strokeLinejoin="round"
      />
    )}
    {showBlankQ && (
      <>
        <rect x="102" y="38" width="24" height="24" rx="4" fill="none" stroke="#f5d061" strokeWidth="1.5" strokeDasharray="3 2" />
        <text x="114" y="55" textAnchor="middle" fill="#f5d061" fontSize="13" fontWeight="900">?</text>
        <rect x="38" y="102" width="24" height="24" rx="4" fill="none" stroke="#f5d061" strokeWidth="1.5" strokeDasharray="3 2" />
        <text x="50" y="119" textAnchor="middle" fill="#f5d061" fontSize="13" fontWeight="900">?</text>
      </>
    )}
    {[34, 66, 98, 130].map((y) =>
      [34, 66, 98, 130].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3.6" fill="#efedf0" />)
    )}
    {[
      { x: 50, y: 55, v: '3' },
      { x: 82, y: 55, v: '2' },
      { x: 82, y: 87, v: '2' },
      { x: 114, y: 119, v: '3' },
    ].map((c, idx) => (
      <g key={idx}>
        <text x={c.x} y={c.y} textAnchor="middle" fill={showChecks ? '#22c55e' : '#f5f3fa'} fontSize="14" fontWeight="900">
          {c.v}
        </text>
        {showChecks && (
          <text x={c.x + 10} y={c.y - 7} textAnchor="middle" fill="#22c55e" fontSize="9" fontWeight="900">✓</text>
        )}
      </g>
    ))}
    {showArrows && (
      <>
        <polygon points="68,30 76,34 68,38" fill="#f5d061" />
        <polygon points="126,95 130,103 134,95" fill="#f5d061" />
        <polygon points="84,94 76,98 84,102" fill="#f5d061" />
      </>
    )}
  </svg>
);

const FenceFigure: React.FC<{ mode: FenceMode }> = ({ mode }) => {
  if (mode === 'intro') {
    return <FenceMiniBoard loop />;
  }

  if (mode === 'origin') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <FenceMiniBoard loop size={126} />
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 8,
            background: '#202329',
            border: '1.5px solid #d6b46a',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <span className="font-mono" style={{ fontSize: '0.68rem', color: '#f5d061', fontWeight: 900, letterSpacing: '0.14em' }}>
            SLITHERLINK
          </span>
          <span className="font-mono" style={{ fontSize: '1.3rem', fontWeight: 900, color: '#efedf0' }}>1989</span>
          <span style={{ fontSize: '0.72rem', color: '#b6b5bd', fontWeight: 700 }}>日本經典邏輯謎題</span>
        </div>
      </div>
    );
  }

  if (mode === 'clue_anatomy') {
    const cells = [
      { n: '0', edges: [] as string[] },
      { n: '1', edges: ['M14 14 L50 14'] },
      { n: '2', edges: ['M14 14 L50 14', 'M50 14 L50 50'] },
      { n: '3', edges: ['M14 14 L50 14', 'M50 14 L50 50', 'M50 50 L14 50'] },
    ];
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          {cells.map((c) => (
            <svg key={c.n} width="64" height="64" viewBox="0 0 64 64">
              <rect x="2" y="2" width="60" height="60" rx="8" fill="#202329" stroke="#39374f" strokeWidth="1.5" />
              {c.edges.map((d, i) => (
                <path key={i} d={d} stroke="#f5d061" strokeWidth="4" strokeLinecap="round" />
              ))}
              {[[14, 14], [50, 14], [14, 50], [50, 50]].map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r="3.5" fill="#efedf0" />
              ))}
              <text x="32" y="38" textAnchor="middle" fill="#f5f3fa" fontSize="18" fontWeight="900">{c.n}</text>
            </svg>
          ))}
        </div>
        <Pill bg="#39374f" border="#4b4a66">數字 ＝ 四邊中連上的線段數</Pill>
      </div>
    );
  }

  if (mode === 'blank_area') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <FenceMiniBoard showBlankQ size={142} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061">? 空白區</Pill>
          <span style={{ fontSize: '0.74rem', color: '#efedf0', fontWeight: 700, maxWidth: 112 }}>
            線段數未公開，可連 0～3 條線
          </span>
        </div>
      </div>
    );
  }

  if (mode === 'single_loop') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <FenceMiniBoard loop showArrows size={142} />
        <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">✓ 唯一封閉線</Pill>
      </div>
    );
  }

  if (mode === 'invalid_split') {
    return (
      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <svg width="118" height="118" viewBox="0 0 132 132">
            <rect x="4" y="4" width="124" height="124" rx="8" fill="#202329" stroke="#ef4444" strokeWidth="2" />
            {[24, 52, 80, 108].map((y) =>
              [24, 52, 80, 108].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3" fill="#b6b5bd" />)
            )}
            <rect x="24" y="24" width="28" height="28" fill="rgba(239,68,68,0.16)" stroke="#ef4444" strokeWidth="3.5" />
            <rect x="80" y="80" width="28" height="28" fill="rgba(239,68,68,0.16)" stroke="#ef4444" strokeWidth="3.5" />
          </svg>
          <Pill bg="rgba(239,68,68,0.2)" border="#ef4444" color="#fecaca">✕ 分成多道</Pill>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <svg width="118" height="118" viewBox="0 0 132 132">
            <rect x="4" y="4" width="124" height="124" rx="8" fill="#202329" stroke="#22c55e" strokeWidth="2" />
            {[24, 52, 80, 108].map((y) =>
              [24, 52, 80, 108].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3" fill="#b6b5bd" />)
            )}
            <path d="M24 24 L80 24 L80 80 L24 80 Z" fill="rgba(34,197,94,0.15)" stroke="#22c55e" strokeWidth="3.5" />
            <circle cx="108" cy="108" r="7" fill="none" stroke="#f5d061" strokeWidth="1.5" strokeDasharray="2 2" />
          </svg>
          <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">✓ 可留空點</Pill>
        </div>
      </div>
    );
  }

  if (mode === 'all_clues') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <FenceMiniBoard loop showChecks size={142} />
        <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">✓ 全部數字吻合</Pill>
      </div>
    );
  }

  if (mode === 'buzzer') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <FenceMiniBoard loop size={114} />
        <span style={{ color: '#f5d061', fontWeight: 900, fontSize: '1.1rem' }}>→</span>
        <div
          style={{
            padding: '12px 22px',
            borderRadius: 999,
            background: '#efedf0',
            color: '#202329',
            fontWeight: 900,
            border: '3px solid #f5d061',
            boxShadow: '0 6px 16px rgba(0,0,0,0.35)',
          }}
        >
          搶答鈕
        </div>
      </div>
    );
  }

  if (mode === 'lockout') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            padding: '8px 20px',
            borderRadius: 999,
            background: 'rgba(32,35,41,0.85)',
            border: '2px solid #ef4444',
            color: '#fca5a5',
            fontWeight: 900,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <PadlockSvg color="#ef4444" size={14} />
          <span>答錯 · 搶答鎖定 20s</span>
        </div>
        <div style={{ width: 220, height: 8, borderRadius: 999, background: '#202329', overflow: 'hidden' }}>
          <div style={{ width: '45%', height: '100%', background: '#ef4444' }} />
        </div>
      </div>
    );
  }

  if (mode === 'rank') {
    return (
      <div style={{ display: 'flex', gap: 10 }}>
        {[
          { r: '#1', n: 'A', t: '0:42', c: '#f5d061' },
          { r: '#2', n: 'B', t: '0:58', c: '#cbd5e1' },
          { r: '#3', n: 'C', t: '1:15', c: '#d97706' },
        ].map((p) => (
          <div
            key={p.r}
            style={{
              width: 72,
              padding: '10px 8px',
              borderRadius: 8,
              background: '#202329',
              border: `2px solid ${p.c}`,
              textAlign: 'center',
            }}
          >
            <div className="font-mono" style={{ color: p.c, fontWeight: 900, fontSize: '0.8rem' }}>{p.r}</div>
            <div style={{ color: '#efedf0', fontWeight: 900, fontSize: '0.92rem', margin: '2px 0' }}>玩家 {p.n}</div>
            <div className="font-mono" style={{ color: '#b6b5bd', fontSize: '0.7rem' }}>{p.t}</div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Pill bg="#202329" border="#f5d061" color="#f5d061">👑 #1 確定</Pill>
        <span style={{ color: '#ef4444', fontWeight: 900 }}>→</span>
        <Pill bg="rgba(239,68,68,0.22)" border="#ef4444" color="#fee2e2" mono>驟死倒數 15s</Pill>
      </div>
      <div style={{ width: 230, height: 9, borderRadius: 999, background: '#202329', overflow: 'hidden', border: '1px solid #ef4444' }}>
        <div style={{ width: '28%', height: '100%', background: 'linear-gradient(90deg, #ef4444, #f97316)' }} />
      </div>
    </div>
  );
};

// ==================== 10. Piggy Bank Figures ====================

const PiggySvg: React.FC<{
  label: string;
  accent?: string;
  cracked?: boolean;
  dim?: boolean;
  width?: number;
}> = ({ label, accent = '#d6b46a', cracked, dim, width = 76 }) => (
  <svg width={width} height={Math.round(width * 0.78)} viewBox="0 0 84 66" style={{ opacity: dim ? 0.45 : 1 }}>
    {/* Ears */}
    <path d="M22 18 L16 7 L31 13 Z" fill="#202329" stroke={accent} strokeWidth="2" />
    <path d="M56 15 L63 7 L64 19 Z" fill="#202329" stroke={accent} strokeWidth="2" />
    {/* Tail */}
    <path d="M12 34 C5 31 6 24 11 26" fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
    {/* Legs */}
    <rect x="23" y="50" width="9" height="10" rx="3" fill="#202329" stroke={accent} strokeWidth="2" />
    <rect x="50" y="50" width="9" height="10" rx="3" fill="#202329" stroke={accent} strokeWidth="2" />
    {/* Body */}
    <ellipse cx="42" cy="34" rx="28" ry="20" fill="#202329" stroke={accent} strokeWidth="2.4" />
    {/* Snout */}
    <rect x="66" y="28" width="12" height="13" rx="5" fill="#292844" stroke={accent} strokeWidth="2" />
    <circle cx="71" cy="33" r="1.3" fill={accent} />
    <circle cx="75" cy="33" r="1.3" fill={accent} />
    {/* Eye */}
    <circle cx="59" cy="27" r="2.2" fill="#f5f3fa" />
    {/* Coin slot */}
    <rect x="33" y="16" width="16" height="3.2" rx="1.6" fill={accent} />
    {/* Crack line when opened */}
    {cracked && (
      <polyline points="41,15 37,26 44,34 38,44 42,54" fill="none" stroke="#ef4444" strokeWidth="2.2" />
    )}
    <text x="41" y="39" textAnchor="middle" fill="#f5d061" fontSize="13" fontWeight="900" fontFamily="monospace">
      {label}
    </text>
  </svg>
);

const BellSvg: React.FC<{ color?: string; ring?: boolean }> = ({ color = '#f5d061', ring }) => (
  <svg width="56" height="48" viewBox="0 0 56 48">
    {ring && (
      <>
        <path d="M8 22 Q4 16 8 10" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M48 22 Q52 16 48 10" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
      </>
    )}
    <rect x="24" y="8" width="8" height="4" rx="2" fill={color} />
    <path d="M14 34 C14 18 20 13 28 13 C36 13 42 18 42 34 Z" fill="#202329" stroke={color} strokeWidth="2.4" />
    <rect x="10" y="34" width="36" height="6" rx="3" fill={color} />
  </svg>
);

const CoinDotPair: React.FC<{ b: string; w: string }> = ({ b, w }) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '3px 10px', borderRadius: 999, background: '#202329', border: '1px solid #39374f' }}>
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.76rem', fontWeight: 900, color: '#efedf0' }}>
      <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#111118', border: '1.5px solid #9ca3af' }} />
      {b}
    </span>
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.76rem', fontWeight: 900, color: '#efedf0' }}>
      <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#f5f3fa' }} />
      {w}
    </span>
  </div>
);

type PiggyMode =
  | 'overview'
  | 'init_bottom'
  | 'first_top'
  | 'drop_coins'
  | 'pass_reveal'
  | 'shift_down'
  | 'declare_count'
  | 'alternate_color'
  | 'doubt_bell'
  | 'first_bell'
  | 'doubt_success'
  | 'doubt_fail'
  | 'new_piggy'
  | 'no_doubt'
  | 'reset_btn'
  | 'reset_confirm'
  | 'challenge_bell'
  | 'challenge_score'
  | 'target_score'
  | 'survival';

const PiggyFigure: React.FC<{ mode: PiggyMode }> = ({ mode }) => {
  if (mode === 'overview') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <PiggySvg label="#1" accent="#d6b46a" width={72} />
          <PiggySvg label="#2" accent="#c4b5fd" width={72} />
          <PiggySvg label="#3" accent="#38bdf8" width={72} />
        </div>
        <CoinDotPair b="記住黑幣" w="記住白幣" />
      </div>
    );
  }

  if (mode === 'init_bottom') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 8, borderRadius: 10, background: 'rgba(32,35,41,0.75)', border: '1.5px solid #39374f' }}>
          <div style={{ width: 88, height: 34, borderRadius: 6, border: '1.5px dashed #4b4a66', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.68rem', color: '#9ca3af' }}>
            上格（空）
          </div>
          <div style={{ width: 88, height: 60, borderRadius: 6, background: '#292844', border: '1.5px solid #d6b46a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <PiggySvg label="#1" accent="#d6b46a" width={68} />
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Pill bg="#202329" border="#d6b46a" color="#f5d061">初始下格撲滿</Pill>
          <CoinDotPair b="黑 1" w="白 1" />
        </div>
      </div>
    );
  }

  if (mode === 'first_top') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 8, borderRadius: 10, background: 'rgba(32,35,41,0.75)', border: '1.5px solid #f5d061' }}>
          <div style={{ width: 92, height: 56, borderRadius: 6, background: '#292844', border: '2px solid #f5d061', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <PiggySvg label="#4" accent="#f5d061" width={66} />
          </div>
          <div style={{ width: 92, height: 56, borderRadius: 6, background: '#292844', border: '1.5px solid #7771a8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <PiggySvg label="#1" accent="#c4b5fd" width={66} />
          </div>
        </div>
        <Pill bg="#202329" border="#f5d061" color="#f5d061">先手持有 2 個撲滿</Pill>
      </div>
    );
  }

  if (mode === 'drop_coins') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 15, height: 15, borderRadius: '50%', background: '#111118', border: '2px solid #9ca3af' }} />
          <span style={{ width: 15, height: 15, borderRadius: '50%', background: '#111118', border: '2px solid #9ca3af' }} />
          <span style={{ width: 15, height: 15, borderRadius: '50%', background: '#f5f3fa', border: '2px solid #202329' }} />
        </div>
        <span style={{ color: '#f5d061', fontWeight: 900, fontSize: '0.9rem', lineHeight: 1 }}>↓ 投入下格 ↓</span>
        <PiggySvg label="#1" accent="#f5d061" width={88} />
        <Pill bg="#202329" border="#39374f" mono>最少 1 枚 · 合計最多 5 枚</Pill>
      </div>
    );
  }

  if (mode === 'pass_reveal') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <Pill bg="#202329" border="#f5d061" color="#f5d061">公開投入：黑 2 · 白 1</Pill>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <PiggySvg label="#1" accent="#d6b46a" width={78} />
          <span style={{ color: '#f5d061', fontWeight: 900, fontSize: '1.2rem' }}>━━▶</span>
          <div style={{ padding: '10px 14px', borderRadius: 8, background: '#202329', border: '1.5px solid #38bdf8', fontWeight: 900, fontSize: '0.84rem', color: '#bae6fd' }}>
            任一對手
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'shift_down') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: 8, borderRadius: 10, background: 'rgba(32,35,41,0.8)', border: '1.5px solid #39374f' }}>
          <div style={{ width: 84, height: 42, borderRadius: 6, border: '1.5px dashed #f5d061', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', color: '#f5d061', fontWeight: 800 }}>
            上格 #4
          </div>
          <span style={{ color: '#f5d061', fontWeight: 900, fontSize: '1rem', lineHeight: 1 }}>↓</span>
          <div style={{ width: 84, height: 54, borderRadius: 6, background: '#292844', border: '2px solid #22c55e', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <PiggySvg label="#4" accent="#22c55e" width={64} />
          </div>
        </div>
        <Pill bg="#202329" border="#22c55e" color="#bbf7d0">上格移至下格</Pill>
      </div>
    );
  }

  if (mode === 'declare_count') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <PiggySvg label="#1" accent="#38bdf8" width={82} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>⏱ 20s 限時作答</Pill>
          <div style={{ padding: '7px 14px', borderRadius: 8, background: '#efedf0', color: '#14161b', fontWeight: 900, fontSize: '0.86rem' }}>
            「黑幣共 3 枚！」
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'alternate_color') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ padding: '10px 14px', borderRadius: 8, background: '#14161b', border: '2px solid #9ca3af', textAlign: 'center' }}>
          <div style={{ width: 22, height: 22, borderRadius: '50%', background: '#111118', border: '2px solid #9ca3af', margin: '0 auto 4px' }} />
          <div style={{ fontSize: '0.76rem', fontWeight: 900, color: '#efedf0' }}>黑幣</div>
        </div>
        <span style={{ color: '#f5d061', fontSize: '1.3rem', fontWeight: 900 }}>⇄</span>
        <div style={{ padding: '10px 14px', borderRadius: 8, background: '#202329', border: '2px solid #f5f3fa', textAlign: 'center' }}>
          <div style={{ width: 22, height: 22, borderRadius: '50%', background: '#f5f3fa', margin: '0 auto 4px' }} />
          <div style={{ fontSize: '0.76rem', fontWeight: 900, color: '#efedf0' }}>白幣</div>
        </div>
      </div>
    );
  }

  if (mode === 'doubt_bell') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <BellSvg color="#ef4444" ring />
        <Pill bg="rgba(239,68,68,0.22)" border="#ef4444" color="#fee2e2" mono>10s 內按鈴宣告質疑！</Pill>
      </div>
    );
  }

  if (mode === 'first_bell') {
    return (
      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-end' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <BellSvg color="#f5d061" ring />
          <Pill bg="#f5d061" color="#14161b" border="#f5d061">1st 質疑權</Pill>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, opacity: 0.45 }}>
          <BellSvg color="#9ca3af" />
          <Pill bg="#202329" border="#39374f" color="#9ca3af">2nd 無效</Pill>
        </div>
      </div>
    );
  }

  if (mode === 'doubt_success') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <PiggySvg label="#1" accent="#ef4444" cracked width={76} />
          <Pill bg="#202329" border="#ef4444" color="#fca5a5" mono>實際 4 ≠ 報 3</Pill>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">質疑成功：質疑者 +1</Pill>
          <Pill bg="rgba(239,68,68,0.2)" border="#ef4444" color="#fecaca">被質疑者 -1</Pill>
        </div>
      </div>
    );
  }

  if (mode === 'doubt_fail') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <PiggySvg label="#1" accent="#22c55e" cracked width={76} />
          <Pill bg="#202329" border="#22c55e" color="#bbf7d0" mono>實際 3 = 報 3</Pill>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Pill bg="rgba(239,68,68,0.2)" border="#ef4444" color="#fecaca">質疑失敗：質疑者 -1</Pill>
          <Pill bg="#202329" border="#4b4a66" color="#efedf0">被質疑者 0</Pill>
        </div>
      </div>
    );
  }

  if (mode === 'new_piggy') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
          <PiggySvg label="#1" accent="#ef4444" cracked dim width={68} />
          <span style={{ fontSize: '0.68rem', color: '#fca5a5', fontWeight: 800 }}>移除</span>
        </div>
        <span style={{ color: '#f5d061', fontWeight: 900, fontSize: '1.1rem' }}>→</span>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <PiggySvg label="#5" accent="#22c55e" width={76} />
          <CoinDotPair b="黑 1" w="白 1" />
        </div>
      </div>
    );
  }

  if (mode === 'no_doubt') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ opacity: 0.45 }}>
          <BellSvg color="#9ca3af" />
        </div>
        <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <PiggySvg label="#1" accent="#d6b46a" width={74} />
          <Pill bg="#202329" border="#d6b46a" color="#f5d061">繼續投幣並傳遞 ↻</Pill>
        </div>
      </div>
    );
  }

  if (mode === 'reset_btn') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <div style={{ padding: '8px 20px', borderRadius: 8, background: '#202329', border: '2px solid #c4b5fd', color: '#c4b5fd', fontWeight: 900, fontSize: '0.9rem' }}>
          ↻ 申請重置撲滿
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <Pill bg="#22c55e" color="#14161b" border="#22c55e">A ✓</Pill>
          <Pill bg="#22c55e" color="#14161b" border="#22c55e">B ✓</Pill>
          <Pill bg="#202329" color="#9ca3af" border="#39374f">C ○</Pill>
          <Pill bg="#202329" color="#9ca3af" border="#39374f">D ○</Pill>
        </div>
      </div>
    );
  }

  if (mode === 'reset_confirm') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <Pill bg="#22c55e" color="#14161b" border="#22c55e">A ✓</Pill>
          <Pill bg="#22c55e" color="#14161b" border="#22c55e">B ✓</Pill>
          <Pill bg="#22c55e" color="#14161b" border="#22c55e">C ✓</Pill>
          <Pill bg="#202329" color="#f5d061" border="#f5d061">D 未申請</Pill>
        </div>
        <Pill bg="#39374f" border="#c4b5fd" color="#efedf0">僅剩 1 人未申請 → 重置確定 · 全面重發</Pill>
      </div>
    );
  }

  if (mode === 'challenge_bell') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <Pill bg="#202329" border="#f5d061" color="#f5d061">未申請者 D</Pill>
        <BellSvg color="#f5d061" ring />
        <Pill bg="#f5d061" color="#14161b" border="#f5d061">宣告挑戰！</Pill>
      </div>
    );
  }

  if (mode === 'challenge_score') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <PiggySvg label="#1 ?" accent="#f5d061" width={60} />
          <PiggySvg label="#2 ?" accent="#f5d061" width={60} />
          <PiggySvg label="#3 ?" accent="#f5d061" width={60} />
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">全部猜對 +3 分</Pill>
          <Pill bg="rgba(239,68,68,0.2)" border="#ef4444" color="#fecaca">任一失誤 -2 分</Pill>
        </div>
      </div>
    );
  }

  if (mode === 'target_score') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: 240 }}>
        {[
          { n: '玩家 A', p: 5, max: 5, win: true },
          { n: '玩家 B', p: 3, max: 5, win: false },
          { n: '玩家 C', p: 1, max: 5, win: false },
        ].map((r) => (
          <div key={r.n} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#efedf0', width: 46 }}>{r.n}</span>
            <div style={{ flex: 1, height: 10, borderRadius: 999, background: '#202329', overflow: 'hidden' }}>
              <div style={{ width: `${(r.p / r.max) * 100}%`, height: '100%', background: r.win ? '#f5d061' : '#8b5cf6' }} />
            </div>
            <span className="font-mono" style={{ fontSize: '0.74rem', fontWeight: 900, color: r.win ? '#f5d061' : '#efedf0' }}>
              {r.p}分
            </span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      {['A', 'B'].map((p) => (
        <div key={p} style={{ padding: '8px 12px', borderRadius: 8, background: 'rgba(32,35,41,0.65)', border: '1.5px solid #ef4444', textAlign: 'center', opacity: 0.6 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#fca5a5' }}>玩家 {p}</div>
          <div style={{ fontSize: '0.66rem', color: '#ef4444', fontWeight: 900 }}>✕ 淘汰</div>
        </div>
      ))}
      <div style={{ padding: '10px 14px', borderRadius: 8, background: '#202329', border: '2px solid #f5d061', textAlign: 'center', boxShadow: '0 0 12px rgba(245,208,97,0.35)' }}>
        <div style={{ fontSize: '0.84rem', fontWeight: 900, color: '#f5d061' }}>👑 玩家 C</div>
        <div style={{ fontSize: '0.68rem', color: '#efedf0', fontWeight: 800 }}>最後倖存優勝</div>
      </div>
    </div>
  );
};

// ==================== 11. Equation Hi-Lo Figures ====================

const METAL = {
  gold: { bg: '#d6b46a', fg: '#14161b', border: '#fef08a', tag: '金' },
  silver: { bg: '#cbd5e1', fg: '#14161b', border: '#f8fafc', tag: '銀' },
  bronze: { bg: '#b45309', fg: '#fffbeb', border: '#f59e0b', tag: '銅' },
  black: { bg: '#18181b', fg: '#f5f3fa', border: '#71717a', tag: '黑' },
  violet: { bg: '#7c3aed', fg: '#ffffff', border: '#c4b5fd', tag: '特' },
  op: { bg: '#202329', fg: '#f5f3fa', border: '#64748b', tag: '符' },
} as const;

const MarkerDisc: React.FC<{ label: string; sub?: string; bg: string; fg?: string; active?: boolean }> = ({
  label,
  sub,
  bg,
  fg = '#14161b',
  active,
}) => (
  <div
    style={{
      width: 58,
      height: 58,
      borderRadius: '50%',
      background: bg,
      border: active ? '3px solid #ffffff' : '2.5px solid #202329',
      boxShadow: active ? '0 0 14px rgba(245,208,97,0.6)' : '0 4px 10px rgba(0,0,0,0.35)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      color: fg,
      fontWeight: 900,
    }}
  >
    <span className="font-mono" style={{ fontSize: label.length > 2 ? '0.82rem' : '1.08rem', lineHeight: 1 }}>{label}</span>
    {sub && <span style={{ fontSize: '0.6rem', opacity: 0.9, marginTop: 2 }}>{sub}</span>}
  </div>
);

type HiLoMode =
  | 'intro'
  | 'common_ops'
  | 'number_deck'
  | 'color_rank'
  | 'special_ops'
  | 'ante'
  | 'deal_hidden'
  | 'hidden_card'
  | 'hidden_redraw'
  | 'deal_open2'
  | 'open_sqrt'
  | 'open_mul'
  | 'no_drop_div'
  | 'extra_redraw'
  | 'bet_round1'
  | 'act_call'
  | 'act_raise'
  | 'act_fold'
  | 'act_check_first'
  | 'act_check_blocked'
  | 'bet_cap'
  | 'deal_open3'
  | 'build_eq'
  | 'sqrt_single'
  | 'div_zero'
  | 'final_bet'
  | 'final_bet_same'
  | 'timer_90'
  | 'pick_marker'
  | 'marker_high'
  | 'marker_low'
  | 'marker_swing'
  | 'swing_two_eq'
  | 'showdown'
  | 'pot_split'
  | 'odd_chip'
  | 'tie_num'
  | 'tie_high_color'
  | 'tie_low_color'
  | 'swing_win'
  | 'swing_fail'
  | 'elim_top3';

const HiLoFigure: React.FC<{ mode: HiLoMode }> = ({ mode }) => {
  switch (mode) {
    case 'intro':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <MarkerDisc label="20" sub="押高" bg="#d6b46a" active />
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <MiniCard main="9" top="金" {...METAL.gold} w={32} h={46} />
              <MiniCard main="+" {...METAL.op} w={26} h={40} />
              <MiniCard main="8" top="銀" {...METAL.silver} w={32} h={46} />
              <MiniCard main="+" {...METAL.op} w={26} h={40} />
              <MiniCard main="3" top="銅" {...METAL.bronze} w={32} h={46} />
            </div>
            <MarkerDisc label="1" sub="押低" bg="#38bdf8" />
          </div>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>組出接近 20 或 1 的算式</Pill>
        </div>
      );

    case 'common_ops':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', gap: 10 }}>
            <MiniCard top="共通" main="+" {...METAL.op} border="#f5d061" w={48} h={66} />
            <MiniCard top="共通" main="-" {...METAL.op} border="#f5d061" w={48} h={66} />
            <MiniCard top="共通" main="÷" {...METAL.op} border="#f5d061" w={48} h={66} />
          </div>
          <Pill bg="#39374f" border="#4b4a66">每人皆有 ＋、－、÷ 各 1 張</Pill>
        </div>
      );

    case 'number_deck':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', gap: 10 }}>
            {(['gold', 'silver', 'bronze', 'black'] as const).map((k) => (
              <MiniCard key={k} top={METAL[k].tag} main="0–10" bottom="11張" {...METAL[k]} w={54} h={72} />
            ))}
          </div>
          <Pill bg="#202329" border="#d6b46a" color="#f5d061" mono>4 色 × 11 張 ＝ 44 張數字牌</Pill>
        </div>
      );

    case 'color_rank':
      return (
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
          {(['gold', 'silver', 'bronze', 'black'] as const).map((k, idx) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ marginBottom: (3 - idx) * 7 }}>
                <MiniCard top={METAL[k].tag} main="7" {...METAL[k]} w={42} h={58} glow={idx === 0} />
              </div>
              {idx < 3 && <span style={{ color: '#f5d061', fontWeight: 900, marginBottom: 14 }}>{'>'}</span>}
            </div>
          ))}
        </div>
      );

    case 'special_ops':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <MiniCard top="×4張" main="√" bottom="根號" {...METAL.violet} w={56} h={76} glow />
            <MiniCard top="×4張" main="×" bottom="乘號" {...METAL.violet} w={56} h={76} glow />
          </div>
          <Pill bg="#202329" border="#c4b5fd" color="#c4b5fd" mono>44 數字牌 + 8 符號牌 ＝ 52 張</Pill>
        </div>
      );

    case 'ante':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {['A', 'B', 'C', 'D'].map((p) => (
              <div key={p} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#efedf0' }}>{p}</span>
                <CasinoChip label="1" color="#d6b46a" size={32} />
              </div>
            ))}
          </div>
          <Pill bg="#202329" border="#d6b46a" color="#f5d061">全員基本下注 1 籌碼入底池</Pill>
        </div>
      );

    case 'deal_hidden':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <MiniCard main="52" faceDown w={46} h={64} />
            <span className="font-mono" style={{ fontSize: '0.68rem', color: '#efedf0', fontWeight: 800 }}>52 張牌庫</span>
          </div>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>━━▶</span>
          <div style={{ display: 'flex', gap: 6 }}>
            {['A', 'B', 'C'].map((p) => (
              <div key={p} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                <MiniCard main="?" faceDown w={36} h={50} />
                <span style={{ fontSize: '0.66rem', color: '#b6b5bd', fontWeight: 800 }}>{p}</span>
              </div>
            ))}
          </div>
        </div>
      );

    case 'hidden_card':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <MiniCard main="?" faceDown w={54} h={76} glow />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Pill bg="#202329" border="#c4b5fd" color="#c4b5fd">第 1 張：暗牌</Pill>
            <span style={{ fontSize: '0.74rem', color: '#efedf0', fontWeight: 700 }}>僅自己可檢視，對他人隱藏</span>
          </div>
        </div>
      );

    case 'hidden_redraw':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <MiniCard main="√" top="暗牌" {...METAL.violet} border="#ef4444" w={44} h={62} />
            <span style={{ fontSize: '0.68rem', color: '#fca5a5', fontWeight: 900 }}>✕ 立即退回</span>
          </div>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>↻ 重抽</span>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <MiniCard main="8" top="金" {...METAL.gold} w={44} h={62} glow />
            <span style={{ fontSize: '0.68rem', color: '#bbf7d0', fontWeight: 900 }}>✓ 數字牌</span>
          </div>
        </div>
      );

    case 'deal_open2':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
              <MiniCard main="?" faceDown w={42} h={58} />
              <span style={{ fontSize: '0.64rem', color: '#b6b5bd' }}>暗牌</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
              <MiniCard top="銀" main="9" {...METAL.silver} w={44} h={62} glow />
              <span style={{ fontSize: '0.64rem', color: '#f5d061', fontWeight: 800 }}>明牌 1</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
              <MiniCard top="銅" main="6" {...METAL.bronze} w={44} h={62} glow />
              <span style={{ fontSize: '0.64rem', color: '#f5d061', fontWeight: 800 }}>明牌 2</span>
            </div>
          </div>
        </div>
      );

    case 'open_sqrt':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <MiniCard top="明牌" main="√" {...METAL.violet} w={46} h={64} glow />
          <span style={{ color: '#22c55e', fontWeight: 900, fontSize: '1.1rem' }}>+</span>
          <MiniCard top="額外" main="4" bottom="銅" {...METAL.bronze} w={46} h={64} />
        </div>
      );

    case 'open_mul':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MiniCard top="明牌" main="×" {...METAL.violet} w={42} h={60} glow />
          <span style={{ color: '#efedf0', fontWeight: 900 }}>→</span>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '6px 8px', borderRadius: 7, background: '#202329', border: '1px solid #ef4444' }}>
            <div style={{ display: 'flex', gap: 4 }}>
              <MiniCard main="+" {...METAL.op} w={24} h={30} />
              <MiniCard main="-" {...METAL.op} border="#ef4444" w={24} h={30} dim />
              <MiniCard main="×" {...METAL.violet} w={24} h={30} />
            </div>
            <span style={{ fontSize: '0.62rem', color: '#fca5a5', fontWeight: 800 }}>擇一棄置</span>
          </div>
          <span style={{ color: '#22c55e', fontWeight: 900 }}>+</span>
          <MiniCard top="額外" main="5" bottom="銀" {...METAL.silver} w={42} h={60} />
        </div>
      );

    case 'no_drop_div':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <MiniCard main="+" {...METAL.op} w={36} h={50} dim />
          <MiniCard main="-" {...METAL.op} w={36} h={50} dim />
          <MiniCard main="×" {...METAL.violet} w={36} h={50} dim />
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <MiniCard main="÷" {...METAL.op} border="#ef4444" fg="#fca5a5" w={44} h={60} />
            <Pill bg="rgba(239,68,68,0.22)" border="#ef4444" color="#fee2e2">
              <PadlockSvg color="#fee2e2" size={11} /> 不可丟棄
            </Pill>
          </div>
        </div>
      );

    case 'extra_redraw':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MiniCard main="√" {...METAL.violet} w={38} h={54} />
          <span style={{ color: '#efedf0' }}>→</span>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
            <MiniCard main="×" {...METAL.violet} border="#ef4444" w={38} h={54} dim />
            <span style={{ fontSize: '0.62rem', color: '#fca5a5', fontWeight: 900 }}>丟棄 ✕</span>
          </div>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>↻</span>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
            <MiniCard top="黑" main="3" {...METAL.black} w={38} h={54} glow />
            <span style={{ fontSize: '0.62rem', color: '#bbf7d0', fontWeight: 900 }}>數字 ✓</span>
          </div>
        </div>
      );

    case 'bet_round1':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061">第一次下注</Pill>
          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <CasinoChip label="跟" color="#38bdf8" size={40} />
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#efedf0' }}>跟注</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <CasinoChip label="加" color="#f5d061" size={40} />
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#efedf0' }}>加注</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <CasinoChip label="棄" color="#ef4444" size={40} />
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#efedf0' }}>棄牌</span>
            </div>
          </div>
        </div>
      );

    case 'act_call':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <CasinoChip label="2" color="#cbd5e1" size={40} />
            <span style={{ fontSize: '0.7rem', color: '#b6b5bd', fontWeight: 800 }}>前一位</span>
          </div>
          <span style={{ color: '#38bdf8', fontWeight: 900, fontSize: '1.1rem' }}>=</span>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <CasinoChip label="2" color="#38bdf8" size={44} />
            <Pill bg="#202329" border="#38bdf8" color="#bae6fd">跟注同額</Pill>
          </div>
        </div>
      );

    case 'act_raise':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <CasinoChip label="2" color="#cbd5e1" size={38} />
            <span style={{ fontSize: '0.7rem', color: '#b6b5bd', fontWeight: 800 }}>前一位</span>
          </div>
          <span style={{ color: '#f5d061', fontWeight: 900, fontSize: '1.1rem' }}>{'<'}</span>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <div style={{ display: 'flex', gap: 4 }}>
              <CasinoChip label="2" color="#f5d061" size={38} />
              <CasinoChip label="+2" color="#f59e0b" size={38} />
            </div>
            <Pill bg="#202329" border="#f5d061" color="#f5d061">加注 ↑ 至全場同額</Pill>
          </div>
        </div>
      );

    case 'act_fold':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', gap: 6, transform: 'rotate(-6deg)' }}>
            <MiniCard main="?" faceDown w={38} h={52} dim />
            <MiniCard main="?" faceDown w={38} h={52} dim />
            <MiniCard main="?" faceDown w={38} h={52} dim />
          </div>
          <Pill bg="rgba(239,68,68,0.22)" border="#ef4444" color="#fecaca">✕ 棄牌 · 退出本輪</Pill>
        </div>
      );

    case 'act_check_first':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <CasinoChip label="0" dim size={42} />
            <span style={{ fontSize: '0.7rem', color: '#efedf0', fontWeight: 800 }}>尚無人下注</span>
          </div>
          <span style={{ color: '#22c55e', fontWeight: 900 }}>→</span>
          <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">先手過牌 ✓（不下注）</Pill>
        </div>
      );

    case 'act_check_blocked':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ padding: '7px 10px', borderRadius: 7, background: '#202329', border: '1.5px solid #22c55e', textAlign: 'center' }}>
            <div style={{ fontSize: '0.68rem', color: '#b6b5bd' }}>玩家 A</div>
            <div style={{ fontSize: '0.76rem', color: '#bbf7d0', fontWeight: 900 }}>過牌 ✓</div>
          </div>
          <span style={{ color: '#efedf0' }}>→</span>
          <div style={{ padding: '7px 10px', borderRadius: 7, background: '#202329', border: '1.5px solid #f5d061', textAlign: 'center' }}>
            <div style={{ fontSize: '0.68rem', color: '#b6b5bd' }}>玩家 B</div>
            <div style={{ fontSize: '0.76rem', color: '#f5d061', fontWeight: 900 }}>下注 +2</div>
          </div>
          <span style={{ color: '#efedf0' }}>→</span>
          <div style={{ padding: '7px 10px', borderRadius: 7, background: '#202329', border: '1.5px solid #ef4444', textAlign: 'center' }}>
            <div style={{ fontSize: '0.68rem', color: '#b6b5bd' }}>玩家 C</div>
            <div style={{ fontSize: '0.76rem', color: '#fca5a5', fontWeight: 900 }}>過牌 ✕</div>
          </div>
        </div>
      );

    case 'bet_cap':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, position: 'relative', paddingBottom: 4 }}>
            {[
              { p: 'A', v: 18, h: 64, min: false },
              { p: 'B', v: 7, h: 28, min: true },
              { p: 'C', v: 14, h: 50, min: false },
            ].map((s) => (
              <div key={s.p} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                <span className="font-mono" style={{ fontSize: '0.72rem', fontWeight: 900, color: s.min ? '#f5d061' : '#efedf0' }}>{s.v}</span>
                <div style={{ width: 34, height: s.h, borderRadius: 5, background: s.min ? '#f5d061' : '#39374f', border: '1.5px solid #202329' }} />
                <span style={{ fontSize: '0.68rem', color: '#efedf0', fontWeight: 800 }}>玩家 {s.p}</span>
              </div>
            ))}
          </div>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>本輪下注上限 ＝ 7（最少持有數）</Pill>
        </div>
      );

    case 'deal_open3':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <MiniCard main="?" faceDown w={38} h={54} />
          <MiniCard top="銀" main="9" {...METAL.silver} w={38} h={54} />
          <MiniCard top="銅" main="6" {...METAL.bronze} w={38} h={54} />
          <span style={{ color: '#f5d061', fontWeight: 900 }}>+</span>
          <MiniCard top="明牌3" main="8" bottom="金" {...METAL.gold} w={42} h={58} glow />
        </div>
      );

    case 'build_eq':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '8px 10px', borderRadius: 8, background: '#202329', border: '1.5px solid #f5d061' }}>
            <MiniCard top="金" main="6" {...METAL.gold} w={32} h={46} />
            <MiniCard main="×" {...METAL.op} w={24} h={38} />
            <MiniCard top="銀" main="3" {...METAL.silver} w={32} h={46} />
            <MiniCard main="+" {...METAL.op} w={24} h={38} />
            <MiniCard top="銅" main="4" {...METAL.bronze} w={32} h={46} />
            <MiniCard main="-" {...METAL.op} w={24} h={38} />
            <MiniCard top="黑" main="2" {...METAL.black} w={32} h={46} />
          </div>
          <Pill bg="#f5d061" color="#14161b" border="#f5d061" mono>= 20（使用全部手牌）</Pill>
        </div>
      );

    case 'sqrt_single':
      return (
        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <MiniCard main="√" {...METAL.violet} w={34} h={46} />
              <MiniCard top="金" main="9" {...METAL.gold} w={34} h={46} />
              <span className="font-mono" style={{ fontWeight: 900, color: '#bbf7d0' }}>= 3</span>
            </div>
            <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">✓ 僅套用 1 數字</Pill>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, opacity: 0.72 }}>
            <div className="font-mono" style={{ padding: '10px 10px', borderRadius: 6, background: '#202329', border: '1.5px solid #ef4444', color: '#fca5a5', fontWeight: 900 }}>
              √(9 + 7)
            </div>
            <Pill bg="rgba(239,68,68,0.2)" border="#ef4444" color="#fecaca">✕ 不可括號</Pill>
          </div>
        </div>
      );

    case 'div_zero':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8, background: '#202329', border: '2px solid #ef4444' }}>
            <MiniCard top="銀" main="8" {...METAL.silver} w={36} h={50} />
            <MiniCard main="÷" {...METAL.op} w={28} h={42} />
            <MiniCard top="黑" main="0" {...METAL.black} border="#ef4444" w={36} h={50} />
            <span className="font-mono" style={{ fontSize: '1.2rem', fontWeight: 900, color: '#ef4444', marginLeft: 4 }}>= ∞</span>
          </div>
          <Pill bg="rgba(239,68,68,0.22)" border="#ef4444" color="#fee2e2">距離 20 與 1 皆最遠</Pill>
        </div>
      );

    case 'final_bet':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#f5f3fa', color: '#14161b', fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #f5d061' }}>
            先手
          </div>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>━━▶</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <CasinoChip label="2" color="#f5d061" size={38} />
            <CasinoChip label="2" color="#38bdf8" size={38} />
            <CasinoChip label="2" color="#c4b5fd" size={38} />
          </div>
        </div>
      );

    case 'final_bet_same':
      return (
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { l: '過牌', c: '#22c55e' },
            { l: '跟注', c: '#38bdf8' },
            { l: '加注', c: '#f5d061' },
            { l: '棄牌', c: '#ef4444' },
          ].map((a) => (
            <div key={a.l} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <CasinoChip label={a.l[0]} color={a.c} size={36} />
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#efedf0' }}>{a.l}</span>
            </div>
          ))}
        </div>
      );

    case 'timer_90':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>⏱ 90 秒組牌時限</Pill>
          <div style={{ display: 'flex', gap: 5 }}>
            {['9', '+', '6', '-', '4'].map((t, i) => (
              <div
                key={i}
                className="font-mono"
                style={{
                  width: 34,
                  height: 44,
                  borderRadius: 6,
                  background: '#202329',
                  border: '1.5px dashed #c4b5fd',
                  color: '#efedf0',
                  fontWeight: 900,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {t}
              </div>
            ))}
          </div>
        </div>
      );

    case 'pick_marker':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <MiniCard top="暗牌翻開" main="9" {...METAL.gold} w={46} h={62} glow />
          </div>
          <span style={{ color: '#efedf0', fontWeight: 900 }}>＋</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <MarkerDisc label="20" sub="押高" bg="#d6b46a" />
            <MarkerDisc label="1" sub="押低" bg="#38bdf8" />
            <MarkerDisc label="雙押" sub="20&1" bg="#a855f7" fg="#ffffff" />
          </div>
        </div>
      );

    case 'marker_high':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <MarkerDisc label="20" sub="押高" bg="#d6b46a" active />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <Pill bg="#202329" border="#d6b46a" color="#f5d061" mono>算式值 19.5 ≈ 20</Pill>
            <span style={{ fontSize: '0.74rem', color: '#efedf0', fontWeight: 700 }}>最接近 20 者勝</span>
          </div>
        </div>
      );

    case 'marker_low':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <MarkerDisc label="1" sub="押低" bg="#38bdf8" active />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <Pill bg="#202329" border="#38bdf8" color="#bae6fd" mono>算式值 1.2 ≈ 1</Pill>
            <span style={{ fontSize: '0.74rem', color: '#efedf0', fontWeight: 700 }}>最接近 1 者勝</span>
          </div>
        </div>
      );

    case 'marker_swing':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <MarkerDisc label="雙押" sub="20 & 1" bg="linear-gradient(135deg, #d6b46a 50%, #38bdf8 50%)" fg="#14161b" active />
          <Pill bg="#202329" border="#c4b5fd" color="#c4b5fd">同時挑戰 押高 ＆ 押低</Pill>
        </div>
      );

    case 'swing_two_eq':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', borderRadius: 7, background: '#202329', border: '1.5px solid #d6b46a' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 900, color: '#f5d061' }}>高算式</span>
            <span className="font-mono" style={{ fontSize: '0.84rem', fontWeight: 900, color: '#efedf0' }}>6 × 3 + 4 - 2 = 20</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', borderRadius: 7, background: '#202329', border: '1.5px solid #38bdf8' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 900, color: '#38bdf8' }}>低算式</span>
            <span className="font-mono" style={{ fontSize: '0.84rem', fontWeight: 900, color: '#efedf0' }}>6 - 4 × 2 + 3 = 1</span>
          </div>
        </div>
      );

    case 'showdown':
      return (
        <div style={{ display: 'flex', gap: 14 }}>
          <div style={{ padding: '8px 12px', borderRadius: 8, background: '#202329', border: '1.5px solid #d6b46a', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 900, color: '#f5d061' }}>押高 20 組</span>
            <span className="font-mono" style={{ fontSize: '0.76rem', color: '#bbf7d0' }}>A: 20.0 ✓</span>
            <span className="font-mono" style={{ fontSize: '0.76rem', color: '#b6b5bd' }}>B: 18.5</span>
          </div>
          <div style={{ padding: '8px 12px', borderRadius: 8, background: '#202329', border: '1.5px solid #38bdf8', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 900, color: '#38bdf8' }}>押低 1 組</span>
            <span className="font-mono" style={{ fontSize: '0.76rem', color: '#bbf7d0' }}>C: 1.0 ✓</span>
            <span className="font-mono" style={{ fontSize: '0.76rem', color: '#b6b5bd' }}>D: 2.5</span>
          </div>
        </div>
      );

    case 'pot_split':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
            <CasinoChip label="12" color="#f5d061" size={44} />
            <span style={{ fontSize: '0.68rem', color: '#efedf0', fontWeight: 800 }}>底池籌碼</span>
          </div>
          <span style={{ color: '#efedf0', fontWeight: 900 }}>⤢</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Pill bg="#202329" border="#d6b46a" color="#f5d061" mono>押高勝者 +6 (½)</Pill>
            <Pill bg="#202329" border="#38bdf8" color="#bae6fd" mono>押低勝者 +6 (½)</Pill>
          </div>
        </div>
      );

    case 'odd_chip':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <CasinoChip label="13" color="#f5d061" size={42} />
          <span style={{ color: '#efedf0', fontWeight: 900 }}>→</span>
          <CasinoChip label="6" color="#d6b46a" size={34} />
          <CasinoChip label="6" color="#38bdf8" size={34} />
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
            <CasinoChip label="1" color="#ef4444" size={30} dim />
            <span style={{ fontSize: '0.64rem', color: '#fca5a5', fontWeight: 900 }}>作廢 ✕</span>
          </div>
        </div>
      );

    case 'tie_num':
      return (
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ padding: '8px 10px', borderRadius: 8, background: '#202329', border: '1.5px solid #d6b46a', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
            <span style={{ fontSize: '0.68rem', color: '#f5d061', fontWeight: 900 }}>押高同分 · 比最大牌</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <MiniCard main="10" {...METAL.silver} w={30} h={42} glow />
              <span style={{ color: '#f5d061', fontWeight: 900 }}>{'>'}</span>
              <MiniCard main="8" {...METAL.gold} w={30} h={42} />
            </div>
          </div>
          <div style={{ padding: '8px 10px', borderRadius: 8, background: '#202329', border: '1.5px solid #38bdf8', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
            <span style={{ fontSize: '0.68rem', color: '#38bdf8', fontWeight: 900 }}>押低同分 · 比最小牌</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <MiniCard main="0" {...METAL.gold} w={30} h={42} glow />
              <span style={{ color: '#38bdf8', fontWeight: 900 }}>{'<'}</span>
              <MiniCard main="2" {...METAL.black} w={30} h={42} />
            </div>
          </div>
        </div>
      );

    case 'tie_high_color':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <MiniCard top="金" main="10" {...METAL.gold} w={46} h={64} glow />
            <span style={{ color: '#f5d061', fontWeight: 900, fontSize: '1.2rem' }}>{'>'}</span>
            <MiniCard top="銅" main="10" {...METAL.bronze} w={46} h={64} />
          </div>
          <Pill bg="#202329" border="#d6b46a" color="#f5d061">押高：牌色價值高者勝（金＞銀＞銅＞黑）</Pill>
        </div>
      );

    case 'tie_low_color':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <MiniCard top="黑" main="1" {...METAL.black} w={46} h={64} glow />
            <span style={{ color: '#38bdf8', fontWeight: 900, fontSize: '1.2rem' }}>{'>'}</span>
            <MiniCard top="金" main="1" {...METAL.gold} w={46} h={64} />
          </div>
          <Pill bg="#202329" border="#38bdf8" color="#bae6fd">押低：牌色價值低者勝（黑＞銅＞銀＞金）</Pill>
        </div>
      );

    case 'swing_win':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <MarkerDisc label="雙押" bg="#a855f7" fg="#ffffff" active />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">押高 20 ✓ 獲勝</Pill>
            <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">押低 1 ✓ 獲勝</Pill>
          </div>
        </div>
      );

    case 'swing_fail':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <MarkerDisc label="雙押" bg="#39374f" fg="#fca5a5" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">押高 20 ✓</Pill>
            <Pill bg="rgba(239,68,68,0.2)" border="#ef4444" color="#fecaca">押低 1 ✕ → 雙押失敗</Pill>
          </div>
        </div>
      );

    case 'elim_top3':
      return (
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { p: 'A', c: '24', ok: true },
            { p: 'B', c: '18', ok: true },
            { p: 'C', c: '12', ok: true },
            { p: 'D', c: '0', ok: false },
          ].map((x) => (
            <div
              key={x.p}
              style={{
                width: 56,
                padding: '8px 4px',
                borderRadius: 7,
                background: '#202329',
                border: `1.5px solid ${x.ok ? '#22c55e' : '#ef4444'}`,
                textAlign: 'center',
                opacity: x.ok ? 1 : 0.65,
              }}
            >
              <div style={{ fontSize: '0.76rem', fontWeight: 900, color: '#efedf0' }}>{x.p}</div>
              <div className="font-mono" style={{ fontSize: '0.88rem', fontWeight: 900, color: x.ok ? '#f5d061' : '#ef4444' }}>{x.c}</div>
              <div style={{ fontSize: '0.6rem', color: x.ok ? '#bbf7d0' : '#fca5a5', fontWeight: 800 }}>{x.ok ? '存活' : '淘汰'}</div>
            </div>
          ))}
        </div>
      );
  }
};

// ==================== 12. Hidden Word Figures ====================

type HiddenWordMode =
  | 'overview'
  | 'envelope'
  | 'pick_rounds'
  | 'order_draw'
  | 'submit_hint'
  | 'sim_score'
  | 'sim_factors'
  | 'limit_10'
  | 'threshold_95'
  | 'auto_reveal'
  | 'guess_phase'
  | 'guess_score'
  | 'no_correct'
  | 'stage_ladder'
  | 'round2_x2'
  | 'colorblind';

const SimBar: React.FC<{ word: string; pct: number; pass?: boolean; warn?: boolean }> = ({ word, pct, pass, warn }) => (
  <div style={{ width: 236, padding: '8px 12px', borderRadius: 8, background: '#202329', border: `1.5px solid ${pass ? '#f5d061' : warn ? '#ef4444' : '#39374f'}` }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, fontSize: '0.8rem', fontWeight: 900 }}>
      <span style={{ color: '#efedf0' }}>{word}</span>
      <span className="font-mono" style={{ color: pass ? '#f5d061' : warn ? '#fca5a5' : '#38bdf8' }}>{pct.toFixed(1)}%</span>
    </div>
    <div style={{ position: 'relative', height: 9, borderRadius: 999, background: '#39374f', overflow: 'hidden' }}>
      <div
        style={{
          width: `${Math.min(100, pct)}%`,
          height: '100%',
          background: pass ? 'linear-gradient(90deg, #f5d061, #22c55e)' : warn ? '#ef4444' : 'linear-gradient(90deg, #38bdf8, #a855f7)',
        }}
      />
      <div style={{ position: 'absolute', left: '95%', top: 0, bottom: 0, width: 2, background: '#f5d061' }} />
    </div>
  </div>
);

const HiddenWordFigure: React.FC<{ mode: HiddenWordMode }> = ({ mode }) => {
  switch (mode) {
    case 'overview':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{ padding: '7px 22px', borderRadius: 8, background: '#202329', border: '2px solid #c4b5fd', color: '#f5d061', fontWeight: 900, letterSpacing: '0.18em' }}>
            隱藏詞 [ ? ? ]
          </div>
          <SimBar word="提示詞：拿鐵" pct={82.6} />
        </div>
      );

    case 'envelope':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ padding: '10px 14px', borderRadius: 10, background: '#202329', border: '2px solid #d6b46a', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7 }}>
            <span style={{ fontSize: '0.7rem', color: '#f5d061', fontWeight: 900, letterSpacing: '0.12em' }}>✉ 詞語信封（5 個名詞）</span>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 260 }}>
              {['咖啡', '火山', '燈塔', '鋼琴', '沙漠'].map((w) => (
                <span key={w} style={{ padding: '4px 9px', borderRadius: 5, background: '#39374f', color: '#efedf0', fontSize: '0.76rem', fontWeight: 800 }}>
                  {w}
                </span>
              ))}
            </div>
          </div>
        </div>
      );

    case 'pick_rounds':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {[
              { w: '咖啡', tag: 'R1', c: '#f5d061' },
              { w: '火山', tag: '', c: '#39374f' },
              { w: '燈塔', tag: 'R2', c: '#38bdf8' },
              { w: '鋼琴', tag: '', c: '#39374f' },
              { w: '沙漠', tag: '', c: '#39374f' },
            ].map((item) => (
              <div
                key={item.w}
                style={{
                  padding: '6px 8px',
                  borderRadius: 6,
                  background: '#202329',
                  border: `1.5px solid ${item.c}`,
                  textAlign: 'center',
                  opacity: item.tag ? 1 : 0.55,
                }}
              >
                <div style={{ fontSize: '0.78rem', fontWeight: 900, color: '#efedf0' }}>{item.w}</div>
                <div className="font-mono" style={{ fontSize: '0.62rem', fontWeight: 900, color: item.c, minHeight: 13 }}>{item.tag || '—'}</div>
              </div>
            ))}
          </div>
          <Pill bg="#39374f" border="#4b4a66">每輪預選 1 個隱藏詞</Pill>
        </div>
      );

    case 'order_draw':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {['① A', '② B', '③ C', '④ D'].map((s, i) => (
            <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div
                style={{
                  padding: '8px 11px',
                  borderRadius: 8,
                  background: '#202329',
                  border: `2px solid ${i === 0 ? '#f5d061' : '#39374f'}`,
                  color: i === 0 ? '#f5d061' : '#efedf0',
                  fontWeight: 900,
                  fontSize: '0.82rem',
                }}
              >
                {s}
              </div>
              {i < 3 && <span style={{ color: '#b6b5bd', fontWeight: 900 }}>→</span>}
            </div>
          ))}
        </div>
      );

    case 'submit_hint':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Pill bg="#202329" border="#c4b5fd" color="#c4b5fd">出題者</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>━━▶</span>
          <div style={{ padding: '9px 16px', borderRadius: 8, background: '#efedf0', color: '#14161b', fontWeight: 900, fontSize: '0.9rem', boxShadow: '0 4px 12px rgba(0,0,0,0.3)' }}>
            提示詞：「烘焙」
          </div>
        </div>
      );

    case 'sim_score':
      return <SimBar word="提示詞：烘焙" pct={78.4} />;

    case 'sim_factors':
      return (
        <svg width="248" height="130" viewBox="0 0 248 130">
          <line x1="124" y1="28" x2="54" y2="102" stroke="#c4b5fd" strokeWidth="2" />
          <line x1="124" y1="28" x2="194" y2="102" stroke="#c4b5fd" strokeWidth="2" />
          <line x1="54" y1="102" x2="194" y2="102" stroke="#c4b5fd" strokeWidth="2" />
          <circle cx="124" cy="74" r="24" fill="#202329" stroke="#f5d061" strokeWidth="2.5" />
          <text x="124" y="78" textAnchor="middle" fill="#f5d061" fontSize="11" fontWeight="900">相似度</text>
          {[
            { x: 124, y: 20, t: '語意距離' },
            { x: 52, y: 108, t: '語境共生' },
            { x: 196, y: 108, t: '關係結構' },
          ].map((n) => (
            <g key={n.t}>
              <rect x={n.x - 36} y={n.y - 13} width="72" height="24" rx="6" fill="#202329" stroke="#c4b5fd" strokeWidth="1.5" />
              <text x={n.x} y={n.y + 3} textAnchor="middle" fill="#efedf0" fontSize="11" fontWeight="800">{n.t}</text>
            </g>
          ))}
        </svg>
      );

    case 'limit_10':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 9 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>⏱ 2:00 · 最多 10 個提示詞</Pill>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 36px)', gap: 5 }}>
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className="font-mono"
                style={{
                  height: 26,
                  borderRadius: 5,
                  background: i < 6 ? '#202329' : 'rgba(32,35,41,0.45)',
                  border: `1.5px solid ${i < 6 ? '#38bdf8' : '#39374f'}`,
                  color: i < 6 ? '#bae6fd' : '#9ca3af',
                  fontSize: '0.72rem',
                  fontWeight: 900,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {i + 1}
              </div>
            ))}
          </div>
        </div>
      );

    case 'threshold_95':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <SimBar word="提示詞：咖啡豆" pct={96.2} pass />
          <Pill bg="rgba(245,208,97,0.2)" border="#f5d061" color="#f5d061">≥ 95% · 提示立即結束</Pill>
        </div>
      );

    case 'auto_reveal':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <SimBar word="第 10 詞未達 95%" pct={88.5} warn />
          <Pill bg="rgba(239,68,68,0.22)" border="#ef4444" color="#fee2e2">自動公開最高相似度詞語！</Pill>
        </div>
      );

    case 'guess_phase':
      return (
        <div style={{ display: 'flex', gap: 10 }}>
          {['玩家 B', '玩家 C', '玩家 D'].map((p) => (
            <div key={p} style={{ padding: '9px 12px', borderRadius: 8, background: '#202329', border: '1.5px solid #38bdf8', textAlign: 'center' }}>
              <div style={{ fontSize: '0.7rem', color: '#b6b5bd', fontWeight: 800 }}>{p}</div>
              <div className="font-mono" style={{ fontSize: '0.88rem', color: '#bae6fd', fontWeight: 900, marginTop: 3 }}>猜測中…</div>
            </div>
          ))}
        </div>
      );

    case 'guess_score':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>⏱ 30s 同時公開答案</Pill>
          <div style={{ display: 'flex', gap: 8 }}>
            <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">B：咖啡 ✓ +1 分</Pill>
            <Pill bg="rgba(239,68,68,0.2)" border="#ef4444" color="#fecaca">C：紅茶 ✕ 0 分</Pill>
          </div>
        </div>
      );

    case 'no_correct':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Pill bg="rgba(239,68,68,0.2)" border="#ef4444" color="#fecaca">全員答錯 ✕</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
          <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">出題者得分 ＋ 進下一階段</Pill>
        </div>
      );

    case 'stage_ladder':
      return (
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12 }}>
          {[
            { s: '階段 1', p: '+1 分', h: 36, c: '#38bdf8' },
            { s: '階段 2', p: '+2 分', h: 58, c: '#a855f7' },
            { s: '階段 3', p: '+3 分', h: 82, c: '#f5d061' },
          ].map((b) => (
            <div key={b.s} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <span className="font-mono" style={{ fontSize: '0.78rem', fontWeight: 900, color: b.c }}>{b.p}</span>
              <div style={{ width: 54, height: b.h, borderRadius: '6px 6px 2px 2px', background: '#202329', border: `2px solid ${b.c}` }} />
              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#efedf0' }}>{b.s}</span>
            </div>
          ))}
        </div>
      );

    case 'round2_x2':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ padding: '10px 14px', borderRadius: 8, background: '#202329', border: '1.5px solid #39374f', textAlign: 'center', opacity: 0.72 }}>
            <div style={{ fontSize: '0.68rem', color: '#b6b5bd' }}>ROUND 1</div>
            <div className="font-mono" style={{ fontSize: '0.9rem', fontWeight: 900, color: '#efedf0' }}>+1 / +2 / +3</div>
          </div>
          <div
            className="font-mono"
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              background: '#f5d061',
              color: '#14161b',
              fontWeight: 900,
              fontSize: '1.05rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 14px rgba(245,208,97,0.55)',
            }}
          >
            ×2
          </div>
          <div style={{ padding: '10px 14px', borderRadius: 8, background: '#202329', border: '2px solid #f5d061', textAlign: 'center' }}>
            <div style={{ fontSize: '0.68rem', color: '#f5d061', fontWeight: 900 }}>ROUND 2</div>
            <div className="font-mono" style={{ fontSize: '0.9rem', fontWeight: 900, color: '#f5d061' }}>+2 / +4 / +6</div>
          </div>
        </div>
      );

    case 'colorblind':
      return (
        <ColorblindToggle
          title="信封紅綠色弱模式"
          before={[
            { label: '紅信封', color: '#ef4444' },
            { label: '綠信封', color: '#22c55e' },
            { label: '藍信封', color: '#3b82f6' },
          ]}
          after={[
            { label: '橘信封', color: '#f97316' },
            { label: '青信封', color: '#14b8a6' },
            { label: '藍信封', color: '#2563eb' },
          ]}
        />
      );
  }
};

// ==================== 13. World Flags Figures ====================

type FlagCode =
  | 'jp' | 'fr' | 'de' | 'se' | 'ch' | 'br' | 'kr' | 'it' | 'ua' | 'no'
  | 'dk' | 'fi' | 'pl' | 'nl' | 'be' | 'ie' | 'at' | 'id' | 'bd' | 'pw'
  | 'ng' | 'pe' | 'co' | 'ee' | 'lv';

const MiniFlagSvg: React.FC<{ code: FlagCode; w?: number; h?: number; circled?: boolean }> = ({
  code,
  w = 36,
  h = 24,
  circled,
}) => {
  const renderFlag = () => {
    switch (code) {
      case 'jp':
        return (<><rect width="36" height="24" fill="#ffffff" /><circle cx="18" cy="12" r="6" fill="#bc002d" /></>);
      case 'fr':
        return (<><rect width="12" height="24" fill="#0055a4" /><rect x="12" width="12" height="24" fill="#ffffff" /><rect x="24" width="12" height="24" fill="#ef4135" /></>);
      case 'de':
        return (<><rect width="36" height="8" fill="#111111" /><rect y="8" width="36" height="8" fill="#dd0000" /><rect y="16" width="36" height="8" fill="#ffce00" /></>);
      case 'se':
        return (<><rect width="36" height="24" fill="#006aa7" /><rect x="10" width="5" height="24" fill="#fecc00" /><rect y="9.5" width="36" height="5" fill="#fecc00" /></>);
      case 'ch':
        return (<><rect width="36" height="24" fill="#d52b1e" /><rect x="15" y="5" width="6" height="14" fill="#ffffff" /><rect x="11" y="9" width="14" height="6" fill="#ffffff" /></>);
      case 'br':
        return (<><rect width="36" height="24" fill="#009c3b" /><polygon points="18,3 32,12 18,21 4,12" fill="#ffdf00" /><circle cx="18" cy="12" r="4.5" fill="#002776" /></>);
      case 'kr':
        return (<><rect width="36" height="24" fill="#ffffff" /><path d="M12 12 A6 6 0 0 1 24 12 Z" fill="#cd2e3a" /><path d="M12 12 A6 6 0 0 0 24 12 Z" fill="#0047a0" /><rect x="5" y="4" width="5" height="1.8" fill="#111" transform="rotate(-35 7 5)" /><rect x="26" y="18" width="5" height="1.8" fill="#111" transform="rotate(-35 28 19)" /></>);
      case 'it':
        return (<><rect width="12" height="24" fill="#009246" /><rect x="12" width="12" height="24" fill="#ffffff" /><rect x="24" width="12" height="24" fill="#ce2b37" /></>);
      case 'ua':
        return (<><rect width="36" height="12" fill="#0057b7" /><rect y="12" width="36" height="12" fill="#ffd700" /></>);
      case 'no':
        return (<><rect width="36" height="24" fill="#ba0c2f" /><rect x="9" width="7" height="24" fill="#ffffff" /><rect y="8.5" width="36" height="7" fill="#ffffff" /><rect x="10.8" width="3.4" height="24" fill="#00205b" /><rect y="10.3" width="36" height="3.4" fill="#00205b" /></>);
      case 'dk':
        return (<><rect width="36" height="24" fill="#c60c30" /><rect x="10" width="4" height="24" fill="#ffffff" /><rect y="10" width="36" height="4" fill="#ffffff" /></>);
      case 'fi':
        return (<><rect width="36" height="24" fill="#ffffff" /><rect x="10" width="5" height="24" fill="#003580" /><rect y="9.5" width="36" height="5" fill="#003580" /></>);
      case 'pl':
        return (<><rect width="36" height="12" fill="#ffffff" /><rect y="12" width="36" height="12" fill="#dc143c" /></>);
      case 'nl':
        return (<><rect width="36" height="8" fill="#ae1c28" /><rect y="8" width="36" height="8" fill="#ffffff" /><rect y="16" width="36" height="8" fill="#21468b" /></>);
      case 'be':
        return (<><rect width="12" height="24" fill="#111111" /><rect x="12" width="12" height="24" fill="#fae042" /><rect x="24" width="12" height="24" fill="#ed2939" /></>);
      case 'ie':
        return (<><rect width="12" height="24" fill="#169b62" /><rect x="12" width="12" height="24" fill="#ffffff" /><rect x="24" width="12" height="24" fill="#ff883e" /></>);
      case 'at':
        return (<><rect width="36" height="8" fill="#ed2939" /><rect y="8" width="36" height="8" fill="#ffffff" /><rect y="16" width="36" height="8" fill="#ed2939" /></>);
      case 'id':
        return (<><rect width="36" height="12" fill="#ce1126" /><rect y="12" width="36" height="12" fill="#ffffff" /></>);
      case 'bd':
        return (<><rect width="36" height="24" fill="#006a4e" /><circle cx="16" cy="12" r="6" fill="#f42a41" /></>);
      case 'pw':
        return (<><rect width="36" height="24" fill="#4aadd6" /><circle cx="15" cy="12" r="6" fill="#ffde00" /></>);
      case 'ng':
        return (<><rect width="12" height="24" fill="#008751" /><rect x="12" width="12" height="24" fill="#ffffff" /><rect x="24" width="12" height="24" fill="#008751" /></>);
      case 'pe':
        return (<><rect width="12" height="24" fill="#d91023" /><rect x="12" width="12" height="24" fill="#ffffff" /><rect x="24" width="12" height="24" fill="#d91023" /></>);
      case 'co':
        return (<><rect width="36" height="12" fill="#fcd116" /><rect y="12" width="36" height="6" fill="#003893" /><rect y="18" width="36" height="6" fill="#ce1126" /></>);
      case 'ee':
        return (<><rect width="36" height="8" fill="#0072ce" /><rect y="8" width="36" height="8" fill="#111111" /><rect y="16" width="36" height="8" fill="#ffffff" /></>);
      case 'lv':
        return (<><rect width="36" height="9" fill="#9e3039" /><rect y="9" width="36" height="6" fill="#ffffff" /><rect y="15" width="36" height="9" fill="#9e3039" /></>);
    }
  };

  return (
    <div style={{ position: 'relative', display: 'inline-flex' }}>
      <svg width={w} height={h} viewBox="0 0 36 24" style={{ borderRadius: 3, border: '1px solid rgba(11,11,16,0.4)', boxShadow: '0 2px 5px rgba(0,0,0,0.28)' }}>
        {renderFlag()}
      </svg>
      {circled && (
        <span
          style={{
            position: 'absolute',
            inset: -4,
            borderRadius: '50%',
            border: '2.5px solid #f5d061',
            boxShadow: '0 0 8px rgba(245,208,97,0.55)',
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  );
};

const ALL_25_FLAGS: FlagCode[] = [
  'jp', 'dk', 'fr', 'pl', 'nl',
  'be', 'de', 'ie', 'at', 'id',
  'bd', 'se', 'pw', 'ng', 'pe',
  'co', 'ee', 'ch', 'lv', 'fi',
  'ua', 'no', 'it', 'br', 'kr',
];

type WorldFlagsMode = 'overview' | 'flash_seq' | 'grid_25' | 'pick_5' | 'score_each' | 'rounds_3' | 'tiebreak';

const WorldFlagsFigure: React.FC<{ mode: WorldFlagsMode }> = ({ mode }) => {
  if (mode === 'overview') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', gap: 5, padding: 8, borderRadius: 8, background: '#202329', border: '1.5px solid #39374f' }}>
          <MiniFlagSvg code="jp" />
          <MiniFlagSvg code="br" />
          <MiniFlagSvg code="se" />
        </div>
        <span style={{ color: '#f5d061', fontWeight: 900 }}>━━▶</span>
        <div style={{ display: 'flex', gap: 6, padding: 8, borderRadius: 8, background: '#202329', border: '1.5px solid #f5d061' }}>
          <MiniFlagSvg code="br" circled />
          <MiniFlagSvg code="se" circled />
        </div>
      </div>
    );
  }

  if (mode === 'flash_seq') {
    const seq: FlagCode[] = ['jp', 'fr', 'de', 'se', 'ch', 'br', 'kr', 'it', 'ua', 'no'];
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 9 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, auto)', gap: 7, padding: 9, borderRadius: 8, background: '#202329', border: '1.5px solid #39374f' }}>
          {seq.map((code, i) => (
            <div key={code} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
              <MiniFlagSvg code={code} w={34} h={22} />
              <span className="font-mono" style={{ fontSize: '0.58rem', color: '#b6b5bd' }}>{i + 1}s</span>
            </div>
          ))}
        </div>
        <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>10 面 × 1 秒 × 重複 3 次 ＝ 30 秒</Pill>
      </div>
    );
  }

  if (mode === 'grid_25' || mode === 'pick_5') {
    const picked = new Set([0, 6, 11, 17, 23]);
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, auto)',
            gap: 6,
            padding: 9,
            borderRadius: 8,
            background: '#202329',
            border: '1.5px solid #39374f',
          }}
        >
          {ALL_25_FLAGS.map((code, i) => (
            <MiniFlagSvg key={code} code={code} w={28} h={18} circled={mode === 'pick_5' && picked.has(i)} />
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>
            {mode === 'pick_5' ? '⏱ 60s 畫圈 5 面' : '25 面含 5 面正解'}
          </Pill>
        </div>
      </div>
    );
  }

  if (mode === 'score_each') {
    const hits: FlagCode[] = ['jp', 'de', 'se', 'ch', 'br'];
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          {hits.map((code) => (
            <div key={code} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
              <MiniFlagSvg code={code} w={38} h={25} circled />
              <span className="font-mono" style={{ fontSize: '0.72rem', fontWeight: 900, color: '#bbf7d0' }}>+1</span>
            </div>
          ))}
        </div>
        <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">每答對 1 面得 1 分</Pill>
      </div>
    );
  }

  if (mode === 'rounds_3') {
    return (
      <div style={{ display: 'flex', gap: 10 }}>
        {[
          { r: 'R1', s: '4 / 5' },
          { r: 'R2', s: '5 / 5' },
          { r: 'R3', s: '4 / 5' },
        ].map((x) => (
          <div key={x.r} style={{ width: 72, padding: '10px 8px', borderRadius: 8, background: '#202329', border: '1.5px solid #39374f', textAlign: 'center' }}>
            <div className="font-mono" style={{ fontSize: '0.7rem', color: '#c4b5fd', fontWeight: 900 }}>{x.r}</div>
            <div className="font-mono" style={{ fontSize: '1rem', color: '#f5d061', fontWeight: 900, marginTop: 3 }}>{x.s}</div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>A：11 分</Pill>
        <span style={{ fontWeight: 900, color: '#efedf0' }}>=</span>
        <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>B：11 分</Pill>
      </div>
      <Pill bg="#39374f" border="#c4b5fd" color="#efedf0">名次並列 · 流放地對戰則加賽分勝負</Pill>
    </div>
  );
};

// ==================== 14. Equation Tower Figures ====================

const TowerBlock: React.FC<{ label: string; w?: number; h?: number; glow?: boolean; bad?: boolean }> = ({
  label,
  w = 42,
  h = 22,
  glow,
  bad,
}) => {
  const isMul = label.startsWith('×');
  const isAdd = label.startsWith('+');
  const isSub = label.startsWith('-');
  const bg = isMul ? '#7c3aed' : isAdd ? '#0284c7' : isSub ? '#dc2626' : '#f5f3fa';
  const fg = isMul || isAdd || isSub ? '#ffffff' : '#0b0b10';
  return (
    <div
      className="font-mono"
      style={{
        width: w,
        height: h,
        borderRadius: 4,
        background: bg,
        color: fg,
        border: bad ? '2px solid #ef4444' : glow ? '2px solid #f5d061' : '1px solid rgba(11,11,16,0.35)',
        fontWeight: 900,
        fontSize: h >= 22 ? '0.78rem' : '0.68rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 2px 4px rgba(0,0,0,0.28)',
      }}
    >
      {label}
    </div>
  );
};

const PedestalStacks: React.FC<{ stacks: string[][]; blockW?: number; blockH?: number }> = ({
  stacks,
  blockW = 42,
  blockH = 22,
}) => (
  <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
    {stacks.map((col, ci) => (
      <div key={ci} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
        {col.map((blk, bi) => (
          <TowerBlock key={bi} label={blk} w={blockW} h={blockH} />
        ))}
        <div style={{ width: blockW + 8, height: 6, borderRadius: 3, background: '#202329', border: '1px solid #4b4a66' }} />
      </div>
    ))}
  </div>
);

type TowerMode =
  | 'overview'
  | 'blocks_16'
  | 'pedestals_4'
  | 'reveal_target'
  | 'target_num'
  | 'target_height'
  | 'example_25'
  | 'declare_3m'
  | 'move_lift'
  | 'move_flip'
  | 'extra_1m'
  | 'lower_bid'
  | 'pass_bid'
  | 'once_per_round'
  | 'timeout_10s'
  | 'min_bidder_act'
  | 'exact_moves'
  | 'top_unsigned'
  | 'precedence'
  | 'score_init'
  | 'score_extra'
  | 'carryover'
  | 'no_bid_void'
  | 'win_5pt'
  | 'max_10r'
  | 'final_rank'
  | 'tiebreak';

const TowerFigure: React.FC<{ mode: TowerMode }> = ({ mode }) => {
  switch (mode) {
    case 'overview':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>目標數字 25 · 4 層</Pill>
          <PedestalStacks stacks={[['7', '+3'], ['5', '×2'], ['2', '-3'], ['3', '+5']]} />
        </div>
      );

    case 'blocks_16':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, padding: 8, borderRadius: 8, background: '#202329', border: '1.5px solid #39374f' }}>
          {[
            ['2', '3', '5', '7'],
            ['+2', '+3', '+5', '+7'],
            ['-2', '-3', '-5', '-7'],
            ['×2', '×3', '×5', '×7'],
          ].map((row, ri) => (
            <div key={ri} style={{ display: 'flex', gap: 5 }}>
              {row.map((b) => <TowerBlock key={b} label={b} w={42} h={20} />)}
            </div>
          ))}
        </div>
      );

    case 'pedestals_4':
      return (
        <PedestalStacks
          stacks={[
            ['2', '+3', '-5', '×7'],
            ['3', '+2', '-7', '×5'],
            ['5', '+7', '-2', '×3'],
            ['7', '+5', '-3', '×2'],
          ]}
          blockW={40}
          blockH={19}
        />
      );

    case 'reveal_target':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ padding: '10px 14px', borderRadius: 8, background: '#202329', border: '2px solid #f5d061', textAlign: 'center' }}>
            <div style={{ fontSize: '0.64rem', color: '#b6b5bd', fontWeight: 800 }}>TARGET</div>
            <div className="font-mono" style={{ fontSize: '1.5rem', fontWeight: 900, color: '#f5d061', lineHeight: 1.1 }}>25</div>
          </div>
          <div style={{ padding: '10px 14px', borderRadius: 8, background: '#202329', border: '2px solid #38bdf8', textAlign: 'center' }}>
            <div style={{ fontSize: '0.64rem', color: '#b6b5bd', fontWeight: 800 }}>層數</div>
            <div className="font-mono" style={{ fontSize: '1.5rem', fontWeight: 900, color: '#bae6fd', lineHeight: 1.1 }}>4 層</div>
          </div>
        </div>
      );

    case 'target_num':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="font-mono" style={{ fontSize: '0.96rem', fontWeight: 900, color: '#efedf0' }}>7 × 3 + 7 - 3</span>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>=</span>
          <div className="font-mono" style={{ padding: '8px 16px', borderRadius: 8, background: '#202329', border: '2px solid #f5d061', color: '#f5d061', fontSize: '1.35rem', fontWeight: 900 }}>
            25
          </div>
        </div>
      );

    case 'target_height':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
            {['7', '×3', '+7', '-3'].map((b, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="font-mono" style={{ fontSize: '0.66rem', color: '#f5d061', fontWeight: 800 }}>第{4 - i}層</span>
                <TowerBlock label={b} w={46} h={22} />
              </div>
            ))}
            <div style={{ width: 92, height: 6, borderRadius: 3, background: '#202329' }} />
          </div>
          <Pill bg="#202329" border="#38bdf8" color="#bae6fd">共 4 層</Pill>
        </div>
      );

    case 'example_25':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <PedestalStacks stacks={[['7', '×3', '+7', '-3']]} blockW={48} blockH={23} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>7 × 3 + 7 - 3 = 25</Pill>
            <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">✓ 4 層 · 符合目標 25</Pill>
          </div>
        </div>
      );

    case 'declare_3m':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Pill bg="#202329" border="#38bdf8" color="#bae6fd" mono>⏱ 3:00 思考</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
          <div style={{ padding: '9px 18px', borderRadius: 999, background: '#efedf0', color: '#14161b', fontWeight: 900, border: '2.5px solid #f5d061' }}>
            搶答宣告：3 步！
          </div>
        </div>
      );

    case 'move_lift':
      return (
        <svg width="248" height="132" viewBox="0 0 248 132">
          {/* Lift arc */}
          <path d="M68 42 Q124 4 178 44" fill="none" stroke="#f5d061" strokeWidth="2.6" strokeDasharray="4 3" />
          <polygon points="175,38 183,47 172,48" fill="#f5d061" />
          <text x="124" y="16" textAnchor="middle" fill="#f5d061" fontSize="10.5" fontWeight="900">整組搬移（1 步）</text>
          {/* Left stack */}
          <rect x="44" y="42" width="48" height="18" rx="3" fill="#f5f3fa" stroke="#f5d061" strokeWidth="2" />
          <text x="68" y="55" textAnchor="middle" fill="#0b0b10" fontSize="11" fontWeight="900">5</text>
          <rect x="44" y="63" width="48" height="18" rx="3" fill="#0284c7" stroke="#f5d061" strokeWidth="2" />
          <text x="68" y="76" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="900">+2</text>
          <rect x="44" y="86" width="48" height="18" rx="3" fill="#dc2626" />
          <text x="68" y="99" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="900">-3</text>
          <rect x="38" y="108" width="60" height="7" rx="3" fill="#202329" />
          {/* Right stack */}
          <rect x="156" y="48" width="48" height="18" rx="3" fill="rgba(245,243,250,0.28)" stroke="#f5d061" strokeWidth="1.5" strokeDasharray="3 2" />
          <rect x="156" y="68" width="48" height="18" rx="3" fill="rgba(2,132,199,0.35)" stroke="#f5d061" strokeWidth="1.5" strokeDasharray="3 2" />
          <rect x="156" y="88" width="48" height="18" rx="3" fill="#7c3aed" />
          <text x="180" y="101" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="900">×3</text>
          <rect x="150" y="108" width="60" height="7" rx="3" fill="#202329" />
        </svg>
      );

    case 'move_flip':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <PedestalStacks stacks={[['5', '+2']]} blockW={44} blockH={22} />
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
            <span style={{ color: '#f5d061', fontSize: '1.35rem', fontWeight: 900 }}>⇅</span>
            <Pill bg="#202329" border="#f5d061" color="#f5d061">翻轉計 1 步</Pill>
          </div>
          <PedestalStacks stacks={[['+2', '5']]} blockW={44} blockH={22} />
        </div>
      );

    case 'extra_1m':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Pill bg="#202329" border="#39374f" color="#b6b5bd" mono>3:00 結束</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>⏱ 追加 1:00（他人挑戰）</Pill>
        </div>
      );

    case 'lower_bid':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ padding: '8px 14px', borderRadius: 8, background: '#202329', border: '1.5px solid #4b4a66', opacity: 0.65, textAlign: 'center' }}>
            <div style={{ fontSize: '0.68rem', color: '#b6b5bd' }}>原本宣告</div>
            <div className="font-mono" style={{ fontSize: '1.05rem', fontWeight: 900, color: '#efedf0', textDecoration: 'line-through' }}>4 步</div>
          </div>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
          <div style={{ padding: '8px 16px', borderRadius: 8, background: '#202329', border: '2px solid #f5d061', textAlign: 'center' }}>
            <div style={{ fontSize: '0.68rem', color: '#f5d061', fontWeight: 900 }}>更少步數！</div>
            <div className="font-mono" style={{ fontSize: '1.15rem', fontWeight: 900, color: '#f5d061' }}>3 步</div>
          </div>
        </div>
      );

    case 'pass_bid':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <Pill bg="#202329" border="#9ca3af" color="#b6b5bd">B：放棄宣告 ✓</Pill>
            <Pill bg="#202329" border="#9ca3af" color="#b6b5bd">C：放棄宣告 ✓</Pill>
          </div>
          <Pill bg="#39374f" border="#f5d061" color="#f5d061">全員放棄 → 追加時間立即結束</Pill>
        </div>
      );

    case 'once_per_round':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ padding: '10px 16px', borderRadius: 8, background: '#202329', border: '2px dashed #f5d061', textAlign: 'center' }}>
            <div style={{ fontSize: '0.7rem', color: '#b6b5bd' }}>本回合宣告權</div>
            <div className="font-mono" style={{ fontSize: '1.05rem', fontWeight: 900, color: '#f5d061' }}>每人限 1 次</div>
          </div>
        </div>
      );

    case 'timeout_10s':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <Pill bg="rgba(239,68,68,0.22)" border="#ef4444" color="#fee2e2" mono>搶答後 10s 未宣告 → 失去本回合資格 ✕</Pill>
          <div style={{ width: 210, height: 7, borderRadius: 999, background: '#202329', overflow: 'hidden' }}>
            <div style={{ width: '100%', height: '100%', background: '#ef4444' }} />
          </div>
        </div>
      );

    case 'min_bidder_act':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ padding: '9px 14px', borderRadius: 8, background: '#202329', border: '2px solid #f5d061', textAlign: 'center' }}>
            <div style={{ fontSize: '0.68rem', color: '#f5d061', fontWeight: 900 }}>最少步數宣告者</div>
            <div className="font-mono" style={{ fontSize: '1.05rem', fontWeight: 900, color: '#efedf0' }}>玩家 B（2 步）</div>
          </div>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
          <PedestalStacks stacks={[['7', '+3'], ['×2', '-5']]} blockW={36} blockH={19} />
        </div>
      );

    case 'exact_moves':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 10 }}>
            <Pill bg="#202329" border="#38bdf8" color="#bae6fd" mono>⏱ 限時 1:00</Pill>
            <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>步數：2 / 2 剛好！</Pill>
          </div>
          <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">✓ 同時滿足目標數字與層數</Pill>
        </div>
      );

    case 'top_unsigned':
      return (
        <div style={{ display: 'flex', gap: 18, alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <TowerBlock label="7" w={44} h={20} glow />
              <TowerBlock label="+3" w={44} h={20} />
              <TowerBlock label="×5" w={44} h={20} />
            </div>
            <span style={{ fontSize: '0.7rem', color: '#bbf7d0', fontWeight: 900 }}>✓ 最上為純數字</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, opacity: 0.72 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <TowerBlock label="+3" w={44} h={20} bad />
              <TowerBlock label="7" w={44} h={20} />
              <TowerBlock label="×5" w={44} h={20} />
            </div>
            <span style={{ fontSize: '0.7rem', color: '#fca5a5', fontWeight: 900 }}>✕ 最上為符號</span>
          </div>
        </div>
      );

    case 'precedence':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <TowerBlock label="7" w={34} h={26} />
            <span style={{ color: '#efedf0', fontWeight: 900 }}>+</span>
            <div style={{ display: 'flex', gap: 4, padding: '4px 6px', borderRadius: 6, border: '2px solid #c4b5fd', background: 'rgba(124,58,237,0.22)' }}>
              <TowerBlock label="3" w={30} h={26} />
              <TowerBlock label="×5" w={36} h={26} />
            </div>
            <TowerBlock label="-2" w={36} h={26} />
          </div>
          <Pill bg="#202329" border="#c4b5fd" color="#c4b5fd" mono>先算 3 × 5 = 15 → 7 + 15 - 2 = 20</Pill>
        </div>
      );

    case 'score_init':
      return (
        <div style={{ padding: '12px 18px', borderRadius: 10, background: '#202329', border: '1.5px solid #38bdf8', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '0.76rem', color: '#bae6fd', fontWeight: 900 }}>初始 3 分鐘內宣告</span>
          <div style={{ display: 'flex', gap: 10 }}>
            <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0" mono>成功 +1 分</Pill>
            <Pill bg="rgba(239,68,68,0.2)" border="#ef4444" color="#fecaca" mono>失敗 -1 分</Pill>
          </div>
        </div>
      );

    case 'score_extra':
      return (
        <div style={{ padding: '12px 18px', borderRadius: 10, background: '#202329', border: '2px solid #f5d061', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '0.76rem', color: '#f5d061', fontWeight: 900 }}>追加時間更少步宣告</span>
          <div style={{ display: 'flex', gap: 10 }}>
            <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0" mono>成功 +2 分</Pill>
            <Pill bg="rgba(239,68,68,0.2)" border="#ef4444" color="#fecaca" mono>失敗 -2 分</Pill>
          </div>
        </div>
      );

    case 'carryover':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <span className="font-mono" style={{ fontSize: '0.66rem', color: '#b6b5bd' }}>ROUND 1</span>
            <PedestalStacks stacks={[['7', '+3'], ['5', '×2']]} blockW={34} blockH={18} />
          </div>
          <Pill bg="#202329" border="#f5d061" color="#f5d061">沿用塔型 →</Pill>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <span className="font-mono" style={{ fontSize: '0.66rem', color: '#f5d061', fontWeight: 900 }}>ROUND 2 新目標</span>
            <PedestalStacks stacks={[['7', '+3'], ['5', '×2']]} blockW={34} blockH={18} />
          </div>
        </div>
      );

    case 'no_bid_void':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Pill bg="#202329" border="#9ca3af" color="#b6b5bd" mono>3:00 無人宣告</Pill>
          <span style={{ color: '#efedf0' }}>→</span>
          <Pill bg="#39374f" border="#ef4444" color="#fecaca">本題作廢 · 進入下回合</Pill>
        </div>
      );

    case 'win_5pt':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="font-mono"
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: n === 5 ? '#f5d061' : '#202329',
                border: `2px solid ${n <= 5 ? '#f5d061' : '#39374f'}`,
                color: n === 5 ? '#14161b' : '#f5d061',
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {n === 5 ? '5🏆' : n}
            </div>
          ))}
        </div>
      );

    case 'max_10r':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 4 }}>
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className="font-mono"
                style={{
                  width: 22,
                  height: 24,
                  borderRadius: 4,
                  background: i === 9 ? '#f5d061' : '#202329',
                  color: i === 9 ? '#14161b' : '#efedf0',
                  border: '1px solid #4b4a66',
                  fontSize: '0.66rem',
                  fontWeight: 900,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {i + 1}
              </div>
            ))}
          </div>
          <Pill bg="#202329" border="#f5d061" color="#f5d061">打滿 10 回合結束</Pill>
        </div>
      );

    case 'final_rank':
      return (
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
          {[
            { r: '#2', p: 'B', pts: '3分', h: 48, c: '#cbd5e1' },
            { r: '#1', p: 'A', pts: '5分', h: 66, c: '#f5d061' },
            { r: '#3', p: 'C', pts: '1分', h: 36, c: '#d97706' },
          ].map((x) => (
            <div key={x.r} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 900, color: x.c }}>{x.p} ({x.pts})</span>
              <div style={{ width: 52, height: x.h, borderRadius: '6px 6px 2px 2px', background: '#202329', border: `2px solid ${x.c}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: x.c, fontWeight: 900 }}>
                {x.r}
              </div>
            </div>
          ))}
        </div>
      );

    case 'tiebreak':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>A：4 分</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>⚔ 決勝戰</span>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>B：4 分</Pill>
        </div>
      );
  }
};

// ==================== 15. Point Gomoku Figures ====================

const GomokuBoardSvg: React.FC<{
  highlightThree?: boolean;
  five?: boolean;
  resolvedThree?: boolean;
  size?: number;
}> = ({ highlightThree, five, resolvedThree, size = 148 }) => (
  <svg width={size} height={size} viewBox="0 0 168 168">
    <rect x="6" y="6" width="156" height="156" rx="8" fill="#202329" stroke="#39374f" strokeWidth="2" />
    {[24, 44, 64, 84, 104, 124, 144].map((v) => (
      <g key={v}>
        <line x1="24" y1={v} x2="144" y2={v} stroke="#4b4a66" strokeWidth="1" />
        <line x1={v} y1="24" x2={v} y2="144" stroke="#4b4a66" strokeWidth="1" />
      </g>
    ))}
    {highlightThree &&
      [64, 84, 104].map((x) => (
        <circle key={x} cx={x} cy={84} r="8" fill="rgba(245,208,97,0.16)" stroke="#f5d061" strokeWidth="2.2" strokeDasharray="3 2" />
      ))}
    {resolvedThree && (
      <>
        <circle cx="64" cy="84" r="7.5" fill="#18181f" stroke="#d4d4d8" strokeWidth="1.5" />
        <circle cx="84" cy="84" r="7.5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
        <circle cx="104" cy="84" r="7.5" fill="#18181f" stroke="#d4d4d8" strokeWidth="1.5" />
      </>
    )}
    {five ? (
      <>
        <line x1="44" y1="84" x2="124" y2="84" stroke="#f5d061" strokeWidth="4" strokeLinecap="round" />
        {[44, 64, 84, 104, 124].map((x) => (
          <circle key={x} cx={x} cy={84} r="7.5" fill="#18181f" stroke="#f5d061" strokeWidth="2" />
        ))}
      </>
    ) : (
      <>
        <circle cx="64" cy="64" r="7" fill="#18181f" stroke="#a1a1aa" strokeWidth="1.2" />
        <circle cx="84" cy="64" r="7" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.2" />
        <circle cx="104" cy="104" r="7" fill="#18181f" stroke="#a1a1aa" strokeWidth="1.2" />
        <circle cx="44" cy="104" r="7" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.2" />
      </>
    )}
  </svg>
);

type GomokuMode =
  | 'overview'
  | 'turn_cycle'
  | 'coin_chooser'
  | 'pick_3'
  | 'gain_10'
  | 'alloc_90'
  | 'min_1_int'
  | 'carry_formula'
  | 'carry_example'
  | 'next_round_12'
  | 'place_higher'
  | 'hidden_bids'
  | 'tie_non_chooser'
  | 'five_win'
  | 'multi_five'
  | 'exact_5_vs_6'
  | 'no_forbidden'
  | 'draw';

const GomokuFigure: React.FC<{ mode: GomokuMode }> = ({ mode }) => {
  switch (mode) {
    case 'overview':
      return <GomokuBoardSvg highlightThree />;

    case 'turn_cycle':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {['① 選擇 3 點', '② 秘密下注', '③ 高者落子'].map((s, i) => (
            <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ padding: '10px 11px', borderRadius: 8, background: '#202329', border: `1.5px solid ${i === 1 ? '#f5d061' : '#38bdf8'}`, color: '#efedf0', fontWeight: 900, fontSize: '0.78rem' }}>
                {s}
              </div>
              {i < 2 && <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>}
            </div>
          ))}
        </div>
      );

    case 'coin_chooser':
      return <CoinFlipBadge left="R1：A 選擇" right="R2：B 選擇" note="第 2 回合起輪流擔任選擇玩家" />;

    case 'pick_3':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <GomokuBoardSvg highlightThree size={134} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>⏱ 90s</Pill>
            <Pill bg="#39374f" border="#f5d061" color="#efedf0">選出連續 3 點</Pill>
          </div>
        </div>
      );

    case 'gain_10':
      return (
        <div style={{ display: 'flex', gap: 16 }}>
          {[
            { p: '黑方', c: '#a1a1aa' },
            { p: '白方', c: '#f8fafc' },
          ].map((x) => (
            <div key={x.p} style={{ padding: '10px 18px', borderRadius: 10, background: '#202329', border: `2px solid ${x.c}`, textAlign: 'center' }}>
              <div style={{ fontSize: '0.74rem', color: '#efedf0', fontWeight: 800 }}>{x.p}</div>
              <div className="font-mono" style={{ fontSize: '1.18rem', fontWeight: 900, color: '#f5d061', marginTop: 2 }}>+10 點</div>
            </div>
          ))}
        </div>
      );

    case 'alloc_90':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 9 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>⏱ 90s 秘密分配點數</Pill>
          <div style={{ display: 'flex', gap: 10 }}>
            {['點 ①', '點 ②', '點 ③'].map((slot, i) => (
              <div key={slot} style={{ width: 64, padding: '8px 6px', borderRadius: 8, background: '#202329', border: '1.5px dashed #f5d061', textAlign: 'center' }}>
                <div style={{ fontSize: '0.68rem', color: '#b6b5bd' }}>{slot}</div>
                <div className="font-mono" style={{ fontSize: '1rem', fontWeight: 900, color: '#f5d061' }}>{[4, 2, 1][i]} 點</div>
              </div>
            ))}
          </div>
        </div>
      );

    case 'min_1_int':
      return (
        <div style={{ display: 'flex', gap: 14 }}>
          <div style={{ padding: '8px 12px', borderRadius: 8, background: '#202329', border: '1.5px solid #22c55e', textAlign: 'center' }}>
            <div className="font-mono" style={{ fontWeight: 900, color: '#bbf7d0' }}>3 · 1 · 1</div>
            <div style={{ fontSize: '0.68rem', color: '#bbf7d0', marginTop: 3 }}>✓ 每點 ≥ 1 整數</div>
          </div>
          <div style={{ padding: '8px 12px', borderRadius: 8, background: '#202329', border: '1.5px solid #ef4444', textAlign: 'center', opacity: 0.78 }}>
            <div className="font-mono" style={{ fontWeight: 900, color: '#fca5a5' }}>0 · 1.5</div>
            <div style={{ fontSize: '0.68rem', color: '#fca5a5', marginTop: 3 }}>✕ 禁止 0 或小數</div>
          </div>
        </div>
      );

    case 'carry_formula':
      return (
        <div style={{ padding: '12px 18px', borderRadius: 10, background: '#202329', border: '2px solid #c4b5fd', textAlign: 'center' }}>
          <div className="font-mono" style={{ fontSize: '1rem', fontWeight: 900, color: '#f5d061' }}>
            ⌊ 剩餘點數 ÷ 2 ⌋
          </div>
          <div style={{ fontSize: '0.74rem', color: '#efedf0', fontWeight: 700, marginTop: 4 }}>
            僅結轉一半 · 小數無條件捨去
          </div>
        </div>
      );

    case 'carry_example':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <Pill bg="#202329" border="#39374f" mono>下注 3 / 1 / 1</Pill>
            <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
            <Pill bg="#202329" border="#38bdf8" color="#bae6fd" mono>剩 5 點</Pill>
            <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
            <Pill bg="#f5d061" color="#14161b" border="#f5d061" mono>÷2 = 2.5 → 結轉 2</Pill>
          </div>
        </div>
      );

    case 'next_round_12':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Pill bg="#202329" border="#38bdf8" color="#bae6fd" mono>結轉 2</Pill>
          <span style={{ color: '#efedf0', fontWeight: 900 }}>+</span>
          <Pill bg="#202329" border="#c4b5fd" color="#c4b5fd" mono>新回合 10</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>=</span>
          <Pill bg="#f5d061" color="#14161b" border="#f5d061" mono>可用 12 點</Pill>
        </div>
      );

    case 'place_higher':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <GomokuBoardSvg resolvedThree size={134} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.72rem', fontWeight: 800 }}>
            <Pill bg="#202329" border="#a1a1aa" color="#efedf0" mono>① 4＞2 → 黑棋</Pill>
            <Pill bg="#202329" border="#f8fafc" color="#f8fafc" mono>② 1＜3 → 白棋</Pill>
            <Pill bg="#202329" border="#a1a1aa" color="#efedf0" mono>③ 5＞2 → 黑棋</Pill>
          </div>
        </div>
      );

    case 'hidden_bids':
      return (
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ padding: '10px 14px', borderRadius: 8, background: '#202329', border: '1.5px solid #c4b5fd', textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 4 }}><PadlockSvg color="#c4b5fd" size={16} /></div>
            <div style={{ fontSize: '0.76rem', fontWeight: 900, color: '#efedf0' }}>下注點數 [ ? ]</div>
          </div>
          <div style={{ padding: '10px 14px', borderRadius: 8, background: '#202329', border: '1.5px solid #c4b5fd', textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 4 }}><PadlockSvg color="#c4b5fd" size={16} /></div>
            <div style={{ fontSize: '0.76rem', fontWeight: 900, color: '#efedf0' }}>剩餘點數 [ ? ]</div>
          </div>
        </div>
      );

    case 'tie_non_chooser':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Pill bg="#202329" border="#a1a1aa" color="#efedf0" mono>選擇者：3 點</Pill>
            <span style={{ color: '#f5d061', fontWeight: 900 }}>=</span>
            <Pill bg="#202329" border="#f8fafc" color="#f8fafc" mono>非選擇者：3 點</Pill>
          </div>
          <Pill bg="#f5d061" color="#14161b" border="#f5d061">同點數 → 歸「非選擇玩家」落子 ✓</Pill>
        </div>
      );

    case 'five_win':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <GomokuBoardSvg five size={136} />
          <Pill bg="#f5d061" color="#14161b" border="#f5d061">率先連成五子勝！</Pill>
        </div>
      );

    case 'multi_five':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ padding: '10px 14px', borderRadius: 8, background: '#202329', border: '2px solid #f5d061', textAlign: 'center' }}>
            <div style={{ fontSize: '0.72rem', color: '#f5d061', fontWeight: 900 }}>黑方 👑</div>
            <div className="font-mono" style={{ fontSize: '1.05rem', fontWeight: 900, color: '#efedf0' }}>2 條五子</div>
          </div>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>{'>'}</span>
          <div style={{ padding: '10px 14px', borderRadius: 8, background: '#202329', border: '1.5px solid #39374f', textAlign: 'center' }}>
            <div style={{ fontSize: '0.72rem', color: '#b6b5bd' }}>白方</div>
            <div className="font-mono" style={{ fontSize: '1.05rem', fontWeight: 900, color: '#efedf0' }}>1 條五子</div>
          </div>
        </div>
      );

    case 'exact_5_vs_6':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 12px', borderRadius: 8, background: '#202329', border: '1.5px solid #22c55e' }}>
            <div style={{ display: 'flex', gap: 5 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} style={{ width: 16, height: 16, borderRadius: '50%', background: '#18181f', border: '1.5px solid #f5d061' }} />
              ))}
            </div>
            <span style={{ fontSize: '0.76rem', color: '#bbf7d0', fontWeight: 900 }}>恰好 5 顆 ✓</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 12px', borderRadius: 8, background: '#202329', border: '1.5px solid #ef4444' }}>
            <div style={{ display: 'flex', gap: 5 }}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <span key={n} style={{ width: 16, height: 16, borderRadius: '50%', background: '#18181f', border: '1.5px solid #71717a', opacity: 0.7 }} />
              ))}
            </div>
            <span style={{ fontSize: '0.76rem', color: '#fca5a5', fontWeight: 900 }}>6 顆長連 ✕</span>
          </div>
        </div>
      );

    case 'no_forbidden':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <svg width="106" height="106" viewBox="0 0 106 106">
            <rect x="4" y="4" width="98" height="98" rx="8" fill="#202329" stroke="#22c55e" strokeWidth="2" />
            {[23, 43, 63, 83].map((v) => (
              <g key={v}>
                <line x1="23" y1={v} x2="83" y2={v} stroke="#4b4a66" strokeWidth="1" />
                <line x1={v} y1="23" x2={v} y2="83" stroke="#4b4a66" strokeWidth="1" />
              </g>
            ))}
            {/* Horizontal two: (2,1),(3,1) and Vertical two: (1,2),(1,3); dropping at (1,1) forms a true 3-3 fork */}
            <circle cx="63" cy="43" r="6.5" fill="#18181f" stroke="#d4d4d8" strokeWidth="1.4" />
            <circle cx="83" cy="43" r="6.5" fill="#18181f" stroke="#d4d4d8" strokeWidth="1.4" />
            <circle cx="43" cy="63" r="6.5" fill="#18181f" stroke="#d4d4d8" strokeWidth="1.4" />
            <circle cx="43" cy="83" r="6.5" fill="#18181f" stroke="#d4d4d8" strokeWidth="1.4" />
            <circle cx="43" cy="43" r="6.5" fill="rgba(34,197,94,0.18)" stroke="#22c55e" strokeWidth="2" strokeDasharray="2 2" />
          </svg>
          <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">無三三禁手 · 自由落子 ✓</Pill>
        </div>
      );

    case 'draw':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Pill bg="#202329" border="#9ca3af" color="#efedf0">五子數相同 / 棋盤已滿</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
          <Pill bg="#39374f" border="#f5d061" color="#f5d061">平手 · 空棋盤重賽</Pill>
        </div>
      );
  }
};

// ==================== 16. HIT, STAY Figures ====================

const D8DieSvg: React.FC<{ face?: string }> = ({ face = '9' }) => (
  <svg width="74" height="74" viewBox="0 0 74 74">
    <polygon points="37,4 68,37 37,70 6,37" fill="#202329" stroke="#f5d061" strokeWidth="2.5" />
    <polygon points="37,4 54,37 37,70 20,37" fill="#292844" stroke="#f5d061" strokeWidth="1.5" />
    <line x1="6" y1="37" x2="68" y2="37" stroke="#f5d061" strokeWidth="1.5" opacity="0.6" />
    <text x="37" y="43" textAnchor="middle" fill="#f5d061" fontSize="20" fontWeight="900" fontFamily="monospace">{face}</text>
  </svg>
);

type HitStayMode =
  | 'overview'
  | 'deck_dist'
  | 'start_30'
  | 'ante_scale'
  | 'draw_ball'
  | 'clockwise'
  | 'd8_roll'
  | 'limit_meter'
  | 'deal_3_down'
  | 'flip_1_open'
  | 'act_check'
  | 'act_call'
  | 'act_raise'
  | 'act_cap'
  | 'act_fold'
  | 'act_fold_pot'
  | 'act_bet_end'
  | 'act_hit_turn'
  | 'act_hit_draw'
  | 'act_stay'
  | 'act_stay_end'
  | 'bet2_showdown'
  | 'bust'
  | 'win_pot'
  | 'tie_card_count'
  | 'tie_split'
  | 'odd_remainder'
  | 'elim_order';

const HitStayFigure: React.FC<{ mode: HitStayMode }> = ({ mode }) => {
  switch (mode) {
    case 'overview':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 9 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MiniCard main="3" bg="#f5f3fa" fg="#14161b" w={36} h={50} />
            <MiniCard main="4" bg="#f5f3fa" fg="#14161b" w={36} h={50} />
            <MiniCard main="2" bg="#f5f3fa" fg="#14161b" w={36} h={50} />
            <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>= 9 / 極限 10</Pill>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">HIT 加牌</Pill>
            <Pill bg="#202329" border="#38bdf8" color="#bae6fd">STAY 停牌</Pill>
          </div>
        </div>
      );

    case 'deck_dist':
      return (
        <div style={{ display: 'flex', gap: 5, alignItems: 'flex-end' }}>
          {[
            { v: '7', c: 1, neg: false },
            { v: '6', c: 2, neg: false },
            { v: '5', c: 3, neg: false },
            { v: '4', c: 4, neg: false },
            { v: '3', c: 5, neg: false },
            { v: '2', c: 6, neg: false },
            { v: '1', c: 7, neg: false },
            { v: '-1', c: 7, neg: true },
          ].map((d) => (
            <div key={d.v} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
              <span className="font-mono" style={{ fontSize: '0.62rem', color: '#efedf0', fontWeight: 800 }}>×{d.c}</span>
              <div style={{ width: 26, height: 10 + d.c * 8, borderRadius: 4, background: d.neg ? '#dc2626' : '#f5f3fa', color: d.neg ? '#ffffff' : '#14161b', fontWeight: 900, fontSize: '0.72rem', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 3 }}>
                {d.v}
              </div>
            </div>
          ))}
        </div>
      );

    case 'start_30':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <CasinoChip label="10" color="#f5d061" size={40} />
            <CasinoChip label="10" color="#f5d061" size={40} />
            <CasinoChip label="10" color="#f5d061" size={40} />
          </div>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>每人起始 30 籌碼</Pill>
        </div>
      );

    case 'ante_scale':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {[
            { r: '1–10 輪', a: '1' },
            { r: '11–20 輪', a: '2' },
            { r: '21+ 輪', a: '3' },
          ].map((s, i) => (
            <div key={s.r} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <CasinoChip label={s.a} color={i === 2 ? '#f97316' : '#d6b46a'} size={36} />
                <span style={{ fontSize: '0.68rem', color: '#efedf0', fontWeight: 800 }}>{s.r}</span>
              </div>
              {i < 2 && <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>}
            </div>
          ))}
        </div>
      );

    case 'draw_ball':
      return (
        <div style={{ display: 'flex', gap: 10 }}>
          {['1', '2', '3', '4'].map((n, i) => (
            <div
              key={n}
              className="font-mono"
              style={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                background: i === 0 ? 'radial-gradient(circle at 30% 30%, #fef08a, #d6b46a)' : 'radial-gradient(circle at 30% 30%, #4b4a66, #202329)',
                color: i === 0 ? '#14161b' : '#efedf0',
                border: `2px solid ${i === 0 ? '#ffffff' : '#39374f'}`,
                fontWeight: 900,
                fontSize: '1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {n}
            </div>
          ))}
        </div>
      );

    case 'clockwise':
      return (
        <svg width="160" height="126" viewBox="0 0 160 126">
          <circle cx="80" cy="63" r="34" fill="none" stroke="#f5d061" strokeWidth="2.5" strokeDasharray="5 3" />
          <polygon points="108,43 116,53 104,53" fill="#f5d061" />
          <text x="80" y="67" textAnchor="middle" fill="#efedf0" fontSize="11" fontWeight="900">順時針 ↻</text>
          {[
            { x: 80, y: 16, t: '先手', hi: true },
            { x: 136, y: 63, t: '下輪先手', hi: false },
            { x: 80, y: 112, t: 'C', hi: false },
            { x: 24, y: 63, t: 'D', hi: false },
          ].map((s) => (
            <g key={s.t}>
              <rect x={s.x - 24} y={s.y - 11} width="48" height="22" rx="11" fill="#202329" stroke={s.hi ? '#f5d061' : '#39374f'} strokeWidth="1.5" />
              <text x={s.x} y={s.y + 4} textAnchor="middle" fill={s.hi ? '#f5d061' : '#efedf0'} fontSize="9.5" fontWeight="800">{s.t}</text>
            </g>
          ))}
        </svg>
      );

    case 'd8_roll':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <D8DieSvg face="9" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>八面骰：5 ～ 12</Pill>
            <span style={{ fontSize: '0.74rem', color: '#efedf0', fontWeight: 700 }}>決定本輪極限數字</span>
          </div>
        </div>
      );

    case 'limit_meter':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: 240 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', fontWeight: 900 }}>
            <span style={{ color: '#bbf7d0' }}>點數總和 8 ≤ 9 ✓</span>
            <span style={{ color: '#fca5a5' }}>11 ＞ 9 爆牌 ✕</span>
          </div>
          <div style={{ position: 'relative', height: 12, borderRadius: 999, background: '#202329', overflow: 'hidden', border: '1px solid #39374f' }}>
            <div style={{ width: '74%', height: '100%', background: 'linear-gradient(90deg, #22c55e, #f5d061)' }} />
            <div style={{ position: 'absolute', left: '78%', top: 0, bottom: 0, width: 3, background: '#ef4444' }} />
          </div>
        </div>
      );

    case 'deal_3_down':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <MiniCard main="?" faceDown w={44} h={62} />
            <MiniCard main="?" faceDown w={44} h={62} />
            <MiniCard main="?" faceDown w={44} h={62} />
          </div>
          <Pill bg="#39374f" border="#4b4a66">每人發 3 張蓋牌</Pill>
        </div>
      );

    case 'flip_1_open':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <MiniCard main="?" faceDown w={42} h={58} />
            <MiniCard main="?" faceDown w={42} h={58} />
            <MiniCard top="公開" main="4" bg="#f5f3fa" fg="#14161b" w={46} h={64} glow />
          </div>
          <Pill bg="#202329" border="#f5d061" color="#f5d061">從 3 張中擇 1 張公開</Pill>
        </div>
      );

    case 'act_check':
      return <HiLoFigure mode="act_check_first" />;

    case 'act_call':
      return <HiLoFigure mode="act_call" />;

    case 'act_raise':
      return <HiLoFigure mode="act_raise" />;

    case 'act_cap':
      return <HiLoFigure mode="bet_cap" />;

    case 'act_fold':
      return <HiLoFigure mode="act_fold" />;

    case 'act_fold_pot':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <MiniCard main="?" faceDown w={38} h={52} dim />
          <span style={{ color: '#ef4444', fontWeight: 900 }}>✕ 退出</span>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <CasinoChip label="3" color="#d6b46a" size={38} />
            <Pill bg="rgba(239,68,68,0.2)" border="#ef4444" color="#fecaca">已下籌碼不退還</Pill>
          </div>
        </div>
      );

    case 'act_bet_end':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 12 }}>
            {['A', 'B', 'C'].map((p) => (
              <div key={p} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                <CasinoChip label="4" color="#22c55e" size={36} />
                <span style={{ fontSize: '0.7rem', color: '#efedf0', fontWeight: 800 }}>玩家 {p}</span>
              </div>
            ))}
          </div>
          <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">全場下注額一致 → 下注結束</Pill>
        </div>
      );

    case 'act_hit_turn':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {['先手 A', 'B', 'C'].map((p, i) => (
            <div key={p} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Pill bg="#202329" border={i === 0 ? '#f5d061' : '#39374f'} color={i === 0 ? '#f5d061' : '#efedf0'}>{p}</Pill>
              {i < 2 && <span style={{ color: '#22c55e', fontWeight: 900 }}>→</span>}
            </div>
          ))}
        </div>
      );

    case 'act_hit_draw':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MiniCard main="?" faceDown w={36} h={50} />
          <MiniCard main="?" faceDown w={36} h={50} />
          <MiniCard main="4" bg="#f5f3fa" fg="#14161b" w={36} h={50} />
          <span style={{ color: '#22c55e', fontWeight: 900 }}>+</span>
          <MiniCard top="HIT" main="2" bg="#dcfce7" fg="#14532d" border="#22c55e" w={42} h={58} glow />
        </div>
      );

    case 'act_stay':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', gap: 5 }}>
            <MiniCard main="?" faceDown w={32} h={46} />
            <MiniCard main="?" faceDown w={32} h={46} />
            <MiniCard main="4" bg="#f5f3fa" fg="#14161b" w={32} h={46} />
          </div>
          <div style={{ padding: '10px 16px', borderRadius: 8, background: '#202329', border: '2px solid #38bdf8', color: '#bae6fd', fontWeight: 900 }}>
            STAY · 不再加牌
          </div>
        </div>
      );

    case 'act_stay_end':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <Pill bg="#202329" border="#38bdf8" color="#bae6fd">A: STAY</Pill>
            <Pill bg="#202329" border="#38bdf8" color="#bae6fd">B: STAY</Pill>
            <Pill bg="#202329" border="#38bdf8" color="#bae6fd">C: STAY</Pill>
          </div>
          <Pill bg="#39374f" border="#4b4a66">全體 STAY 或追加牌用完 → 結束加牌</Pill>
        </div>
      );

    case 'bet2_showdown':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <CasinoChip label="押2" color="#f5d061" size={38} />
          <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
          <div style={{ display: 'flex', gap: 4 }}>
            <MiniCard main="3" bg="#f5f3fa" fg="#14161b" w={32} h={46} />
            <MiniCard main="2" bg="#f5f3fa" fg="#14161b" w={32} h={46} />
            <MiniCard main="4" bg="#f5f3fa" fg="#14161b" w={32} h={46} />
            <MiniCard main="-1" bg="#dc2626" fg="#ffffff" w={32} h={46} />
          </div>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>= 8</Pill>
        </div>
      );

    case 'bust':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
            <MiniCard main="5" bg="#f5f3fa" fg="#14161b" w={34} h={48} />
            <MiniCard main="4" bg="#f5f3fa" fg="#14161b" w={34} h={48} />
            <MiniCard main="3" bg="#f5f3fa" fg="#14161b" w={34} h={48} />
            <span className="font-mono" style={{ color: '#ef4444', fontWeight: 900, fontSize: '1rem' }}>= 12 ＞ 10</span>
          </div>
          <Pill bg="rgba(239,68,68,0.22)" border="#ef4444" color="#fee2e2">💥 爆牌 · 本輪最後一名</Pill>
        </div>
      );

    case 'win_pot':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ padding: '8px 14px', borderRadius: 8, background: '#202329', border: '2px solid #f5d061', textAlign: 'center' }}>
            <div style={{ fontSize: '0.7rem', color: '#f5d061', fontWeight: 900 }}>玩家 A 👑</div>
            <div className="font-mono" style={{ fontSize: '1.05rem', fontWeight: 900, color: '#bbf7d0' }}>10 / 10</div>
          </div>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>{'>'}</span>
          <div style={{ padding: '8px 14px', borderRadius: 8, background: '#202329', border: '1.5px solid #39374f', textAlign: 'center', opacity: 0.72 }}>
            <div style={{ fontSize: '0.7rem', color: '#b6b5bd' }}>玩家 B</div>
            <div className="font-mono" style={{ fontSize: '1.05rem', fontWeight: 900, color: '#efedf0' }}>8 / 10</div>
          </div>
          <CasinoChip label="ALL" color="#f5d061" size={40} />
        </div>
      );

    case 'tie_card_count':
      return (
        <div style={{ display: 'flex', gap: 14 }}>
          <div style={{ padding: '8px 12px', borderRadius: 8, background: '#202329', border: '2px solid #22c55e', textAlign: 'center' }}>
            <div className="font-mono" style={{ fontSize: '0.88rem', fontWeight: 900, color: '#bbf7d0' }}>總和 9 · 4 張 ✓</div>
            <div style={{ fontSize: '0.68rem', color: '#b6b5bd' }}>牌數較多勝</div>
          </div>
          <div style={{ padding: '8px 12px', borderRadius: 8, background: '#202329', border: '1.5px solid #39374f', textAlign: 'center', opacity: 0.7 }}>
            <div className="font-mono" style={{ fontSize: '0.88rem', fontWeight: 900, color: '#efedf0' }}>總和 9 · 3 張</div>
            <div style={{ fontSize: '0.68rem', color: '#b6b5bd' }}>落敗</div>
          </div>
        </div>
      );

    case 'tie_split':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>總和＆牌數相同 / 全員爆牌 → 平分底池 12 枚</Pill>
          <div style={{ display: 'flex', gap: 12 }}>
            <Pill bg="#202329" border="#22c55e" color="#bbf7d0" mono>玩家 A +6（½）</Pill>
            <Pill bg="#202329" border="#38bdf8" color="#bae6fd" mono>玩家 B +6（½）</Pill>
          </div>
        </div>
      );

    case 'odd_remainder':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <CasinoChip label="+1" color="#f5d061" size={38} />
          <span style={{ color: '#f5d061', fontWeight: 900 }}>━━▶</span>
          <Pill bg="#202329" border="#f5d061" color="#f5d061">最靠近先手者依序領取</Pill>
        </div>
      );

    case 'elim_order':
      return <HiLoFigure mode="elim_top3" />;
  }
};

// ==================== 17. Gradation Figures ====================

const CUP_SHADES = ['#14141c', '#3c3c4c', '#8e8ea4', '#f5f3fa', '#8e8ea4', '#3c3c4c', '#14141c'];

const CupRow: React.FC<{
  nums?: string[];
  showLeq?: boolean;
  highlightIdx?: number;
  compact?: boolean;
}> = ({ nums, showLeq, highlightIdx, compact }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: showLeq ? 3 : 5 }}>
    {CUP_SHADES.map((bg, i) => (
      <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
        <div
          className="font-mono"
          style={{
            width: compact ? 28 : 34,
            height: compact ? 38 : 46,
            borderRadius: '9px 9px 4px 4px',
            background: bg,
            color: i === 3 ? '#0b0b10' : '#f5f3fa',
            border: highlightIdx === i ? '2.5px solid #f5d061' : '1.5px solid rgba(255,255,255,0.24)',
            transform: highlightIdx === i ? 'translateY(-6px)' : undefined,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 900,
            fontSize: compact ? '0.78rem' : '0.88rem',
            boxShadow: '0 3px 8px rgba(0,0,0,0.32)',
          }}
        >
          {nums ? nums[i] : ''}
        </div>
        {showLeq && i < 6 && <span style={{ color: '#f5d061', fontSize: '0.74rem', fontWeight: 900 }}>≤</span>}
      </span>
    ))}
  </div>
);

type GradationMode =
  | 'overview'
  | 'kit_20'
  | 'match_1v1'
  | 'winner_first'
  | 'coin_2p'
  | 'draw_keep_first'
  | 'secret_3m'
  | 'sum_30'
  | 'non_decreasing'
  | 'submit_shield'
  | 'color_only'
  | 'both_reveal'
  | 'round_score'
  | 'seven_rounds'
  | 'early_end'
  | 'match_win'
  | 'next_match_first'
  | 'match_tie'
  | 'streak_2'
  | 'rank_wins'
  | 'rank_23_playoff'
  | 'colorblind';

const GradationFigure: React.FC<{ mode: GradationMode }> = ({ mode }) => {
  switch (mode) {
    case 'overview':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <CupRow />
          <div style={{ width: 258, height: 6, borderRadius: 999, background: '#202329', border: '1px solid #4b4a66' }} />
        </div>
      );

    case 'kit_20':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 9 }}>
          <CupRow compact />
          <div style={{ display: 'flex', gap: 3 }}>
            {['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
              <div
                key={n}
                className="font-mono"
                style={{
                  width: 22,
                  height: 24,
                  borderRadius: 4,
                  background: '#202329',
                  border: '1px solid #4b4a66',
                  color: '#f5d061',
                  fontSize: '0.72rem',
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
          <Pill bg="#39374f" border="#4b4a66" mono>0～9 各 2 個（共 20 個數字方塊）</Pill>
        </div>
      );

    case 'match_1v1':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061">① 號</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>VS</span>
          <Pill bg="#202329" border="#38bdf8" color="#bae6fd">② 號</Pill>
          <span style={{ color: '#9ca3af', fontSize: '0.75rem' }}>|</span>
          <Pill bg="rgba(32,35,41,0.6)" border="#39374f" color="#9ca3af">③ 號待戰</Pill>
        </div>
      );

    case 'winner_first':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Pill bg="#202329" border="#22c55e" color="#bbf7d0">上回合勝者</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>━━▶</span>
          <Pill bg="#f5d061" color="#14161b" border="#f5d061">下回合先手</Pill>
        </div>
      );

    case 'coin_2p':
      return <CoinFlipBadge left="2 人對戰" right="決定先手" />;

    case 'draw_keep_first':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Pill bg="#202329" border="#9ca3af" color="#efedf0" mono>平手（5 = 5）</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>↻</span>
          <Pill bg="#202329" border="#f5d061" color="#f5d061">維持同一人先手</Pill>
        </div>
      );

    case 'secret_3m':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>⏱ 3:00 擋板後秘密裝入</Pill>
          <CupRow nums={['?', '?', '?', '?', '?', '?', '?']} compact />
        </div>
      );

    case 'sum_30':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <CupRow nums={['1', '2', '4', '5', '6', '6', '6']} compact />
          <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0" mono>1+2+4+5+6+6+6 ＝ 30 ≤ 30 ✓</Pill>
        </div>
      );

    case 'non_decreasing':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <CupRow nums={['1', '2', '4', '5', '6', '6', '6']} showLeq compact />
          <Pill bg="#202329" border="#f5d061" color="#f5d061">由左至右遞增或相等</Pill>
        </div>
      );

    case 'submit_shield':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7 }}>
          <div style={{ width: 256, padding: '6px 0', borderRadius: 6, background: '#14161b', border: '1.5px solid #f5d061', textAlign: 'center', fontSize: '0.7rem', color: '#f5d061', fontWeight: 900 }}>
            擋板前方（先手提交 1 筒）
          </div>
          <CupRow highlightIdx={2} compact />
        </div>
      );

    case 'color_only':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            className="font-mono"
            style={{
              width: 44,
              height: 58,
              borderRadius: '10px 10px 4px 4px',
              background: '#8e8ea4',
              border: '2.5px solid #f5d061',
              color: '#f5f3fa',
              fontWeight: 900,
              fontSize: '1.2rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ?
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <Pill bg="#202329" border="#f5d061" color="#f5d061">僅知色階（淺灰）</Pill>
            <span style={{ fontSize: '0.72rem', color: '#efedf0', fontWeight: 700 }}>可能是第 3 筒或第 5 筒</span>
          </div>
        </div>
      );

    case 'both_reveal':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <div className="font-mono" style={{ width: 44, height: 56, borderRadius: '10px 10px 4px 4px', background: '#8e8ea4', border: '2px solid #22c55e', color: '#ffffff', fontSize: '1.2rem', fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>6</div>
            <span style={{ fontSize: '0.7rem', color: '#bbf7d0', fontWeight: 900 }}>玩家 A</span>
          </div>
          <span style={{ color: '#f5d061', fontWeight: 900, fontSize: '1.1rem' }}>VS</span>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <div className="font-mono" style={{ width: 44, height: 56, borderRadius: '10px 10px 4px 4px', background: '#3c3c4c', border: '2px solid #9ca3af', color: '#ffffff', fontSize: '1.2rem', fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>4</div>
            <span style={{ fontSize: '0.7rem', color: '#b6b5bd', fontWeight: 800 }}>玩家 B</span>
          </div>
        </div>
      );

    case 'round_score':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0" mono>6 ＞ 4 → 勝者 +1 分</Pill>
          <Pill bg="#202329" border="#9ca3af" color="#efedf0" mono>5 ＝ 5 → 雙方皆 0 分</Pill>
        </div>
      );

    case 'seven_rounds':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 5 }}>
            {[1, 2, 3, 4, 5, 6, 7].map((r) => (
              <div key={r} className="font-mono" style={{ width: 30, height: 30, borderRadius: 6, background: '#202329', border: '1.5px solid #c4b5fd', color: '#efedf0', fontWeight: 900, fontSize: '0.76rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                R{r}
              </div>
            ))}
          </div>
          <Pill bg="#39374f" border="#4b4a66">每回合使用 1 筒 · 共 7 回合</Pill>
        </div>
      );

    case 'early_end':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>A 4分 ： B 1分（剩 2 回合）</Pill>
          <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">無法逆轉 → 立即結束對決 ✓</Pill>
        </div>
      );

    case 'match_win':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">A 獲得 1 勝</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>━━▶</span>
          <Pill bg="#202329" border="#38bdf8" color="#bae6fd">迎戰待戰者 C</Pill>
        </div>
      );

    case 'next_match_first':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Pill bg="#202329" border="#22c55e" color="#bbf7d0">上局勝者</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
          <Pill bg="#f5d061" color="#14161b" border="#f5d061">下局 R1 先手</Pill>
        </div>
      );

    case 'match_tie':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Pill bg="#202329" border="#c4b5fd" color="#efedf0" mono>3 分 ＝ 3 分</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>↻</span>
          <Pill bg="#202329" border="#f5d061" color="#f5d061">持續再戰至分勝負</Pill>
        </div>
      );

    case 'streak_2':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Pill bg="#202329" border="#22c55e" color="#bbf7d0">1 勝 ✓</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
          <Pill bg="#f5d061" color="#14161b" border="#f5d061">🏆 2 連勝 · 遊戲結束</Pill>
        </div>
      );

    case 'rank_wins':
      return (
        <div style={{ display: 'flex', gap: 8 }}>
          <Pill bg="#f5d061" color="#14161b" border="#f5d061">#1 2 連勝</Pill>
          <Pill bg="#202329" border="#cbd5e1" color="#efedf0">#2 勝場多</Pill>
          <Pill bg="#202329" border="#d97706" color="#b6b5bd">#3 勝場少</Pill>
        </div>
      );

    case 'rank_23_playoff':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Pill bg="#202329" border="#cbd5e1" color="#efedf0">B：1 勝</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>⚔ 2、3 名決定戰</span>
          <Pill bg="#202329" border="#cbd5e1" color="#efedf0">C：1 勝</Pill>
        </div>
      );

    case 'colorblind':
      return (
        <ColorblindToggle
          title="方塊紅綠色弱模式"
          before={[
            { label: '紅方塊', color: '#ef4444' },
            { label: '綠方塊', color: '#22c55e' },
          ]}
          after={[
            { label: '橘方塊', color: '#f97316' },
            { label: '青綠方塊', color: '#14b8a6' },
          ]}
        />
      );
  }
};

// ==================== 18. Card Janggi Figures ====================

const JanggiBoardSvg: React.FC<{
  mode: 'setup' | 'capture' | 'win_goal' | 'win_capture';
  size?: number;
}> = ({ mode, size = 144 }) => {
  const cols = 5;
  const rows = 6;
  const cell = 22;
  const ox = 14;
  const oy = 10;
  const cx = (c: number) => ox + c * cell + cell / 2;
  const cy = (r: number) => oy + r * cell + cell / 2;

  return (
    <svg width={size} height={Math.round(size * 1.1)} viewBox="0 0 138 152">
      <rect x="4" y="4" width="130" height="144" rx="8" fill="#202329" stroke="#39374f" strokeWidth="2" />
      {Array.from({ length: rows * cols }).map((_, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const isBlueHome = r === 0 && c === 2;
        const isRedHome = r === 5 && c === 2;
        return (
          <rect
            key={idx}
            x={ox + c * cell}
            y={oy + r * cell}
            width={cell - 2}
            height={cell - 2}
            rx="3"
            fill={
              mode === 'win_goal' && isBlueHome
                ? 'rgba(245,208,97,0.35)'
                : isBlueHome
                ? 'rgba(56,189,248,0.22)'
                : isRedHome
                ? 'rgba(239,68,68,0.22)'
                : '#292844'
            }
            stroke={mode === 'win_goal' && isBlueHome ? '#f5d061' : 'none'}
            strokeWidth="1.5"
          />
        );
      })}

      {mode === 'setup' && (
        <>
          <circle cx={cx(2)} cy={cy(0)} r="7.5" fill="#38bdf8" stroke="#f5d061" strokeWidth="2" />
          <text x={cx(2)} y={cy(0) + 3} textAnchor="middle" fill="#0b0b10" fontSize="8" fontWeight="900">王</text>
          {[1, 2, 3].map((c) => <circle key={`b-${c}`} cx={cx(c)} cy={cy(1)} r="5.5" fill="#38bdf8" />)}
          <circle cx={cx(2)} cy={cy(5)} r="7.5" fill="#ef4444" stroke="#f5d061" strokeWidth="2" />
          <text x={cx(2)} y={cy(5) + 3} textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="900">王</text>
          {[1, 2, 3].map((c) => <circle key={`r-${c}`} cx={cx(c)} cy={cy(4)} r="5.5" fill="#ef4444" />)}
        </>
      )}

      {mode === 'capture' && (
        <>
          <circle cx={cx(2)} cy={cy(0)} r="7" fill="#38bdf8" stroke="#f5d061" strokeWidth="1.5" />
          <circle cx={cx(2)} cy={cy(5)} r="7" fill="#ef4444" stroke="#f5d061" strokeWidth="1.5" />
          <line x1={cx(1)} y1={cy(3)} x2={cx(3)} y2={cy(1)} stroke="#f5d061" strokeWidth="2.5" strokeDasharray="3 2" />
          <circle cx={cx(1)} cy={cy(3)} r="5.5" fill="#ef4444" opacity="0.55" />
          <circle cx={cx(3)} cy={cy(1)} r="7" fill="#ef4444" stroke="#f5d061" strokeWidth="2" />
          <text x={cx(3)} y={cy(1) + 3} textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="900">✕</text>
        </>
      )}

      {mode === 'win_goal' && (
        <>
          <line x1={cx(2)} y1={cy(2)} x2={cx(2)} y2={cy(0)} stroke="#f5d061" strokeWidth="3" />
          <circle cx={cx(2)} cy={cy(2)} r="6" fill="#ef4444" opacity="0.45" />
          <circle cx={cx(2)} cy={cy(0)} r="8" fill="#ef4444" stroke="#f5d061" strokeWidth="2.5" />
          <text x={cx(2)} y={cy(0) + 3} textAnchor="middle" fill="#f5d061" fontSize="8" fontWeight="900">王</text>
        </>
      )}

      {mode === 'win_capture' && (
        <>
          <line x1={cx(1)} y1={cy(2)} x2={cx(2)} y2={cy(0)} stroke="#f5d061" strokeWidth="3" />
          <circle cx={cx(1)} cy={cy(2)} r="5.5" fill="#ef4444" opacity="0.45" />
          <circle cx={cx(2)} cy={cy(0)} r="8" fill="#38bdf8" stroke="#ef4444" strokeWidth="2.5" />
          <text x={cx(2)} y={cy(0) + 3.5} textAnchor="middle" fill="#ef4444" fontSize="11" fontWeight="900">✕</text>
        </>
      )}
    </svg>
  );
};

const JanggiMoveFigure: React.FC<{ animal: string; offsets: Array<[number, number]>; jump?: boolean }> = ({
  animal,
  offsets,
  jump,
}) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 28px)', gap: 3, padding: 7, borderRadius: 8, background: '#202329', border: '1.5px solid #39374f' }}>
      {Array.from({ length: 25 }).map((_, idx) => {
        const r = Math.floor(idx / 5) - 2;
        const c = (idx % 5) - 2;
        const isCenter = r === 0 && c === 0;
        const isTarget = offsets.some(([dr, dc]) => dr === r && dc === c);
        return (
          <div
            key={idx}
            style={{
              width: 28,
              height: 28,
              borderRadius: 4,
              background: isCenter ? '#d6b46a' : isTarget ? '#9ca3af' : '#39374f',
              color: isCenter ? '#0b0b10' : '#efedf0',
              fontSize: '0.76rem',
              fontWeight: 900,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: isCenter ? '1.5px solid #fef08a' : 'none',
            }}
          >
            {isCenter ? animal : isTarget ? '•' : ''}
          </div>
        );
      })}
    </div>
    {jump && <Pill bg="#202329" border="#f5d061" color="#f5d061">可越過棋子</Pill>}
  </div>
);

type JanggiMode =
  | 'overview'
  | 'setup'
  | 'animals_5'
  | 'coin_swap'
  | 'cards_5_vs_4'
  | 'arrange_hidden'
  | 'reveal_first'
  | 'turn_90_flip'
  | 'capture'
  | 'p2_requeue'
  | 'p1_card5'
  | 'p1_requeue'
  | 'both_5'
  | 'two_wins'
  | 'win_goal'
  | 'win_capture'
  | 'timeout_90'
  | 'bo3'
  | 'turn_60'
  | 'resign'
  | 'colorblind';

const CardJanggiFigure: React.FC<{ mode: JanggiMode }> = ({ mode }) => {
  switch (mode) {
    case 'overview':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <JanggiBoardSvg mode="setup" size={126} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Pill bg="#202329" border="#f5d061" color="#f5d061">6×5 棋盤</Pill>
            <Pill bg="#202329" border="#38bdf8" color="#bae6fd">5 張行棋卡排程</Pill>
          </div>
        </div>
      );

    case 'setup':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <JanggiBoardSvg mode="setup" size={126} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <Pill bg="#202329" border="#f5d061" color="#f5d061">大棋 ×1 · 小棋 ×3</Pill>
            <Pill bg="#202329" border="#c4b5fd" color="#c4b5fd">行棋卡 ×5</Pill>
          </div>
        </div>
      );

    case 'animals_5':
      return (
        <div style={{ display: 'flex', gap: 6 }}>
          {[
            { a: '鼠', d: '十字 1' },
            { a: '猴', d: '周圍 8' },
            { a: '象', d: '斜 1–2' },
            { a: '鹿', d: '直 2' },
            { a: '馬', d: '日字跳' },
          ].map((x) => (
            <MiniCard key={x.a} top="行棋卡" main={x.a} bottom={x.d} bg="#202329" border="#d6b46a" fg="#f5d061" w={48} h={68} />
          ))}
        </div>
      );

    case 'coin_swap':
      return <CoinFlipBadge left="先攻" right="後攻" note="下一局先後攻輪流交換" />;

    case 'cards_5_vs_4':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 900, color: '#f5d061', width: 48 }}>先攻 5張</span>
            {['鼠', '猴', '象', '鹿', '馬'].map((a) => <MiniCard key={a} main={a} border="#f5d061" w={32} h={42} />)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 900, color: '#38bdf8', width: 48 }}>後攻 4張</span>
            {['鼠', '猴', '象', '鹿'].map((a) => <MiniCard key={a} main={a} border="#38bdf8" w={32} h={42} />)}
            <MiniCard main="馬" border="#ef4444" w={32} h={42} dim />
          </div>
        </div>
      );

    case 'arrange_hidden':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {['1', '2', '3', '4', '5'].map((n) => (
              <div key={n} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                <span className="font-mono" style={{ fontSize: '0.64rem', color: '#f5d061', fontWeight: 900 }}>#{n}</span>
                <MiniCard main="?" faceDown w={36} h={50} />
              </div>
            ))}
          </div>
          <Pill bg="#202329" border="#c4b5fd" color="#c4b5fd">決定順序後蓋牌排好</Pill>
        </div>
      );

    case 'reveal_first':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 900, color: '#efedf0', width: 34 }}>先攻</span>
            <MiniCard top="#1" main="鼠" border="#f5d061" fg="#f5d061" w={34} h={46} glow />
            {[2, 3, 4, 5].map((n) => <MiniCard key={n} main="?" faceDown w={30} h={42} />)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 900, color: '#efedf0', width: 34 }}>後攻</span>
            <MiniCard top="#1" main="象" border="#38bdf8" fg="#bae6fd" w={34} h={46} glow />
            {[2, 3, 4].map((n) => <MiniCard key={n} main="?" faceDown w={30} h={42} />)}
          </div>
        </div>
      );

    case 'turn_90_flip':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>⏱ 90s 依卡移動 → 翻開下一張</Pill>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <MiniCard main="鼠" dim w={34} h={46} />
            <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
            <MiniCard top="翻開" main="猴" border="#f5d061" fg="#f5d061" w={38} h={52} glow />
            <MiniCard main="?" faceDown w={34} h={46} />
          </div>
        </div>
      );

    case 'capture':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <JanggiBoardSvg mode="capture" size={126} />
          <Pill bg="rgba(239,68,68,0.22)" border="#ef4444" color="#fecaca">移入敵格 → 吃掉移除 ✕</Pill>
        </div>
      );

    case 'p2_requeue':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <Pill bg="#202329" border="#38bdf8" color="#bae6fd">後攻用完第 4 張 → 立刻重排 5 張</Pill>
          <div style={{ display: 'flex', gap: 5 }}>
            <MiniCard top="公開" main="馬" border="#38bdf8" fg="#bae6fd" w={36} h={48} glow />
            {[2, 3, 4, 5].map((n) => <MiniCard key={n} main="?" faceDown w={32} h={44} />)}
          </div>
        </div>
      );

    case 'p1_card5':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <MiniCard top="確認後攻" main="馬" border="#38bdf8" fg="#bae6fd" w={44} h={58} />
          <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
          <MiniCard top="先攻 #5" main="鹿" border="#f5d061" fg="#f5d061" w={44} h={58} glow />
        </div>
      );

    case 'p1_requeue':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061">先攻重排 5 張 · 公開新 #1</Pill>
          <div style={{ display: 'flex', gap: 5 }}>
            <MiniCard top="公開" main="象" border="#f5d061" fg="#f5d061" w={36} h={48} glow />
            {[2, 3, 4, 5].map((n) => <MiniCard key={n} main="?" faceDown w={32} h={44} />)}
          </div>
        </div>
      );

    case 'both_5':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061">先攻：此後皆用 5 張卡</Pill>
          <Pill bg="#202329" border="#38bdf8" color="#bae6fd">後攻：此後皆用 5 張卡</Pill>
        </div>
      );

    case 'two_wins':
      return (
        <div style={{ display: 'flex', gap: 10 }}>
          <div style={{ padding: '10px 12px', borderRadius: 8, background: '#202329', border: '1.5px solid #f5d061', textAlign: 'center' }}>
            <div style={{ fontSize: '0.72rem', color: '#f5d061', fontWeight: 900 }}>勝利條件 ①</div>
            <div style={{ fontSize: '0.78rem', color: '#efedf0', fontWeight: 800, marginTop: 3 }}>大棋入敵方起始格</div>
          </div>
          <div style={{ padding: '10px 12px', borderRadius: 8, background: '#202329', border: '1.5px solid #ef4444', textAlign: 'center' }}>
            <div style={{ fontSize: '0.72rem', color: '#fca5a5', fontWeight: 900 }}>勝利條件 ②</div>
            <div style={{ fontSize: '0.78rem', color: '#efedf0', fontWeight: 800, marginTop: 3 }}>吃掉對手大棋子</div>
          </div>
        </div>
      );

    case 'win_goal':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <JanggiBoardSvg mode="win_goal" size={126} />
          <Pill bg="#f5d061" color="#14161b" border="#f5d061">大棋抵達敵起始格 🏆</Pill>
        </div>
      );

    case 'win_capture':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <JanggiBoardSvg mode="win_capture" size={126} />
          <Pill bg="#f5d061" color="#14161b" border="#f5d061">吃掉對手大棋 🏆</Pill>
        </div>
      );

    case 'timeout_90':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <Pill bg="rgba(239,68,68,0.22)" border="#ef4444" color="#fee2e2" mono>90s 逾時 → 由對手代為移動棋子</Pill>
          <div style={{ width: 220, height: 7, borderRadius: 999, background: '#202329', overflow: 'hidden' }}>
            <div style={{ width: '100%', height: '100%', background: '#ef4444' }} />
          </div>
        </div>
      );

    case 'bo3':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <Pill bg="#22c55e" color="#14161b" border="#22c55e">第 1 局 勝</Pill>
            <Pill bg="#22c55e" color="#14161b" border="#22c55e">第 2 局 勝</Pill>
            <Pill bg="#202329" color="#9ca3af" border="#39374f">第 3 局 —</Pill>
          </div>
          <Pill bg="#202329" border="#f5d061" color="#f5d061">三戰兩勝制</Pill>
        </div>
      );

    case 'turn_60':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>合計 60 步上限</Pill>
          <div style={{ display: 'flex', gap: 8 }}>
            <Pill bg="#202329" border="#38bdf8" color="#bae6fd">① 比剩餘棋子數</Pill>
            <Pill bg="#202329" border="#c4b5fd" color="#c4b5fd">② 比大棋距敵格更近</Pill>
          </div>
        </div>
      );

    case 'resign':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Pill bg="#202329" border="#ef4444" color="#fca5a5">🏳 中途棄權</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
          <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">對手獲得該局 1 勝</Pill>
        </div>
      );

    case 'colorblind':
      return (
        <ColorblindToggle
          title="棋子紅綠色弱模式"
          before={[
            { label: '紅方', color: '#ef4444' },
            { label: '藍方', color: '#38bdf8' },
          ]}
          after={[
            { label: '橘方', color: '#f97316' },
            { label: '藍方', color: '#38bdf8' },
          ]}
        />
      );
  }
};

// ==================== 19. Color Link Figures ====================

const ColorLinkGridSvg: React.FC<{
  variant: 'overview' | 'turn1' | 'turn2' | 'single' | 'impossible' | 'prove' | 'prove_single';
  size?: number;
}> = ({ variant, size = 148 }) => {
  const cell = 19;
  const ox = 16;
  const oy = 16;
  const cx = (c: number) => ox + c * cell + (cell - 2) / 2;
  const cy = (r: number) => oy + r * cell + (cell - 2) / 2;
  const pts = (coords: Array<[number, number]>) => coords.map(([r, c]) => `${cx(c)},${cy(r)}`).join(' ');

  return (
    <svg width={size} height={size} viewBox="0 0 164 164">
      <rect x="6" y="6" width="152" height="152" rx="8" fill="#202329" stroke="#39374f" strokeWidth="2" />
      {Array.from({ length: 49 }).map((_, i) => {
        const r = Math.floor(i / 7);
        const c = i % 7;
        return <rect key={i} x={ox + c * cell} y={oy + r * cell} width={cell - 2} height={cell - 2} rx="2.5" fill="#292844" />;
      })}

      {(variant === 'overview' || variant === 'prove') && (
        <>
          <polyline points={pts([[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 3]])} fill="none" stroke="#ef4444" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={pts([[1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2]])} fill="none" stroke="#38bdf8" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={pts([[1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [5, 4]])} fill="none" stroke="#facc15" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={cx(0)} cy={cy(0)} r="5.5" fill="#ef4444" />
          <circle cx={cx(3)} cy={cy(2)} r="5.5" fill="#ef4444" />
          <circle cx={cx(0)} cy={cy(1)} r="5.5" fill="#38bdf8" />
          <circle cx={cx(2)} cy={cy(4)} r="5.5" fill="#38bdf8" />
          <circle cx={cx(5)} cy={cy(1)} r="5.5" fill="#facc15" />
          <circle cx={cx(4)} cy={cy(5)} r="5.5" fill="#facc15" />
        </>
      )}

      {variant === 'turn1' && (
        <circle cx={cx(3)} cy={cy(3)} r="6.5" fill="#ef4444" stroke="#f5d061" strokeWidth="2" />
      )}

      {variant === 'turn2' && (
        <>
          <circle cx={cx(3)} cy={cy(3)} r="5.5" fill="#ef4444" opacity="0.7" />
          <circle cx={cx(1)} cy={cy(1)} r="6.5" fill="#38bdf8" stroke="#f5d061" strokeWidth="2" />
          <circle cx={cx(5)} cy={cy(4)} r="6.5" fill="#facc15" stroke="#f5d061" strokeWidth="2" />
        </>
      )}

      {variant === 'single' && (
        <>
          <polyline points={pts([[1, 1], [1, 2], [1, 3], [2, 3], [3, 3], [3, 4]])} fill="none" stroke="#22c55e" strokeWidth="3.5" strokeDasharray="4 3" strokeLinecap="round" />
          <circle cx={cx(1)} cy={cy(1)} r="6" fill="#22c55e" />
          <circle cx={cx(4)} cy={cy(3)} r="6" fill="none" stroke="#22c55e" strokeWidth="2" strokeDasharray="2 2" />
        </>
      )}

      {variant === 'impossible' && (
        <>
          <polyline points={pts([[1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [2, 5]])} fill="none" stroke="#ef4444" strokeWidth="4" />
          <polyline points={pts([[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3]])} fill="none" stroke="#38bdf8" strokeWidth="4" />
          <circle cx={cx(3)} cy={cy(1)} r="8" fill="#ef4444" />
          <text x={cx(3)} y={cy(1) + 3.5} textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="900">✕</text>
        </>
      )}

      {variant === 'prove_single' && (
        <>
          <polyline points={pts([[1, 1], [2, 1], [3, 1], [3, 2], [3, 3], [3, 4]])} fill="none" stroke="#facc15" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={cx(1)} cy={cy(1)} r="6" fill="#facc15" />
          <circle cx={cx(4)} cy={cy(3)} r="6.5" fill="#facc15" stroke="#ffffff" strokeWidth="2" />
        </>
      )}
    </svg>
  );
};

type ColorLinkMode =
  | 'overview'
  | 'kit_14'
  | 'coin_loser'
  | 'turn1_one'
  | 'turn2_two'
  | 'timeout_lose'
  | 'no_cross'
  | 'single_future'
  | 'min_len_6'
  | 'declare_impossible'
  | 'prove_5m'
  | 'prove_single'
  | 'prove_ok'
  | 'prove_fail'
  | 'bo5';

const ColorLinkFigure: React.FC<{ mode: ColorLinkMode }> = ({ mode }) => {
  switch (mode) {
    case 'overview':
      return <ColorLinkGridSvg variant="overview" />;

    case 'kit_14': {
      const palette = [
        '#ef4444', '#f97316', '#facc15', '#a3e635', '#22c55e', '#14b8a6', '#06b6d4',
        '#38bdf8', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#f43f5e', '#f5f3fa',
      ];
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 24px)', gap: 6, padding: 10, borderRadius: 8, background: '#202329', border: '1.5px solid #39374f' }}>
            {palette.map((c, i) => (
              <div key={i} style={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: c }} />
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: c }} />
              </div>
            ))}
          </div>
          <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>14 色 × 2 顆 ＝ 28 顆棋子 · 7×7 棋盤</Pill>
        </div>
      );
    }

    case 'coin_loser':
      return <CoinFlipBadge left="第 1 局擲硬幣" right="敗者定下局先後" />;

    case 'turn1_one':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <ColorLinkGridSvg variant="turn1" size={132} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Pill bg="#202329" border="#f5d061" color="#f5d061">先攻首手：放 1 顆</Pill>
            <Pill bg="#39374f" border="#22c55e" color="#bbf7d0">支援紅綠色弱模式</Pill>
          </div>
        </div>
      );

    case 'turn2_two':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <ColorLinkGridSvg variant="turn2" size={132} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>⏱ 3:00 放 2 顆異色棋</Pill>
            <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">🔵 + 🟡 異色 ✓</Pill>
          </div>
        </div>
      );

    case 'timeout_lose':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <Pill bg="rgba(239,68,68,0.22)" border="#ef4444" color="#fee2e2" mono>3:00 逾時未放 → 該局立即落敗 ✕</Pill>
          <div style={{ width: 220, height: 8, borderRadius: 999, background: '#202329', overflow: 'hidden' }}>
            <div style={{ width: '100%', height: '100%', background: '#ef4444' }} />
          </div>
        </div>
      );

    case 'no_cross':
      return (
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
            <ColorLinkGridSvg variant="overview" size={114} />
            <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">✓ 互不重疊</Pill>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
            <ColorLinkGridSvg variant="impossible" size={114} />
            <Pill bg="rgba(239,68,68,0.2)" border="#ef4444" color="#fecaca">✕ 路徑交叉</Pill>
          </div>
        </div>
      );

    case 'single_future':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <ColorLinkGridSvg variant="single" size={132} />
          <Pill bg="#202329" border="#22c55e" color="#bbf7d0">單顆棋須預留配對路徑</Pill>
        </div>
      );

    case 'min_len_6':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="font-mono"
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 5,
                  background: n === 1 || n === 6 ? '#f5d061' : '#202329',
                  border: '2px solid #f5d061',
                  color: n === 1 || n === 6 ? '#14161b' : '#f5d061',
                  fontWeight: 900,
                  fontSize: '0.78rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {n}
              </div>
            ))}
            <span style={{ color: '#bbf7d0', fontWeight: 900, fontSize: '0.78rem' }}>≥ 6 格 ✓</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, opacity: 0.72 }}>
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="font-mono"
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 5,
                  background: '#202329',
                  border: '2px solid #ef4444',
                  color: '#fca5a5',
                  fontWeight: 900,
                  fontSize: '0.78rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {n}
              </div>
            ))}
            <span style={{ color: '#fca5a5', fontWeight: 900, fontSize: '0.78rem' }}>僅 4 格 ✕</span>
          </div>
        </div>
      );

    case 'declare_impossible':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <ColorLinkGridSvg variant="impossible" size={126} />
          <div style={{ padding: '10px 16px', borderRadius: 999, background: '#ef4444', color: '#ffffff', fontWeight: 900, boxShadow: '0 6px 16px rgba(239,68,68,0.4)' }}>
            宣告不可能！
          </div>
        </div>
      );

    case 'prove_5m':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <ColorLinkGridSvg variant="prove" size={132} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Pill bg="#202329" border="#f5d061" color="#f5d061" mono>⏱ 限時 5:00</Pill>
            <Pill bg="#39374f" border="#c4b5fd" color="#efedf0">畫出全部無重疊路徑</Pill>
          </div>
        </div>
      );

    case 'prove_single':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <ColorLinkGridSvg variant="prove_single" size={132} />
          <Pill bg="#202329" border="#facc15" color="#fef08a">單顆棋需自行補放配對</Pill>
        </div>
      );

    case 'prove_ok':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Pill bg="rgba(34,197,94,0.2)" border="#22c55e" color="#bbf7d0">✓ 全部連線證明成功</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
          <Pill bg="#f5d061" color="#14161b" border="#f5d061">證明者 +1 分</Pill>
        </div>
      );

    case 'prove_fail':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Pill bg="rgba(239,68,68,0.22)" border="#ef4444" color="#fecaca">✕ 無法證明路徑</Pill>
          <span style={{ color: '#f5d061', fontWeight: 900 }}>→</span>
          <Pill bg="#f5d061" color="#14161b" border="#f5d061">宣告者 +1 分</Pill>
        </div>
      );

    case 'bo5':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 7 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="font-mono"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  background: n <= 3 ? '#f5d061' : '#202329',
                  border: `2px solid ${n <= 3 ? '#f5d061' : '#39374f'}`,
                  color: n <= 3 ? '#14161b' : '#9ca3af',
                  fontWeight: 900,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {n <= 3 ? '★' : n}
              </div>
            ))}
          </div>
          <Pill bg="#202329" border="#f5d061" color="#f5d061">五戰三勝 · 先得 3 分獲勝</Pill>
        </div>
      );
  }
};

// ==================== 12 Verbatim Rulebooks from devilsplan.jaehan.blog ====================

export const EXTRA_SITE_RULEBOOKS: Record<
  | 'secret_code'
  | 'fence_loop'
  | 'piggy_bank'
  | 'equation_hilo'
  | 'hidden_word'
  | 'world_flags'
  | 'equation_tower'
  | 'point_gomoku'
  | 'hit_stay'
  | 'gradation'
  | 'card_janggi'
  | 'color_link',
  RulePageSpec[]
> = {
  // 8. 秘密代碼 (13 verbatim pages)
  secret_code: [
    { figure: <SecretCodeFigure mode="checklist" />, text: '在秘密代碼中，要找出一組符合公開圖片中所有條件的代碼。' },
    { figure: <SecretCodeFigure mode="deck26" />, text: '共提供 A 到 Z 的 26 張卡牌。' },
    { figure: <SecretCodeFigure mode="az_map" />, text: '字母與數字的對應是固定的。' },
    { figure: <SecretCodeFigure mode="az_examples" />, text: 'A 是 1，B 是 2，Z 是 26。' },
    { figure: <SecretCodeFigure mode="attrs" />, text: '每張卡牌都有字母、數字、顏色（共 5 種）、圖形（共 5 種）四種屬性。顏色與圖形每一題都會改變。' },
    { figure: <SecretCodeFigure mode="code_order" />, text: '答案代碼由 4 個字母組成，且必須依字母順序排列。' },
    { figure: <SecretCodeFigure mode="buzzer" />, text: '找到代碼後按下搶答鈕，在 10 秒內說出代碼。' },
    { figure: <SecretCodeFigure mode="buzzer_lock" />, text: '有人作答時，其他人無法按搶答鈕。' },
    { figure: <SecretCodeFigure mode="wrong_lock" />, text: '若答錯，就不能在同一題再次作答。' },
    { figure: <SecretCodeFigure mode="pass_rank" />, text: '說出正確代碼即當場過關，依先後順序決定名次。' },
    { figure: <SecretCodeFigure mode="rounds" />, text: '遊戲共進行 3 回合，比拼名次。' },
    { figure: <SecretCodeFigure mode="total_score" />, text: '每回合依答對的先後順序得分，以總分決定最終名次。' },
    { figure: <SecretCodeFigure mode="colorblind" />, text: '在設定中開啟紅綠色弱模式後，卡牌會改為較容易分辨的顏色。' },
  ],

  // 9. 圍籬笆 (11 verbatim pages)
  fence_loop: [
    { figure: <FenceFigure mode="intro" />, text: '圍籬笆是參考盤面上的數字，把點與點連起來，用一條線完成籬笆的遊戲。' },
    { figure: <FenceFigure mode="origin" />, text: '圍籬笆是 1989 年由三位日本謎題設計師發明的邏輯謎題。' },
    { figure: <FenceFigure mode="clue_anatomy" />, text: '盤面上四個點之間標有 0 到 3 的數字。這個數字表示圍繞它的點之間連了幾條線。' },
    { figure: <FenceFigure mode="blank_area" />, text: '沒有數字的地方，是線條數未公開的區域。' },
    { figure: <FenceFigure mode="single_loop" />, text: '這樣連起來的所有線條必須彼此相連，圍成唯一一道不中斷的籬笆。' },
    { figure: <FenceFigure mode="invalid_split" />, text: '籬笆不能分成好幾道，也不必用到盤面上所有的點。' },
    { figure: <FenceFigure mode="all_clues" />, text: '此外，籬笆必須完全符合所有數字的條件。' },
    { figure: <FenceFigure mode="buzzer" />, text: '完成籬笆後按下搶答鈕。' },
    { figure: <FenceFigure mode="lockout" />, text: '答錯後，20 秒內無法按搶答鈕。' },
    { figure: <FenceFigure mode="rank" />, text: '依答對的先後順序決定名次。' },
    { figure: <FenceFigure mode="sudden_death" />, text: '在驟死賽中，第 1 名確定後，其餘玩家必須在很短的時限內答對。' },
  ],

  // 10. 小豬撲滿 (20 verbatim pages)
  piggy_bank: [
    { figure: <PiggyFigure mode="overview" />, text: '小豬撲滿是一款記住撲滿裡的硬幣數量，並透過質疑對手來獲得積分的遊戲。' },
    { figure: <PiggyFigure mode="init_bottom" />, text: '所有玩家都會在下格拿到一個撲滿，裡面有黑幣與白幣各 1 枚。' },
    { figure: <PiggyFigure mode="first_top" />, text: '先手的上格會再放一個撲滿。' },
    { figure: <PiggyFigure mode="drop_coins" />, text: '持有兩個撲滿的玩家將黑白硬幣投入下格的撲滿。至少要投入 1 枚，黑白合計最多 5 枚。' },
    { figure: <PiggyFigure mode="pass_reveal" />, text: '投入硬幣的顏色與數量向所有人公開後，將下格的撲滿交給任一玩家。' },
    { figure: <PiggyFigure mode="shift_down" />, text: '交出撲滿的玩家，上格的撲滿會移到下格。' },
    { figure: <PiggyFigure mode="declare_count" />, text: '拿到撲滿的玩家必須在 20 秒內說出該撲滿裡其中一種顏色的硬幣數量。' },
    { figure: <PiggyFigure mode="alternate_color" />, text: '要說的顏色由黑與白輪流指定。' },
    { figure: <PiggyFigure mode="doubt_bell" />, text: '若認為說出的內容有誤，其他玩家可在 10 秒內按鈴宣告質疑。' },
    { figure: <PiggyFigure mode="first_bell" />, text: '只有最先按鈴的玩家可以質疑。' },
    { figure: <PiggyFigure mode="doubt_success" />, text: '公開的硬幣數量與說出的數量不同時，質疑成功。質疑的玩家獲得 1 分，被質疑的玩家扣 1 分。' },
    { figure: <PiggyFigure mode="doubt_fail" />, text: '公開的硬幣數量與說出的數量相同時，質疑失敗。質疑的玩家扣 1 分，被質疑的玩家分數不變。' },
    { figure: <PiggyFigure mode="new_piggy" />, text: '公開過的撲滿會從遊戲中移除，原本拿到該撲滿的玩家會領到新編號的撲滿並繼續遊戲。' },
    { figure: <PiggyFigure mode="no_doubt" />, text: '若無人質疑，拿到撲滿的玩家重複相同流程。' },
    { figure: <PiggyFigure mode="reset_btn" />, text: '玩家可在遊戲中按下重置鈕，申請重置撲滿。' },
    { figure: <PiggyFigure mode="reset_confirm" />, text: '只剩一人未申請時，重置隨即確定，所有撲滿重新發放。' },
    { figure: <PiggyFigure mode="challenge_bell" />, text: '未申請重置的那一人可按鈴宣告挑戰。' },
    { figure: <PiggyFigure mode="challenge_score" />, text: '使用中所有撲滿的黑白硬幣數量全部猜對可獲得 3 分，失敗則扣 2 分。' },
    { figure: <PiggyFigure mode="target_score" />, text: '有玩家達到目標積分時，依當時的積分決定名次。' },
    { figure: <PiggyFigure mode="survival" />, text: '生存條件下，質疑落敗的玩家淘汰，最後剩下的一人優勝。' },
  ],

  // 11. 算式高低 (42 verbatim pages, bars 1-4 on betting pages)
  equation_hilo: [
    { figure: <HiLoFigure mode="intro" />, text: '算式高低是利用數字牌與符號牌組出接近 20 或 1 的算式，再依算式結果選擇押高或押低的遊戲。' },
    { figure: <HiLoFigure mode="common_ops" />, text: '所有玩家都會拿到相同的共通算式牌：加號牌、減號牌、除號牌各一張。' },
    { figure: <HiLoFigure mode="number_deck" />, text: '數字牌由 0 到 10 的牌組成，金、銀、銅、黑四種顏色各一組，共使用 44 張。' },
    { figure: <HiLoFigure mode="color_rank" />, text: '數字牌中金牌的價值最高，銀、銅、黑依序遞減。' },
    { figure: <HiLoFigure mode="special_ops" />, text: '這些數字牌之外，還會加入根號牌與乘號牌各 4 張。' },
    { figure: <HiLoFigure mode="ante" />, text: '遊戲開始後，所有玩家都必須各下一個籌碼作為基本下注。' },
    { figure: <HiLoFigure mode="deal_hidden" />, text: '基本下注結束後，荷官將全部 52 張牌洗勻，依序以蓋牌方式發給玩家第一張牌。' },
    { figure: <HiLoFigure mode="hidden_card" />, text: '第一張牌是不向其他玩家公開的暗牌。' },
    { figure: <HiLoFigure mode="hidden_redraw" />, text: '如果暗牌拿到根號牌或乘號牌，必須立即退回，並重新拿牌直到拿到數字牌為止。' },
    { figure: <HiLoFigure mode="deal_open2" />, text: '所有人都拿到暗牌後，荷官再發給每位玩家 2 張牌。這些牌是向其他玩家公開的明牌。' },
    { figure: <HiLoFigure mode="open_sqrt" />, text: '明牌拿到根號牌時，會額外再拿一張數字牌。' },
    { figure: <HiLoFigure mode="open_mul" />, text: '明牌拿到乘號牌時，必須立即從加號牌、減號牌、乘號牌中丟棄一張，並額外再拿一張數字牌。' },
    { figure: <HiLoFigure mode="no_drop_div" />, text: '但除號牌不能丟棄。' },
    { figure: <HiLoFigure mode="extra_redraw" />, text: '明牌拿到根號牌或乘號牌之後，若又抽到符號牌，該符號牌會被丟棄，並重新拿牌直到拿到數字牌為止。' },
    { figure: <HiLoFigure mode="bet_round1" />, text: '所有玩家各拿到 2 張明牌後，第一次下注開始。輪到自己下注時，玩家可以採取三種行動。' },
    { bar: { num: '1', title: '跟注' }, figure: <HiLoFigure mode="act_call" />, text: '第一，下注與前一位玩家相同數量的籌碼。' },
    { bar: { num: '2', title: '加注' }, figure: <HiLoFigure mode="act_raise" />, text: '第二，下注比前一位玩家更多的籌碼。下注會持續進行，直到所有玩家下注的籌碼數相同為止。' },
    { bar: { num: '3', title: '棄牌' }, figure: <HiLoFigure mode="act_fold" />, text: '第三，放棄下注。放棄下注的玩家將退出該輪。' },
    { bar: { num: '4', title: '過牌' }, figure: <HiLoFigure mode="act_check_first" />, text: '此時先手可以不下注，直接過牌。' },
    { bar: { num: '4', title: '過牌' }, figure: <HiLoFigure mode="act_check_blocked" />, text: '下一位玩家也可以過牌，但只要有人開始下注，之後就不能再過牌。' },
    { figure: <HiLoFigure mode="bet_cap" />, text: '可下注的籌碼上限，不得超過持有籌碼最少的玩家所擁有的籌碼數。' },
    { figure: <HiLoFigure mode="deal_open3" />, text: '第一次下注結束後，每位玩家會再拿到一張新的明牌。' },
    { figure: <HiLoFigure mode="build_eq" />, text: '拿到最後一張明牌後，玩家必須能用手上所有的數字牌與符號牌，組出接近 20 或 1 的算式。' },
    { figure: <HiLoFigure mode="sqrt_single" />, text: '此時根號牌只能套在一個數字上。' },
    { figure: <HiLoFigure mode="div_zero" />, text: '除以 0 的算式，其值為無限大。無論對 20 還是 1，都是最遠的值。' },
    { figure: <HiLoFigure mode="final_bet" />, text: '從先手開始進行最終下注。' },
    { figure: <HiLoFigure mode="final_bet_same" />, text: '下注方式與第一次下注相同。' },
    { figure: <HiLoFigure mode="timer_90" />, text: '最終下注結束後，有 90 秒的時間組出算式。' },
    { figure: <HiLoFigure mode="pick_marker" />, text: '決定要押高還是押低，並選擇下注標記。此時選擇的結果會與暗牌一同公開。' },
    { figure: <HiLoFigure mode="marker_high" />, text: '押高：算式值接近 20 的人獲勝。想押高，就選擇標示 20 的標記。' },
    { figure: <HiLoFigure mode="marker_low" />, text: '押低：算式值接近 1 的人獲勝。想押低，就選擇標示 1 的標記。' },
    { figure: <HiLoFigure mode="marker_swing" />, text: '雙押：如果想同時押高與押低，可以選擇雙押。' },
    { figure: <HiLoFigure mode="swing_two_eq" />, text: '選擇雙押時，必須重新排列自己的牌，提出兩個算式。' },
    { figure: <HiLoFigure mode="showdown" />, text: '所有玩家選擇完畢後，公開完成的算式與所押的標記，由做出相同選擇的人彼此一決勝負。' },
    { figure: <HiLoFigure mode="pot_split" />, text: '結果，押高的玩家中算式值最接近 20 的一人，與押低的玩家中算式值最接近 1 的一人，平分所有已下注的籌碼。' },
    { figure: <HiLoFigure mode="odd_chip" />, text: '若下注的籌碼為奇數，多出的籌碼作廢。' },
    { figure: <HiLoFigure mode="tie_num" />, text: '如果出現同分，押高以持有的最大數字牌、押低以持有的最小數字牌決定勝負。' },
    { figure: <HiLoFigure mode="tie_high_color" />, text: '如果押高時最大的數字牌相同，則在金、銀、銅、黑中，牌的顏色價值較高的人獲勝。' },
    { figure: <HiLoFigure mode="tie_low_color" />, text: '反之，押低時最小的數字牌相同，則牌的顏色價值較低的人獲勝。' },
    { figure: <HiLoFigure mode="swing_win" />, text: '雙押的玩家，兩個算式的結果必須分別在高與低兩邊都獲勝。' },
    { figure: <HiLoFigure mode="swing_fail" />, text: '只要其中一邊沒有獲勝，雙押即告失敗。' },
    { figure: <HiLoFigure mode="elim_top3" />, text: '遊戲會進行到剩下 3 名玩家為止。用完所有籌碼的玩家立即最終淘汰，並記錄名次。' },
  ],

  // 12. 隱藏詞 (16 verbatim pages)
  hidden_word: [
    { figure: <HiddenWordFigure mode="overview" />, text: '「隱藏詞」是一款運用相似度的概念，藏住自己的隱藏詞並找出對手隱藏詞的遊戲。' },
    { figure: <HiddenWordFigure mode="envelope" />, text: '遊戲開始前，玩家從裝有 5 個名詞（非專有名詞）的信封中選擇一個。' },
    { figure: <HiddenWordFigure mode="pick_rounds" />, text: '玩家確認信封裡的詞語後，為每一輪選出自己要用的 1 個隱藏詞。' },
    { figure: <HiddenWordFigure mode="order_draw" />, text: '每一輪所有玩家各擔任一次出題者，出題順序以抽籤決定。' },
    { figure: <HiddenWordFigure mode="submit_hint" />, text: '出題者提出與自己隱藏詞相關的詞語作為提示。' },
    { figure: <HiddenWordFigure mode="sim_score" />, text: '出題者提出詞語後，會公開該詞語與隱藏詞的相似度數值。' },
    { figure: <HiddenWordFigure mode="sim_factors" />, text: '相似度是綜合語意距離、語境共生、關係結構三項要素的數值。' },
    { figure: <HiddenWordFigure mode="limit_10" />, text: '出題者須在 2 分鐘的時限內提出最多 10 個提示詞。' },
    { figure: <HiddenWordFigure mode="threshold_95" />, text: '出題者提出的詞語相似度數值達 95% 以上時，提示立即結束。' },
    { figure: <HiddenWordFigure mode="auto_reveal" />, text: '若 10 次內未能提出相似度 95% 以上的詞語，將自動公開與隱藏詞相似度最高的詞語，提示隨即結束。' },
    { figure: <HiddenWordFigure mode="guess_phase" />, text: '之後其他玩家有機會猜出題者的隱藏詞。' },
    { figure: <HiddenWordFigure mode="guess_score" />, text: '玩家在 30 秒內寫下認為是正確答案的詞語並同時公開，答對的玩家獲得積分 1 分。' },
    { figure: <HiddenWordFigure mode="no_correct" />, text: '若無人答對隱藏詞，出題者獲得積分並給出下一階段的提示。' },
    { figure: <HiddenWordFigure mode="stage_ladder" />, text: '提示最多進行到第 3 階段，第 1 階段獲得 1 分，第 2 階段 2 分，第 3 階段 3 分。' },
    { figure: <HiddenWordFigure mode="round2_x2" />, text: '第 2 輪的所有分數增為 2 倍。最後一輪結束後，依最終積分高低決定名次。' },
    { figure: <HiddenWordFigure mode="colorblind" />, text: '在設定中開啟紅綠色弱模式後，信封會改為較容易分辨的顏色。' },
  ],

  // 13. 萬國旗 (7 verbatim pages)
  world_flags: [
    { figure: <WorldFlagsFigure mode="overview" />, text: '萬國旗是要記住依序公開的國旗，再從許多國旗中把它們找出來的遊戲。' },
    { figure: <WorldFlagsFigure mode="flash_seq" />, text: '10 面不同的國旗會依序公開，每面 1 秒。以相同順序重複 3 次，共公開 30 秒。' },
    { figure: <WorldFlagsFigure mode="grid_25" />, text: '稍後會在同一畫面公開 25 面國旗。其中有 5 面出自一開始公開的 10 面國旗。' },
    { figure: <WorldFlagsFigure mode="pick_5" />, text: '在 60 秒的時限內，找出一開始公開的 5 面國旗並畫圈標示。' },
    { figure: <WorldFlagsFigure mode="score_each" />, text: '每答對一面得 1 分。' },
    { figure: <WorldFlagsFigure mode="rounds_3" />, text: '遊戲共進行 3 回合，依分數決定排名。' },
    { figure: <WorldFlagsFigure mode="tiebreak" />, text: '分數相同則名次並列。在流放地對戰中，同分者會再戰直到分出名次為止。' },
  ],

  // 14. 算式之塔 (27 verbatim pages from rules_batch2.md)
  equation_tower: [
    { figure: <TowerFigure mode="overview" />, text: '算式之塔是移動數字方塊、堆疊成塔，完成目標數字的遊戲。' },
    { figure: <TowerFigure mode="blocks_16" />, text: '方塊分為沒有符號的數字方塊，以及加法、減法、乘法方塊，每種 4 個，共 16 個。' },
    { figure: <TowerFigure mode="pedestals_4" />, text: '方塊分別堆在 4 個底座上。' },
    { figure: <TowerFigure mode="reveal_target" />, text: '每回合開始時，螢幕會公開目標數字與目標層數。' },
    { figure: <TowerFigure mode="target_num" />, text: '目標數字是該回合要完成的算式最終結果。' },
    { figure: <TowerFigure mode="target_height" />, text: '目標層數是為了做出目標數字所要堆疊的算式塔層數。' },
    { figure: <TowerFigure mode="example_25" />, text: '若目標數字為 25、目標層數為 4 層，就要堆疊 4 個數字方塊，做出算式值為 25 的算式之塔。' },
    { figure: <TowerFigure mode="declare_3m" />, text: '題目公開後，玩家可以在 3 分鐘內按下搶答，宣告完成目標數字所需的最少移動步數。' },
    { figure: <TowerFigure mode="move_lift" />, text: '移動是指從某一處堆疊的方塊中，由上往下任選數個一起拿起，再放到想放的位置；整個過程算作一次移動。' },
    { figure: <TowerFigure mode="move_flip" />, text: '此時可以把手中的方塊組上下翻轉後放下，翻轉後放回原位也算一次移動。' },
    { figure: <TowerFigure mode="extra_1m" />, text: '若有玩家在 3 分鐘內宣告最少移動步數，原本 3 分鐘的限制時間就會結束，其他玩家獲得 1 分鐘的追加時間。' },
    { figure: <TowerFigure mode="lower_bid" />, text: '追加時間內，能以比已宣告步數更少的移動完成目標數字的玩家，可以再次宣告最少移動步數。' },
    { figure: <TowerFigure mode="pass_bid" />, text: '追加時間內若無法宣告更少的步數，可以按下「放棄宣告」。所有還能宣告的玩家都按下後，追加時間立即結束。' },
    { figure: <TowerFigure mode="once_per_round" />, text: '但最少移動步數每人只能宣告一次。' },
    { figure: <TowerFigure mode="timeout_10s" />, text: '按下搶答後 10 秒內未宣告，該回合就不能再宣告。' },
    { figure: <TowerFigure mode="min_bidder_act" />, text: '追加時間結束後，只有宣告最少移動步數的玩家進行方塊移動。' },
    { figure: <TowerFigure mode="exact_moves" />, text: '該玩家必須在限制時間 1 分鐘內，剛好移動宣告的步數，堆出能完成目標數字、符合目標層數的算式之塔。' },
    { figure: <TowerFigure mode="top_unsigned" />, text: '此時算式之塔最上層必須是沒有符號的數字方塊，算式由最上層往下組成。' },
    { figure: <TowerFigure mode="precedence" />, text: '乘法要比加法和減法先算。' },
    { figure: <TowerFigure mode="score_init" />, text: '若依目標層數成功做出目標數字，在最初 3 分鐘內宣告的玩家獲得 1 分，失敗則扣 1 分。' },
    { figure: <TowerFigure mode="score_extra" />, text: '若在追加時間內以更少步數宣告的玩家成功，獲得 2 分，失敗則扣 2 分。' },
    { figure: <TowerFigure mode="carryover" />, text: '下一回合開始時，會公開新的目標數字與目標層數，算式之塔沿用上一回合的塔。' },
    { figure: <TowerFigure mode="no_bid_void" />, text: '若題目公開後 3 分鐘內無人宣告移動步數，該題作廢並進入下一回合。' },
    { figure: <TowerFigure mode="win_5pt" />, text: '有玩家達到 5 分時遊戲結束。' },
    { figure: <TowerFigure mode="max_10r" />, text: '即使無人達到，打完 10 回合後遊戲也會結束。' },
    { figure: <TowerFigure mode="final_rank" />, text: '依最終積分決定名次。' },
    { figure: <TowerFigure mode="tiebreak" />, text: '積分相同的玩家之間進行決勝戰。' },
  ],

  // 15. 點數五子棋 (18 verbatim pages from rules_batch2.md)
  point_gomoku: [
    { figure: <GomokuFigure mode="overview" />, text: '點數五子棋是用點數下注搶下落子的點，率先連成五子的遊戲。' },
    { figure: <GomokuFigure mode="turn_cycle" />, text: '每回合兩人反覆進行選擇、下注、落子。' },
    { figure: <GomokuFigure mode="coin_chooser" />, text: '擲硬幣選出的玩家擔任第 1 回合的選擇玩家，從第 2 回合起兩人輪流擔任選擇玩家。' },
    { figure: <GomokuFigure mode="pick_3" />, text: '選擇玩家要在限時 90 秒內選出連續的 3 個點並顯示在螢幕上。' },
    { figure: <GomokuFigure mode="gain_10" />, text: '每回合兩人各獲得 10 點。' },
    { figure: <GomokuFigure mode="alloc_90" />, text: '兩人要在 90 秒內把獲得的點數分配到選定的三個點上。' },
    { figure: <GomokuFigure mode="min_1_int" />, text: '每個點至少要下注 1 點，點數只能以整數為單位使用。' },
    { figure: <GomokuFigure mode="carry_formula" />, text: '下注後剩下的點數只有一半會結轉到下一回合，小數點以下捨去。' },
    { figure: <GomokuFigure mode="carry_example" />, text: '例如，某回合分別下注 3 點、1 點、1 點，剩下的 5 點的一半是 2.5，捨去小數點後，2 點會結轉到下一回合。' },
    { figure: <GomokuFigure mode="next_round_12" />, text: '第 2 回合會再獲得 10 點，總共可以使用 12 點。' },
    { figure: <GomokuFigure mode="place_higher" />, text: '每個點都會自動落下下注點數較高者的棋子。' },
    { figure: <GomokuFigure mode="hidden_bids" />, text: '此時，下注的點數與剩下的點數都不會公開。' },
    { figure: <GomokuFigure mode="tie_non_chooser" />, text: '但若兩人在同一點下注相同點數，則落下該回合非選擇玩家的棋子。' },
    { figure: <GomokuFigure mode="five_win" />, text: '三個點都落子後，若有人連成五子，最先連成五子的人獲勝。' },
    { figure: <GomokuFigure mode="multi_five" />, text: '若同時連成多條五子，五子數量較多的人獲勝。' },
    { figure: <GomokuFigure mode="exact_5_vs_6" />, text: '棋子剛好連成 5 顆才算五子，連得更長就不算五子。' },
    { figure: <GomokuFigure mode="no_forbidden" />, text: '沒有三三之類的禁手。' },
    { figure: <GomokuFigure mode="draw" />, text: '若五子數量相同或已無處可下，會在空棋盤上再戰直到分出勝負。' },
  ],

  // 16. HIT, STAY (28 verbatim pages, bars 01..06 on pages 11-21)
  hit_stay: [
    { figure: <HitStayFigure mode="overview" />, text: 'HIT, STAY 是一款調整自己數字牌的點數總和、贏取下注籌碼並存活下來的遊戲。' },
    { figure: <HitStayFigure mode="deck_dist" />, text: 'HIT, STAY 使用數字 7 的牌 1 張、6 的牌 2 張、5 的牌 3 張、4 的牌 4 張、3 的牌 5 張、2 的牌 6 張、1 的牌 7 張，以及 -1 的牌 7 張。' },
    { figure: <HitStayFigure mode="start_30" />, text: '每位玩家一開始會拿到 30 個籌碼。' },
    { figure: <HitStayFigure mode="ante_scale" />, text: '遊戲開始後，每人各下 1 個籌碼作為基本下注，每打完 10 輪，基本下注的籌碼數就增加 1 個。' },
    { figure: <HitStayFigure mode="draw_ball" />, text: '遊戲開始前抽號碼球決定先手。' },
    { figure: <HitStayFigure mode="clockwise" />, text: '遊戲依順時針進行，從下一輪起，由上一位先手左邊的玩家成為新的先手。' },
    { figure: <HitStayFigure mode="d8_roll" />, text: '基本下注後，荷官擲出寫有 5 到 12 的八面骰。' },
    { figure: <HitStayFigure mode="limit_meter" />, text: '擲出的數字就是該輪的極限數字，玩家必須調整自己數字牌的點數總和，不讓它超過極限數字。' },
    { figure: <HitStayFigure mode="deal_3_down" />, text: '極限數字決定後，荷官將數字牌洗勻，以蓋牌方式發給每位玩家 3 張。' },
    { figure: <HitStayFigure mode="flip_1_open" />, text: '玩家從拿到的牌中選一張，向所有玩家公開。' },
    { bar: { num: '01', title: '過牌' }, figure: <HitStayFigure mode="act_check" />, text: '公開牌結束後，從先手開始進行第一次下注。如果還沒有人下注，可以不下注直接過牌。' },
    { bar: { num: '02', title: '跟注' }, figure: <HitStayFigure mode="act_call" />, text: '下注與前一位玩家相同數量的籌碼。' },
    { bar: { num: '03', title: '加注' }, figure: <HitStayFigure mode="act_raise" />, text: '下注比前一位玩家更多的籌碼。' },
    { bar: { num: '03', title: '加注' }, figure: <HitStayFigure mode="act_cap" />, text: '可下注的籌碼上限，不得超過持有籌碼最少的玩家所擁有的籌碼數。' },
    { bar: { num: '04', title: '棄牌' }, figure: <HitStayFigure mode="act_fold" />, text: '放棄下注。' },
    { bar: { num: '04', title: '棄牌' }, figure: <HitStayFigure mode="act_fold_pot" />, text: '放棄的玩家將退出該輪，已下的籌碼不會退還。' },
    { bar: { num: '04', title: '棄牌' }, figure: <HitStayFigure mode="act_bet_end" />, text: '所有玩家下注的籌碼數相同時，下注結束。' },
    { bar: { num: '05', title: 'HIT' }, figure: <HitStayFigure mode="act_hit_turn" />, text: '參與第一次下注的玩家，可以從先手開始輪流各拿一張追加牌。' },
    { bar: { num: '05', title: 'HIT' }, figure: <HitStayFigure mode="act_hit_draw" />, text: '想拿追加牌就選擇 HIT，追加牌會向所有玩家公開。' },
    { bar: { num: '06', title: 'STAY' }, figure: <HitStayFigure mode="act_stay" />, text: '不想再拿追加牌時就選擇 STAY。' },
    { bar: { num: '06', title: 'STAY' }, figure: <HitStayFigure mode="act_stay_end" />, text: '重複選擇 HIT 或 STAY，直到追加牌全部用完，或所有玩家都選擇 STAY 為止。' },
    { figure: <HitStayFigure mode="bet2_showdown" />, text: '追加牌發完後，進行第二次下注。第二次下注結束後，參與下注的玩家公開所有的牌，一決勝負。' },
    { figure: <HitStayFigure mode="bust" />, text: '手上牌的點數總和超過極限數字的玩家，成為該輪的最後一名。' },
    { figure: <HitStayFigure mode="win_pot" />, text: '在沒有超過極限數字的玩家中，點數總和較高的玩家獲勝，拿走所有已下注的籌碼。' },
    { figure: <HitStayFigure mode="tie_card_count" />, text: '如果點數總和相同，持有較多張牌的玩家獲勝。' },
    { figure: <HitStayFigure mode="tie_split" />, text: '如果點數總和與持有的牌數都相同，或所有玩家都超過極限數字，則視為平手，已下注的籌碼平均分配。' },
    { figure: <HitStayFigure mode="odd_remainder" />, text: '多出的籌碼由最靠近先手的人開始依序拿。' },
    { figure: <HitStayFigure mode="elim_order" />, text: '最先輸光籌碼的玩家成為最後一名。遊戲會繼續進行，依輸光籌碼的先後決定名次。' },
  ],

  // 17. 漸層 (22 verbatim pages from rules_batch2.md)
  gradation: [
    { figure: <GradationFigure mode="overview" />, text: '漸層是一款將數字方塊策略性地分配到自己的方塊筒中，並在對決中取勝的遊戲。' },
    { figure: <GradationFigure mode="kit_20" />, text: '每位玩家會拿到 7 個由兩端向中間漸亮排列的漸層方塊筒，以及 0 到 9 的數字方塊各 2 個，共 20 個。' },
    { figure: <GradationFigure mode="match_1v1" />, text: '遊戲以每次 2 人的一對一對決進行。抽號碼球，抽到 1 號和 2 號的兩位玩家進行第一場對決。' },
    { figure: <GradationFigure mode="winner_first" />, text: '此時 1 號玩家為先手，之後每回合由上一回合的勝者擔任先手。' },
    { figure: <GradationFigure mode="coin_2p" />, text: '2 人遊戲時，不抽號碼球，改以擲硬幣決定第一場對決的先手。' },
    { figure: <GradationFigure mode="draw_keep_first" />, text: '若平手，該回合的先手在下一回合仍是先手。' },
    { figure: <GradationFigure mode="secret_3m" />, text: '遊戲開始後，玩家要在 3 分鐘的限制時間內，把數字方塊私下分別放入自己的 7 個方塊筒。' },
    { figure: <GradationFigure mode="sum_30" />, text: '每個方塊筒只能放 1 個方塊。所有方塊筒內數字方塊的總和不能超過 30。' },
    { figure: <GradationFigure mode="non_decreasing" />, text: '此外，越往右邊的方塊筒，裡面的數字方塊必須與前一個筒相同或更大。' },
    { figure: <GradationFigure mode="submit_shield" />, text: '先手先從自己的方塊筒中選擇一個，提交到擋板前方。' },
    { figure: <GradationFigure mode="color_only" />, text: '提交的方塊筒不會公開原本的位置，對手只能確認筒的顏色。' },
    { figure: <GradationFigure mode="both_reveal" />, text: '接著對手也提交自己的一個方塊筒。雙方提交完成後，公開筒內的數字方塊。' },
    { figure: <GradationFigure mode="round_score" />, text: '數字方塊較大的玩家成為該回合的勝者，獲得 1 分。平手時，雙方都無法得分。' },
    { figure: <GradationFigure mode="seven_rounds" />, text: '每回合使用 7 個筒中的一個，總共進行 7 個回合。' },
    { figure: <GradationFigure mode="early_end" />, text: '若剩下的回合已無法逆轉勝負，就立即結束對決。' },
    { figure: <GradationFigure mode="match_win" />, text: '第 7 回合結束時，累計積分較高的玩家獲得 1 勝，勝者再與剩下的 1 人進行一對一對決。' },
    { figure: <GradationFigure mode="next_match_first" />, text: '上一場對決的勝者，在下一場對決的第一回合擔任先手。' },
    { figure: <GradationFigure mode="match_tie" />, text: '若兩位玩家的積分相同，就持續再戰直到分出勝負。' },
    { figure: <GradationFigure mode="streak_2" />, text: '以同樣的方式持續對決，只要有玩家率先達成 2 連勝，遊戲就結束。' },
    { figure: <GradationFigure mode="rank_wins" />, text: '達成 2 連勝的玩家為第 1 名，其餘玩家依獲勝次數決定名次。' },
    { figure: <GradationFigure mode="rank_23_playoff" />, text: '若連獲勝次數也相同，就進行第2、3名決定戰來決定名次。' },
    { figure: <GradationFigure mode="colorblind" />, text: '在紅綠色弱模式下，紅色方塊會顯示為橘色，綠色方塊會顯示為青綠色。' },
  ],

  // 18. 卡牌韓國象棋 (27 verbatim pages, bars 1..5 on pages 5-9)
  card_janggi: [
    { figure: <CardJanggiFigure mode="overview" />, text: '卡牌韓國象棋是決定5張行棋卡的順序，抵達對手大棋子的格子或吃掉對手大棋子即獲勝的遊戲。' },
    { figure: <CardJanggiFigure mode="setup" />, text: '每位玩家各領取大棋子1枚、小棋子3枚以及行棋卡5張。每枚棋子都已事先擺在起始位置。' },
    { figure: <CardJanggiFigure mode="animals_5" />, text: '每張行棋卡都有不同的走法。' },
    { figure: <JanggiMoveFigure animal="鼠" offsets={[[-1, 0], [1, 0], [0, -1], [0, 1]]} />, text: '動物代表棋子目前的位置，灰色格子代表使用該卡時棋子可以移動到的位置。' },
    { bar: { num: '1', title: '老鼠' }, figure: <JanggiMoveFigure animal="鼠" offsets={[[-1, 0], [1, 0], [0, -1], [0, 1]]} />, text: '往上下左右相鄰的1格移動。' },
    { bar: { num: '2', title: '猴子' }, figure: <JanggiMoveFigure animal="猴" offsets={[[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]]} />, text: '往周圍的8格移動。' },
    { bar: { num: '3', title: '大象' }, figure: <JanggiMoveFigure animal="象" offsets={[[-1, -1], [-1, 1], [1, -1], [1, 1], [-2, -2], [-2, 2], [2, -2], [2, 2]]} />, text: '往斜向移動1格或2格。' },
    { bar: { num: '4', title: '長頸鹿' }, figure: <JanggiMoveFigure animal="鹿" offsets={[[-2, 0], [2, 0], [0, -2], [0, 2]]} />, text: '往上下左右方向正好移動2格。' },
    { bar: { num: '5', title: '馬' }, figure: <JanggiMoveFigure animal="馬" offsets={[[-2, -1], [-2, 1], [2, -1], [2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2]]} jump />, text: '往一個方向移動2格，再往旁邊移動1格。可以越過途中的棋子。' },
    { figure: <CardJanggiFigure mode="coin_swap" />, text: '以擲硬幣決定先攻和後攻，從下一局開始先攻和後攻輪流交換。' },
    { figure: <CardJanggiFigure mode="cards_5_vs_4" />, text: '先攻玩家使用全部5張行棋卡，後攻玩家從5張中只選4張使用。' },
    { figure: <CardJanggiFigure mode="arrange_hidden" />, text: '決定先後攻後，每位玩家決定要使用的行棋卡順序並蓋起來放好。' },
    { figure: <CardJanggiFigure mode="reveal_first" />, text: '卡牌排列完成後，兩位玩家同時公開第一張行棋卡，並依照排列的順序移動棋子。' },
    { figure: <CardJanggiFigure mode="turn_90_flip" />, text: '從先攻玩家開始，在90秒的限制時間內依照第一張行棋卡的走法選擇想要的棋子移動，並把下一張行棋卡公開。' },
    { figure: <CardJanggiFigure mode="capture" />, text: '移動棋子時，若移動到對手棋子所在的格子，該格的棋子就會被移除。' },
    { figure: <CardJanggiFigure mode="p2_requeue" />, text: '後攻玩家的最後一張行棋卡用掉後，後攻玩家立刻重新排列5張行棋卡，並只把第一張卡翻開公開。' },
    { figure: <CardJanggiFigure mode="p1_card5" />, text: '之後先攻玩家確認對手的行棋卡排列後，使用最後一張行棋卡。' },
    { figure: <CardJanggiFigure mode="p1_requeue" />, text: '接著先攻玩家重新排列自己的行棋卡，並把第一張卡公開。' },
    { figure: <CardJanggiFigure mode="both_5" />, text: '從此時起，兩位玩家都使用5張行棋卡。' },
    { figure: <CardJanggiFigure mode="two_wins" />, text: '以相同方式進行遊戲，在以下兩種情況下遊戲結束。' },
    { figure: <CardJanggiFigure mode="win_goal" />, text: '第一，自己的大棋子移動到對手大棋子的起始格。' },
    { figure: <CardJanggiFigure mode="win_capture" />, text: '第二，用自己的棋子吃掉對手的大棋子。' },
    { figure: <CardJanggiFigure mode="timeout_90" />, text: '如果沒有在90秒的限制時間內完成自己的回合，就由對手依照當下的行棋卡把棋子移動到想要的位置。' },
    { figure: <CardJanggiFigure mode="bo3" />, text: '遊戲共進行3局，先拿下2勝的玩家獲勝。' },
    { figure: <CardJanggiFigure mode="turn_60" />, text: '兩人合計走滿60步時，剩餘棋子較多的一方贏得這一局。相同時，大棋子離對手起始格較近的一方獲勝。' },
    { figure: <CardJanggiFigure mode="resign" />, text: '可以在一局中途棄權。棄權後由對手獲得這一局的1勝。' },
    { figure: <CardJanggiFigure mode="colorblind" />, text: '在設定中開啟紅綠色弱模式後，紅方會改為較容易與藍方分辨的顏色。' },
  ],

  // 19. 色彩連線 (15 verbatim pages from rules_batch2.md)
  color_link: [
    { figure: <ColorLinkFigure mode="overview" />, text: '色彩連線是一款放置棋子的遊戲，必須讓連接 2 顆同色棋子的各條路徑互不重疊。' },
    { figure: <ColorLinkFigure mode="kit_14" />, text: '遊戲中每種顏色各 1 對，共使用 14 種顏色、28 顆棋子。' },
    { figure: <ColorLinkFigure mode="coin_loser" />, text: '遊戲開始前以擲硬幣決定先攻與後攻。之後的每一局，由上一局落敗的玩家決定先攻或後攻。' },
    { figure: <ColorLinkFigure mode="turn1_one" />, text: '棋盤公開後，先攻玩家放置 1 顆棋子。在設定中開啟紅綠色弱模式後，棋子會改為較容易分辨的顏色。' },
    { figure: <ColorLinkFigure mode="turn2_two" />, text: '之後每個回合都必須在 3 分鐘內放置 2 顆不同顏色的棋子。' },
    { figure: <ColorLinkFigure mode="timeout_lose" />, text: '若未能在限制時間內放置棋子，該局立即落敗。' },
    { figure: <ColorLinkFigure mode="no_cross" />, text: '假設棋盤上每對棋子都會連起來，玩家放置棋子時必須讓各條路徑不會重疊或交叉。' },
    { figure: <ColorLinkFigure mode="single_future" />, text: '即使是目前只放了一顆的棋子，也必須能以同樣方式與之後放上的同色棋子相連。' },
    { figure: <ColorLinkFigure mode="min_len_6" />, text: '此外，連接一對同色棋子的路徑，含棋子所在的格子在內，至少要有 6 格。' },
    { figure: <ColorLinkFigure mode="declare_impossible" />, text: '對手放置完畢時，若判斷目前棋子的路徑必定重疊或交叉，就可以宣告不可能。' },
    { figure: <ColorLinkFigure mode="prove_5m" />, text: '宣告不可能後，剛才放置棋子的玩家必須在 5 分鐘內證明，能將棋盤上所有同色棋子互不重疊地連起來。' },
    { figure: <ColorLinkFigure mode="prove_single" />, text: '此時若棋盤上有只放了一顆的棋子，還必須自己放上尚未放置的同色棋子，一併證明可以相連。' },
    { figure: <ColorLinkFigure mode="prove_ok" />, text: '若證明了所有連線路徑，證明的玩家獲得 1 分。' },
    { figure: <ColorLinkFigure mode="prove_fail" />, text: '但若無法證明連線路徑，則由宣告不可能的玩家獲得 1 分。' },
    { figure: <ColorLinkFigure mode="bo5" />, text: '遊戲共進行 5 局，先獲得 3 分的玩家獲勝。' },
  ],
};
