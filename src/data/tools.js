// =====================================================================
// STATIC TOOL DEFINITIONS (data-driven design, see docs/ARCHITECTURE.md)
//
// corrodeRate: durability lost per use (multiplied by the amount used)
// cost: resources needed to repair the tool back to 100
// What changes during play (durability, unlocked) lives in
// src/app/features/tools/toolsSlice.js.
//
// RULE (decision D9): Claude never adds or edits entries here. The user does.
// =====================================================================

export const TOOL_DEFS = {
  Axe:     { corrodeRate: 0.5, cost: { Stone: 2 } },
  Pickaxe: { corrodeRate: 1,   cost: { Wood: 5 } },
  Hammer:  { corrodeRate: 1.5, cost: { Wood: 5, Stone: 5 } },
};
