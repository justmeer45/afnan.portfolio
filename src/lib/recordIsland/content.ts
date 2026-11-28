import type { DiscStyle } from './patterns';

export type TrackKey = 'A' | 'B' | 'C' | 'D' | 'E';

export interface Track {
  key: TrackKey;
  title: string;
  artist: string;
  duration: string;
  disc: DiscStyle;
  length: number;
  src: string | null;
}

export const TRACKS: Record<TrackKey, Track> = {
  A: {
    key: 'A',
    title: 'Reflections',
    artist: 'The Neighbourhood',
    duration: '4:04',
    disc: 'guilloche',
    length: 244,
    src: '/assets/aistudio/The_Neighbourhood_-_10._Reflections_The_Neighbourhood__mp3.pm__6876dc83.mp3',
  },
  B: {
    key: 'B',
    title: 'The Walls',
    artist: 'Chase Atlantic',
    duration: '3:50',
    disc: 'radar',
    length: 230,
    src: '/assets/aistudio/Chase_Atlantic_-_the_walls__mp3.pm__375a164e.mp3',
  },
  C: {
    key: 'C',
    title: 'Swim',
    artist: 'Chase Atlantic',
    duration: '3:40',
    disc: 'barcode',
    length: 220,
    src: '/assets/aistudio/Chase_Atlantic_-_Swim__mp3.pm__c4ab8a3e.aac',
  },
  D: {
    key: 'D',
    title: 'Knee Socks',
    artist: 'Arctic Monkeys',
    duration: '4:17',
    disc: 'halftone',
    length: 257,
    src: '/assets/aistudio/knee_socks_-_arctic_monkeys__mp3.pm__ad226607.mp3',
  },
  E: {
    key: 'E',
    title: '505',
    artist: 'Arctic Monkeys',
    duration: '4:13',
    disc: 'moire',
    length: 253,
    src: '/assets/aistudio/Arctic_Monkeys_-_505.mp3',
  },
};

export const KEYS: TrackKey[] = ['A', 'B', 'C', 'D', 'E'];

export const TEXT = {
  nowSpinning: 'Now spinning',
  queue: 'Queue',
  count: '5 tracks',
};
