import { garrisonText } from "./recon.ts";
import { dual } from "./era.ts";
import { realmName } from "./foreign.ts";
import { useState } from "react";
import { Eye, ScrollText, Flame, Mail, UserRoundPlus } from "lucide-react";
import { type Game, fmt, date } from "./game.ts";
import { courtSeat } from "./war.ts";
import { posting } from "./people.ts";
import { prestige } from "./captivity.ts";
import {
  activeIntel,
  operations,
  personal,
  slots,
  type Target,
  type Operation,
} from "./intel-state.ts";
import {
  candidates,
  plans,
  estimate,
  dispatch,
  recall,
} from "./intelligence.ts";

const images = [Eye, Flame, Mail, UserRoundPlus];
export function SpyLink({
  s,
  open,
  reports = false,
}: {
  s: Game;
  open: () => void;
  reports?: boolean;
}) {
  const z = s.intel;
  return (
    <button className="choice court-link" onClick={open}>
      {reports ? <ScrollText /> : <Eye />}
      {reports ? "密报" : "情报与间谍"}
      {z.unread ? " · 未读 " + z.unread : ""}
      <small>
        {reports && z.reports.length
          ? dual(s, z.reports[0].day) +
            " · " +
            z.reports[0].target +
            " · " +
            z.reports[0].kind +
            z.reports[0].outcome
          : "在外 " +
            z.orders.length +
            "/" +
            slots +
            " · 刺探、断粮、反间、策反"}
      </small>
    </button>
  );
}
type Props = {
  s: Game;
  initial: number;
  preset?: string;
  reports: boolean;
  update: (f: (g: Game) => void | string, msg?: string) => void;
};
export function SpyDesk({ s, initial, reports, update, preset = "" }: Props) {
  const z = s.intel;
  const states = Array.from(new Set(s.cities.map((c) => c.owner)))
    .filter((i) => i !== s.side)
    .sort((a, b) => Number(s.wars[b]) - Number(s.wars[a]) || a - b);
  const [tab, view] = useState(reports ? 2 : 0),
    [kind, plan] = useState<Operation>("刺探军情"),
    [enemy, choose] = useState(
      states.includes(initial) ? initial : (states[0] ?? -1),
    ),
    [key, select] = useState(preset);
  const seat = courtSeat(s, enemy);
  const towns = s.cities
    .flatMap((c, i) => (c.owner === enemy ? [i] : []))
    .sort((a, b) => Number(b === seat) - Number(a === seat));
  const ids = candidates(s, enemy);
  const persons = personal(kind),
    names = persons
      ? ids.map((i) => s.officers[i].id)
      : towns.map((i) => s.cities[i].id);
  const target = names.includes(key) ? key : (names[0] ?? "");
  const r = { target, kind, enemy },
    p = plans[kind],
    q = estimate(s, r);
  const officer = persons ? s.officers.findIndex((o) => o.id === target) : -1;
  const watch = z.alerts.find((a) => a.enemy === enemy);
  const network = activeIntel(s, "刺探军情", enemy);
  function show(i: number) {
    view(i);
    if (i === 2 && z.unread)
      update((g) => {
        g.intel.unread = 0;
      });
  }
  function follow(o: Target, k: Operation) {
    choose(o.enemy);
    plan(k);
    select(o.target);
    show(0);
  }
  return (
    <section className="court-view spy-desk">
      <div className="court-seal">
        <div className="row">
          <strong>
            密探在外 {z.orders.length} / {slots}
          </strong>
          <b>{fmt(s.money)} 两</b>
        </div>
        <small>
          声望 {s.glory}　政令 {s.points}　{dual(s)}
        </small>
      </div>
      <div className="tabs court-tabs">
        {["派遣", "在外", "密报" + (z.unread ? " " + z.unread : "")].map(
          (x, i) => (
            <button
              key={i}
              className={i === tab ? "teal" : ""}
              aria-pressed={i === tab}
              onClick={() => show(i)}
            >
              {x}
            </button>
          ),
        )}
      </div>
      {tab === 0 &&
        (states.length ? (
          <section className="edict-box">
            <label>
              势力
              <select
                value={enemy}
                onChange={(ev) => {
                  choose(+ev.target.value);
                  select("");
                }}
              >
                {states.map((i) => (
                  <option key={i} value={i}>
                    {realmName(s, i)} ·{" "}
                    {s.wars[i] ? "交战" : s.truce[i] > s.day ? "停战" : "和平"}{" "}
                    · 声望 {prestige(s, i)}
                  </option>
                ))}
              </select>
            </label>
            <div className="spy-actions">
              {operations.map((op, i) => {
                const Mark = images[i];
                return (
                  <button
                    key={op}
                    aria-pressed={kind === op}
                    className={kind === op ? "teal" : ""}
                    onClick={() => {
                      if (personal(kind) !== personal(op)) select("");
                      plan(op);
                    }}
                  >
                    <Mark size={16} />
                    {op}
                  </button>
                );
              })}
            </div>
            <label>
              {persons ? "将领" : "州城"}
              <select
                value={target}
                onChange={(ev) => select(ev.target.value)}
                disabled={!names.length}
              >
                {!names.length && <option value="">暂无人选</option>}
                {persons
                  ? ids.map((i) => {
                      const o = s.officers[i];
                      return (
                        <option key={i} value={o.id}>
                          {o.name} · 忠诚 {o.loyal}
                        </option>
                      );
                    })
                  : towns.map((i) => {
                      const c = s.cities[i];
                      return (
                        <option value={c.id} key={i}>
                          {c.name}
                          {i === seat ? "（京师）" : ""} · {garrisonText(s, i)}
                        </option>
                      );
                    })}
              </select>
            </label>
            {officer > 0 && (
              <small>
                {posting(s, officer)} · 统率 {s.officers[officer].skill}
              </small>
            )}
            <small>{p.description}</small>
            <div className="spy-odds">
              <div className="row">
                <b>成功率 {q.chance}%</b>
                <span>
                  {q.days} 日 · {date(s.day + q.days).split("年")[1]}
                </span>
              </div>
              <div>
                <i style={{ width: q.chance + "%" }} />
              </div>
              {network && (
                <small>
                  {dual(s, network.until)}前 ·{" "}
                  {q.network ? "军情加成 +15%" : "已有情报"}
                </small>
              )}
              {watch && <small>{dual(s, watch.until)}前 · 敌方戒备 −15%</small>}
            </div>
            <button
              className="wide teal"
              disabled={!!q.error}
              onClick={() => {
                update((g) => dispatch(g, r), "密令已发");
                show(1);
              }}
            >
              {q.error || "派遣密探 · " + p.cost + " 两"}
            </button>
            <small>
              {q.error ? "费用 " + p.cost + " 两，" : ""}每次耗 1
              政令。双方声望与目标忠诚影响成败，成功率最低 5%，最高
              95%。派出时定下成功率，失手会使敌方戒备 30 日。撤回不退款。
            </small>
          </section>
        ) : (
          <small>天下已无其他势力。</small>
        ))}
      {tab === 1 && (
        <>
          {!z.orders.length && (
            <div className="edict-box">
              暂无密探在外。<button onClick={() => show(0)}>前往派遣</button>
            </div>
          )}
          {z.orders.map((o) => (
            <section key={o.kind + o.enemy + o.target} className="edict-box">
              <h3>
                {o.kind} · {realmName(s, o.enemy)}
                {o.target}
              </h3>
              <div className="row">
                <b>尚需 {o.due - s.day} 日</b>
                <span>成功率 {o.chance}%</span>
              </div>
              <progress max={o.due - o.sent} value={s.day - o.sent} />
              <small>
                预计 {dual(s, o.due)}{" "}
                呈报。若目标易主或将领正在领兵，任务将终止。
              </small>
              <details>
                <summary>撤回密探</summary>
                <small>已用 {plans[o.kind].cost} 两不退。</small>
                <button
                  className="wide"
                  onClick={() => update((g) => recall(g, o), "密探已撤回")}
                >
                  确认撤回
                </button>
              </details>
            </section>
          ))}
          {z.orders.length > 0 && z.orders.length < slots && (
            <button className="wide" onClick={() => show(0)}>
              再派一路
            </button>
          )}
          {(z.effects.length > 0 || z.alerts.length > 0) && (
            <section className="edict-box">
              <h3>当前局势</h3>
              {z.effects.map((x) => (
                <small key={x.kind + x.target}>
                  {realmName(s, x.enemy)} · {x.target} · {x.kind}　余{" "}
                  {x.until - s.day} 日
                </small>
              ))}
              {z.alerts.map((x) => (
                <small key={x.enemy}>
                  {realmName(s, x.enemy)} · 加强戒备　余 {x.until - s.day} 日
                </small>
              ))}
            </section>
          )}
        </>
      )}
      {tab === 2 && (
        <>
          {!z.reports.length && (
            <section className="edict-box">
              <h3>暂无密报</h3>
              <small>
                推进时间，密探回报时会暂停。此处保留最近三十封密报。
              </small>
            </section>
          )}
          {z.reports.map((o, i) => (
            <details key={i} className="edict-box spy-letter" open={i === 0}>
              <summary>
                <b data-state={o.outcome}>{o.outcome}</b> {o.kind} · {o.target}
                <small>
                  {dual(s, o.day)}　{realmName(s, o.enemy)}
                </small>
              </summary>
              <p>{o.detail}</p>
              {states.includes(o.enemy) && (
                <button
                  className="wide"
                  onClick={() =>
                    follow(
                      o,
                      o.kind === "反间计" && o.outcome === "得手"
                        ? "策反敌将"
                        : o.kind === "刺探军情" && o.outcome === "得手"
                          ? s.wars[o.enemy]
                            ? "破坏粮道"
                            : "反间计"
                          : o.kind,
                    )
                  }
                >
                  再议{realmName(s, o.enemy)}情势
                </button>
              )}
            </details>
          ))}
        </>
      )}
    </section>
  );
}
