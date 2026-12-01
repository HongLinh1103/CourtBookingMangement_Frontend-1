import type { PlayerMatchPreferenceWeights } from './types/player-matching.types';

export const DEFAULT_MATCH_WEIGHTS: PlayerMatchPreferenceWeights = {
  dateWeight: 20,
  branchWeight: 20,
  timeWeight: 20,
  skillWeight: 20,
  genderWeight: 20,
};

export const MATCH_WEIGHT_FIELDS = [
  ['dateWeight', 'date'],
  ['branchWeight', 'branch'],
  ['timeWeight', 'time'],
  ['skillWeight', 'skill'],
  ['genderWeight', 'gender'],
] as const;
