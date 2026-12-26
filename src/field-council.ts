import {
  type Game,
  type Front,
  available,
  command,
  defendersLeft,
  fmt,
  musterPlan,
  redirect,
  redirectPlan,
  reinforce,
  stances,
  travel,
} from "./game.ts";
import { type Advice } from "./special.ts";
import { observe, recordDesk } from "./watch.ts";
import { autoMuster } from "./strategy.ts";
import { demand, freight, supplyOrder } from "./supply.ts";

type Action =
  | { type: "增援"; leader: number; count: number; local: boolean }
  | { type: "运粮"; load: number; local: boolean }
  | { type: "方略"; stance: number }
  | { type: "撤军"; dest: number };
export type FieldOrder = {
  kind: "督战";
  target: number;
  departed: number;
  banner: number;
  action: Action;
};

export const aidLeaders = (s: Game) =>
  s.officers
    .flatMap((_, i) => (i > 0 && available(s, i) ? [i] : []))
    .sort((a, b) => s.officers[b].skill - s.officers[a].skill);
export const retreats = (s: Game, target: number) =>
  s.cities
    .flatMap((c, i) => (c.owner === s.side ? [i] : []))
    .sort(
      (a, b) =>
        Number(s.invasions.some((r) => r.target === a)) -
          Number(s.invasions.some((r) => r.target === b)) ||
        travel(target, a) - travel(target, b),
    );
