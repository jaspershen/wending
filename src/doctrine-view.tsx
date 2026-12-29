import { strategicPressure } from "./council.ts";
import { engagedHost } from "./encounter.ts";
import { HostInfo } from "./encounter-view.tsx";
import { useState } from "react";
import { type Game } from "./game.ts";
import type { Invasion } from "./invasions.ts";
import { realmName } from "./foreign.ts";
import { brief, scout } from "./maneuvers.ts";
import { landNames } from "./arms.ts";
import {
  enabled,
  schools,
  studies,
  research,
  grades,
  rankOf,
  deployed,
  coordinated,
  countered,
} from "./doctrine.ts";

type Props = { s: Game; r: Invasion };
export function OrdersHint({ s, r }: Props) {
  const p = r.plan;
  if (!p) return null;
  const joint = coordinated(s, r);
  const known = brief(s, r).exact;
  const foiled = countered(s, r);
  const unit =
    p.rank < 0
      ? "常军"
      : schools.find((x) => x.id === r.owner)?.name + " · " + grades[p.rank];
  return (
    <section className="orders-hint">
      <b>
        {joint ? p.role + " · " : ""}
        {known ? unit : "战法待查"}
        {known ? " · " + p.tactic : ""}
      </b>
      {joint && (
        <span>
          接战威力 +6%，每日破城 +1。逐路击退或议和，仅剩一国时加成消失。
        </span>
      )}
      {!known ? (
        <span>
          {r.march?.cleared
            ? "已清野防伏，仍可遣斥候核实兵力。"
            : "先遣斥候，能识破偷袭和伏兵。"}
        </span>
      ) : (
        <>
          {p.tactic === "强攻" ? (
            <span>
              {foiled
                ? "粮道受阻，强攻失效。"
                : "每日额外破城 2 点，多耗一日军粮。可绕后断粮或破坏敌营粮道。"}
            </span>
          ) : foiled ? (
            <span className="plan-broken">已识破，敌军失去奇袭加成。</span>
          ) : p.tactic === "围点打援" ? (
            <span>
              攻城每日少破 1 点，外援接战前六刻敌军威力 +25%。就地迎战可避伏。
            </span>
          ) : (
            <span>
              接战前六刻敌军威力 +16%。
              {s.day >= r.arrival + 3
                ? "突袭破城加成已结束。"
                : "围城头三日每日额外破城 2 点。"}
              {s.day < r.arrival ? "可先清野或截击。" : ""}
            </span>
          )}
        </>
      )}
    </section>
  );
}

