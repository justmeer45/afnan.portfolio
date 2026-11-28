import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Track, TrackKey } from '../../lib/recordIsland/content';
import { Disc } from './Disc';
import { Eq } from './Eq';
import s from './QueueRow.module.css';

export function QueueRow({
  k,
  track,
  onPointerDown,
}: {
  k: TrackKey;
  track: Track;
  onPointerDown: (k: TrackKey, e: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  const playable = Boolean(track.src);
  return (
    <div
      className={`${s.row} ${playable ? s.rowInteractive : s.rowDisabled}`}
      data-row={k}
      onPointerDown={(e) => {
        if (playable) onPointerDown(k, e);
      }}
      role="button"
      tabIndex={playable ? 0 : -1}
      aria-label={playable ? `Play ${track.title} by ${track.artist}` : `${track.title} by ${track.artist} coming soon`}
    >
      <div className={s.bg} data-part="bg" />
      <div className={s.hoverOverlay} />
      <div className={s.thumb} data-part="thumb-wrap">
        <Disc disc={track.disc} part="thumb-disc" className={s.thumbDisc} thumb />
      </div>
      <span className={s.title} data-part="title">
        {track.title}
      </span>
      <span className={s.artist} data-part="artist">
        {track.artist}
      </span>
      <span className={s.duration} data-part="duration">
        {track.duration}
      </span>
      <Eq className={s.eq} gap={3.8} part="eq" />
      <div className={s.progress} data-part="progress">
        <b className={s.fill} data-part="fill" />
      </div>
    </div>
  );
}