export function councilAtFront(s: Game, b: Front) {
  const p = observe(s, b),
    city = s.cities[b.target].name;
  const order = (action: Action): FieldOrder => ({
    kind: "督战",
    target: b.target,
    departed: b.departed,
    banner: b.banner?.id ?? 0,
    action,
  });
  const options: Advice[] = [];
  const enemy = defendersLeft(b),
    gap = enemy - p.troops - p.pending - p.aid;
  const count = Math.ceil(Math.max(1000, p.lost, gap) / 1000) * 1000;
  const low = p.food !== null && p.food <= 3;
  const danger = !!(p.flags & 3);
  if (b.train)
    options.push({
      seat: "三司使",
      title: low ? "急运军粮" : "续送军粮",
      argument: b.train.convoy
        ? "已有粮队在途，尚需 " +
          b.train.convoy.left +
          " 日。须等其抵达或折返后再发运。"
        : "按现兵力续送六日粮。" +
          (low ? "营粮紧张，宜从军区急运。" : "京仓转运可省库钱。"),
      order: order({
        type: "运粮",
        load: Math.min(100000, demand(b) * 6),
        local: low,
      }),
    });
  options.push({
    seat: "枢密使",
    title: "增兵接应",
    argument:
      (gap > 0
        ? "计入后军与援兵，人数仍比守军少 " + fmt(gap) + "。"
        : "再拨一营以振军心。") + "增援到齐前仍须靠本军支撑。",
    order: order({
      type: "增援",
      count,
      leader: aidLeaders(s)[0] ?? -1,
      local: true,
    }),
  });
  if (!b.direct) {
    const preferred = danger || low || gap > 0 ? 2 : b.phase && b.wall ? 1 : 0;
    const stance =
      b.stance === preferred ? (preferred === 0 ? 2 : 0) : preferred;
    options.push({
      seat: "宰相",
      title: ["稳步进军", "乘势强攻", "固守待援"][stance],
      argument: [
        "交由前线主将相机行事，保留后方机动兵力。",
        "趁士气尚可攻破城门，须承担更多伤亡。",
        "减少折损以待援军。固守仍会交战，须另下增援令。",
      ][stance],
      order: order({ type: "方略", stance }),
    });
  }
  options.push({
    seat: "御史中丞",
    title: "撤往后方",
    argument:
      (danger ? "军势已弱。" : "若无意久战，宜及早收兵。") +
      "撤离此役，另派来的援军折返，其余战线照常。",
    order: order({ type: "撤军", dest: retreats(s, b.target)[0] }),
  });
  return {
    title: city + "前线 · " + s.officers[b.leader].name + "领兵",
    situation: p.status,
    options,
  };
}
function find(s: Game, o: FieldOrder) {
  return s.fronts.find(
    (b) =>
      b.target === o.target &&
      b.departed === o.departed &&
      (b.banner?.id ?? 0) === o.banner &&
      !b.outcome,
  );
}
export function fieldPreview(s: Game, o: FieldOrder) {
  const b = find(s, o),
    a = o.action;
  if (!b || s.event || s.battle || s.ending)
    return { error: "军情已变，请重新议事", text: "" };
  const name = s.cities[b.target].name;
  switch (a.type) {
    case "方略":
      return {
        text: name + "改行" + (stances[a.stance] ?? "待定"),
        error:
          b.direct || !Number.isInteger(a.stance) || !stances[a.stance]
            ? "无法改变方略"
            : b.stance === a.stance
              ? "已在执行，可修改方略"
              : "",
      };
    case "增援": {
      const rows = autoMuster(s, b.target, a.count, a.local),
        q = musterPlan(s, b.target, rows);
      const days = Math.max(
        0,
        b.arrival - s.day,
        ...q.routes.map((r) => r.arrival - s.day),
      );
      const error = !aidLeaders(s).includes(a.leader)
        ? "暂无可用援将"
        : typeof a.local !== "boolean" || !rows.length
          ? "至少一千人，且不能超过可调兵力"
          : q.error || (s.grain < 300 ? "增援需粮 300 石" : "");
      return {
        text:
          (s.officers[a.leader]?.name ?? "援将待定") +
          "率 " +
          fmt(a.count) +
          " 人增援" +
          name +
          " · " +
          (a.local ? "就近调兵" : "禁军优先") +
          " · 拨粮 300 石",
        detail: error
          ? ""
          : "亲军 " +
            fmt(q.counts[0]) +
            " · 禁军 " +
            fmt(q.counts[1]) +
            " · 城防 " +
            fmt(q.counts[2]) +
            " · 约 " +
            days +
            " 日会师",
        error,
      };
    }
    case "运粮": {
      if (!b.train) return { text: "国库直供", error: "此战没有随军仓" };
      const q = freight(s, b, a.load, a.local);
      return {
        text:
          (a.local ? "军区急运" : "京仓转运") +
          "至" +
          name +
          " " +
          fmt(a.load) +
          " 石",
        detail:
          "路耗 " +
          fmt(q.waste) +
          " 石 · 运费 " +
          fmt(q.cost) +
          " 贯 · " +
          q.days +
          " 日送达",
        error: typeof a.local !== "boolean" ? "请选择粮道" : q.error,
      };
    }
    case "撤军": {
      if (!Number.isInteger(a.dest) || s.cities[a.dest]?.owner !== s.side)
        return { text: "撤军", error: "请选择己方州城" };
      const days = Math.max(
        0,
        ...redirectPlan(s, b, a.dest).map((r) => r.arrival - s.day),
      );
      return {
        text:
          "从" +
          name +
          "撤往" +
          s.cities[a.dest].name +
          "，约 " +
          days +
          " 日到齐，休整三日。" +
          (b.banner ? "保留军团建制。" : "") +
          (b.banner?.mission?.status === "执行中" ? "战略任务将暂停。" : "") +
          (s.invasions.some((r) => r.target === a.dest)
            ? "该州正受敌军威胁。"
            : ""),
        error: "",
      };
    }
  }
}
export function issueField(s: Game, o: FieldOrder) {
  const q = fieldPreview(s, o);
  if (q.error) return q.error;
  const b = find(s, o)!,
    a = o.action;
  const error =
    a.type === "方略"
      ? command(s, b.target, "方略", a.stance)
      : a.type === "撤军"
        ? redirect(s, b.target, a.dest, false)
        : a.type === "运粮"
          ? supplyOrder(s, b.target, a)
          : reinforce(
              s,
              b.target,
              a.leader,
              autoMuster(s, b.target, a.count, a.local),
            );
  if (!error) recordDesk(s, b, "军令", q.text);
  return error;
}
