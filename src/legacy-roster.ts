import { slotCount } from "./schism-state.ts";
import { fresh, type Game } from "./game.ts";
// Expected additions to pre-V0.48 fixtures. Compare every original entry unchanged.
export function withGovernors(old: Pick<Game, "wars" | "truce" | "officers">) {
  return {
    ...old,
    wars: [...old.wars, ...Array(2 + slotCount).fill(false)],
    truce: [...old.truce, ...Array(2 + slotCount).fill(0)],
    officers: [...old.officers, ...fresh().officers.slice(42)],
  };
}
