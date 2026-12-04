import { endpoints, photoGridKeys, photoKeys } from "@librephotos/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../api";

export function useSetPhotoCoverMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ photoId, seconds }: { photoId: string; seconds: number }) =>
      endpoints.savePhotoCover(apiClient, photoId, { seconds }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: photoKeys.all }),
        queryClient.invalidateQueries({ queryKey: photoGridKeys.all }),
      ]),
  });
}
