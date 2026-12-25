import { useState } from "react";
import { Flag, MapPin, Swords, ScrollText, ChevronRight } from "lucide-react";
import {
  army,
  fieldArmy,
  available,
  baseFor,
  command,
  council,
  declareWar,
  factions,
  fmt,
  modes,
  near,
  reason,
  relocate,
  stage,
  start,
  stances,
  styles,
  sum,
  travel,
  type Front,
  type Game,
} from "./game.ts";
import { inks, realms } from "./realms.ts";
type Props = {
  s: Game;
  update: (
    effect: (g: Game) => string | void,
    msg?: string,
    close?: boolean,
  ) => void;
};
type Navigate = Props & {
  locate: (i: number) => void;
  deploy: (i: number) => void;
};
const names = (s: Game, b: Front) =>
  s.officers[b.leader].name +
  (b.deputy < 0 ? "" : " · " + s.officers[b.deputy].name);
function generals(s: Game, exclude: number, allowSelf = false) {
  return s.officers.flatMap((o, i) =>
    i !== exclude && (i !== 0 || allowSelf) && available(s, i) ? [i] : [],
  );
}
function options(s: Game, ids: number[]) {
  return ids.map((i) => {
    const o = s.officers[i];
    return (
      <option value={i} key={i}>
        {o.name} · {styles[o.style]} {o.skill}
      </option>
    );
  });
}
export function Position({ s, update, city }: { city: number } & Props) {
  const [dest, move] = useState(s.cities[city].owner === s.side ? city : s.hq);
  return (
    <section className="station">
      <div>
        <b>
          <Flag size={16} /> {s.side === 7 ? "御驾" : "主帅"}坐镇 ·{" "}
          {s.cities[s.hq].name}
        </b>
        <small>
          {s.hq === 0 ? "开封大营" : "行营"} · 政令 {s.points}/4
        </small>
      </div>
      <div>
        <select
          aria-label="选择坐镇城池"
          value={dest}
          onChange={(e) => move(+e.target.value)}
        >
          {s.cities.map(
            (c, i) =>
              c.owner === s.side && (
                <option key={i} value={i}>
                  {c.name}
                  {i === 0 ? "（京师）" : ""}
                </option>
              ),
          )}
        </select>
        <button
          disabled={s.hq === dest || !s.points}
          onClick={() =>
            update((g) => relocate(g, dest), "已移驻" + s.cities[dest].name)
          }
        >
          移驻 · 1 政令
        </button>
      </div>
      <small>从邻城督战，每日士气 +2。离驻地越近，出兵越快。</small>
    </section>
  );
}
export function Deployment({
  s,
  update,
  city,
  begin,
}: { city: number; begin: (mode: number) => void } & Props) {
  const c = s.cities[city],
    free = generals(s, -1),
    origin = baseFor(s, city),
    max = army(s);
  const [mode, order] = useState(free.length ? 3 : 0);
  const [leader, appoint] = useState(free[0] ?? 0);
  const [deputy, assist] = useState(-1);
  const [count, send] = useState(
    String(
      free.length
        ? Math.min(max, Math.max(1000, Math.floor(max / 200) * 100))
        : Math.min(max, 8000),
    ),
  );
  const n = Number(count),
    ok = Number.isSafeInteger(n) && n >= 1000 && n <= max;
  const officer = s.officers[leader];
  function changeMode(i: number) {
    if (i === 3 && leader === 0) {
      appoint(free[0]);
      if (deputy === free[0]) assist(-1);
    }
    order(i);
  }
  return (
    <section className="mobilize">
      <div className="row">
        <b style={{ color: inks[c.owner] }}>
          {factions[c.owner]} · {c.name}
        </b>
        <span>
          守军 {fmt(c.guards)}　城防 {c.wall}
        </span>
      </div>
      <div className="tabs plan">
        {[3, 0, 1, 2].map((i) => (
          <button
            key={i}
            disabled={i === 3 && !free.length}
            aria-pressed={mode === i}
            className={mode === i ? "teal" : ""}
            onClick={() => changeMode(i)}
          >
            {i === 3 ? "分路出征" : modes[i]}
          </button>
        ))}
      </div>
      <p>
        {mode === 3
          ? "坐镇" +
            s.cities[s.hq].name +
            "，派将从" +
            s.cities[origin].name +
            "出发，预计 " +
            travel(s, origin) +
            " 日抵达。可继续派兵。"
          : [
              "立即入场，亲自下令。",
              "立即观战，可接管任一部。",
              "立即推演至本场结束。",
            ][mode]}
      </p>
      <div className="row">
        <label htmlFor="leader">主将</label>
        <select
          id="leader"
          value={leader}
          onChange={(e) => {
            const i = +e.target.value;
            appoint(i);
            if (deputy === i) assist(-1);
          }}
        >
          {options(s, generals(s, -1, mode !== 3))}
        </select>
      </div>
      <div className="row">
        <label htmlFor="deputy">副将</label>
        <select
          id="deputy"
          value={deputy}
          onChange={(e) => assist(+e.target.value)}
        >
          <option value={-1}>不设副将</option>
          {options(s, generals(s, leader))}
        </select>
      </div>
      <small>
        主将忠诚 {officer.loyal} ·{" "}
        {
          [
            "两翼迂回，中军突击",
            "全军强攻",
            "间歇固守",
            "侧翼牵制",
            "远射压制",
          ][officer.style]
        }
        。副将提高战力，出征中不可重复派遣。
      </small>
      <div className="row">
        <label htmlFor="troops">出兵人数</label>
        <input
          id="troops"
          type="number"
          inputMode="numeric"
          min={1000}
          max={max}
          value={count}
          onChange={(e) => send(e.target.value)}
        />
        <b>/ {fmt(max)}</b>
      </div>
      <input
        type="range"
        aria-label="出兵数"
        min="1000"
        max={max}
        value={ok ? n : 1000}
        onChange={(e) => send(e.target.value)}
      />
      <div className="tabs quotas">
        {[
          ["三成", 0.3],
          ["半数", 0.5],
          ["八成", 0.8],
          ["全部", 1],
        ].map(([k, r]) => (
          <button
            key={k}
            onClick={() =>
              send(String(Math.max(1000, Math.floor(max * Number(r)))))
            }
          >
            {k}
          </button>
        ))}
      </div>
      <p>
        {ok
          ? "留守 " +
            fmt(max - n) +
            " 人 · 每刻最多耗粮 " +
            Math.ceil(n / 185) +
            " 石"
          : "请填写 1,000 至 " + fmt(max) + " 之间的整数"}
        <br />
        {s.wars[c.owner]
          ? "正与" + factions[c.owner] + "交战"
          : "发兵即向" + factions[c.owner] + "宣战"}
      </p>
      <button
        disabled={!ok}
        className="wide red"
        onClick={() => {
          begin(mode);
          update(
            (g) => start(g, city, leader, n, mode, false, deputy),
            mode === 3 ? officer.name + "已领兵，推进时间接收军报" : "",
            true,
          );
        }}
      >
        发兵 · 耗粮 1,200 石
      </button>
    </section>
  );
}
function FrontCard({
  s,
  b,
  update,
  locate,
}: Pick<Navigate, "s" | "update" | "locate"> & { b: Front }) {
  const [men, setMen] = useState("500"),
    [replacement, replace] = useState(-1);
  const idle = generals(s, -1),
    c = s.cities[b.target],
    n = Number(men);
  const change = idle.includes(replacement) ? replacement : (idle[0] ?? -1);
  return (
    <section className="front-card">
      <div className="front-title">
        <button onClick={() => locate(b.target)}>
          <MapPin size={16} />
          {c.name} · {factions[c.owner]}
        </button>
        <b>{stage(s, b)}</b>
      </div>
      <div className="front-name">
        {names(s, b)}
        <small>出发地 · {s.cities[b.origin].name}</small>
      </div>
      <div className="combatants">
        <span>
          我军 <b>{fmt(sum(b.ours))}</b>
        </span>
        <span>
          士气 <b>{b.morale}</b>
        </span>
        <span>
          敌军{" "}
          <b>{fmt(sum(b.enemy) + (b.phase ? 0 : Math.ceil(b.foes * 0.45)))}</b>
        </span>
      </div>
      <div className="field-bar">
        <i style={{ width: (sum(b.ours) * 100) / b.start + "%" }} />
      </div>
      <div className="tabs">
        {stances.map((name, i) => (
          <button
            key={i}
            className={b.stance === i ? "teal" : ""}
            aria-pressed={b.stance === i}
            onClick={() =>
              update(
                (g) => command(g, b.target, "方略", i),
                c.name + " · 已令" + name,
              )
            }
          >
            {name}
          </button>
        ))}
      </div>
      <small>
        {
          [
            "主将自行选择战术。",
            "强攻城门，伤亡风险较高。",
            "降低伤亡，仍会交战。",
          ][b.stance]
        }{" "}
        已耗粮 {fmt(b.spent)} 石{b.phase ? " · 城门 " + fmt(b.wall) : ""}
      </small>
      <details>
        <summary>增援、换将或撤军</summary>
        <div className="field-action">
          <input
            aria-label={"增援" + c.name + "人数"}
            type="number"
            inputMode="numeric"
            min="1"
            max={army(s)}
            value={men}
            onChange={(e) => setMen(e.target.value)}
          />
          <button
            disabled={
              !Number.isSafeInteger(n) || n < 1 || n > army(s) || s.grain < 300
            }
            onClick={() =>
              update(
                (g) => command(g, b.target, "增援", n),
                c.name + "援军已到",
              )
            }
          >
            增援 · 300 石
          </button>
        </div>
        <div className="field-action">
          <select
            aria-label={"接替" + c.name + "主将"}
            value={change}
            onChange={(e) => replace(+e.target.value)}
          >
            {!idle.length && <option value={-1}>暂无空闲将领</option>}
            {options(s, idle)}
          </select>
          <button
            disabled={change === -1}
            onClick={() =>
              update((g) => command(g, b.target, "换将", change), "已更换主将")
            }
          >
            换将
          </button>
        </div>
        <button
          className="wide"
          onClick={() => {
            if (confirm("从" + c.name + "撤军？余部归营，已耗军粮不返还。"))
              update((g) => command(g, b.target, "撤军"), "已撤军");
          }}
        >
          撤军
        </button>
      </details>
    </section>
  );
}
export function Command({
  s,
  update,
  deploy,
  locate,
  city,
  initial,
  featured,
}: { city: number; initial: number; featured: number } & Navigate) {
  const [tab, show] = useState(initial),
    [filter, setFilter] = useState(-1);
  const possible = s.cities.flatMap((c, i) =>
    c.owner !== s.side && near(s, i) && !s.fronts.some((f) => f.target === i)
      ? [i]
      : [],
  );
  const targets = possible
    .filter((i) => filter === -1 || s.cities[i].owner === filter)
    .sort(
      (a, b) =>
        Number(!!reason(s, a)) - Number(!!reason(s, b)) ||
        s.cities[a].guards - s.cities[b].guards,
    );
  const opponents = factions.filter((_, i) => s.wars[i]);
  return (
    <section className="command">
      <div className="high-command">
        <div>
          <strong>
            {s.side === 7 ? "御营" : "大营"} · {s.cities[s.hq].name}
          </strong>
          <span>
            训练 {s.drill}　军心 {s.trust}
          </span>
        </div>
        <div>
          <span>
            可调 <b>{fmt(army(s))}</b>
          </span>
          <span>
            在外 <b>{fmt(fieldArmy(s))}</b>
          </span>
          <span>粮 {fmt(s.grain)}</span>
        </div>
        <div>
          {opponents.length
            ? "交战 · " + opponents.join("、")
            : "尚未与其他势力交战"}
        </div>
      </div>
      <div className="tabs">
        {[
          "战局 " + s.fronts.length,
          "点兵",
          "军报" + (s.unread ? " " + s.unread : ""),
        ].map((t, i) => (
          <button
            className={tab === i ? "teal" : ""}
            key={i}
            onClick={() => {
              show(i);
              if (i === 2 && s.unread)
                update((g) => {
                  g.unread = 0;
                });
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 0 && (
        <>
          {[...s.fronts]
            .sort(
              (a, b) =>
                Number(b.target === featured) - Number(a.target === featured),
            )
            .map((b) => (
              <FrontCard
                key={b.target}
                b={b}
                s={s}
                locate={locate}
                update={update}
              />
            ))}
          <button className="wide teal" onClick={() => show(1)}>
            <Swords size={16} />
            {s.fronts.length ? "另派一路" : "点兵出征"}
          </button>
          <Position s={s} city={city} update={update} />
        </>
      )}
      {tab === 1 && (
        <>
          <div className="row">
            <span>相邻目标 · {targets.length} 城</span>
            <select
              aria-label="按势力点兵"
              value={filter}
              onChange={(e) => setFilter(+e.target.value)}
            >
              <option value={-1}>全部势力</option>
              {factions.map(
                (v, i) =>
                  possible.some((j) => s.cities[j].owner === i) && (
                    <option key={i} value={i}>
                      {v}
                      {s.wars[i] ? " · 交战中" : ""}
                    </option>
                  ),
              )}
            </select>
          </div>
          {targets.map((i) => (
            <button
              className="choice"
              key={i}
              disabled={!!reason(s, i)}
              onClick={() => deploy(i)}
            >
              {s.cities[i].name} · {factions[s.cities[i].owner]}
              <small>
                守军 {fmt(s.cities[i].guards)}　城防 {s.cities[i].wall}　
                {reason(s, i) || "可出征 →"}
              </small>
            </button>
          ))}
          {!targets.length && <p>暂时没有相邻目标。</p>}
        </>
      )}
      {tab === 2 && (
        <>
          <button className="wide teal" onClick={() => show(0)}>
            <ScrollText size={15} />
            调度各军
            <ChevronRight size={14} />
          </button>
          {!s.reports.length && (
            <p>
              暂时没有军报。分路出征后推进时间，抵达、交战和胜负会在这里呈报。
            </p>
          )}
          {s.reports.map((r, i) => (
            <p key={i} className="log">
              {r}
            </p>
          ))}
        </>
      )}
    </section>
  );
}
export function Diplomacy({ s, update }: Props) {
  return (
    <section className="relations">
      <p>
        可同时向多国宣战。议和耗费 1,800
        贯和一道政令，将撤回该国境内各军，停战六十日。
      </p>
      {realms(s)
        .filter((r) => !r.mine)
        .map((r) => {
          const peace = s.truce[r.id] > s.day;
          return (
            <div key={r.id} className="row">
              <div>
                <b style={{ color: inks[r.id] }}>
                  {r.name} · {r.cities.length} 城
                </b>
                <small>{r.relation}</small>
              </div>
              <div>
                {!s.wars[r.id] && !peace && (
                  <button
                    className="red"
                    aria-label={"向" + r.name + "宣战"}
                    onClick={() =>
                      update(
                        (g) => declareWar(g, r.id),
                        "已向" + r.name + "宣战",
                      )
                    }
                  >
                    宣战
                  </button>
                )}
                <button
                  disabled={peace}
                  aria-label={"与" + r.name + "议和"}
                  onClick={() => {
                    if (
                      !s.fronts.some(
                        (f) => s.cities[f.target].owner === r.id,
                      ) ||
                      confirm("议和将撤回进攻" + r.name + "的各路兵马，确定？")
                    )
                      update((g) => council(g, "和谈", r.id), "停战六十日");
                  }}
                >
                  {peace ? "停战中" : "议和"}
                </button>
              </div>
            </div>
          );
        })}
    </section>
  );
}
