import { KEYS, TRACKS, type TrackKey } from '../lib/recordIsland/content';

export interface MusicPlayerSnapshot {
  currentKey: TrackKey;
  queue: TrackKey[];
  isPlaying: boolean;
  currentTime: number;
  duration: number;
}

type Listener = (snapshot: MusicPlayerSnapshot) => void;

/**
 * Shared HTML5 audio controller synchronizing the top Record Island vinyl player
 * and the bottom-right `music on/off` toggle button.
 */
class MusicPlayerController {
  private audio: HTMLAudioElement | null = null;
  private currentKey: TrackKey = 'A';
  private queue: TrackKey[] = [...KEYS];
  private isPlaying = false;
  private currentTime = 0;
  private duration = TRACKS.A.length;
  private listeners = new Set<Listener>();
  private disposed = false;

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.audio) {
      const audio = new Audio();
      audio.preload = 'metadata';
      audio.volume = 0.72;
      const initialTrack = TRACKS[this.currentKey];
      if (initialTrack.src) {
        audio.src = initialTrack.src;
      }

      audio.addEventListener('timeupdate', () => {
        this.currentTime = audio.currentTime || 0;
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          this.duration = audio.duration;
        }
        this.emit();
      });

      audio.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          this.duration = audio.duration;
          this.emit();
        }
      });

      audio.addEventListener('ended', () => {
        this.nextTrack(true);
      });

      audio.addEventListener('pause', () => {
        if (!audio.ended && this.isPlaying) {
          this.isPlaying = false;
          this.emit();
        }
      });

      audio.addEventListener('play', () => {
        if (!this.isPlaying) {
          this.isPlaying = true;
          this.emit();
        }
      });

      this.audio = audio;
    }
    return this.audio;
  }

  public getSnapshot(): MusicPlayerSnapshot {
    return {
      currentKey: this.currentKey,
      queue: [...this.queue],
      isPlaying: this.isPlaying,
      currentTime: this.currentTime,
      duration: this.duration,
    };
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.disposed) return;
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  public selectTrack(key: TrackKey, autoPlay = true): boolean {
    const track = TRACKS[key];
    if (!track.src) {
      return false;
    }
    const audio = this.ensureAudio();
    const sameTrack = this.currentKey === key;

    this.currentKey = key;
    // Move selected track to slot 0 while preserving the remaining queue order
    const rest = this.queue.filter((k) => k !== key);
    this.queue = [key, ...rest];

    if (!sameTrack) {
      this.currentTime = 0;
      this.duration = track.length;
      if (audio) {
        audio.src = track.src;
        audio.currentTime = 0;
      }
    }

    if (autoPlay && audio) {
      this.isPlaying = true;
      void audio.play().catch(() => {
        this.isPlaying = false;
        this.emit();
      });
    }
    this.emit();
    return true;
  }

  public nextTrack(autoPlay = this.isPlaying): TrackKey {
    const playable = this.queue.filter((k) => Boolean(TRACKS[k].src));
    if (playable.length === 0) return this.currentKey;
    const next = playable.find((k) => k !== this.currentKey) ?? playable[0];
    this.selectTrack(next, autoPlay);
    return next;
  }

  public prevTrack(autoPlay = this.isPlaying): TrackKey {
    const playable = this.queue.filter((k) => Boolean(TRACKS[k].src));
    if (playable.length === 0) return this.currentKey;
    const prev = playable[playable.length - 1] ?? playable[0];
    this.selectTrack(prev, autoPlay);
    return prev;
  }

  public play(): boolean {
    const track = TRACKS[this.currentKey];
    if (!track.src) return false;
    const audio = this.ensureAudio();
    if (!audio) return false;
    if (!audio.src || !audio.src.endsWith(track.src)) {
      audio.src = track.src;
    }
    this.isPlaying = true;
    void audio.play().catch(() => {
      this.isPlaying = false;
      this.emit();
    });
    this.emit();
    return true;
  }

  public pause(): void {
    this.isPlaying = false;
    if (this.audio) {
      this.audio.pause();
    }
    this.emit();
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.pause();
      return false;
    }
    return this.play();
  }

  public dispose(): void {
    this.disposed = true;
    if (this.audio) {
      this.audio.pause();
      this.audio.src = '';
      this.audio = null;
    }
    this.listeners.clear();
  }
}

export const musicPlayer = new MusicPlayerController();
