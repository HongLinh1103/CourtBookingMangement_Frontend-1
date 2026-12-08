import type { ApiResponse, ApiSuccessResponse } from '@/types/api';

export type SkillLevel =
  'All' | 'Beginner' | 'Beginner+' | 'Intermediate' | 'Advanced' | 'Professional';

export type MatchGender = 'All' | 'Male' | 'Female' | 'Mixed' | 'Any';

export type MatchStatus = 'DRAFT' | 'OPEN' | 'LOCKED' | 'FULL' | 'CANCELLED' | 'EXPIRED';

export const PLAYER_MATCH_SKILL_LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'PROFESSIONAL'] as const;
export type PlayerMatchSkillLevel = (typeof PLAYER_MATCH_SKILL_LEVELS)[number];
export const PLAYER_MATCH_GENDER_OPTIONS = ['MALE', 'FEMALE', 'BOTH'] as const;
export type PlayerMatchGenderPreference = (typeof PLAYER_MATCH_GENDER_OPTIONS)[number];
export type PlayerMatchGameType = 'SINGLES' | 'DOUBLES';
export type PlayerMatchGenderPolicy = 'ANY' | 'SPECIFIC';

export interface CreatePlayerMatchRequest {
  bookingId: string;
  branchId: string;
  courtId: string;
  title: string;
  description?: string;
  matchDate: string;
  startTime: string;
  endTime: string;
  skillLevel: PlayerMatchSkillLevel;
  genderPreference: PlayerMatchGenderPreference;
  maxPlayers: number;
  currentPlayers: number;
  feePerPlayer: number;
}

export interface PlayerMatchDraftRequest {
  bookingId: string | null;
  branchId: string;
  courtId: string | null;
  title: string;
  description: string | null;
  matchDate: string | null;
  startTime: string | null;
  endTime: string | null;
  gameType: PlayerMatchGameType;
  minimumRating: number;
  maximumRating: number;
  requiredPlayerCount: number;
  genderPolicy: PlayerMatchGenderPolicy;
  requiredGender: PlayerMatchingGender | null;
  participationFee: number;
}

export interface PlayerMatchDraftDetails {
  id: string;
  title: string;
  description: string | null;
  branchId: string;
  branchName: string;
  bookingId: string | null;
  matchDate: string | null;
  startTime: string | null;
  endTime: string | null;
  gameType: string | null;
  minimumRating: number | null;
  maximumRating: number | null;
  genderPolicy: string | null;
  requiredGender: PlayerMatchingGender | null;
  maxPlayers: number;
  feePerPlayer: number;
  status: string;
}

export interface PlayerMatchLifecycleResponse {
  id: string;
  status: string;
  message: string;
}

export type PlayerMatchSort = 'latest' | 'oldest' | 'match_date_asc' | 'match_date_desc';

export interface PlayerMatchSearchParams {
  keyword?: string;
  matchDate?: string;
  startTime?: string;
  endTime?: string;
  skillLevel?: PlayerMatchSkillLevel;
  genderPreference?: PlayerMatchGenderPreference;
  branchId?: string;
  sortBy?: PlayerMatchSort;
  page: number;
  pageSize: number;
}

