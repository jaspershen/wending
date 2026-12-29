import { realmName } from "./foreign.ts";
import { opinions, canSway } from "./debate.ts";
import { parties, alignments } from "./politics.ts";
import {
  type FieldOrder,
  aidLeaders,
  councilAtFront,
  retreats,
} from "./field-council.ts";
import { useState } from "react";
import {
  type Game,
  fmt,
  near,
  events,
  timings,
  corps,
  stances,
} from "./game.ts";
import { briefing } from "./chronicle.ts";
import { siegeOrders } from "./supply.ts";
import {
  type Order,
  type Advice,
  approve,
  review,
  eligible,
  warCouncil,
  fiscalCouncil,
  warningCouncil,
  reliefLegions,
  storyCouncil,
  eventCouncil,
  speakers,
  preview,
} from "./special.ts";

type Props = {
  s: Game;
  update: (f: (g: Game) => string, msg: string, close?: boolean) => void;
  target?: number;
  story?: boolean;
  foreign?: boolean;
};
function FieldEditor({
  s,
  o,
  change,
}: {
  s: Game;
  o: FieldOrder;
  change: (o: Order) => void;
}) {
  const a = o.action;
  const set = (action: FieldOrder["action"]) => change({ ...o, action });
  switch (a.type) {
    case "方略":
      return (
        <select
          aria-label="督战方略"
          value={a.stance}
          onChange={(e) => set({ ...a, stance: +e.target.value })}
        >
          {stances.map((v, i) => (
            <option key={i} value={i}>
              {v}
            </option>
          ))}
        </select>
      );
    case "撤军":
      return (
        <select
          aria-label="撤军目的地"
          value={a.dest}
          onChange={(e) => set({ ...a, dest: +e.target.value })}
        >
          {retreats(s, o.target).map((i) => (
            <option key={i} value={i}>
              {s.cities[i].name}
            </option>
          ))}
        </select>
      );
    case "运粮":
      return (
        <>
          <select
            aria-label="调粮方式"
            value={+a.local}
            onChange={(e) => set({ ...a, local: !!+e.target.value })}
          >
            <option value="0">京仓转运</option>
            <option value="1">军区急运</option>
          </select>
          <label>
            运粮石数
            <input
              type="number"
              min={1}
              max={100000}
              inputMode="numeric"
              value={a.load || ""}
              onChange={(e) => set({ ...a, load: +e.target.value })}
            />
          </label>
        </>
      );
    case "增援":
      return (
        <>
          <select
            aria-label="援军主将"
            value={a.leader}
            onChange={(e) => set({ ...a, leader: +e.target.value })}
          >
            {aidLeaders(s).map((i) => (
              <option key={i} value={i}>
                {s.officers[i].name} · 统 {s.officers[i].skill}
              </option>
            ))}
          </select>
          <label>
            增援人数
            <input
              type="number"
              inputMode="numeric"
              min={1000}
              value={a.count || ""}
              onChange={(e) => set({ ...a, count: +e.target.value })}
            />
          </label>
          <select
            aria-label="增援兵源"
            value={+a.local}
            onChange={(e) => set({ ...a, local: !!+e.target.value })}
          >
            <option value="1">就近调兵</option>
            <option value="0">禁军优先</option>
          </select>
        </>
      );
  }
}
function Editor({
  s,
  o,
  change,
}: {
  s: Game;
  o: Order;
  change: (o: Order) => void;
}) {
  if (o.kind === "督战") return <FieldEditor s={s} o={o} change={change} />;
  const count = "count" in o && (
    <label>
      {o.kind === "购粮" ? "购粮金额（两）" : "人数"}
      <input
        aria-label="改议数量"
        type="number"
        inputMode="numeric"
        min={1}
        value={o.count || ""}
        onChange={(e) => change({ ...o, count: Number(e.target.value) })}
      />
    </label>
  );
  if (o.kind === "裁决" || o.kind === "纪事") {
    const list =
      o.kind === "裁决"
        ? events[o.event].slice(1).map((v) => v.split("｜")[0])
        : briefing(s, s.chronicle.pending!).options.map((v) => v.title);
    return (
      <select
        aria-label="改议处置"
        value={o.index}
        onChange={(e) => change({ ...o, index: +e.target.value })}
      >
        {list.map((t, i) => (
          <option key={i} value={i}>
            {t}
          </option>
        ))}
      </select>
    );
  }
  if (o.kind === "军团迎敌")
    return (
      <select
        aria-label="改议军团"
        value={o.key}
        onChange={(e) => change({ ...o, key: +e.target.value })}
      >
        {reliefLegions(s).map((a) => (
          <option key={a.banner.id} value={a.banner.id}>
            {a.banner.name} · {s.cities[a.city].name}
          </option>
        ))}
      </select>
    );
  if (o.kind === "购粮") return count;
  if (o.kind === "遣散")
    return (
      <>
        <select
          aria-label="改议兵种"
          value={o.tier}
          onChange={(e) => change({ ...o, tier: +e.target.value })}
        >
          {corps.map((t, i) => (
            <option key={i} value={i}>
              {t.name}
            </option>
          ))}
        </select>
        {count}
      </>
    );
  const help = o.kind === "驰援";
  return (
    <>
      <label>
        主将
        <select
          aria-label="改议主将"
          value={o.leader}
          onChange={(e) => change({ ...o, leader: +e.target.value })}
        >
          {eligible(s, help).map((i) => (
            <option key={i} value={i}>
              {s.officers[i].name} · 统 {s.officers[i].skill}
              {!i ? " · 亲征" : ""}
            </option>
          ))}
        </select>
      </label>
      {count}
      <select
        aria-label="改议兵源"
        value={+o.local}
        onChange={(e) => change({ ...o, local: !!+e.target.value })}
      >
        <option value="1">就近调兵</option>
        <option value="0">禁军优先</option>
      </select>
      {o.kind === "攻取" && (
        <>
          <select
            aria-label="开战时机"
            value={o.timing}
            onChange={(e) =>
              change({ ...o, timing: timings[e.target.selectedIndex] })
            }
          >
            {timings.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          {s.regional && (
            <select
              aria-label="改议围城"
              value={o.siege}
              onChange={(e) => change({ ...o, siege: +e.target.value })}
            >
              {siegeOrders.map((t) => (
                <option key={t} value={t}>
                  {t ? "围城 " + t + " 日" : "抵达即攻"}
                </option>
              ))}
            </select>
          )}
        </>
      )}
    </>
  );
}
function Debate({
  s,
  update,
  close,
  agenda,
}: {
  close: () => void;
  agenda: { title: string; situation: string; options: Advice[] };
} & Props) {
  const speaker = speakers(s),
    { groups } = alignments(s);
  const [draft, set] = useState<{ i: number; o: Order } | null>(null);
  function consent(o: Order, who: string, edited: boolean) {
    const q = preview(s, o);
    if (
      q.error ||
      !confirm(
        agenda.title +
          "\n" +
          q.text +
          ("detail" in q && q.detail ? "\n" + q.detail : "") +
          "\n" +
          (o.kind === "遣散" ? "遣散后须重新招募。" : "") +
          (canSway(s) && opinions(s, o, groups).length
            ? "采纳将改变各派声势和领袖忠诚。\n"
            : "") +
          "确认下令？",
      )
    )
      return;
    update((g) => approve(g, o, who, edited), "已下令 · " + q.text, true);
    close();
  }
  return (
    <>
      <div className="edict-quote">
        <strong>{agenda.title}</strong>
        <div>{agenda.situation}</div>库银 {fmt(s.money)} 两 · 库粮{" "}
        {fmt(s.grain)} 石
      </div>
      {agenda.options.map((a, i) => {
        const edit = draft?.i === i,
          who = speaker(a.seat),
          o = edit ? draft.o : a.order,
          q = preview(s, o),
          votes = opinions(s, o, groups),
          support = votes.filter((v) => v.yes).length,
          reply = !q.error && review(s, o);
        return (
          <div key={i} className="counsel-option">
            <b>
              {who} · {a.title}
            </b>
            {!edit && a.order.kind !== "纪事" && <span>{a.argument}</span>}
            {edit && <Editor s={s} o={o} change={(o) => set({ i, o })} />}
            <small>{q.text}</small>
            {"detail" in q && q.detail && <small>{q.detail}</small>}
            {reply && (
              <small className="reply">
                {speaker(reply.seat)}复议 · {reply.text}
              </small>
            )}
            {votes.length > 0 && (
              <details className="court-votes">
                <summary>
                  各派表态 · {support} 赞成　{votes.length - support} 反对
                </summary>
                {votes.map((v) => (
                  <small key={v.side}>
                    <b className={v.yes ? "" : "opposed"}>
                      {v.yes ? "赞成" : "反对"} · {v.name}（{parties[v.side]}）
                    </b>
                    {v.reason}
                  </small>
                ))}
                <small>
                  {canSway(s)
                    ? "采纳后，赞成方声势 +3、领袖忠诚 +1，反对方声势 −2、领袖忠诚 −1。"
                    : "距上次采纳不足十日，本次不改变声势或忠诚。"}
                </small>
              </details>
            )}
            {q.error && <small className="caution">{q.error}</small>}
            <div className="tabs">
              <button
                className="teal"
                disabled={!!q.error}
                onClick={() => consent(o, who, edit)}
              >
                {edit ? "按改议下令" : "采纳"}
              </button>
              <button onClick={() => set(edit ? null : { i, o })}>
                {edit ? "撤销修改" : "修改"}
              </button>
            </div>
          </div>
        );
      })}
      <button className="wide" onClick={close}>
        全部驳回，自行决断
      </button>
    </>
  );
}
function Topics(props: Props & { close: () => void }) {
  const { s, target, story, foreign } = props;
  const targets = s.cities.flatMap((c, i) =>
    c.owner !== s.side &&
    near(s, i) &&
    !s.fronts.some((f) => f.target === i) &&
    s.truce[c.owner] <= s.day
      ? [i]
      : [],
  );
  const warnings = s.invasions.filter((r) => r.arrival > s.day);
  const [topic, select] = useState(
    foreign ? (targets[0] ?? -1) : warnings.length ? -2 : -1,
  );
  const warning = target === undefined ? warnings[-topic - 2] : undefined;
  const active = s.fronts.find((f) => f.target === (target ?? topic));
  const id =
    target ?? (active || warning || targets.includes(topic) ? topic : -1);
  const agenda = s.event
    ? eventCouncil(s)
    : story
      ? storyCouncil(s)
      : warning
        ? warningCouncil(s, warning)
        : active
          ? councilAtFront(s, active)
          : id >= 0
            ? warCouncil(s, id, false)
            : fiscalCouncil(s);
  return (
    <div className="edict-form">
      {target === undefined && !story && !s.event && (
        <label>
          议题
          <select value={id} onChange={(e) => select(+e.target.value)}>
            <option value={-1}>国库与军需</option>
            {warnings.map((r, i) => (
              <option key={-2 - i} value={-2 - i}>
                备战 · {s.cities[r.target].name} · 余 {r.arrival - s.day} 日
              </option>
            ))}
            {s.fronts.map((b) => (
              <option key={b.target} value={b.target}>
                督战 · {s.cities[b.target].name} · {s.officers[b.leader].name}
              </option>
            ))}
            {targets.map((i) => (
              <option key={i} value={i}>
                攻取 · {realmName(s, s.cities[i].owner)} · {s.cities[i].name}
              </option>
            ))}
          </select>
        </label>
      )}
      <small>
        听议不耗政令。空缺由参议列席，确认后才执行。驳回可保留原先安排。
      </small>
      <Debate key={agenda.title + s.day} {...props} agenda={agenda} />
    </div>
  );
}
export function SpecialCouncil(props: Props) {
  const [open, set] = useState(false);
  return (
    <section className="retire-box special">
      <button className="wide" aria-expanded={open} onClick={() => set(!open)}>
        <b>{open ? "特别会议" : "召开特别会议"}</b>
        <span>{open ? "散会 −" : "听取廷议 ＋"}</span>
      </button>
      {open && <Topics {...props} close={() => set(false)} />}
    </section>
  );
}
