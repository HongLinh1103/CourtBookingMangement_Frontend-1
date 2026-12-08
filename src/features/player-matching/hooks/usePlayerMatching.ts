import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { playerMatchingApi } from '../api/player-matching.api';
import type {
  CreatePlayerMatchRequest,
  HostedPlayerMatchesParams,
  JoinPlayerMatchResponse,
  JoinPlayerMatchVariables,
  ProcessJoinRequestVariables,
  PlayerMatchSearchParams,
  ParticipatingPlayerMatchesParams,
  PlayerMatchingFilterParams,
  UpdatePlayerMatchPreferencesRequest,
  UpdatePlayerMatchingProfileRequest,
  PlayerMatchDraftRequest,
  PersonalizedPlayerMatchSearchRequest,
} from '../types/player-matching.types';
import { BOOKING_QUERY_KEYS } from '@/features/bookings/api/booking.query';

export const playerMatchingKeys = {
  all: ['player-matching'] as const,
  featured: () => [...playerMatchingKeys.all, 'featured'] as const,
  lists: () => [...playerMatchingKeys.all, 'list'] as const,
  list: (filters: Omit<PlayerMatchingFilterParams, 'pageNumber'>) =>
    [...playerMatchingKeys.all, 'list', filters] as const,
};

export const playerMatchKeys = {
  all: ['player-matches'] as const,
  lists: () => [...playerMatchKeys.all, 'list'] as const,
  list: (params: PlayerMatchSearchParams) => [...playerMatchKeys.lists(), params] as const,
  details: () => [...playerMatchKeys.all, 'detail'] as const,
  detail: (id: string) => [...playerMatchKeys.details(), id] as const,
  draftDetail: (id: string) => [...playerMatchKeys.all, 'draft-detail', id] as const,
  hostedRoot: () => [...playerMatchKeys.all, 'hosted'] as const,
  hosted: (params: HostedPlayerMatchesParams) => [...playerMatchKeys.hostedRoot(), params] as const,
  joinRequests: (matchId: string, status?: string) =>
    [...playerMatchKeys.all, 'join-requests', matchId, status] as const,
  participatingRoot: () => [...playerMatchKeys.all, 'participating'] as const,
  participating: (params: ParticipatingPlayerMatchesParams) =>
    [...playerMatchKeys.participatingRoot(), params] as const,
  profile: () => [...playerMatchKeys.all, 'profile'] as const,
  preferences: () => [...playerMatchKeys.all, 'preferences'] as const,
};

const invalidateRoomLifecycleQueries = (queryClient: ReturnType<typeof useQueryClient>) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: playerMatchKeys.hostedRoot() }),
    queryClient.invalidateQueries({ queryKey: playerMatchKeys.lists() }),
    queryClient.invalidateQueries({ queryKey: playerMatchKeys.details() }),
    queryClient.invalidateQueries({ queryKey: playerMatchingKeys.all }),
  ]);

export const usePlayerMatchDraftDetails = (id?: string, enabled = true) =>
  useQuery({
    queryKey: playerMatchKeys.draftDetail(id ?? ''),
    queryFn: ({ signal }) => playerMatchingApi.getPlayerMatchDraftDetails(id ?? '', signal),
    enabled: Boolean(id?.trim()) && enabled,
    retry: false,
  });

export const useCreatePlayerMatchDraft = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: PlayerMatchDraftRequest) =>
      playerMatchingApi.createPlayerMatchDraft(payload),
    retry: false,
    onSuccess: () => invalidateRoomLifecycleQueries(queryClient),
  });
};

export const useUpdatePlayerMatchDraft = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: PlayerMatchDraftRequest }) =>
      playerMatchingApi.updatePlayerMatchDraft(id, payload),
    retry: false,
    onSuccess: (_result, { id }) =>
      Promise.all([
        invalidateRoomLifecycleQueries(queryClient),
        queryClient.invalidateQueries({ queryKey: playerMatchKeys.draftDetail(id) }),
      ]),
  });
};

export const usePublishPlayerMatchDraft = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => playerMatchingApi.publishPlayerMatchDraft(id),
    retry: false,
    onSuccess: () => Promise.all([
      invalidateRoomLifecycleQueries(queryClient),
      queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_KEYS.myBookings() }),
    ]),
  });
};

