import { normalizeAccess } from "../domain/library";
import { trainingHistory } from "../domain/stats";
export const KEY = "smartfitness.v1";
export function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    const history = Array.isArray(raw.history) ? raw.history : [];
    return {
      ...normalizeAccess({ ...raw, history: trainingHistory(history) }),
      history,
      settings: { overlay: true, speech: false, volume: 0.7, ...raw.settings },
    };
  } catch {
    return {
      ...normalizeAccess(),
      history: [],
      settings: { overlay: true, speech: false, volume: 0.7 },
    };
  }
}
export function persist(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}
