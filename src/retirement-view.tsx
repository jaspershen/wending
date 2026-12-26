import { useState } from "react";
import { type Game, fmt, corps, rations, payroll } from "./game.ts";
import { availableGroups, reductionPlan, retire } from "./retirement.ts";

type Props = { s: Game; update: (f: (g: Game) => string, msg: string) => void };
export function Retirement({ s, update }: Props) {
  const [open, set] = useState(false);
  const scarce =
    s.grain < rations(s) * 7 || s.arrears > 0 || s.money < payroll(s) * 7;
  return (
    <section className={"retire-box" + (scarce ? " scarce" : "")}>
      <button className="wide" aria-expanded={open} onClick={() => set(!open)}>
        <b>遣散军队</b>
        <span>
          {open ? "收起" : scarce ? "钱粮告急 · 预估节省" : "节省军饷与口粮"}{" "}
          {open ? "−" : "＋"}
        </span>
      </button>
      {open && <RetireForm s={s} update={update} />}
    </section>
  );
}
function RetireForm({ s, update }: Props) {
  const [tier, choose] = useState(1),
    [place, select] = useState("all"),
    [value, write] = useState(""),
    [pause, toggle] = useState(true);
  const groups = availableGroups(s, tier),
    group = groups.find((g) => g.site === place) ?? groups[0];
  const order = { tier, site: group.site, count: Number(value), pause },
    p = reductionPlan(s, order);
  const warning = p.pause
    ? "同时暂停禁军自动补员，编制上限不变。"
    : tier === 1 && s.autoGuard
      ? "禁军自动补员仍开启，下旬可能重新招募。"
      : "";
  const savings =
    "每日少付 " + fmt(p.cash) + " 贯，少用 " + fmt(p.grain) + " 石。";
  const desc =
    group.name + " · 遣散" + corps[tier].name + " " + fmt(order.count) + " 人";
  return (
    <div className="edict-form">
      <small>士兵就地归民，不退招募费，不消除欠饷。无需钱粮或政令。</small>
      <div className="tabs">
        {corps.map((c, i) => (
          <button
            key={i}
            aria-pressed={tier === i}
            className={tier === i ? "teal" : ""}
            onClick={() => {
              choose(i);
              select("all");
              write("");
            }}
          >
            {c.name}
          </button>
        ))}
      </div>
      <select
        aria-label="遣散范围"
        value={group.site}
        onChange={(e) => {
          select(e.target.value);
          write("");
        }}
      >
        {groups.map((g) => (
          <option value={g.site} key={g.site}>
            {g.name} · 可遣 {fmt(g.max)} 人
          </option>
        ))}
      </select>
      <small>
        {group.site === "all"
          ? "按各驻地留守人数等比分摊，不动军团。"
          : group.site.startsWith("l")
            ? "保留军团番号、将领和至少一人。"
            : "仅遣散本州留守部队。"}
        集结中、出战中或执行军令的军团不可选。
      </small>
      <div className="retire-input">
        <input
          aria-label="遣散人数"
          inputMode="numeric"
          type="number"
          min={1}
          max={group.max}
          value={value}
          placeholder="输入人数"
          onChange={(e) => write(e.target.value)}
        />
        {[10, 25, 50].map((n) => (
          <button
            key={n}
            disabled={!group.max}
            onClick={() =>
              write(String(Math.max(1, Math.floor((group.max * n) / 100))))
            }
          >
            {n}%
          </button>
        ))}
      </div>
      <div className="edict-quote">
        <div>
          每日军饷{" "}
          <b>
            {fmt(p.wage)} → {fmt(p.after)} 贯
          </b>
        </div>
        <div>
          每日军粮{" "}
          <b>
            {fmt(p.food)} → {fmt(p.daily)} 石
          </b>
        </div>
        <strong>
          每 30 日省 {fmt(p.cash * 30)} 贯 · {fmt(p.grain * 30)} 石
        </strong>
      </div>
      {p.local && (
        <small>
          留守城防军就地供给，遣散只节省军饷。要节省国粮，请选亲军、禁军或已集结的待命军团。
        </small>
      )}
      {tier === 1 && s.autoGuard && (
        <label>
          <input
            type="checkbox"
            checked={pause}
            onChange={(e) => toggle(e.target.checked)}
          />{" "}
          同时暂停禁军自动补员
        </label>
      )}
      <button
        className="wide red"
        disabled={!!p.error}
        onClick={() => {
          if (
            !confirm(
              desc +
                "？\n" +
                savings +
                warning +
                "\n确认后士兵归民，恢复兵力需重新招募。",
            )
          )
            return;
          update((g) => retire(g, order), desc + "。" + savings);
          write("");
        }}
      >
        {p.error || "遣散 " + fmt(order.count) + " 人"}
      </button>
    </div>
  );
}
