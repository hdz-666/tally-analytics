import api from "./api";
import type {
  DealerDecision,
  FolderAnalysis,
  FolderAnalysisFilters,
} from "@/models/folderAnalysis";

export const folderAnalysisApi = {
  get: (params?: FolderAnalysisFilters) =>
    api.get<FolderAnalysis>("/folder-analysis", { params }).then((r) => r.data),

  link: ({ dealer_id, party_name }: DealerDecision) =>
    api
      .put(`/folder-analysis/dealers/${dealer_id}/link`, { party_name })
      .then(() => undefined),

  reject: ({ dealer_id, party_name }: DealerDecision) =>
    api
      .post(`/folder-analysis/dealers/${dealer_id}/reject`, { party_name })
      .then(() => undefined),

  reset: (dealerId: number) =>
    api
      .delete(`/folder-analysis/dealers/${dealerId}/link`)
      .then(() => undefined),
};
