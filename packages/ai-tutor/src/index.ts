// Client-safe entry (@cp/ai-tutor): types, schemas, prompts and the offline engine.
// Never import @google/genai or read GEMINI_API_KEY here; that lives in ./server only (DR-W3-002).
export * from "./offline/deterministic-hint-engine.ts";
export * from "./prompts/index.ts";
export * from "./schema.ts";
export * from "./tools/index.ts";
