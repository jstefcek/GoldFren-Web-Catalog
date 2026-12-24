import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../services/authContext";
import { requestJson, retryRead } from "../services/apiClient";

export function useStatsAPI(endpointURL) {
  const { userInfo } = useAuth();
  const token = userInfo?.access_token;
  const query = useQuery({
    queryKey: ["catalog", "private", "metrics", userInfo?.raw.user.id, endpointURL],
    queryFn: ({ signal }) => requestJson(endpointURL, { signal, token }),
    enabled: Boolean(endpointURL && token),
    staleTime: 60_000,
    retry: retryRead,
  });

  return { data: query.data, loading: query.isPending, error: query.error, refetch: query.refetch };
}
