import { type Game, payroll, rations, totalArmy } from "./game.ts";
import { at } from "./civil.ts";
import { link, relation } from "./careers.ts";
import { loyalty } from "./patents.ts";
import { type Order } from "./special.ts";
import {
  archive,
  alignments,
  courtier,
  influence,
  powerful,
} from "./politics.ts";

// The speaker proposes a general, but never adds a candidate unavailable to the player.
export function nominate(s: Game, seat: string, eligible: number[]) {
  const post = at(s, seat);
  if (!post) return eligible[0] ?? -1;
  const patron = courtier(s, post.name);
  const groups = alignments(s).groups;
  const ranked = eligible
    .filter((i) => i > 0)
    .map((i) => {
      const o = s.officers[i],
        p = courtier(s, o.id),
        tie = link(s, patron.i, i);
      const affinity = tie
        ? Math.round(tie.score / 4) + (tie.sworn || tie.teacher ? 6 : 0)
        : 0;
      const partial = p.side === patron.side ? (patron.loyal < 60 ? 12 : 5) : 0;
      const veto = seat === "御史中丞" && p.weight >= powerful ? 20 : 0;
      const group = groups.find((g) => g.side === p.side)!;
      const voice = Math.trunc(group.favor / 4) + Math.floor(group.weight / 25);
      return { i, score: o.skill + partial + affinity + voice - veto };
    })
    .sort((a, b) => b.score - a.score);
  return ranked[0]?.i ?? eligible[0] ?? -1;
}
export type Opinion = {
  name: string;
  side: number;
  yes: boolean;
  reason: string;
};
export function opinions(s: Game, o: Order, groups = alignments(s).groups) {
  const action = o.kind === "督战" ? o.action.type : o.kind;
  if (action === "裁决" || action === "纪事") return [];
  const leader =
    "leader" in o
      ? o.leader
      : o.kind === "督战" && o.action.type === "增援"
        ? o.action.leader
        : o.kind === "军团迎敌"
          ? s.legions.find((x) => x.banner.id === o.key)?.leader
          : undefined;
  const commander =
    leader && s.officers[leader]
      ? courtier(s, s.officers[leader].id)
      : undefined;
  const days = Math.floor(s.grain / Math.max(1, rations(s)));
  const funds = Math.floor(
    (s.money - s.arrears - (o.kind === "购粮" ? o.count : 0)) /
      Math.max(1, payroll(s)),
  );
  const large = "count" in o && o.count * 4 >= totalArmy(s);
  const choices: Opinion[] = [];
  for (const { members, side } of groups) {
    const p = members[0];
    if (!p) continue;
    function vote(yes: boolean, reason: string) {
      choices.push({ name: p.name, side, yes, reason });
    }
    const military = side === 0 || side === 2 || side === 5;
    const bond = commander && link(s, p.i, commander.i);
    if (action === "购粮" || action === "运粮") {
      if (action === "购粮" && funds < 10)
        vote(false, "付粮款后余银不够十日军饷，宜少购。");
      else if (days >= 60 && !military && action === "购粮")
        vote(false, "库粮可支 " + days + " 日，可暂留银办州政。");
      else
        vote(
          true,
          military
            ? "军中不可一日断粮，宜早筹。"
            : "现粮约可支 " + days + " 日，备粮可防荒歉。",
        );
    } else if (action === "遣散") {
      if (military && funds >= 10 && days >= 10)
        vote(false, "府库尚非迫切，裁军恐损战备。");
      else vote(true, "裁军可减常支，缓解粮饷压力。");
    } else if (action === "撤军" || action === "方略") {
      if (military && days >= 15 && action === "撤军")
        vote(false, "军粮尚足，再战或可挽回局面。");
      else
        vote(
          true,
          action === "撤军" ? "存兵待机，避免徒耗。" : "宜随前线形势调整进退。",
        );
    } else if (
      bond &&
      (bond.score < 0 || bond.score >= 12 || bond.sworn || bond.teacher)
    ) {
      const yes = bond.score >= 0;
      vote(
        yes,
        "与" +
          commander!.name +
          (bond.sworn ? "结义" : bond.teacher ? "有师承" : relation(bond)) +
          "，交情 " +
          bond.score +
          "。" +
          (yes ? "愿保举其领兵。" : "请另择主将。"),
      );
    } else if (commander && p.side === commander.side) {
      vote(
        true,
        commander.name === p.name
          ? "臣愿亲领此军。"
          : "同派的" + commander.name + "领军，调度更易相合。",
      );
    } else if (p.side === 1 && (days < 20 || funds < 20)) {
      vote(
        false,
        "按当前日耗，粮可支 " +
          days +
          " 日，白银可付 " +
          Math.max(0, funds) +
          " 日军饷。宜先筹措。",
      );
    } else if (commander && commander.weight >= powerful) {
      vote(
        false,
        commander.name + "权势已达 " + commander.weight + "，不宜再专兵权。",
      );
    } else if (p.loyal < 55 && commander) {
      vote(false, "我部未获重用，宜改派本部将领。");
    } else if (
      action === "攻取" &&
      !military &&
      (large || side === 4 || side === 3)
    ) {
      vote(
        false,
        large
          ? "此议将动用全国至少四分之一的兵力。"
          : "应先稳固腹地，保留兵力。",
      );
    } else if (action === "攻取") {
      const reasons = [
        "旧部愿随军建功，宜论功行赏。",
        "现粮约支 " + days + " 日，可出师，须按期续运。",
        "请以精兵抢在敌援前夺城。",
        "边军可应援。",
        "宜留兵护京。",
        "请让本部随军，分担战功。",
        "请给归附诸将立功之机。",
      ];
      vote(true, reasons[side]);
    } else
      vote(
        true,
        military ? "边城有警，应当及时接应。" : "守土可保民生与税源。",
      );
  }
  return choices;
}
export const canSway = (s: Game) =>
  s.politics.heard < 0 || s.day - s.politics.heard >= 10;
export function reaction(s: Game, votes: Opinion[]) {
  if (!votes.length || !canSway(s)) return;
  s.politics.heard = s.day;
  const live = alignments(s).people;
  for (const v of votes) {
    if (!live.some((x) => x.name === v.name)) continue;
    influence(s, v.side, v.yes ? 3 : -2);
    loyalty(s, v.name, v.yes ? 1 : -1);
  }
  const text =
    "特别会议 · 附议 " +
    (votes
      .filter((x) => x.yes)
      .map((x) => x.name)
      .join("、") || "无") +
    " · 异议 " +
    (votes
      .filter((x) => !x.yes)
      .map((x) => x.name)
      .join("、") || "无");
  archive(s, text);
}
