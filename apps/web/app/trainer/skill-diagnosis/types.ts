export const DIAGNOSIS_CATEGORIES = ["efficiency", "value", "waits", "scoring"] as const;
export type DiagnosisCategory = typeof DIAGNOSIS_CATEGORIES[number];
export const DIAGNOSIS_DIFFICULTIES = ["basic", "standard", "advanced"] as const;
export type DiagnosisDifficulty = typeof DIAGNOSIS_DIFFICULTIES[number];

export type DiagnosisQuestion = {
  id: string;
  category: DiagnosisCategory;
  difficulty: DiagnosisDifficulty;
  source: "beginner-iishanten" | "highest-score" | "seven-shape" | "chinitsu" | "score-beginner" | "score-hard";
  sourceKey: string;
  hand: string[];
  prompt: string;
  conditions: string[];
  choices: string[];
  correct: string[];
  multi: boolean;
  explanation: string;
  indicator?: string;
  winningTile?: string;
  melds?: { kind: string; tiles: string[] }[];
};

export type DiagnosisAnswer = { questionId: string; selected: string[]; elapsedMs?: number };