export function RivalDesk({
  s,
  initial,
  update,
  defend,
  spy,
}: {
  s: Game;
  initial: number;
  update: (fn: (g: Game) => string, msg?: string) => void;
  defend: (i: number) => void;
  spy: (i: number) => void;
}) {
  const [id, select] = useState(initial);
  const living = s.rivals.filter((v) => s.cities.some((c) => c.owner === v.id));
  const first = living.find((v) => s.invasions.some((r) => r.owner === v.id));
  const v = living.find((x) => x.id === id) ?? first ?? living[0];
  if (!v) return <p>列国已平，暂无敌情。</p>;
  const school = schools.find((p) => p.id === v.id)!;
  const { gain, count, next } = research(s, v);
  const rank = rankOf(v.xp),
    march = deployed(s, v.id);
  const orders = s.invasions.filter((r) => r.owner === v.id);
  const status = v.host
    ? "集结中"
    : engagedHost(s, v.id)
      ? "决战中"
      : march
        ? "出征中"
        : s.day < v.ready
          ? "整补余 " + (v.ready - s.day) + " 日"
          : "驻营";
  return (
    <section className="watch-desk rival-desk">
      {!!s.courtBook?.surveys.length && (
        <details className="edict">
          <summary>敌国互援 · {s.courtBook.surveys.length} 报</summary>
          {s.courtBook.surveys.map((e, i) => (
            <p key={i}>{e.text}</p>
          ))}
        </details>
      )}
      <div className="rival-list">
        {living.map((n) => {
          const active = s.invasions.some((r) => r.owner === n.id);
          return (
            <button
              type="button"
              key={n.id}
              aria-pressed={v.id === n.id}
              onClick={() => select(n.id)}
            >
              {realmName(s, n.id)}
              {active && <i>袭</i>}
            </button>
          );
        })}
      </div>
      <section className="watch-banner">
        <div>
          <b>
            {realmName(s, v.id)} · {school.name}
          </b>
          <span>{status}</span>
        </div>
        <div>
          {s.day >= 210 && s.difficulty > 0
            ? (strategicPressure(s, v.id) > 1
                ? "伺机出兵"
                : strategicPressure(s, v.id) < 0
                  ? "倾向自保"
                  : "常备") + " · "
            : ""}
          {count} 州 · 擅长{landNames[school.land]}
          <span>
            {v.wins} 胜 {v.losses} 负
          </span>
        </div>
        <div className="rival-meter">
          <i style={{ width: v.xp + "%" }} />
        </div>
        <div>
          {grades[rank]} · 历练 {v.xp}/100<span>接战 +{rank * 4}%</span>
        </div>
      </section>
      {!enabled(s) && (
        <div className="watch-line">
          建宋后的标准、困难战局启用列国练兵与战法。新军令沿用原有规则，已出发部队保持原难度。
        </div>
      )}
      {v.host && <HostInfo s={s} h={v.host} />}
      {orders.map((r) => {
        const info = brief(s, r);
        return (
          <section className="watch-line critical" key={r.target}>
            <div className="watch-title">
              <strong>
                {s.cities[r.origin].name} → {s.cities[r.target].name}
              </strong>
              <b>
                {r.siege
                  ? "围城中"
                  : "余 " + Math.max(0, r.arrival - s.day) + " 日"}
              </b>
            </div>
            <small>
              {info.leader} · {info.range} 人
            </small>
            {r.plan ? (
              <OrdersHint s={s} r={r} />
            ) : (
              <small>沿用原有军令。</small>
            )}
            <div className="rival-actions">
              {!info.exact && (
                <button
                  disabled={!s.points || s.money < 120}
                  onClick={() =>
                    update((g) => scout(g, r.target), "斥候已核实军情")
                  }
                >
                  侦察 · 120 两
                </button>
              )}
              <button onClick={() => defend(r.target)}>前往布防</button>
            </div>
          </section>
        );
      })}
      <section className="watch-line">
        <div className="watch-title">
          <strong>军备研制</strong>
          <b>
            {next === undefined
              ? "全数研成"
              : studies[next] + " · " + v.progress + "%"}
          </b>
        </div>
        <div className="rival-tech">
          {studies.map((name, k) => (
            <div key={name}>
              <b>
                {name} {v.tech[k]} 级
              </b>
              <span>
                {["出击", "守城", "破城"][k]} +{v.tech[k] * (k === 2 ? 1 : 3)}
                {k === 2 ? "点" : "%"}
              </span>
            </div>
          ))}
        </div>
        <small>
          {next !== undefined && "每月进展 " + gain + " 点，"}
          州郡越富，研制越快。朝局动荡时进展减半。
        </small>
      </section>
      <div className="rival-actions">
        <button onClick={() => spy(v.id)}>派遣密探</button>
      </div>
      <details className="watch-line">
        <summary>如何对付敌军</summary>
        <small>
          列国各有一支主力，由实际驻军抽调。主力每胜历练
          +12，战败折损四分之一历练，整补 30 日。驻营每月训练增加 3
          点，靠训练最多积累 50 点，历练 20、50、80 时各提升一级。擅长地形另增
          4% 接战威力。
        </small>
        <small>
          敌将会避开重兵，估算周边五日内能赶来的军团。行军时花 1 政令和 120
          两侦察，或提前清野，可破偷袭和伏兵。强攻宜截粮。列国合击时，仅剩一国时协同失效。
        </small>
      </details>
    </section>
  );
}
