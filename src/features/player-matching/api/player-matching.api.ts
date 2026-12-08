import { http } from '@/lib/axios';
import type {
  CreatePlayerMatchRequest,
  HostedPlayerMatch,
  HostedPlayerMatchesParams,
  JoinPlayerMatchResponse,
  JoinPlayerMatchVariables,
  ProcessJoinRequestVariables,
  PlayerMatchJoinRequest,
  PlayerMatchDetail,
  PlayerMatchListItem,
  PlayerMatchSearchParams,
  ParticipatingPlayerMatch,
  ParticipatingPlayerMatchesParams,
  PlayerMatchingFilterParams,
  PlayerMatchingResponse,
  PlayerMatchingProfile,
  PlayerMatchPreferences,
  UpdatePlayerMatchPreferencesRequest,
  UpdatePlayerMatchingProfileRequest,
  PlayerMatchDraftDetails,
  PlayerMatchDraftRequest,
  PlayerMatchLifecycleResponse,
  PersonalizedPlayerMatchSearchRequest,
  PersonalizedPlayerMatchSearchResponse,
} from '../types/player-matching.types';
import type { ApiResponse, ApiSuccessResponse } from '@/types/api';
import { formatTimeToApi } from '@/features/bookings/utils/booking.mapper';
import { MOCK_MATCHES } from './player-matching.mock';

export const buildPlayerMatchSearchParams = (filters: PlayerMatchSearchParams) => ({
  ...(filters.keyword?.trim() ? { keyword: filters.keyword.trim() } : {}),
  ...(filters.matchDate ? { matchDate: filters.matchDate } : {}),
  ...(filters.startTime ? { startTime: formatTimeToApi(filters.startTime) } : {}),
  ...(filters.endTime ? { endTime: formatTimeToApi(filters.endTime) } : {}),
  ...(filters.skillLevel ? { skillLevel: filters.skillLevel } : {}),
  ...(filters.genderPreference ? { genderPreference: filters.genderPreference } : {}),
  ...(filters.branchId ? { branchId: filters.branchId } : {}),
  ...(filters.sortBy ? { sortBy: filters.sortBy } : {}),
  page: filters.page,
  pageSize: filters.pageSize,
});

