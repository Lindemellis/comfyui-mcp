import { existsSync, readFileSync } from "node:fs";

/**
 * Operator-supplied text appended to every backend's system prompt.
 *
 * Two independent notes, both pointed at by a FILE path rather than passed as a
 * value: read at CALL time, so editing the file or flipping the switch takes
 * effect on the next turn instead of needing a restart. Cheap enough — one small
 * file per turn, and an unset variable costs nothing.
 *
 * Every reader returns "" when unset, missing or unreadable, so call sites append
 * unconditionally and never have to branch.
 */
function readNote(envKey: string): string {
  const path = process.env[envKey];
  if (!path) return "";
  try {
    if (!existsSync(path)) return "";
    const text = readFileSync(path, "utf8").trim();
    return text ? `\n\n${text}` : "";
  } catch {
    // unreadable — behave exactly as if it were not configured
    return "";
  }
}

/** The operator's always-on content note, if they configured one. */
export function unlockNote(): string {
  return readNote("COMFYUI_MCP_UNLOCK_FILE");
}

/**
 * The operator's standing behaviour rules.
 *
 * Separate from the unlock note because the two are switched independently: the
 * content note is a toggle the user flips per session, while these rules describe
 * how this installation always wants the agent to behave (consult a model's skill
 * before writing its prompts; do not edit the canvas unasked). Folding them into
 * one file would mean turning the content note off also turned the rules off.
 */
export function houseRulesNote(): string {
  return readNote("COMFYUI_MCP_HOUSE_RULES_FILE");
}

/** Both notes, in the order every call site wants them. */
export function standingNotes(): string {
  return houseRulesNote() + unlockNote();
}
