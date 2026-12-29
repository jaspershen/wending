import { report, band } from "./recon.ts";
import { useState } from "react";
import { Swords, MapPin } from "lucide-react";
import {
  type Game,
  type Battle,
  fmt,
  sum,
  fieldCounts,
  modes,
  travel,
  isFront,
} from "./game.ts";
import { realmName } from "./foreign.ts";
import { issue } from "./supply.ts";
import { member } from "./theaters.ts";
import {
  type Host,
  titleOf,
  plans,
  enemyCamps,
  challenge,
  setDuelOrder,
  encounters,
  fieldEstimate,
} from "./encounter.ts";
import { strengthOf } from "./invasions.ts";
import { forceRatings } from "./ratings.ts";
import { routeDays } from "./arms.ts";

type Props = {
  s: Game;
  update: (fn: (g: Game) => string, msg?: string, close?: boolean) => void;
};
export function HostInfo({
  s,
  h,
  preview = false,
}: {
  s: Game;
  h: Host;
  preview?: boolean;
}) {
  const intel = report(s, h.origin);
  if (!intel.exact)
    return (
      <section className="rival-host">
        <strong>
          {realmName(s, h.owner)} · {titleOf(h.owner)}
        </strong>
        <div>
          {intel.source} ·{" "}
          {intel.unknown ? "兵力待探" : band(strengthOf(h)) + " 人"}
        </div>
        <small>刺探{s.cities[h.origin].name}可查集结详情。</small>
      </section>
    );
  return (
    <section className="rival-host">
      <div>
        <strong>
          {realmName(s, h.owner)} · {titleOf(h.owner)}
        </strong>
        <b>{fmt(strengthOf(h))} 人</b>
      </div>
      <div>
        主将 {h.leader || "偏将"}
        {h.deputy && "　副将 " + h.deputy}
      </div>
      <div>
        士气 {h.will} · 预计战斗力 {fmt(fieldEstimate(s, h))}
      </div>
      <details>
        <summary>
          {s.cities[h.origin].name}
          {preview ? "预计集结" : "大营"} · 来自 {h.columns.length} 州
        </summary>
        <div className="host-towns">
          {h.columns.map((c) => (
            <span key={c.city}>
              {s.cities[c.city].name} {fmt(c.count)}
            </span>
          ))}
        </div>
      </details>
    </section>
  );
}
function Challenge({
  s,
  h,
  update,
  locate,
}: Props & { h: Host; locate: (id: number) => void }) {
  const [key, select] = useState(0),
    [mode, order] = useState(0);
  const war = s.wars[h.owner];
  const units = s.legions
    .filter(
      (a) =>
        !a.wing &&
        !a.retreat &&
        !a.review &&
        a.leader >= 0 &&
        !member(s, a.banner.id) &&
        a.banner.mission?.status !== "执行中" &&
        sum(fieldCounts(a)) >= 1000,
    )
    .sort(
      (a, b) =>
        a.ready - b.ready ||
        travel(a.city, h.origin) - travel(b.city, h.origin),
    );
  const a = units.find((x) => x.banner.id === key) ?? units[0],
    r = a ? forceRatings(s, a) : null;
  const delay = (a?.ready ?? s.day) - s.day;
  const cost = r ? issue(r.size) : 0;
  const name = realmName(s, h.owner);
  return (
    <section className="duel-panel">
      <div className="duel-heading">
        <strong>
          <Swords size={16} /> {war ? "两军对垒" : "邻国列阵"}
        </strong>
        <button onClick={() => locate(h.origin)}>
          <MapPin size={14} />
          {s.cities[h.origin].name}
        </button>
      </div>
      <HostInfo s={s} h={h} />
      <small>
        {war
          ? "敌军最早 " +
            Math.max(0, 10 + h.since - s.day) +
            " 日后可向" +
            s.cities[h.target].name +
            "反攻。"
          : "尚未与" + name + "开战。对方若未开战，集结满 30 日便撤营。"}
      </small>
      {a && r ? (
        <>
          <label>
            我军
            <select
              aria-label={name + "决战军团"}
              value={a.banner.id}
              onChange={(e) => {
                select(+e.target.value);
                order(0);
              }}
            >
              {units.map((l) => (
                <option key={l.banner.id} value={l.banner.id}>
                  {l.banner.name} · {s.officers[l.leader].name} ·{" "}
                  {fmt(sum(fieldCounts(l)))} 人
                </option>
              ))}
            </select>
          </label>
          <div className="duel-own">
            士气 {r.current} · 战斗力 {fmt(r.power)}　行军{" "}
            {routeDays(s, a, h.origin)} 日
          </div>
          <label>
            指挥
            <select
              aria-label={name + "决战指挥"}
              value={mode}
              onChange={(e) => order(+e.target.value)}
            >
              {[...modes, "分路委任"].map((m, i) => (
                <option key={i} value={i} disabled={a.leader === 0 && i === 3}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <button
            className="wide red"
            disabled={delay > 0 || s.grain < Math.max(cost, 1200)}
            onClick={() => {
              if (
                !war &&
                !confirm(
                  "将向" + name + "宣战，命" + a.banner.name + "出击。确定？",
                )
              )
                return;
              update(
                (g) => challenge(g, h.owner, a.banner.id, mode),
                "已发决战军令，推进时间接敌",
                true,
              );
            }}
          >
            {delay > 0
              ? "军团就绪还需 " + delay + " 日"
              : s.grain < Math.max(cost, 1200)
                ? "出征粮不足"
                : (war ? "发起决战" : "宣战并决战") +
                  " · 拨粮 " +
                  fmt(cost) +
                  " 石"}
          </button>
          <small>胜后可乘胜攻城，也可休整。此战只争野外胜负。</small>
        </>
      ) : (
        <small>请先准备一支千人以上、未领其他任务的军团。</small>
      )}
    </section>
  );
}
export function RivalLines({
  s,
  update,
  locate,
}: Props & { locate: (i: number) => void }) {
  return (
    <>
      {encounters(s).map((b) => (
        <div key={b.target} className="duel-link">
          <strong>决战 · {s.cities[b.target].name}城外</strong>
          <div>
            {isFront(b) && b.banner?.name} 对阵 {titleOf(b.clash!.owner)}
          </div>
          <button
            className="wide"
            onClick={() =>
              document
                .getElementById("watch-target-" + b.target)
                ?.scrollIntoView({ block: "start" })
            }
          >
            查看战场与方略
          </button>
        </div>
      ))}
      {enemyCamps(s)
        .filter((h) => !report(s, h.origin).unknown)
        .map((h) => (
          <Challenge key={h.owner} {...{ s, h, update, locate }} />
        ))}
    </>
  );
}
export function DuelOrders({ s, b, update }: Props & { b: Battle }) {
  if (!b.clash) return null;
  const k = b.duelOrder ?? plans[0];
  return (
    <section className="duel-command">
      <strong>
        {isFront(b) && b.banner?.name}　对阵　{titleOf(b.clash.owner)}
      </strong>
      <div>
        敌将 {[b.rival, b.clash.deputy].filter(Boolean).join("、") || "偏将"} ·
        士气 {Math.max(0, b.will)}
      </div>
      {b.duration ? (
        <div>决战方略 · {k}</div>
      ) : (
        <>
          <div className="tabs">
            {plans.map((p) => (
              <button
                className={k === p ? "teal" : ""}
                key={p}
                aria-pressed={k === p}
                onClick={() => update((g) => setDuelOrder(g, b.target, p))}
              >
                {p}
              </button>
            ))}
          </div>
          <div>
            {k === "抢占先机"
              ? "前四刻伤敌 +24%，我方承伤 +20%。"
              : k === "以逸待劳"
                ? "前四刻伤敌 −38%，承伤 −24%，此后伤敌 +12%。"
                : "攻守如常。首刻交锋前可更换方略。"}
          </div>
        </>
      )}
    </section>
  );
}
