import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { message } from "antd";
import { isAxiosError } from "axios";
import { folderAnalysisApi } from "@/services/folderAnalysisApi";
import type {
  FolderAnalysisFilters,
  MatchDecision,
} from "@/models/folderAnalysis";

const errorDetail = (err: unknown, fallback: string) => {
  const detail = isAxiosError(err) ? err.response?.data?.detail : undefined;
  return typeof detail === "string" ? detail : fallback;
};

export const useFolderAnalysis = (params?: FolderAnalysisFilters) =>
  useQuery({
    queryKey: ["folder-analysis", params],
    queryFn: () => folderAnalysisApi.get(params),
  });

// A decision changes which folders count towards a party, so refetch.
const useMatchMutation = <T>(
  mutationFn: (v: T) => Promise<void>,
  success: string,
  failure: string,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      message.success(success);
      queryClient.invalidateQueries({ queryKey: ["folder-analysis"] });
    },
    onError: (err) => message.error(errorDetail(err, failure)),
  });
};

export const useConfirmMatch = () =>
  useMatchMutation(
    (d: MatchDecision) => folderAnalysisApi.confirm(d),
    "Match saved",
    "Could not save the match.",
  );

export const useRejectMatch = () =>
  useMatchMutation(
    (d: MatchDecision) => folderAnalysisApi.reject(d),
    "Match rejected",
    "Could not reject the match.",
  );

export const useResetMatch = () =>
  useMatchMutation(
    (retailer: string) => folderAnalysisApi.reset(retailer),
    "Match reset",
    "Could not reset the match.",
  );