export const useSetRoomLock = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: playerMatchingApi.setRoomLock,
    retry: false,
    onSuccess: () => invalidateRoomLifecycleQueries(queryClient),
  });
};

export const useCancelPlayerMatch = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => playerMatchingApi.cancelPlayerMatch(id),
    retry: false,
    onSuccess: () => Promise.all([
      invalidateRoomLifecycleQueries(queryClient),
      queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_KEYS.myBookings() }),
    ]),
  });
};

export const usePlayerMatchingProfile = (enabled = true) =>
  useQuery({
    queryKey: playerMatchKeys.profile(),
    queryFn: ({ signal }) => playerMatchingApi.getPlayerMatchingProfile(signal),
    enabled,
    retry: false,
  });

export const usePlayerMatchPreferences = (enabled = true) =>
  useQuery({
    queryKey: playerMatchKeys.preferences(),
    queryFn: ({ signal }) => playerMatchingApi.getPlayerMatchPreferences(signal),
    enabled,
    retry: false,
  });

export const usePersonalizedPlayerMatchSearch = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: PersonalizedPlayerMatchSearchRequest) =>
      playerMatchingApi.searchPersonalizedPlayerMatches(request),
    retry: false,
    onSuccess: (_response, request) =>
      request.saveAsDefault
        ? queryClient.invalidateQueries({ queryKey: playerMatchKeys.preferences() })
        : undefined,
  });
};

export const useUpdatePlayerMatchingProfile = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdatePlayerMatchingProfileRequest) =>
      playerMatchingApi.updatePlayerMatchingProfile(payload),
    retry: false,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: playerMatchKeys.profile() }),
  });
};

export const useUpdatePlayerMatchPreferences = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdatePlayerMatchPreferencesRequest) =>
      playerMatchingApi.updatePlayerMatchPreferences(payload),
    retry: false,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: playerMatchKeys.preferences() }),
  });
};

