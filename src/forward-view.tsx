import { useState } from "react";
import { MapPin } from "lucide-react";
import { capital, fmt, sum, travel, type Game } from "./game.ts";
import { dual } from "./era.ts";
import { realmName } from "./foreign.ts";
import {
  defaults,
  deployForward,
  forwardPlan,
  alerts,
  type Order,
} from "./forward.ts";
import { seats } from "./prefectures.ts";

type Props = {
  s: Game;
  city: number;
  update: (effect: (g: Game) => string, msg: string) => void;
};
export function ForwardPanel({ s, city, update }: Props) {
  const [order, set] = useState(defaults);
  const [editing, edit] = useState(false),
    [query, search] = useState("");
  const plan = forwardPlan(s, order),
    seat = capital(s);
  const name = (i: number) => s.cities[i].name;
  const choose = (i: number) => {
    const targets = order.targets.includes(i)
      ? order.targets.filter((j) => j !== i)
      : [...order.targets, i];
    if (targets.length <= 3) set({ ...order, targets });
  };
  const highlighted = editing ? alerts(s).map((r) => r.target) : [];
  const results = editing
    ? [...new Set([...highlighted, city, ...s.cities.map((_, i) => i)])].filter(
        (i) =>
          [name(i), realmName(s, s.cities[i].owner), seats[i][4]].some((t) =>
            t.includes(query.trim()),
          ),
      )
    : [];
  const last = plan.routes.at(-1)?.days ?? 0;
  return (
    <section className="forward">
      <header>
        <strong>前沿部署</strong>
        <span>
          {order.targets.length ? "指定战场" : "自动研判"} · {plan.sites.length}{" "}
          处
        </span>
      </header>
      <div className="forward-body">
        <div className="forward-controls">
          <button onClick={() => edit(!editing)} aria-expanded={editing}>
            {editing ? "完成选点" : "指定战场"}
          </button>
          <button
            onClick={() => {
              set({ ...order, targets: [city] });
              edit(false);
            }}
          >
            选用地图州城 · {name(city)}
          </button>
        </div>
        {(editing || !!order.targets.length) && (
          <div className="forward-tags">
            <button
              className={!order.targets.length ? "teal" : ""}
              onClick={() => {
                set({ ...order, targets: [] });
                edit(false);
              }}
            >
              自动研判
            </button>
            {order.targets.map((i) => (
              <button
                key={i}
                aria-label={"移除" + name(i)}
                onClick={() => choose(i)}
              >
                {name(i)} ×
              </button>
            ))}
          </div>
        )}
        {editing && (
          <>
            <input
              type="search"
              placeholder="州名、今地或势力 · 最多选三处"
              aria-label="搜索预定战场"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <div className="forward-list">
              {results.map((i) => (
                <button
                  key={i}
                  aria-pressed={order.targets.includes(i)}
                  disabled={
                    order.targets.length >= 3 && !order.targets.includes(i)
                  }
                  onClick={() => choose(i)}
                >
                  {order.targets.includes(i) ? "✓ " : ""}
                  {realmName(s, s.cities[i].owner)} · {name(i)}
                </button>
              ))}
              {!results.length && <small>未找到州城</small>}
            </div>
          </>
        )}
        {plan.sites.map(({ to, alert, here, incoming, add }) => {
          const t = alert.target,
            foreign = s.cities[t].owner !== s.side;
          const days = plan.routes
            .filter((r) => r.to === to)
            .map((r) => r.days);
          const opponent =
            s.invasions.find((r) => r.target === t)?.owner ??
            s.rivals.find((r) => r.host?.target === t)?.id;
          const left = alert.due === undefined ? null : alert.due - s.day;
          return (
            <div className="forward-site" key={to}>
              <div>
                <MapPin size={15} />
                <b>{name(to)}驻防</b>
                <span>{alert.reason}</span>
              </div>
              <small>
                {foreign
                  ? realmName(s, s.cities[t].owner) + " · "
                  : opponent !== undefined
                    ? realmName(s, opponent) + "方向 · "
                    : ""}
                {name(t)}
                {to === t
                  ? "就地设防"
                  : "方向 · 距战场 " + travel(t, to) + " 日"}
                {left !== null && left > 0
                  ? " · 敌军约 " + left + " 日后到"
                  : ""}
              </small>
              <div>
                <span>
                  亲军 {fmt(here[0])} <b>+{fmt(add[0])}</b>
                </span>
                <span>
                  禁军 {fmt(here[1])} <b>+{fmt(add[1])}</b>
                </span>
              </div>
              {incoming[0] + incoming[1] > 0 && (
                <small>
                  已在途 · 亲军 {fmt(incoming[0])}　禁军 {fmt(incoming[1])}
                </small>
              )}
              {!!days.length && (
                <small>
                  {days[0] === days.at(-1)
                    ? days[0]
                    : days[0] + "–" + days.at(-1)}{" "}
                  日行程 · {dual(s, s.day + days.at(-1)!)}到齐
                </small>
              )}
              {left !== null && days.some((d) => d >= left) && (
                <small className="late">
                  可能赶不上首战，遇袭仍须下令迎战或驰援。
                </small>
              )}
            </div>
          );
        })}
        <div className="forward-controls">
          <select
            aria-label="部署兵源"
            value={order.from}
            onChange={(e) => set({ ...order, from: +e.target.value })}
          >
            <option value={-1}>全国就近调兵</option>
            <option value={seat}>仅京师 · {name(seat)}</option>
            <option value={-2}>仅外驻各州</option>
            {s.cities.map((c, i) =>
              i !== seat &&
              c.owner === s.side &&
              (c.royal || c.imperial || order.from === i) ? (
                <option key={i} value={i}>
                  仅{c.name} · {fmt(c.royal + c.imperial)}
                </option>
              ) : null,
            )}
          </select>
          <select
            aria-label="部署军种"
            value={order.corps}
            onChange={(e) =>
              set({ ...order, corps: e.target.value as Order["corps"] })
            }
          >
            <option value="两军">亲军与禁军</option>
            <option>亲军</option>
            <option>禁军</option>
          </select>
        </div>
        <div className="forward-ratio">
          <span>目标占比</span>
          {[25, 50, 75, 100].map((p) => (
            <button
              key={p}
              aria-pressed={p === order.percent}
              className={order.percent === p ? "teal" : ""}
              onClick={() => set({ ...order, percent: p })}
            >
              {p}%
            </button>
          ))}
        </div>
        <small>
          京师留守 · 亲军 {fmt(plan.reserve[0])}　禁军 {fmt(plan.reserve[1])}
        </small>
        {!!plan.total && sum(plan.reserve) === 0 && (
          <strong className="late">京师将无亲军和禁军留守</strong>
        )}
        {plan.routes.length > 0 && (
          <details>
            <summary>
              调兵明细 · {plan.routes.length} 路 · {last} 日到齐
            </summary>
            {plan.routes.map((r) => (
              <div className="forward-line" key={r.source + "-" + r.to}>
                <span>
                  {name(r.origin)} → {name(r.to)}
                </span>
                <span>
                  {r.tier ? "禁军" : "亲军"} {fmt(r.count)}
                </span>
                <span>{r.days} 日</span>
              </div>
            ))}
          </details>
        )}
        <button
          className="teal wide"
          disabled={!!plan.error}
          onClick={() =>
            update(
              (g) => deployForward(g, order),
              "调防令已发 · " + fmt(plan.total) + " 人分路行军",
            )
          }
        >
          一键部署{plan.total ? " · " + fmt(plan.total) + " 人" : ""}
        </button>
        {plan.error && <small role="status">{plan.error}</small>}
        <small>
          已驻、在途计入目标。就近抽调，不动城防军和军团，不宣战。抵达后可组军或驰援。
        </small>
      </div>
    </section>
  );
}
