import { fresh, type Game } from "./game.ts";
// Expected additions to pre-V0.48 fixtures. Compare every original entry unchanged.
export function withGovernors(old: Pick<Game, "wars" | "truce" | "officers">) {
  return {
    ...old,
    wars: [...old.wars, false, false],
    truce: [...old.truce, 0, 0],
    officers: [...old.officers, ...fresh().officers.slice(42)],
  };
}
