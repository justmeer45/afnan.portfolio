import { ARM_PIVOT } from '../../lib/recordIsland/layout';
import { ARM_CAP, ARM_CHROME, ARM_HUB } from '../../lib/recordIsland/palette';
import s from './Tonearm.module.css';

const [px, py] = ARM_PIVOT;

/** The tonearm: a chrome arm from the pivot down to the head; the scene turns the group about the pivot */
export function Tonearm() {
  return (
    <svg className={s.arm} width="510" height="360" aria-hidden="true">
      <defs>
        <linearGradient id="ri-cg" x1="0" x2="1">
          <stop offset="0" stopColor={ARM_CHROME[0]} />
          <stop offset=".5" stopColor={ARM_CHROME[1]} />
          <stop offset="1" stopColor={ARM_CHROME[2]} />
        </linearGradient>
      </defs>
      <g data-part="arm" className={s.swing}>
        <rect x={px - 4} y={py - 24} width="8" height="14" rx="2" fill="url(#ri-cg)" />
        <path
          d={`M${px} ${py} L${px - 4} ${py + 120} L${px - 40} ${py + 156}`}
          stroke="url(#ri-cg)"
          strokeWidth="3.2"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect
          x={px - 52}
          y={py + 150}
          width="20"
          height="9"
          rx="2"
          fill="url(#ri-cg)"
          transform={`rotate(-45 ${px - 42} ${py + 155})`}
        />
        <circle cx={px} cy={py} r="9" fill={ARM_HUB} stroke="url(#ri-cg)" strokeWidth="2" />
        <circle cx={px} cy={py} r="3" fill={ARM_CAP} />
      </g>
    </svg>
  );
}
