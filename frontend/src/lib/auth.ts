"use client";
import { useQuery,useQueryClient } from "@tanstack/react-query";
import { api,ApiError } from "./api";
import { useHydrated } from "./hydration";
export type CurrentUser = {
  id?: string;
  _id?: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: string;
};
export function useCurrentUser() {
  const hydrated = useHydrated();
  const client=useQueryClient();
  const cachedError=client.getQueryState(['current-user'])?.error;
  const rateLimited=cachedError instanceof ApiError&&cachedError.status===429;
  const query = useQuery({
    queryKey: ["current-user"],
    queryFn: async ({ signal }) => {
      const user = await api<CurrentUser | null>('/auth/session', { signal });
      return user?.role === "customer" ? user : null;
    },
    retry: false,
    staleTime: 60000,
    enabled: hydrated&&!rateLimited,
    refetchOnMount:query=>!coolingDown(query.state.error),
    refetchOnWindowFocus:query=>!coolingDown(query.state.error),
  });
  // Browser-cached account data must not replace server HTML during hydration.
  return {
    ...query,
    data: hydrated ? (query.data?.role === "customer" ? query.data : null) : undefined,
    error: hydrated ? query.error : null,
    isPending: !hydrated || query.isPending,
    isError: hydrated && query.isError,
    isSuccess: hydrated && query.isSuccess,
  };
}
function coolingDown(error:unknown){return error instanceof ApiError&&error.status===429&&(error.retryAt??0)>Date.now();}
