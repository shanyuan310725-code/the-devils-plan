import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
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

  // Auto-fit figure scaling: guarantees zero clipping inside 358px x 224px mobile box across all games
  const stageRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const content = contentRef.current;
    if (!stage || !content) return;

    const recalc = () => {
      content.style.transform = 'scale(1)';
      const availW = Math.max(120, stage.clientWidth - 24);
      const availH = Math.max(100, stage.clientHeight - 20);
      const natW = content.scrollWidth;
      const natH = content.scrollHeight;
      if (natW > 0 && natH > 0) {
        const scale = Math.min(1, availW / natW, availH / natH);
        content.style.transform = scale < 0.995 ? `scale(${scale.toFixed(3)})` : 'scale(1)';
      }
    };

    recalc();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(recalc) : null;
    ro?.observe(stage);
    return () => {
      ro?.disconnect();
    };
  }, [gameId, pageIdx]);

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

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 1) {
      touchStartXRef.current = e.touches[0].clientX;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) < 48) return;
    if (dx < 0 && !isLast) {
      soundEngine.play('click');
      setPageIdx((p) => Math.min(pages.length - 1, p + 1));
    } else if (dx > 0 && pageIdx > 0) {
      soundEngine.play('click');
      setPageIdx((p) => Math.max(0, p - 1));
    }
  };

  return (
    <div
      className="dp-manual-dialog"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Authentic Header: Centered RULES Pill + Bold Title + Top-Right Close Button */}
      <header className="dp-manual-header">
        <span className="dp-manual-badge">RULES</span>
        <h2 className="dp-manual-title">{meta.titleZh}</h2>
        {onClose && (
          <button
            type="button"
            aria-label="關閉"
            onClick={onClose}
            className="dp-manual-close-btn"
          >
            <XIcon />
          </button>
        )}
      </header>

      {/* Authentic .guide-figure Box (#65638d Stage + Optional #39374f Action Header Bar) */}
      <div className="dp-guide-figure">
        {current.bar && (
          <div className="dp-guide-figure-bar">
            <span className="font-serif-gold tabular dp-guide-bar-num">{current.bar.num}</span>
            <span className="dp-guide-bar-title">{current.bar.title}</span>
            {current.bar.meta && (
              <span className="tabular dp-guide-bar-meta">
                {current.bar.secret && <LockIcon />}
                <span>{current.bar.meta}</span>
              </span>
            )}
          </div>
        )}

        <div ref={stageRef} className="dp-guide-figure-stage">
          <div ref={contentRef} className="dp-guide-figure-inner">
            {current.figure}
          </div>
        </div>
      </div>

      {/* Centered Balanced Verbatim Rule Paragraph (fixed min-height prevents footer jump) */}
      <div className="dp-manual-caption">
        <p className="dp-manual-caption-text">{current.text}</p>
      </div>

      {/* Authentic 3-Column Paginated Footer (< | Diamonds or N / M | 下一頁 >) */}
      <footer className="dp-manual-footer">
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

        <div className="dp-manual-pager">
          {pages.length <= 6 ? (
            <ol aria-label={`${pageIdx + 1} / ${pages.length}`} className="dp-manual-dots">
              {pages.map((_, idx) => (
                <li
                  key={idx}
                  onClick={() => setPageIdx(idx)}
                  className="dp-manual-dot"
                  data-active={idx === pageIdx ? 'true' : undefined}
                />
              ))}
            </ol>
          ) : (
            <span className="tabular dp-manual-count">
              {pageIdx + 1} / {pages.length}
            </span>
          )}
        </div>

        <div className="dp-manual-next-slot">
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
        className="dp-manual-backdrop"
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
          className="dp-manual-modal-wrap"
        >
          <RulesManualViewer gameId={gameId} onClose={onClose} />
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);
