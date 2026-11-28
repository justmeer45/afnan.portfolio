import { useEffect, useRef, useState } from 'react';
import { GREETINGS, getPreloaderSchedule } from '../utils/portfolioLogic';

interface PinkPreloaderProps {
  replayKey?: number;
  onCurtainLift?: () => void;
  onComplete?: () => void;
}

export default function PinkPreloader({
  replayKey = 0,
  onCurtainLift,
  onComplete,
}: PinkPreloaderProps) {
  const [shouldSkip] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  });

  const [greeting, setGreeting] = useState<string>(GREETINGS[0]);
  const [wordPhase, setWordPhase] = useState<'hidden' | 'visible' | 'exiting'>('hidden');
  const [liftingKey, setLiftingKey] = useState<number>(-1);
  const [completedKey, setCompletedKey] = useState<number>(shouldSkip ? 0 : -1);

  const isLifting = liftingKey === replayKey;
  const isComplete = completedKey === replayKey;

  const onCurtainLiftRef = useRef(onCurtainLift);
  const onCompleteRef = useRef(onComplete);
  onCurtainLiftRef.current = onCurtainLift;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (shouldSkip && replayKey === 0) {
      onCurtainLiftRef.current?.();
      onCompleteRef.current?.();
      return;
    }

    setGreeting(GREETINGS[0]);
    setWordPhase('hidden');

    const schedule = getPreloaderSchedule(GREETINGS, 240);
    const timers: number[] = [];

    schedule.greetingEvents.forEach((evt) => {
      timers.push(
        window.setTimeout(() => {
          setGreeting(evt.word);
          setWordPhase('hidden');
          requestAnimationFrame(() => {
            setWordPhase('visible');
          });
        }, evt.showAtMs),
      );

      timers.push(
        window.setTimeout(() => {
          setWordPhase('exiting');
        }, evt.hideAtMs),
      );
    });

    timers.push(
      window.setTimeout(() => {
        setLiftingKey(replayKey);
        onCurtainLiftRef.current?.();
      }, schedule.liftCurtainAtMs),
    );

    timers.push(
      window.setTimeout(() => {
        setCompletedKey(replayKey);
        onCompleteRef.current?.();
      }, schedule.completeAtMs),
    );

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [shouldSkip, replayKey]);

  if (isComplete) {
    return null;
  }

  return (
    <>
      <div
        className={`preloader-overlay${isLifting ? ' is-lifting' : ''}`}
        aria-hidden="true"
        data-testid="pink-preloader"
      >
        <div className="pink-bar" data-col="0" />
        <div className="pink-bar" data-col="1" />
        <div className="pink-bar" data-col="2" />
        <div className="pink-bar" data-col="3" />
        <div className="pink-bar" data-col="4" />
      </div>

      {!isLifting && (
        <div className="greeting-stage" aria-live="polite">
          <span
            className={`greeting-word${
              wordPhase === 'visible'
                ? ' is-visible'
                : wordPhase === 'exiting'
                  ? ' is-exiting'
                  : ''
            }`}
          >
            {greeting}
          </span>
        </div>
      )}
    </>
  );
}
