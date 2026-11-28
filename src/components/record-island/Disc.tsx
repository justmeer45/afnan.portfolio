import { CHROME, type DiscStyle } from '../../lib/recordIsland/patterns';
import { SHEEN_CHROME, SHEEN_DARK, TINT } from '../../lib/recordIsland/palette';
import s from './Disc.module.css';

/**
 * A record: a 256-px disc (scaled by the scene) whose picture spins under a fixed tint and sheen,
 * plus an empty extra slot on top for browser compositing fidelity.
 */
export function Disc({
  disc,
  part,
  className,
  thumb,
}: {
  disc: DiscStyle;
  part?: string;
  className?: string;
  thumb?: boolean;
}) {
  return (
    <div className={className ? `${s.rec} ${className}` : s.rec} data-part={part}>
      <div className={s.spin} data-disc={disc} />
      <div className={`${s.ring} ${s.tint}`} style={{ background: TINT[disc] }} />
      <div className={s.ring} style={{ background: CHROME[disc] ? SHEEN_CHROME : SHEEN_DARK }} />
      <div className={thumb ? `${s.extra} ${s.off}` : s.extra} />
    </div>
  );
}
