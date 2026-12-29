import { dual } from "./era.ts";
import { realmName } from "./foreign.ts";
import { BattleGround } from "./arms-view.tsx";
import { useState } from "react";
import { ChevronRight, Flag, MapPin } from "lucide-react";
import {
  defendersLeft,
  fmt,
  stage,
  stances,
  sum,
  type Front,
  type Game,
} from "./game.ts";
import { type Rules, choices, configure, observe, standard } from "./watch.ts";
import { SpecialCouncil } from "./special-view.tsx";

type Props = {
  s: Game;
  update: (fn: (g: Game) => string, msg: string) => void;
};
export function WatchLink({ s, open }: { s: Game; open: () => void }) {
  const urgent = s.fronts.filter((b) => observe(s, b).flags).length;
  return (
    <button className="wide watch-link" onClick={open}>
      <Flag size={17} />
      <b>御前督战</b>
      <span>
        {urgent
          ? urgent + " 路告急"
          : s.fronts.length
            ? s.fronts.length + " 路进军"
            : "设置督报"}
        {s.desk.unread ? " · 新报 " + s.desk.unread : ""}
      </span>
      <ChevronRight size={15} />
    </button>
  );
}
const labels = {
  interval: "定期上报",
  loss: "折损达到",
  spirit: "士气降至",
  days: "营粮仅余",
};
function Settings({ s, b, update }: { b?: Front } & Props) {
  const initial = b ? b.watch?.rules : s.desk.defaults;
  const [draft, set] = useState<Rules>(initial ?? s.desk.defaults ?? standard);
  const [expand, show] = useState(false);
  const city = b ? s.cities[b.target].name : "全军";
  function apply(next: Rules | null) {
    if (
      !b &&
      s.fronts.some((f) => f.watch) &&
      !confirm(
        "将统一" + (next ? "更改" : "停用") + "各路督报，包括单独设置。确认？",
      )
    )
      return;
    update(
      (g) => configure(g, b?.target ?? null, next),
      city + (next ? "督报已开启" : "督报已关闭"),
    );
    show(false);
  }
  return (
    <div className="watch-rules">
      <button
        className="wide"
        aria-expanded={expand}
        onClick={() => {
          set(initial ?? s.desk.defaults ?? standard);
          show(!expand);
        }}
      >
        <b>{city}督报</b>
        <span>
          {initial
            ? initial.interval
              ? "每 " + initial.interval + " 日"
              : "仅告急"
            : "未开启"}{" "}
          {expand ? "−" : "＋"}
        </span>
      </button>
      {expand && (
        <div className="watch-editor">
          <small>
            {b
              ? "只管本次出击，收兵后结束。"
              : "适用于当前和今后各路出击，统一覆盖各路单独设置。"}
            推进日期时遇到新警情会暂停，原有军报照常送达。
          </small>
          <div>
            {(Object.keys(labels) as (keyof Rules)[]).map((k) => (
              <label key={k}>
                {labels[k]}
                <select
                  value={draft[k]}
                  onChange={(e) => set({ ...draft, [k]: +e.target.value })}
                >
                  {choices[k].map((n) => (
                    <option key={n} value={n}>
                      {!n
                        ? "仅告急"
                        : k === "interval"
                          ? "每 " + n + " 日"
                          : k === "days"
                            ? n + " 日"
                            : k === "loss"
                              ? n + "%"
                              : n}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <div className="tabs">
            {(initial || (!b && s.fronts.some((f) => f.watch))) && (
              <button onClick={() => apply(null)}>停报</button>
            )}
            <button className="teal" onClick={() => apply(draft)}>
              {initial ? "更新" : "开启"}
              {city}督报
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
function Line({
  s,
  b,
  update,
  locate,
  go,
}: { b: Front; locate: (n: number) => void; go: () => void } & Props) {
  const q = observe(s, b),
    c = s.cities[b.target],
    t = b.train;
  return (
    <section
      id={"watch-line-" + b.target}
      className={"watch-line" + (q.flags ? " critical" : "")}
    >
      <div className="watch-title">
        <button onClick={() => locate(b.target)}>
          <MapPin size={16} />
          {c.name} · {realmName(s, c.owner)}
        </button>
        <strong>{stage(s, b)}</strong>
      </div>
      <div className="watch-by">
        {b.banner?.name ?? "行营"} · {s.officers[b.leader].name}　
        {b.direct ? "亲自指挥" : stances[b.stance]}
        {b.watch ? " · 督报中" : ""}
      </div>
      <BattleGround s={s} b={b} compact />
      {q.flags !== 0 && (
        <div className="watch-risk">{q.alarms.filter(Boolean).join("　")}</div>
      )}
      <div className="watch-metrics">
        <span>
          我军<b>{fmt(q.troops)}</b>
        </span>
        <span>
          敌军<b>{fmt(defendersLeft(b))}</b>
        </span>
        <span>
          士气<b>{b.morale}</b>
        </span>
        <span>
          营粮<b>{q.food === null ? "直供" : q.food + " 日"}</b>
        </span>
      </div>
      <div className="watch-gauge">
        <i style={{ width: 100 - q.percent + "%" }} />
      </div>
      <small>
        累计投入 {fmt(q.troops + q.lost)}
        {!!b.allied && " · 协同现有 " + fmt(b.allied)} · 折损 {fmt(q.lost)} 人（
        {q.percent}%）
      </small>
      {!!(q.pending || q.aid) && (
        <small>
          后军 {fmt(q.pending)} 人 · 外援 {fmt(q.aid)} 人，尚未会师
        </small>
      )}
      {t && (
        <small>
          营存 {fmt(t.stock)} 石 ·{" "}
          {t.convoy
            ? fmt(t.convoy.load) + " 石在途，余 " + t.convoy.left + " 日"
            : t.auto
              ? "自动运粮"
              : "手动运粮"}
        </small>
      )}
      <SpecialCouncil
        s={s}
        target={b.target}
        update={(fn, msg) => update(fn, msg)}
      />
      <Settings s={s} b={b} update={update} />
      <button className="wide watch-more" onClick={go}>
        调兵、换将与战场详情 <ChevronRight size={15} />
      </button>
    </section>
  );
}
export function WatchDesk({
  s,
  update,
  locate,
  go,
  raise,
}: {
  locate: (n: number) => void;
  go: (n: number) => void;
  raise: () => void;
} & Props) {
  const [tab, select] = useState(0);
  const fronts = s.fronts
    .map((b) => ({ b, q: observe(s, b) }))
    .sort(
      (a, b) =>
        Number(!!b.q.flags) - Number(!!a.q.flags) || b.q.percent - a.q.percent,
    );
  const d = s.desk,
    urgent = fronts.filter((x) => x.q.flags).length;
  return (
    <section className="watch-desk">
      <div className="watch-banner">
        <div>
          <span>{dual(s)} · 在外进攻</span>
          <b>
            {fronts.length} 路进军　{urgent} 路告急
          </b>
        </div>
        <div>
          本军 {fmt(sum(fronts.map((x) => x.q.troops)))} 人　督报{" "}
          {fronts.filter((x) => x.b.watch).length} 路
        </div>
      </div>
      <div className="tabs">
        {["各路战况", "军令与督报"].map((v, i) => (
          <button
            key={i}
            aria-pressed={tab === i}
            className={i === tab ? "teal" : ""}
            onClick={() => {
              select(i);
              if (i && d.unread)
                update((g) => {
                  g.desk.unread = 0;
                  return "";
                }, "");
            }}
          >
            {v}
            {i && d.unread ? " " + d.unread : ""}
          </button>
        ))}
      </div>
      {!tab ? (
        <>
          <Settings s={s} update={update} />
          {!fronts.length ? (
            <div className="watch-empty">
              <h3>各路尚未出击</h3>
              <p>
                可提前设置全军督报，出征后在这里查看战况、召集大臣复议。遇到敌军来袭，请在边关急报中部署救援。
              </p>
              <button className="wide teal" onClick={raise}>
                前往组军
              </button>
            </div>
          ) : (
            <>
              {fronts.length > 1 && (
                <div className="watch-nav">
                  {fronts.map(({ b, q }) => (
                    <button
                      key={b.target}
                      className={q.flags ? "warning" : ""}
                      onClick={() =>
                        document
                          .getElementById("watch-line-" + b.target)
                          ?.scrollIntoView({ block: "start" })
                      }
                    >
                      {s.cities[b.target].name} ·{" "}
                      {q.flags ? "告急" : fmt(q.troops)}
                    </button>
                  ))}
                </div>
              )}
              <details className="watch-key">
                <summary>告急优先 · 查看统计口径</summary>
                <small>
                  未开督报时按折损 30%、士气 35、营粮 2
                  日标示。本军统计已编入战线的士兵，未计后军与在途外援。折损按累计投入人数计算，营粮按当前部队每日接战两刻估算，未计在途补给。
                </small>
              </details>
              {fronts.map(({ b }) => (
                <Line
                  key={b.target}
                  s={s}
                  b={b}
                  update={update}
                  locate={locate}
                  go={() => go(b.target)}
                />
              ))}
            </>
          )}
        </>
      ) : (
        <>
          <small>保留最近 60 条督报、收兵结报和督战会议军令。</small>
          {!d.entries.length && (
            <p>暂无记录。开启督报，或在前线特别会议中下令。</p>
          )}
          {d.entries.map((e, i) => (
            <div className="watch-record" key={i}>
              <b>
                {e.kind} · {e.city}
              </b>
              　{dual(s, e.day)}
              <small>{e.unit}</small>
              <p>{e.text}</p>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
