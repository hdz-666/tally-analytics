import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { message } from "antd";
import { isAxiosError } from "axios";
import { folderAnalysisApi } from "@/services/folderAnalysisApi";
import type {
  DealerDecision,
  FolderAnalysisFilters,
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

// A link changes which folders count towards a party, so refetch.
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

export const useLinkDealer = () =>
  useMatchMutation(
    (d: DealerDecision) => folderAnalysisApi.link(d),
    "Dealer linked",
    "Could not link the dealer.",
  );

export const useRejectParty = () =>
  useMatchMutation(
    (d: DealerDecision) => folderAnalysisApi.reject(d),
    "Match rejected",
    "Could not reject the match.",
  );

export const useResetDealer = () =>
  useMatchMutation(
    (dealerId: number) => folderAnalysisApi.reset(dealerId),
    "Link reset",
    "Could not reset the link.",
  );
