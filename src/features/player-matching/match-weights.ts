import type { PlayerMatchPreferenceWeights } from './types/player-matching.types';

export const EMPTY_MATCH_WEIGHTS: PlayerMatchPreferenceWeights = {
  dateWeight: 0,
  branchWeight: 0,
  timeWeight: 0,
  skillWeight: 0,
  genderWeight: 0,
};

export const MATCH_WEIGHT_FIELDS = [
  ['dateWeight', 'date'],
  ['branchWeight', 'branch'],
  ['timeWeight', 'time'],
  ['skillWeight', 'skill'],
  ['genderWeight', 'gender'],
] as const;

export const getWeightTotal = (weights: PlayerMatchPreferenceWeights) =>
  MATCH_WEIGHT_FIELDS.reduce((total, [key]) => total + weights[key], 0);

export const areWeightsInRange = (weights: PlayerMatchPreferenceWeights) =>
  MATCH_WEIGHT_FIELDS.every(([key]) =>
    Number.isFinite(weights[key]) && weights[key] >= 0 && weights[key] <= 10,
  );
