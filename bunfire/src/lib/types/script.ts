// bunfire/src/lib/types/script.ts
import type { prompt as cliffyPrompt } from '@cliffy/prompt';

// A generic prompt function type
export type PromptFunction = typeof cliffyPrompt;

// The context object passed to each script
export interface ScriptContext {
  prompt: PromptFunction;
}

// The shape of a script function
export type ScriptFunction = (context: ScriptContext) => Promise<unknown>;
