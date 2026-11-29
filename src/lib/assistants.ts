export const assistants = [
  { id: "ramu", name: "Ramu Kaaka", symbol: "R", color: "#dceb85" },
  { id: "stayce", name: "Stayce", symbol: "S", color: "#d0c3ff" },
  { id: "groot", name: "Groot", symbol: "G", color: "#9fddc7" },
] as const;
export type AssistantId = typeof assistants[number]["id"];
export function isAssistantId(value: unknown): value is AssistantId {
  return assistants.some((assistant) => assistant.id === value);
}
