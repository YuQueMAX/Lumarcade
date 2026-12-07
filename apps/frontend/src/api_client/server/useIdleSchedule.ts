import { endpoints, type IdleSchedulePatch, type IdleScheduleStatus } from "@librephotos/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../api";

const IDLE_SCHEDULE_KEY = ["admin", "idle-schedule"] as const;

export const useIdleScheduleQuery = () =>
  useQuery<IdleScheduleStatus>({
    queryKey: IDLE_SCHEDULE_KEY,
    queryFn: () => endpoints.fetchIdleSchedule(apiClient),
    staleTime: 30_000,
  });

export const useUpdateIdleScheduleMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: IdleSchedulePatch) => endpoints.updateIdleSchedule(apiClient, patch),
    onSuccess: next => {
      queryClient.setQueryData(IDLE_SCHEDULE_KEY, next);
    },
  });
};
