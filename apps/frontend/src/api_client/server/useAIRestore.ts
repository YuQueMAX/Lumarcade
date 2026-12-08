import {
  aiRestoreKeys,
  endpoints,
  pollWhile,
  type AIRestoreConfig,
  type AIRestoreConfigPatch,
  type AIRestoreJobStatus,
  type AIRestoreStartRequest,
} from "@librephotos/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../api";

export const useAIRestoreConfigQuery = (enabled = true) =>
  useQuery<AIRestoreConfig>({
    queryKey: aiRestoreKeys.config(),
    queryFn: () => endpoints.fetchAIRestoreConfig(apiClient),
    enabled,
    staleTime: 60_000,
  });

export const useUpdateAIRestoreConfigMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: AIRestoreConfigPatch) => endpoints.updateAIRestoreConfig(apiClient, patch),
    onSuccess: next => {
      queryClient.setQueryData(aiRestoreKeys.config(), next);
    },
  });
};

export const useTestAIRestoreMutation = () =>
  useMutation({
    mutationFn: (comfyuiUrl?: string) => endpoints.testAIRestoreConnection(apiClient, comfyuiUrl),
  });

export const useStartAIRestoreMutation = () =>
  useMutation({
    mutationFn: (payload: AIRestoreStartRequest) => endpoints.startAIRestore(apiClient, payload),
  });

export const useAIRestoreJobQuery = (jobId: string | null) =>
  useQuery<AIRestoreJobStatus>({
    queryKey: aiRestoreKeys.job(jobId),
    queryFn: () => endpoints.fetchAIRestoreJobStatus(apiClient, jobId ?? ""),
    enabled: !!jobId,
    refetchInterval: pollWhile<AIRestoreJobStatus>(data => !data.finished, false),
  });
