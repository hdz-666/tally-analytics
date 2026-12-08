import api from "./api";
import type {
  FolderAnalysis,
  FolderAnalysisFilters,
  MatchDecision,
} from "@/models/folderAnalysis";

export const folderAnalysisApi = {
  get: (params?: FolderAnalysisFilters) =>
    api.get<FolderAnalysis>("/folder-analysis", { params }).then((r) => r.data),

  confirm: (d: MatchDecision) =>
    api.put("/folder-analysis/matches", d).then(() => undefined),

  reject: (d: MatchDecision) =>
    api.post("/folder-analysis/matches/reject", d).then(() => undefined),

  reset: (retailer: string) =>
    api
      .delete("/folder-analysis/matches", { params: { retailer } })
      .then(() => undefined),
};
