import s from './Eq.module.css';

/** Four equaliser bars; the scene sets their heights */
export function Eq({ className, gap, part }: { className: string; gap: number; part?: string }) {
  return (
    <div className={className} data-part={part}>
      {[0, 1, 2, 3].map((n) => (
        <i key={n} className={s.bar} style={{ left: `${n * gap}px` }} />
      ))}
    </div>
  );
}
