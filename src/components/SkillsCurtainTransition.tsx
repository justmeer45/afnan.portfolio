import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { SkillSubpage } from './transfer-card/TransferSkillCard';

export type CurtainTopic = SkillSubpage;

const MULTILINGUAL_TOPICS: Record<CurtainTopic, readonly string[]> = {
  'creative-art': [
    'S K E T C H I N G',
    'スケッチ',
    'C + +  /  W E B',
    'A R T E  &  D I S E Ñ O',
    'تخلیقی فن',
    '3 D  W E B G L',
  ],
  'my-cat': [
    'M Y  C A T',
    '私の猫',
    'M I  G A T O',
    'میری بلی',
    'M O N  C H A T',
    '내 고양이',
  ],
  'books-read': [
    'B O O K S  I  H A V E  R E A D',
    '読んだ本',
    'L I B R O S  L E Í D O S',
    'پڑھی ہوئی کتابیں',
    'L I V R E S  L U S',
    '내가 읽은 책들',
  ],
};

type CurtainPhase = 'entering' | 'holding' | 'exiting' | 'revealed';

interface SkillsCurtainTransitionProps {
  topic: CurtainTopic | null;
  runId: number;
  onCovered?: (topic: CurtainTopic) => void;
  onComplete?: () => void;
}

/**
 * 5-Column Staggered Pink Curtain Transition (z-[10000] so it covers the top-left
 * spinning star, Record Island, and page content during the transition).
 * Phase 1: Slides UP from bottom (100% -> 0%)
 * Phase 2: Holds for 2 seconds cycling multilingual topic text every 330ms
 * Phase 3: Slides UP out the top (0% -> -100%) to reveal the target page
 */
export default function SkillsCurtainTransition({
  topic,
  runId,
  onCovered,
  onComplete,
}: SkillsCurtainTransitionProps) {
  const [phase, setPhase] = useState<CurtainPhase>('revealed');
  const [wordIndex, setWordIndex] = useState(0);

  const onCoveredRef = useRef(onCovered);
  const onCompleteRef = useRef(onComplete);
  onCoveredRef.current = onCovered;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!topic || runId === 0) return;

    setWordIndex(0);
    setPhase('entering');

    const enterTimer = window.setTimeout(() => {
      setPhase('holding');
      onCoveredRef.current?.(topic);
    }, 1050);

    const holdTimer = window.setTimeout(() => {
      setPhase('exiting');
    }, 1050 + 2000);

    const revealTimer = window.setTimeout(() => {
      setPhase('revealed');
      onCompleteRef.current?.();
    }, 1050 + 2000 + 1100);

    return () => {
      window.clearTimeout(enterTimer);
      window.clearTimeout(holdTimer);
      window.clearTimeout(revealTimer);
    };
  }, [topic, runId]);

  useEffect(() => {
    if (phase !== 'holding' || !topic) return;
    const words = MULTILINGUAL_TOPICS[topic];
    const interval = window.setInterval(() => {
      setWordIndex((prev) => (prev + 1) % words.length);
    }, 330);
    return () => window.clearInterval(interval);
  }, [phase, topic]);

  if (!topic || phase === 'revealed') {
    return null;
  }

  const words = MULTILINGUAL_TOPICS[topic];
  const targetY = phase === 'entering' || phase === 'holding' ? '0%' : '-100%';

  return (
    <div className="pointer-events-auto fixed inset-0 z-[10000] flex" aria-live="polite">
      {[0, 1, 2, 3, 4].map((colIndex) => (
        <motion.div
          key={`${runId}-${colIndex}-${phase === 'entering' ? 'in' : 'out'}`}
          initial={{
            y: phase === 'entering' ? '100%' : '0%',
          }}
          animate={{
            y: targetY,
          }}
          transition={{
            duration: 0.8,
            ease: [0.76, 0, 0.24, 1],
            delay: colIndex * 0.06,
          }}
          className="relative h-full w-1/5 border-r border-black/[0.06] bg-gradient-to-b from-[#f8b8c8] via-[#f5adc0] to-[#f19eb4] shadow-[0_18px_35px_rgba(0,0,0,0.45)] last:border-r-0"
        />
      ))}

      <AnimatePresence mode="wait">
        {phase === 'holding' && (
          <motion.div
            key={`${topic}-${wordIndex}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className="pointer-events-none fixed inset-0 z-[10001] flex flex-col items-center justify-center gap-2"
          >
            <span className="text-sm font-normal uppercase tracking-[0.35em] text-[#2b1d21]/90 md:text-base">
              {words[wordIndex % words.length]}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
