import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  LockIcon,
  XIcon,
} from '@master/icons-react/20/soft';
import { getGameMeta } from '../../shared/catalog.ts';
import type { CatalogGameId } from '../../shared/types.ts';
import { soundEngine } from '../audio/soundEngine.ts';
import { GAME_RULEBOOKS } from '../data/rulebooks.tsx';

interface RulesManualViewerProps {
  gameId: CatalogGameId;
  onClose?: () => void;
  finishLabel?: string;
  onFinish?: () => void;
}

export const RulesManualViewer: React.FC<RulesManualViewerProps> = ({
  gameId,
  onClose,
  finishLabel = '確認',
  onFinish,
}) => {
  const meta = getGameMeta(gameId);
  const pages = GAME_RULEBOOKS[gameId] ?? GAME_RULEBOOKS.rectangle_count;
  const [pageState, setPageState] = useState<{ gameId: CatalogGameId; idx: number }>({
    gameId,
    idx: 0,
  });
  const pageIdx = pageState.gameId === gameId ? pageState.idx : 0;
  const setPageIdx = (updater: number | ((prev: number) => number)) => {
    setPageState((prev) => {
      const base = prev.gameId === gameId ? prev.idx : 0;
      const next = typeof updater === 'function' ? updater(base) : updater;
      return { gameId, idx: next };
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setPageState((prev) => {
          const base = prev.gameId === gameId ? prev.idx : 0;
          return { gameId, idx: Math.max(0, base - 1) };
        });
      } else if (e.key === 'ArrowRight') {
        setPageState((prev) => {
          const base = prev.gameId === gameId ? prev.idx : 0;
          return { gameId, idx: Math.min(pages.length - 1, base + 1) };
        });
      } else if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameId, pages.length, onClose]);

  const current = pages[Math.min(pageIdx, pages.length - 1)];
  const isLast = pageIdx >= pages.length - 1;

  return (
    <div
      className="dp-manual-dialog"
      style={{
        width: '100%',
        maxWidth: 672,
        padding: 24,
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      {/* Authentic Header: Centered RULES Pill + Bold Title + Top-Right Close Button */}
      <header style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center' }}>
        <span className="dp-manual-badge">RULES</span>
        <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 900, color: 'var(--color-manual-fg)' }}>
          {meta.titleZh}
        </h2>
        {onClose && (
          <button
            type="button"
            aria-label="關閉"
            onClick={onClose}
            style={{
              position: 'absolute',
              top: -2,
              right: -2,
              width: 36,
              height: 36,
              borderRadius: 3,
              border: 'none',
              background: 'transparent',
              color: 'var(--color-manual-fg-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <XIcon />
          </button>
        )}
      </header>

      {/* Authentic .guide-figure Box (#65638d Stage + Optional #39374f Action Header Bar) */}
      <div className="dp-guide-figure">
        {current.bar && (
          <div className="dp-guide-figure-bar">
            <span
              className="font-serif-gold tabular"
              style={{ color: 'var(--color-manual-fg)', fontSize: '1.1rem', fontWeight: 800 }}
            >
              {current.bar.num}
            </span>
            <span
              style={{
                flex: 1,
                textAlign: 'left',
                fontSize: '0.9rem',
                fontWeight: 700,
                color: 'var(--color-manual-fg)',
              }}
            >
              {current.bar.title}
            </span>
            {current.bar.meta && (
              <span
                className="tabular"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: '0.86rem',
                  color: 'var(--color-manual-fg-secondary)',
                }}
              >
                {current.bar.secret && <LockIcon />}
                <span>{current.bar.meta}</span>
              </span>
            )}
          </div>
        )}

        <div
          style={{
            flex: 1,
            minHeight: 0,
            padding: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {current.figure}
        </div>
      </div>

      {/* Centered Balanced Verbatim Rule Paragraph */}
      <div
        style={{
          minHeight: 88,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 10px',
        }}
      >
        <p
          style={{
            margin: 0,
            textAlign: 'center',
            fontSize: '1rem',
            lineHeight: 1.65,
            color: 'var(--color-manual-fg)',
            textWrap: 'balance',
          }}
        >
          {current.text}
        </p>
      </div>

      {/* Authentic 3-Column Paginated Footer (< | Diamonds or N / M | 下一頁 >) */}
      <footer
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <div>
          {pageIdx > 0 && (
            <button
              type="button"
              aria-label="上一頁"
              className="dp-manual-prev-btn"
              onClick={() => {
                soundEngine.play('click');
                setPageIdx((p) => Math.max(0, p - 1));
              }}
            >
              <ChevronLeftIcon />
            </button>
          )}
        </div>

        <div>
          {pages.length <= 6 ? (
            <ol
              aria-label={`${pageIdx + 1} / ${pages.length}`}
              style={{
                listStyle: 'none',
                margin: 0,
                padding: 0,
                display: 'flex',
                gap: 9,
                alignItems: 'center',
              }}
            >
              {pages.map((_, idx) => (
                <li
                  key={idx}
                  onClick={() => setPageIdx(idx)}
                  style={{
                    width: 8,
                    height: 8,
                    transform: 'rotate(45deg)',
                    background:
                      idx === pageIdx
                        ? 'var(--color-manual-fg)'
                        : 'var(--color-manual-line-accent)',
                    cursor: 'pointer',
                    transition: 'background 0.15s ease',
                  }}
                />
              ))}
            </ol>
          ) : (
            <span
              className="tabular"
              style={{
                fontSize: '0.88rem',
                color: 'var(--color-manual-fg-secondary)',
                fontWeight: 600,
              }}
            >
              {pageIdx + 1} / {pages.length}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="dp-manual-next-btn"
            onClick={() => {
              soundEngine.play('click');
              if (!isLast) {
                setPageIdx((p) => p + 1);
              } else if (onFinish) {
                onFinish();
              } else if (onClose) {
                onClose();
              }
            }}
          >
            <span>{isLast ? finishLabel : '下一頁'}</span>
            {!isLast && <ChevronRightIcon />}
          </button>
        </div>
      </footer>
    </div>
  );
};

export const RulesManualModal: React.FC<{
  gameId: CatalogGameId | null;
  onClose: () => void;
}> = ({ gameId, onClose }) => (
  <AnimatePresence>
    {gameId && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(6, 5, 12, 0.78)',
          backdropFilter: 'blur(6px)',
          zIndex: 95,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
        }}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
          style={{ width: '100%', maxWidth: 672, maxHeight: 'calc(100dvh - 2rem)', overflowY: 'auto' }}
        >
          <RulesManualViewer gameId={gameId} onClose={onClose} />
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);