export const usePlayerMatches = (params: PlayerMatchSearchParams, enabled = true) =>
  useQuery({
    queryKey: playerMatchKeys.list(params),
    queryFn: ({ signal }) => playerMatchingApi.getPlayerMatches(params, signal),
    enabled,
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

export const usePlayerMatchDetail = (id?: string) => {
  const viewerId = useAuthStore((state) => state.user?.id ?? null);
  return useQuery({
    queryKey: [...playerMatchKeys.detail(id ?? ''), viewerId],
    queryFn: ({ signal }) => playerMatchingApi.getPlayerMatchDetail(id ?? '', signal),
    enabled: Boolean(id?.trim()),
  });
};

export const useHostedPlayerMatches = (params: HostedPlayerMatchesParams, enabled = true) =>
  useQuery({
    queryKey: playerMatchKeys.hosted(params),
    queryFn: ({ signal }) => playerMatchingApi.getHostedPlayerMatches(params, signal),
    enabled,
    placeholderData: keepPreviousData,
  });

export const usePlayerMatchJoinRequests = (matchId?: string, status?: string, enabled = true) =>
  useQuery({
    queryKey: playerMatchKeys.joinRequests(matchId ?? '', status),
    queryFn: ({ signal }) =>
      playerMatchingApi.getPlayerMatchJoinRequests(matchId ?? '', status, signal),
    enabled: Boolean(matchId?.trim()) && enabled,
  });

const invalidateJoinRequestQueries = (
  queryClient: ReturnType<typeof useQueryClient>,
  matchId: string,
) =>
  Promise.all([
    queryClient.invalidateQueries({
      queryKey: playerMatchKeys.joinRequests(matchId, 'PENDING'),
    }),
    queryClient.invalidateQueries({ queryKey: playerMatchKeys.hostedRoot() }),
    queryClient.invalidateQueries({ queryKey: playerMatchKeys.detail(matchId) }),
    queryClient.invalidateQueries({ queryKey: playerMatchKeys.participatingRoot() }),
    queryClient.invalidateQueries({ queryKey: playerMatchKeys.lists() }),
    queryClient.invalidateQueries({ queryKey: playerMatchingKeys.lists() }),
    queryClient.invalidateQueries({ queryKey: playerMatchingKeys.featured() }),
  ]);

export const useApproveJoinRequest = () => {
  const queryClient = useQueryClient();

  return useMutation<{ isFull: boolean }, unknown, ProcessJoinRequestVariables>({
    mutationFn: (variables) => playerMatchingApi.approvePlayerMatchJoinRequest(variables),
    retry: false,
    onSuccess: (_result, { matchId }) => invalidateJoinRequestQueries(queryClient, matchId),
    onError: (_error, { matchId }) => invalidateJoinRequestQueries(queryClient, matchId),
  });
};

export const useRejectJoinRequest = () => {
  const queryClient = useQueryClient();

  return useMutation<void, unknown, ProcessJoinRequestVariables>({
    mutationFn: (variables) => playerMatchingApi.rejectPlayerMatchJoinRequest(variables),
    retry: false,
    onSuccess: (_result, { matchId }) => invalidateJoinRequestQueries(queryClient, matchId),
    onError: (_error, { matchId }) => invalidateJoinRequestQueries(queryClient, matchId),
  });
};

export const useParticipatingPlayerMatches = (
  params: ParticipatingPlayerMatchesParams,
  enabled = true,
) =>
  useQuery({
    queryKey: playerMatchKeys.participating(params),
    queryFn: ({ signal }) => playerMatchingApi.getParticipatingPlayerMatches(params, signal),
    enabled,
    placeholderData: keepPreviousData,
  });

export const useJoinPlayerMatch = () => {
  const queryClient = useQueryClient();

  return useMutation<JoinPlayerMatchResponse, unknown, JoinPlayerMatchVariables>({
    mutationFn: (variables) => playerMatchingApi.joinPlayerMatch(variables),
    retry: false,
    onSuccess: (_result, { matchId }) => invalidateJoinRequestQueries(queryClient, matchId),
    onError: (_error, { matchId }) => invalidateJoinRequestQueries(queryClient, matchId),
  });
};

export const useCancelPlayerMatchJoinRequest = () => {
  const queryClient = useQueryClient();

  return useMutation<JoinPlayerMatchResponse, unknown, string>({
    mutationFn: (matchId) => playerMatchingApi.cancelPlayerMatchJoinRequest(matchId),
    retry: false,
    onSuccess: (_result, matchId) => invalidateJoinRequestQueries(queryClient, matchId),
    onError: (_error, matchId) => invalidateJoinRequestQueries(queryClient, matchId),
  });
};

/**
 * Hook to retrieve preview of latest active matches (status=OPEN, pageSize=3)
 * Endpoint: GET /api/player-matching?status=OPEN&pageSize=3
 */
export const useFeaturedMatches = () => {
  return useQuery({
    queryKey: playerMatchingKeys.featured(),
    queryFn: () => playerMatchingApi.getMatches({ status: 'OPEN', pageSize: 3, pageNumber: 1 }),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
};

/**
 * Hook to retrieve discoverable matches with infinite scrolling support
 * Endpoint: GET /api/player-matching
 */
export const useMatches = (filters: Omit<PlayerMatchingFilterParams, 'pageNumber'>) => {
  return useInfiniteQuery({
    queryKey: playerMatchingKeys.list(filters),
    queryFn: ({ pageParam = 1 }) =>
      playerMatchingApi.getMatches({
        ...filters,
        pageNumber: pageParam,
        pageSize: filters.pageSize ?? 6,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      if (lastPage.success && lastPage.metadata?.hasNextPage) {
        return (lastPage.metadata.pageNumber ?? 1) + 1;
      }
      return undefined;
    },
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
};

/**
 * Hook to request joining a match
 */
export const useJoinMatch = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      matchId,
      payload,
    }: {
      matchId: string;
      payload: { note?: string; phone?: string; skillLevel?: string };
    }) => playerMatchingApi.requestJoinMatch(matchId, payload),
    onSuccess: (_data, variables) => {
      // Invalidate match queries to refresh player count
      queryClient.invalidateQueries({ queryKey: playerMatchingKeys.all });
      queryClient.invalidateQueries({ queryKey: playerMatchKeys.lists() });
      queryClient.invalidateQueries({ queryKey: playerMatchKeys.detail(variables.matchId) });
    },
  });
};

export const useCreatePlayerMatch = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreatePlayerMatchRequest) => playerMatchingApi.createPlayerMatch(payload),
    retry: false,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: playerMatchingKeys.all }),
        queryClient.invalidateQueries({ queryKey: playerMatchKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_KEYS.myBookings() }),
      ]);
    },
    onError: async (error: { status?: number }) => {
      if (error.status === 404 || error.status === 409) {
        await queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_KEYS.myBookings() });
      }
    },
  });
};
