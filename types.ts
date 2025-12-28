
export type EntityType = 'SHIP' | 'HELICOPTER' | 'FUEL' | 'BRIDGE';
export type Language = 'TR' | 'EN';

export interface Entity {
  id: string;
  type: EntityType;
  x: number;
  y: number;
  width: number;
  height: number;
  speedX: number;
  points: number;
  destroyed: boolean;
}

export interface Bullet {
  x: number;
  y: number;
}

export interface GameState {
  score: number;
  fuel: number;
  lives: number;
  isGameOver: boolean;
  isPaused: boolean;
  distance: number;
  speed: number;
  level: number;
}

export interface RiverSegment {
  y: number;
  leftBank: number;
  rightBank: number;
}

export interface UserProgress {
  pilotName: string;
  highScore: number;
  maxDistance: number;
  maxLevel: number;
  language: Language;
}
