import { analyzeCheckerBeta, type CheckerBetaInput } from "@mahjong-trainer/mahjong-core";

self.onmessage = (event: MessageEvent<CheckerBetaInput>) => {
  try {
    self.postMessage({ results: analyzeCheckerBeta(event.data) });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : "解析できませんでした。" });
  }
};
