import React from 'react';
import { soundEngine } from '../audio/soundEngine.ts';

interface NumericKeypadProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  maxLen?: number;
  disabled?: boolean;
  submitLabel?: string;
}

export const DockedNumericKeypad: React.FC<NumericKeypadProps> = ({
  value,
  onChange,
  onSubmit,
  maxLen = 6,
  disabled = false,
  submitLabel = '確認送出',
}) => {
  const pushDigit = (d: string) => {
    if (disabled || value.length >= maxLen) return;
    soundEngine.play('click');
    const next = value === '0' ? d : value + d;
    onChange(next);
  };

  return (
    <div className="docked-keypad" role="group" aria-label="數字輸入鍵盤">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px',
          borderRadius: 11,
          background: '#0e0e16',
          border: '1px solid var(--border-stone)',
          minHeight: 48,
        }}
      >
        <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
          輸入答案
        </span>
        <span
          className="font-mono tabular"
          style={{
            fontSize: '1.45rem',
            fontWeight: 700,
            color: value ? 'var(--text-primary)' : 'var(--text-muted)',
          }}
        >
          {value || '—'}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button
            key={d}
            type="button"
            className="keypad-key"
            disabled={disabled}
            onClick={() => pushDigit(d)}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          className="keypad-key"
          disabled={disabled}
          onClick={() => {
            soundEngine.play('click');
            onChange('');
          }}
          style={{ fontSize: '0.84rem', color: 'var(--accent-crimson)' }}
        >
          清除
        </button>
        <button
          type="button"
          className="keypad-key"
          disabled={disabled}
          onClick={() => pushDigit('0')}
        >
          0
        </button>
        <button
          type="button"
          className="keypad-key"
          disabled={disabled}
          aria-label="倒退一格"
          onClick={() => {
            soundEngine.play('click');
            onChange(value.slice(0, -1));
          }}
        >
          ⌫
        </button>
      </div>

      <button
        type="button"
        className="btn-dp-primary"
        disabled={disabled || value.length === 0}
        onClick={() => {
          soundEngine.play('lock');
          onSubmit();
        }}
        style={{ width: '100%', marginTop: 2 }}
      >
        {submitLabel}
      </button>
    </div>
  );
};

interface EquationKeypadProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  slots?: number;
  disabled?: boolean;
  submitLabel?: string;
}

export const DockedEquationKeypad: React.FC<EquationKeypadProps> = ({
  value,
  onChange,
  onSubmit,
  slots = 7,
  disabled = false,
  submitLabel = '提交正解算式',
}) => {
  const pushChar = (ch: string) => {
    if (disabled || value.length >= slots) return;
    soundEngine.play('click');
    onChange(value + ch);
  };

  const displayChar = (ch: string) => (ch === '*' ? '×' : ch === '/' ? '÷' : ch);

  return (
    <div className="docked-keypad" role="group" aria-label="算式輸入鍵盤">
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${slots}, minmax(0, 1fr))`,
          gap: 5,
          padding: 7,
          borderRadius: 12,
          background: '#0e0e16',
          border: '1px solid var(--border-stone)',
        }}
      >
        {Array.from({ length: slots }).map((_, idx) => {
          const ch = value[idx];
          const isCursor = idx === value.length;
          return (
            <div
              key={idx}
              className="font-mono"
              style={{
                height: 44,
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.16rem',
                fontWeight: 700,
                background: ch ? 'rgba(139, 92, 246, 0.16)' : 'rgba(255, 255, 255, 0.03)',
                border: isCursor
                  ? '1.5px solid var(--primary)'
                  : ch
                  ? '1px solid rgba(139, 92, 246, 0.35)'
                  : '1px solid rgba(255, 255, 255, 0.08)',
                color: 'var(--text-primary)',
              }}
            >
              {ch ? displayChar(ch) : ''}
            </div>
          );
        })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 5 }}>
        {[
          { label: '÷', raw: '/' },
          { label: '×', raw: '*' },
          { label: '-', raw: '-' },
          { label: '+', raw: '+' },
          { label: '^', raw: '^' },
          { label: '=', raw: '=' },
        ].map((item) => (
          <button
            key={item.raw}
            type="button"
            className="keypad-key op"
            disabled={disabled}
            onClick={() => pushChar(item.raw)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 5 }}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((d) => (
          <button
            key={d}
            type="button"
            className="keypad-key"
            disabled={disabled}
            onClick={() => pushChar(d)}
          >
            {d}
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 2fr', gap: 6 }}>
        <button
          type="button"
          className="btn-dp-secondary"
          disabled={disabled || value.length === 0}
          onClick={() => onChange('')}
        >
          清除
        </button>
        <button
          type="button"
          className="btn-dp-secondary"
          aria-label="倒退一格"
          disabled={disabled || value.length === 0}
          onClick={() => onChange(value.slice(0, -1))}
        >
          ⌫
        </button>
        <button
          type="button"
          className="btn-dp-primary"
          disabled={disabled || value.length !== slots}
          onClick={() => {
            soundEngine.play('lock');
            onSubmit();
          }}
        >
          {submitLabel}
        </button>
      </div>
    </div>
  );
};