export interface PlayerMatchListItem {
  id: string;
  title: string;
  branchId: string;
  bookingId: string | null;
  branchName: string;
  courtName: string;
  matchDate: string;
  startTime: string;
  endTime: string;
  skillLevel: string;
  genderPreference: string;
  maxPlayers: number;
  currentPlayers: number;
  remainingSlots: number;
  feePerPlayer: number;
  status: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

export interface JoinPlayerMatchResponse {
  matchId: string;
  joinRequestId: string;
  status: string;
  message: string;
}

export interface JoinPlayerMatchVariables {
  matchId: string;
  message?: string;
}

export interface HostedPlayerMatch {
  id: string;
  title: string;
  branchId: string;
  branchName: string;
  courtId: string | null;
  courtName: string | null;
  matchDate: string | null;
  startTime: string | null;
  endTime: string | null;
  skillLevel: string;
  genderPreference: string;
  maxPlayers: number;
  currentPlayers: number;
  remainingSlots: number;
  feePerPlayer: number | null;
  status: string;
  pendingRequestCount: number;
  isFull: boolean;
}

export interface PlayerMatchJoinRequest {
  requestId: string;
  matchId: string;
  userId: string;
  fullName: string | null;
  phoneNumber?: string | null;
  skillLevel?: PlayerMatchSkillLevel | null;
  gender?: PlayerMatchingGender | null;
  preferredStartTime?: string | null;
  preferredEndTime?: string | null;
  status: string;
  requestedAt: string;
  message?: string | null;
  rejectionReason?: string | null;
}

export interface ProcessJoinRequestVariables {
  matchId: string;
  requestId: string;
  fullName: string;
}

export interface ParticipatingPlayerMatch {
  matchId: string;
  title: string;
  branchId: string;
  branchName: string;
  courtId: string | null;
  courtName: string | null;
  matchDate: string;
  startTime: string;
  endTime: string;
  skillLevel: string;
  genderPreference: string;
  maxPlayers: number;
  currentPlayers: number;
  remainingSlots: number;
  feePerPlayer: number | null;
  matchStatus: string;
  participationStatus: string;
  requestId: string | null;
  requestedAt: string | null;
  createdByName: string;
  canCancelRequest: boolean;
}

export interface HostedPlayerMatchesParams {
  status?: string;
  keyword?: string;
  matchDate?: string;
  page: number;
  pageSize: number;
}

export interface ParticipatingPlayerMatchesParams {
  participationStatus?: string;
  matchStatus?: string;
  fromDate?: string;
  page: number;
  pageSize: number;
}

export interface PlayerMatchParticipant {
  userId: string;
  fullName: string;
  phoneNumber?: string | null;
  role: string;
  status: string;
  joinedAt: string;
}

export type PlayerMatchingGender = 'MALE' | 'FEMALE' | 'OTHER';

export interface PlayerMatchingProfile {
  currentRating: number;
  ratingBand: string;
  ratingConfidence: number;
  ratingSource: string;
  matchesPlayed: number;
  gender: PlayerMatchingGender | null;
  isProfilePublic: boolean;
  isMatchingEnabled: boolean;
}

export interface UpdatePlayerMatchingProfileRequest {
  currentRating: number;
  gender: PlayerMatchingGender | null;
  isProfilePublic: boolean;
  isMatchingEnabled: boolean;
}

export interface PlayerMatchPreferenceWeights {
  dateWeight: number;
  skillWeight: number;
  timeWeight: number;
  branchWeight: number;
  genderWeight: number;
}

export interface PlayerMatchPreferences {
  preferences: PlayerMatchPreferenceWeights | null;
  branchIds: string[];
  preferredStartTime: string | null;
  preferredEndTime: string | null;
  minimumTimeOverlapMinutes: number;
  maximumParticipationFee: number | null;
}

export interface UpdatePlayerMatchPreferencesRequest extends PlayerMatchPreferences {
  preferences: PlayerMatchPreferenceWeights;
}

export interface PlayerMatchScoringCriteria {
  keyword?: string;
  skillLevel?: PlayerMatchSkillLevel;
  genderPreference?: PlayerMatchGenderPreference;
  startTime?: string;
  endTime?: string;
  branchIds: string[];
  matchDate?: string;
  preferredStartTime?: string;
  preferredEndTime?: string;
  minimumTimeOverlapMinutes?: number;
  gameTypes?: PlayerMatchGameType[];
  maximumParticipationFee?: number | null;
  preferences: PlayerMatchPreferenceWeights;
}

export interface PersonalizedPlayerMatchSearchRequest extends PlayerMatchScoringCriteria {
  saveAsDefault: boolean;
  page: number;
  pageSize: number;
}

export interface PlayerMatchScoreBreakdown {
  dateScore: number;
  dateContribution?: number;
  skillScore: number;
  timeScore: number;
  branchScore: number;
  genderScore: number;
  skillContribution?: number;
  timeContribution?: number;
  branchContribution?: number;
  genderContribution?: number;
}

export interface PersonalizedPlayerMatch {
  roomId: string;
  roomCode: string;
  title: string;
  branchId: string;
  branchName: string;
  courtName: string;
  courtReservationStatus: string;
  matchDate: string;
  startTime: string;
  endTime: string;
  gameType: PlayerMatchGameType;
  minimumRating: number;
  maximumRating: number;
  currentPlayerCount: number;
  requiredPlayerCount: number;
  availableSlots: number;
  participationFee: number;
  matchScore: number;
  matchLevel: string;
  scoreBreakdown: PlayerMatchScoreBreakdown;
  weights?: PlayerMatchPreferenceWeights;
  reasons: string[];
  warnings: string[];
  joinRequestStatus: string | null;
}

export interface PersonalizedPlayerMatchSearchResponse {
  items: PersonalizedPlayerMatch[];
  appliedWeights: PlayerMatchPreferenceWeights;
}

export interface PlayerMatchJoinPreview {
  id: string;
  title: string;
  branchName: string;
  courtName: string | null;
  matchDate: string;
  startTime: string;
  endTime: string;
  matchLabel: string;
  currentPlayers: number;
  maxPlayers: number;
  feePerPlayer: number;
}

export interface PlayerMatchDetail {
  id: string;
  title: string;
  description: string | null;
  branchId: string;
  bookingId: string | null;
  branchName: string;
  city: string;
  district: string;
  courtName: string | null;
  matchDate: string | null;
  startTime: string | null;
  endTime: string | null;
  skillLevel: string;
  genderPreference: string;
  gameType?: string | null;
  minimumRating?: number | null;
  maximumRating?: number | null;
  genderPolicy?: string | null;
  requiredGender?: PlayerMatchingGender | null;
  maxPlayers: number;
  currentPlayers: number;
  remainingSlots: number;
  feePerPlayer: number;
  status: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  participantCount: number;
  isFull: boolean;
  canJoin: boolean;
  participants: PlayerMatchParticipant[];
}

export type PlayerMatchListResponse = ApiSuccessResponse<PlayerMatchListItem[]>;

export interface MatchHost {
  id: string;
  name: string;
  avatar: string;
  phone?: string;
  skillLevel?: SkillLevel;
}

export interface MatchItem {
  id: string;
  host: MatchHost;
  branchId: string;
  branchName: string;
  courtId: string;
  courtName: string;
  date: string; // ISO date string: YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  skillLevel: SkillLevel;
  gender: MatchGender;
  currentPlayers: number;
  requiredPlayers: number;
  remainingSlots: number;
  status: MatchStatus;
  description: string;
  feePerPlayer?: number;
  createdAt?: string;
}

export interface PlayerMatchingFilterParams {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  branchId?: string;
  matchDate?: string;
  skillLevel?: string;
  gender?: string;
  availableSlots?: number;
  status?: string;
}

export type PlayerMatchingResponse = ApiResponse<MatchItem[]>;
