import { useQuery } from '@tanstack/react-query';
import { getMyBranches } from '@/services/branch';
import { QUERY_KEYS } from './useBranches';
import type { BranchLookupResponse } from '@/types/branch';
import type { ApiErrorShape } from '@/types/api';

export { QUERY_KEYS };

export const useMyBranches = (enabled = true) => {
  return useQuery<BranchLookupResponse[], ApiErrorShape>({
    queryKey: QUERY_KEYS.MY_BRANCHES,
    queryFn: ({ signal }) => getMyBranches(signal),
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: (failures, error) => failures < 1 && (error.status === 0 || error.status >= 500),
  });
};