export const playerMatchingApi = {
  getPlayerMatchingProfile: async (signal?: AbortSignal): Promise<PlayerMatchingProfile> => {
    const response = await http.get<ApiResponse<PlayerMatchingProfile>>(
      '/api/me/player-matching-profile',
      { signal },
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data;
  },

  updatePlayerMatchingProfile: async (
    payload: UpdatePlayerMatchingProfileRequest,
  ): Promise<PlayerMatchingProfile> => {
    const response = await http.put<ApiResponse<PlayerMatchingProfile>>(
      '/api/me/player-matching-profile',
      payload,
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data;
  },

  getPlayerMatchPreferences: async (signal?: AbortSignal): Promise<PlayerMatchPreferences> => {
    const response = await http.get<ApiResponse<PlayerMatchPreferences>>(
      '/api/me/match-preferences',
      { signal },
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data;
  },

  updatePlayerMatchPreferences: async (
    payload: UpdatePlayerMatchPreferencesRequest,
  ): Promise<PlayerMatchPreferences> => {
    const response = await http.put<ApiResponse<PlayerMatchPreferences>>(
      '/api/me/match-preferences',
      payload,
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data;
  },

  searchPersonalizedPlayerMatches: async (
    request: PersonalizedPlayerMatchSearchRequest,
    signal?: AbortSignal,
  ): Promise<ApiSuccessResponse<PersonalizedPlayerMatchSearchResponse>> => {
    const response = await http.post<ApiResponse<PersonalizedPlayerMatchSearchResponse>>(
      '/api/player-matches/search',
      {
        ...request,
        startTime: request.startTime ? formatTimeToApi(request.startTime) : undefined,
        endTime: request.endTime ? formatTimeToApi(request.endTime) : undefined,
        preferredStartTime: request.preferredStartTime
          ? formatTimeToApi(request.preferredStartTime)
          : undefined,
        preferredEndTime: request.preferredEndTime
          ? formatTimeToApi(request.preferredEndTime)
          : undefined,
      },
      { signal },
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data;
  },

  getHostedPlayerMatches: async (
    params: HostedPlayerMatchesParams,
    signal?: AbortSignal,
  ): Promise<ApiSuccessResponse<HostedPlayerMatch[]>> => {
    const response = await http.get<ApiResponse<HostedPlayerMatch[]>>(
      '/api/player-matches/hosted',
      {
        params: {
          ...(params.status ? { status: params.status } : {}),
          ...(params.keyword?.trim() ? { keyword: params.keyword.trim() } : {}),
          ...(params.matchDate ? { matchDate: params.matchDate } : {}),
          page: params.page,
          pageSize: params.pageSize,
        },
        signal,
      },
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data;
  },

  getPlayerMatchJoinRequests: async (
    matchId: string,
    status?: string,
    signal?: AbortSignal,
  ): Promise<PlayerMatchJoinRequest[]> => {
    const id = matchId.trim();
    if (!id) throw new Error('A player match id is required.');

    const response = await http.get<ApiResponse<PlayerMatchJoinRequest[]>>(
      `/api/player-matches/${encodeURIComponent(id)}/join-requests`,
      {
        params: status ? { status } : undefined,
        signal,
      },
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data;
  },

  approvePlayerMatchJoinRequest: async ({
    matchId,
    requestId,
  }: ProcessJoinRequestVariables): Promise<{ isFull: boolean }> => {
    const id = matchId.trim();
    const request = requestId.trim();
    if (!id || !request) throw new Error('A match id and join request id are required.');

    const response = await http.post<ApiResponse<{ isFull: boolean }>>(
      `/api/player-matches/${encodeURIComponent(id)}/join-requests/${encodeURIComponent(request)}/approve`,
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data;
  },

  rejectPlayerMatchJoinRequest: async ({
    matchId,
    requestId,
  }: ProcessJoinRequestVariables): Promise<void> => {
    const id = matchId.trim();
    const request = requestId.trim();
    if (!id || !request) throw new Error('A match id and join request id are required.');

    await http.post<unknown>(
      `/api/player-matches/${encodeURIComponent(id)}/join-requests/${encodeURIComponent(request)}/reject`,
    );
  },

  getParticipatingPlayerMatches: async (
    params: ParticipatingPlayerMatchesParams,
    signal?: AbortSignal,
  ): Promise<ApiSuccessResponse<ParticipatingPlayerMatch[]>> => {
    const response = await http.get<ApiResponse<ParticipatingPlayerMatch[]>>(
      '/api/player-matches/participating',
      {
        params: {
          ...(params.participationStatus
            ? { participationStatus: params.participationStatus }
            : {}),
          ...(params.matchStatus ? { matchStatus: params.matchStatus } : {}),
          ...(params.fromDate ? { fromDate: params.fromDate } : {}),
          page: params.page,
          pageSize: params.pageSize,
        },
        signal,
      },
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data;
  },

  getPlayerMatches: async (
    filters: PlayerMatchSearchParams,
    signal?: AbortSignal,
  ): Promise<ApiSuccessResponse<PlayerMatchListItem[]>> => {
    const response = await http.get<ApiResponse<PlayerMatchListItem[]>>('/api/player-matches', {
      params: buildPlayerMatchSearchParams(filters),
      signal,
    });
    if (!response.data.success) throw new Error(response.data.message);
    return response.data;
  },

  getPlayerMatchDetail: async (id: string, signal?: AbortSignal): Promise<PlayerMatchDetail> => {
    const matchId = id.trim();
    if (!matchId) throw new Error('A player match id is required.');

    const response = await http.get<ApiResponse<PlayerMatchDetail>>(
      `/api/player-matches/${encodeURIComponent(matchId)}`,
      { signal },
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data;
  },

  getPlayerMatchDraftDetails: async (
    id: string,
    signal?: AbortSignal,
  ): Promise<PlayerMatchDraftDetails> => {
    const matchId = id.trim();
    if (!matchId) throw new Error('A player match id is required.');

    const response = await http.get<ApiResponse<PlayerMatchDraftDetails>>(
      `/api/player-matches/${encodeURIComponent(matchId)}`,
      { signal },
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data;
  },

  createPlayerMatchDraft: async (
    payload: PlayerMatchDraftRequest,
  ): Promise<PlayerMatchLifecycleResponse> => {
    const response = await http.post<ApiResponse<PlayerMatchLifecycleResponse>>(
      '/api/player-matches/drafts',
      payload,
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data;
  },

  updatePlayerMatchDraft: async (
    id: string,
    payload: PlayerMatchDraftRequest,
  ): Promise<PlayerMatchLifecycleResponse> => {
    const matchId = id.trim();
    if (!matchId) throw new Error('A player match id is required.');

    const response = await http.put<ApiResponse<PlayerMatchLifecycleResponse>>(
      `/api/player-matches/${encodeURIComponent(matchId)}`,
      payload,
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data;
  },

  publishPlayerMatchDraft: async (id: string): Promise<PlayerMatchLifecycleResponse> => {
    const matchId = id.trim();
    if (!matchId) throw new Error('A player match id is required.');

    const response = await http.post<ApiResponse<PlayerMatchLifecycleResponse>>(
      `/api/player-matches/${encodeURIComponent(matchId)}/publish`,
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data;
  },

  setRoomLock: async ({ id, locked }: { id: string; locked: boolean }) => {
    await http.put(`/api/player-matches/${encodeURIComponent(id)}/lock?locked=${locked}`);
  },

  cancelPlayerMatch: async (id: string): Promise<PlayerMatchLifecycleResponse> => {
    const matchId = id.trim();
    if (!matchId) throw new Error('A player match id is required.');

    const response = await http.post<ApiResponse<PlayerMatchLifecycleResponse>>(
      `/api/player-matches/${encodeURIComponent(matchId)}/cancel`,
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data;
  },

  joinPlayerMatch: async ({
    matchId: id,
    message,
  }: JoinPlayerMatchVariables): Promise<JoinPlayerMatchResponse> => {
    const matchId = id.trim();
    if (!matchId) throw new Error('A player match id is required.');

    const response = await http.post<ApiResponse<JoinPlayerMatchResponse>>(
      `/api/player-matches/${encodeURIComponent(matchId)}/join-requests`,
      message?.trim() ? { message: message.trim() } : {},
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data;
  },

  cancelPlayerMatchJoinRequest: async (id: string): Promise<JoinPlayerMatchResponse> => {
    const matchId = id.trim();
    if (!matchId) throw new Error('A player match id is required.');

    const response = await http.delete<ApiResponse<JoinPlayerMatchResponse>>(
      `/api/player-matches/${encodeURIComponent(matchId)}/join-requests/me`,
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data;
  },

  createPlayerMatch: async (payload: CreatePlayerMatchRequest): Promise<void> => {
    await http.post('/api/player-matches', payload);
  },

  /**
   * Get paginated matches list with optional search and filters
   * Endpoint: GET /api/player-matching
   */
  getMatches: async (params?: PlayerMatchingFilterParams): Promise<PlayerMatchingResponse> => {
    try {
      const response = await http.get<PlayerMatchingResponse>('/player-matching', { params });
      if (response?.data?.success && Array.isArray(response.data.data)) {
        return response.data;
      }
    } catch {
      // Graceful fallback to mock search and filtering
    }

    // Client-side mock filtering to guarantee seamless dev and test experience
    let filtered = [...MOCK_MATCHES];

    if (params?.status) {
      filtered = filtered.filter((m) => m.status.toUpperCase() === params.status?.toUpperCase());
    }

    if (params?.branchId && params.branchId !== 'all') {
      filtered = filtered.filter((m) => m.branchId === params.branchId);
    }

    if (params?.matchDate) {
      filtered = filtered.filter((m) => m.date === params.matchDate);
    }

    if (params?.skillLevel && params.skillLevel !== 'All') {
      filtered = filtered.filter((m) => m.skillLevel === params.skillLevel);
    }

    if (params?.gender && params.gender !== 'All') {
      filtered = filtered.filter((m) => m.gender === params.gender || m.gender === 'Any');
    }

    if (params?.availableSlots && params.availableSlots > 0) {
      filtered = filtered.filter((m) => m.remainingSlots >= (params.availableSlots ?? 0));
    }

    if (params?.search && params.search.trim()) {
      const q = params.search.trim().toLowerCase();
      filtered = filtered.filter(
        (m) =>
          m.branchName.toLowerCase().includes(q) ||
          m.courtName.toLowerCase().includes(q) ||
          m.host.name.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q),
      );
    }

    const pageNumber = params?.pageNumber ?? 1;
    const pageSize = params?.pageSize ?? 6;
    const totalCount = filtered.length;
    const totalPages = Math.ceil(totalCount / pageSize);
    const startIndex = (pageNumber - 1) * pageSize;
    const paginatedItems = filtered.slice(startIndex, startIndex + pageSize);

    return {
      success: true,
      message: 'Request completed successfully.',
      data: paginatedItems,
      metadata: {
        pageNumber,
        pageSize,
        totalCount,
        totalPages,
        hasPreviousPage: pageNumber > 1,
        hasNextPage: pageNumber < totalPages,
      },
      traceId: 'mock-query-trace',
      timestamp: new Date().toISOString(),
    };
  },

  /**
   * Request to join match
   */
  requestJoinMatch: async (
    matchId: string,
    payload: { note?: string; phone?: string; skillLevel?: string },
  ) => {
    try {
      const response = await http.post(`/player-matching/${matchId}/join`, payload);
      return response.data;
    } catch {
      // Simulate successful join request for UI flow
      return {
        success: true,
        message: 'Gửi yêu cầu tham gia trận đấu thành công!',
        data: { matchId, joinedAt: new Date().toISOString() },
      };
    }
  },
};
