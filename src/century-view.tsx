import { useState, useEffect } from "react";
import {
  Map as MapIcon,
  Landmark,
  Shield,
  ChevronRight,
  Scroll,
  Users,
  Compass,
  BookOpen,
  Crown,
} from "lucide-react";
import {
  type Game,
  initCentury,
  capital,
  fmt,
  links,
  cityTroops,
  sum,
  totalArmy,
  fieldArmy,
} from "./game.ts";
import { dual } from "./era.ts";
import {
  type BorderOrder,
  type Century,
  ways,
  troubles,
  reforms,
  clans,
  note,
} from "./century.ts";
import {
  census,
  taxModifier,
  work,
  worksDone,
  structures,
  cost,
  construct,
  possibleSite,
  ambitions,
  roadDelay,
} from "./realm-cycle.ts";
import { agent, levelAt, danger, replies, setOrder } from "./border-watch.ts";
import {
  school,
  personAge,
  tend,
  household,
  decision,
  reform,
  support,
  recallScholar,
} from "./realm-life.ts";

import { inService, file, biography, edict } from "./careers.ts";
import { realmName } from "./foreign.ts";
import { report, garrisonText } from "./recon.ts";
import { activeIntel } from "./intel-state.ts";
import { district, bases, depot } from "./regions.ts";
import { terrain, landNames } from "./arms.ts";
import { geo, span, west, north, depth } from "./atlas-data.ts";
import { fills } from "./realms.ts";
import { roadTo } from "./supply.ts";
import { built } from "./statecraft.ts";
import { brief } from "./maneuvers.ts";
import { pressure } from "./blockade.ts";
import { parties } from "./politics.ts";

type Props = {
  s: Game;
  city: number;
  update: (f: (s: Game) => void | string, msg?: string) => void;
  locate: (i: number) => void;
  spy: (i: number) => void;
  military: (tab: number, i?: number) => void;
  district: (i: number) => void;
  rival: (i: number) => void;
  initial: number;
  go: (n: number) => void;
};
type View = Props & { x: Century; town: number; select: (i: number) => void };
const chapters = [
  "边防",
  "舆图",
  "户籍",
  "列国",
  "人才",
  "世家",
  "王朝",
  "纪事",
];
const icons = [
  Shield,
  MapIcon,
  Users,
  Compass,
  BookOpen,
  Landmark,
  Crown,
  Scroll,
];
const lands = (s: Game) =>
  s.cities.flatMap((c, i) => (c.owner === s.side ? [i] : []));
const others = (s: Game) =>
  Array.from(new Set(s.cities.map((c) => c.owner))).filter((i) => i !== s.side);
function Town({
  s,
  ids,
  town,
  select,
  label = "州府",
  owners,
}: {
  owners?: number[];
  s: Game;
  ids: number[];
  town: number;
  select: (i: number) => void;
  label?: string;
}) {
  return (
    <label>
      {label}
      <select
        aria-label={label}
        value={town}
        onChange={(e) => select(+e.target.value)}
      >
        {ids.map((i) => (
          <option key={i} value={i}>
            {s.cities[i].name} ·{" "}
            {realmName(s, owners?.[i] ?? s.cities[i].owner)}
          </option>
        ))}
      </select>
    </label>
  );
}
function Country({
  s,
  id,
  choose,
  title,
  any,
}: {
  s: Game;
  id: number;
  choose: (n: number) => void;
  title: string;
  any?: string;
}) {
  return (
    <label>
      {title}
      <select
        aria-label={title}
        value={id}
        onChange={(e) => choose(+e.target.value)}
      >
        {any && <option value={-1}>{any}</option>}
        {others(s).map((i) => (
          <option value={i} key={i}>
            {realmName(s, i)}
            {s.wars[i] ? " · 交战" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
function Amount({
  n,
  label,
  set,
}: {
  n: number;
  label: string;
  set: (n: number) => void;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        min="0"
        inputMode="numeric"
        aria-label={label}
        value={n || ""}
        placeholder="0"
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}
function Readings({ items }: { items: (string | number)[][] }) {
  return (
    <div className="cen-metrics">
      {items.map(([a, b]) => (
        <div key={a}>
          <small>{a}</small>
          <b>{b}</b>
        </div>
      ))}
    </div>
  );
}
function Order({
  hub,
  s,
  x,
  update,
  district: inspect,
}: View & { hub: number }) {
  const z = district(hub, s),
    old = x.orders.find((a) => a.hub === hub);
  const [o, set] = useState<BorderOrder>(
    old ?? {
      hub,
      level: 1,
      tactic: 1,
      enemy: -1,
      keep: Math.min(5000, Math.floor(s.cities[hub].guards / 2)),
      cap: 15000,
      aid: false,
      cross: false,
      priority: -1,
    },
  );
  const patch = (p: Partial<BorderOrder>) => set({ ...o, ...p });
  const ids = z.cities.filter((i) => s.cities[i].owner === s.side);
  return (
    <section>
      <h3>
        {z.name} · {s.cities[hub].name}
        <em>{old ? "已颁行" : "待颁行"}</em>
      </h3>
      <button className="cen-link" onClick={() => inspect(hub)}>
        城防军 {fmt(s.cities[hub].guards)} ·{" "}
        {z.chief >= 0 ? s.officers[z.chief].name : "主将空缺"} · 辖 {ids.length}{" "}
        州 ›
      </button>
      <Country
        s={s}
        title="防御方向"
        id={o.enemy}
        choose={(enemy) => patch({ enemy, cross: false })}
        any="所有来敌"
      />
      <label>
        重点保护
        <select
          value={o.priority}
          onChange={(e) => patch({ priority: +e.target.value })}
        >
          <option value={-1}>全区同等</option>
          {ids.map((i) => (
            <option key={i} value={i}>
              {s.cities[i].name}
            </option>
          ))}
        </select>
      </label>
      <label>
        战备等级
        <select
          value={o.level}
          onChange={(e) => patch({ level: +e.target.value })}
        >
          {["仅奏报", "常备 · 余六日截击", "戒严 · 立即截击"].map((t, i) => (
            <option key={i} value={i}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <label>
        敌军入境
        <select
          value={o.tactic}
          onChange={(e) => patch({ tactic: +e.target.value })}
        >
          {replies.map((t, i) => (
            <option key={i} value={i}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <Amount label="最低留守" n={o.keep} set={(keep) => patch({ keep })} />
      <Amount label="单路上限" n={o.cap} set={(cap) => patch({ cap })} />
      <label className="cen-check">
        <input
          type="checkbox"
          checked={o.aid}
          onChange={(e) => patch({ aid: e.target.checked })}
        />
        准许与他区互援
      </label>
      <label className="cen-check">
        <input
          type="checkbox"
          checked={o.cross}
          disabled={o.enemy < 0}
          onChange={(e) => patch({ cross: e.target.checked })}
        />
        准许依三年方略越境
      </label>
      <p>
        只调城防军和闲置将领。无法截击时改为驰援，无法驰援时先守三日。城危则奏请亲裁。越境另需指定敌国、已开战且获方略授权。
      </p>
      <div className="cen-actions">
        {old && (
          <button
            onClick={() => update((g) => setOrder(g, o, true), "已收回预案")}
          >
            撤销
          </button>
        )}
        <button
          className="teal"
          onClick={() => update((g) => setOrder(g, o), "预案已颁行")}
        >
          颁行预案
        </button>
      </div>
    </section>
  );
}
function Frontier(v: View) {
  const { s, x, town, select, military, spy, update } = v;
  const hubs = bases(s),
    [hub, change] = useState(
      s.cities[town].owner === s.side ? depot(s, town) : hubs[0],
    );
  const watch = lands(s)
    .map((i) => ({ i, k: levelAt(s, i) }))
    .filter((r) => r.k > 0)
    .sort((a, b) => b.k - a.k);
  const [target, pick] = useState(
    s.cities[town].owner !== s.side
      ? town
      : (x.reports[0]?.city ?? s.cities.findIndex((c) => c.owner !== s.side)),
  );
  const c = s.cities[target],
    active = x.agents.includes(target);
  return (
    <>
      <Readings
        items={[
          ["来袭", s.invasions.length + " 路"],
          ["边情异动", watch.length + " 州"],
          ["已设预案", x.orders.length + " 区"],
        ]}
      />
      {s.invasions.map((r) => (
        <button
          className="cen-alarm"
          key={r.target}
          onClick={() => military(0, r.target)}
        >
          {s.cities[r.target].name}告急 · {realmName(s, r.owner)}{" "}
          {brief(s, r).range} 人 <br />
          {r.arrival > s.day
            ? "余 " + (r.arrival - s.day) + " 日抵达"
            : "围城中"}{" "}
          · 预计可守 {pressure(s, r).days} 日 ›
        </button>
      ))}
      <div className="cen-scroll">
        {watch.map(({ i, k }) => (
          <button
            key={i}
            data-risk={k}
            onClick={() => {
              change(depot(s, i));
              select(i);
            }}
          >
            {s.cities[i].name} · {danger[k]}
          </button>
        ))}
      </div>
      <Town s={s} ids={hubs} town={hub} select={change} label="军区大营" />
      <Order key={hub} {...v} hub={hub} />
      {c && (
        <section>
          <h3>
            常驻耳目<em>{x.agents.length} / 5</em>
          </h3>
          <Town
            s={s}
            ids={s.cities.flatMap((c, i) => (c.owner === s.side ? [] : [i]))}
            town={target}
            select={pick}
            label="驻探州"
          />
          <p>
            {report(s, target).source} · 驻军 {garrisonText(s, target)}
            。刺探成功后可设密探，每五日更新，三十日 120 两。缺银或易主即撤。
          </p>
          <div className="cen-actions">
            <button onClick={() => spy(target)}>派遣密探</button>
            <button
              disabled={!active && !activeIntel(s, "刺探军情", c.owner, c.id)}
              onClick={() =>
                update(
                  (g) => agent(g, target),
                  active ? "已撤回" : "已设常驻密探",
                )
              }
            >
              {active ? "撤回驻探" : "常驻 · 120 两"}
            </button>
          </div>
          {x.agents.map((i) => (
            <button className="cen-link" key={i} onClick={() => pick(i)}>
              {s.cities[i].name} · {report(s, i).source} · {garrisonText(s, i)}{" "}
              ›
            </button>
          ))}
        </section>
      )}
    </>
  );
}
const layers = ["边情", "人口", "富庶", "民心", "粮道", "地势", "沿革"];
const dyes = ["#eee2ba", "#bace94", "#69ab89", "#367f71", "#15524f"];
const alerts = ["#a5c495", "#ebd283", "#e89750", "#c55137", "#812134"];
function Atlas(v: View) {
  const { s, x, town, select, locate, spy } = v;
  const [layer, paint] = useState(0),
    [index, slide] = useState(x.history.length - 1),
    [play, run] = useState(false),
    [zoom, enlarge] = useState(1);
  const c = s.cities[town],
    own = c.owner === s.side;
  const h = x.history[index] ?? x.history.at(-1)!;
  const supply = roadTo(s, town),
    route = supply.path;
  const at = geo.cities[town];
  useEffect(() => {
    if (!play) return;
    const timer = setTimeout(() => {
      if (index >= x.history.length - 1) run(false);
      else slide(index + 1);
    }, 900);
    return () => clearTimeout(timer);
  }, [index, play, x.history.length]);
  const territory = layer === 6,
    step = layer === 1 ? 50000 : 20;
  const values = s.cities.map((c, i) =>
    layer === 0
      ? levelAt(s, i)
      : layer === 1
        ? c.pop
        : layer === 2
          ? c.wealth
          : layer === 3
            ? c.love
            : layer === 4
              ? Number(built(s, i, 4))
              : terrain(i),
  );
  const tint = (i: number) =>
    territory
      ? fills[h.owners[i]]
      : layer === 0
        ? (alerts[values[i]] ?? "#cec9b9")
        : layer === 4
          ? s.cities[i].owner === s.side
            ? values[i]
              ? "#286a45"
              : "#9db696"
            : "#d8cbb2"
          : layer === 5
            ? ["#c9cf91", "#ad8660", "#70acbe", "#c17246"][values[i]]
            : dyes[Math.max(0, Math.min(4, Math.floor(values[i] / step)))];
  const point = (i: number) => geo.cities[i].join(",");
  const hub = capital(s);
  return (
    <>
      <div className="cen-tabs cen-layers">
        {layers.map((t, i) => (
          <button
            key={t}
            aria-pressed={layer === i}
            onClick={() => {
              paint(i);
              run(false);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="cen-atlas">
        <svg
          viewBox={[-west, -north, span, depth].join(" ")}
          style={{ width: zoom * 100 + "%" }}
          aria-label={layers[layer] + "分布图"}
        >
          {geo.districts.map((d, i) => (
            <path
              key={i}
              d={d}
              fill={tint(i)}
              stroke="#746749"
              strokeWidth={1.2}
              onClick={() => select(i)}
            >
              <title>{s.cities[i].name}</title>
            </path>
          ))}
          <g pointerEvents="none">
            {layer === 4 && route.length > 0 && (
              <polyline
                fill="none"
                points={route.map(point).join(" ")}
                stroke="#8d301c"
                strokeWidth="9"
                strokeLinejoin="round"
              />
            )}
            {layer === 4 &&
              s.cities.map(
                (_, i) =>
                  (built(s, i, 4) || i === hub) && (
                    <circle
                      key={i}
                      cx={geo.cities[i][0]}
                      cy={geo.cities[i][1]}
                      r="13"
                      fill="#ffe099"
                      stroke="#81481b"
                      strokeWidth="5"
                    />
                  ),
              )}
            {layer === 5 &&
              links[town].map((j) => (
                <polyline
                  key={j}
                  fill="none"
                  stroke="#713311"
                  strokeWidth="6"
                  points={point(town) + " " + point(j)}
                />
              ))}
            {layer === 0 &&
              s.invasions.map((r) => (
                <polyline
                  key={r.target}
                  fill="none"
                  stroke="#8b2521"
                  strokeWidth="9"
                  strokeDasharray="12 5"
                  points={point(r.origin) + " " + point(r.target)}
                />
              ))}
            <path
              d={geo.districts[town]}
              fill="none"
              stroke="#fff"
              strokeWidth="6"
            />
            <circle
              cx={at[0]}
              cy={at[1]}
              r="20"
              fill="#aa3520"
              stroke="#ffedb8"
              strokeWidth="7"
            />
          </g>
        </svg>
      </div>
      <div className="cen-legend">
        <span>
          {layer === 0 ? (
            danger.map((t, i) => (
              <b key={t}>
                <i style={{ background: alerts[i] }} />
                {t}
              </b>
            ))
          ) : layer === 4 ? (
            "金点为京仓与粮仓 · 红线为京师粮道"
          ) : layer === 5 ? (
            "绿平原 · 褐山地 · 蓝江河 · 朱关隘"
          ) : territory ? (
            "按当时控制范围着色"
          ) : (
            <>
              低{" "}
              {dyes.map((d) => (
                <i key={d} style={{ background: d }} />
              ))}{" "}
              高
            </>
          )}
        </span>
        <button onClick={() => enlarge(zoom === 1 ? 2 : 1)}>
          {zoom === 1 ? "放大" : "还原"}
        </button>
      </div>
      {territory && (
        <section>
          <h3>
            {dual(s, h.day)}
            <em>
              {index + 1} / {x.history.length}
            </em>
          </h3>
          <p>{h.caption}</p>
          <input
            aria-label="沿革时间"
            type="range"
            min="0"
            max={x.history.length - 1}
            value={index}
            onChange={(e) => {
              run(false);
              slide(+e.target.value);
            }}
          />
          <button
            className="wide"
            disabled={x.history.length < 2}
            onClick={() => {
              if (index === x.history.length - 1) slide(0);
              run(!play);
            }}
          >
            {play ? "暂停" : "回放疆域"}
          </button>
        </section>
      )}
      <Town
        {...{ s, town, select }}
        owners={territory ? h.owners : undefined}
        ids={s.cities.map((_, i) => i)}
      />
      <section>
        <h3>
          {c.name} · {realmName(s, territory ? h.owners[town] : c.owner)}
          <em>{landNames[terrain(town)]}</em>
        </h3>
        {!territory && (
          <>
            <p>
              在籍 {fmt(c.pop)} · 富裕 {c.wealth} · 民心 {c.love}
            </p>
            {layer === 4 && (
              <p>
                {town === hub
                  ? "京仓所在"
                  : route.length
                    ? "京仓调粮约 " +
                      supply.days +
                      " 日，经 " +
                      route.map((i) => s.cities[i].name).join(" → ")
                    : "京仓粮道不通"}
              </p>
            )}
            {layer === 0 && (
              <p>
                {own
                  ? danger[values[town]] +
                    " · 本州实驻 " +
                    fmt(sum(cityTroops(s, town))) +
                    " 人"
                  : report(s, town).source + " · 守军 " + garrisonText(s, town)}
              </p>
            )}
            {layer === 5 && (
              <>
                <p>相邻通道 · 新派出征在原行程上按地形和工程调整</p>
                <div className="cen-scroll">
                  {links[town].map((i) => (
                    <button key={i} onClick={() => select(i)}>
                      {s.cities[i].name} · {landNames[terrain(i)]}{" "}
                      {roadDelay(s, town, i) >= 0 ? "+" : ""}
                      {roadDelay(s, town, i)}日
                    </button>
                  ))}
                </div>
              </>
            )}
            <div className="cen-actions">
              <button onClick={() => locate(town)}>主图定位</button>
              {own ? (
                <button onClick={() => v.go(2)}>户籍与工程</button>
              ) : (
                <button onClick={() => spy(town)}>刺探军情</button>
              )}
            </div>
          </>
        )}
      </section>
    </>
  );
}

function Households(v: View) {
  const { s, x, town, select, update } = v;
  const ids = lands(s),
    i = ids.includes(town) ? town : ids[0],
    c = s.cities[i],
    r = census(s, i);
  const list = ids.map((i) => census(s, i)),
    tot = (k: keyof typeof r) => fmt(sum(list.map((c) => c[k])));
  return (
    <>
      <Readings
        items={[
          ["在籍百姓", tot("registered")],
          ["含流民", tot("actual")],
          ["劳动力", tot("working")],
          ["可募上限", tot("levy")],
          ["上月入境", fmt(x.arrivals)],
          ["战地死伤", fmt(x.losses)],
        ]}
      />
      <section>
        <h3>编户与招徕</h3>
        <p>
          兵员另计。征兵直接减少在籍人口，役负逐月消退。退伍就地归籍。迁入来自更贫困或受战火波及的邻州。
        </p>
        <div className="cen-tabs">
          {["暂停招徕", "准许入境", "开仓招徕"].map((n, j) => (
            <button
              key={j}
              aria-pressed={x.migration === j}
              onClick={() =>
                update((g) => {
                  g.century!.migration = j;
                  note(g, "户部 · " + n);
                }, "招徕令已改")
              }
            >
              {n}
            </button>
          ))}
        </div>
        <small>
          开仓按每人一石接纳，规模至多加倍。上月自然增减与入境扣除战地死伤后合计{" "}
          {fmt(x.growth)} 人。
        </small>
      </section>
      <Town s={s} ids={ids} town={i} select={select} />
      <section>
        <h3>
          {c.name} · {landNames[terrain(i)]}
          <em>税基修正 {taxModifier(s, i)}%</em>
        </h3>
        <Readings
          items={[
            ["在籍", fmt(c.pop)],
            ["流民", fmt(c.refugees)],
            ["劳力", fmt(r.working)],
            ["征募负担", fmt(r.draft)],
            ["可募", fmt(r.levy)],
            ["驻军", fmt(sum(cityTroops(s, i)))],
          ]}
        />
        <small>
          全国兵额上限与募兵预算另计。重役、久战、兼并和冗官会削弱税基。
        </small>
        <h4>交通与设防</h4>
        <small>
          军用工程可与原有州建配合。每州同时只建一项，粮队沿线减损不重复计算。
        </small>
        {structures.map((n, k) => {
          const w = work(s, i, k);
          if (!w && !possibleSite(s, i, k)) return null;
          return (
            <button
              className="cen-link"
              key={n}
              disabled={!!w}
              onClick={() => update((g) => construct(g, i, k), "已开工")}
            >
              <b>
                {n} ·{" "}
                {w
                  ? worksDone(s, i, k)
                    ? "已竣工"
                    : "余 " + (w.due - s.day) + " 日"
                  : cost[k] + " 两 / " + (15 + k * 5) + " 日"}
              </b>
              <small>
                {
                  [
                    "出征经过起讫驿道各省一日",
                    "山地、关隘防守加成 15",
                    "消除渡河额外一日，守城加成 8",
                    "邻敌州可建，防守加成 12",
                  ][k]
                }
              </small>
            </button>
          );
        })}
      </section>
    </>
  );
}
function Foreign(v: View) {
  const { s, x, update } = v,
    d = x.directive,
    ids = others(s);
  const [enemy, target] = useState(d?.enemy ?? ids[0] ?? 0),
    [guard, defend] = useState(d?.guard ?? -1),
    [cap, limit] = useState(d?.cap ?? 400000),
    [floor, save] = useState(d?.floor ?? 10000),
    [attack, allow] = useState(d?.attack ?? false);
  return (
    <>
      {!!ids.length && (
        <section>
          <h3>
            三年方略<em>{d ? "余 " + (d.until - s.day) + " 日" : "未授权"}</em>
          </h3>
          <Country s={s} title="主攻方向" id={enemy} choose={target} />
          <Country
            s={s}
            title="重点防范"
            id={guard}
            choose={defend}
            any="不指定"
          />
          <Amount label="全国兵额" n={cap} set={limit} />
          <Amount label="保留库银" n={floor} set={save} />
          <label className="cen-check">
            <input
              type="checkbox"
              checked={attack}
              onChange={(e) => allow(e.target.checked)}
            />
            准许已授权军区越境进攻
          </label>
          <p>
            未宣战不出兵。全军兵额限制新募，已在籍部队不会被遣散。留银线约束驻探续费和方略自动出兵。防范方向的入侵优先响应。方略到期自动撤权，在途军令保留。
          </p>
          <div className="cen-actions">
            {d && (
              <button
                onClick={() =>
                  update((g) => {
                    g.century!.directive = null;
                    note(g, "已收回三年方略。");
                  }, "已收回")
                }
              >
                收回
              </button>
            )}
            <button
              className="teal"
              onClick={() =>
                update((g) => {
                  if (
                    !ids.includes(enemy) ||
                    guard === enemy ||
                    ![cap, floor].every(Number.isSafeInteger) ||
                    cap < 1000 ||
                    cap > 1e7 ||
                    floor < 0 ||
                    floor > 1e8
                  )
                    return "请检查兵额、留银与攻守方向";
                  g.century!.directive = {
                    enemy,
                    guard,
                    cap,
                    floor,
                    attack,
                    until: g.day + 1080,
                    last: g.day,
                  };
                  note(
                    g,
                    "三年方略 · 主攻" +
                      realmName(g, enemy) +
                      "，留银 " +
                      fmt(floor) +
                      " 两。",
                  );
                }, "方略已颁行")
              }
            >
              颁行三年方略
            </button>
          </div>
          <small>
            全国 {fmt(totalArmy(s))} 人 · 在外 {fmt(fieldArmy(s))} 人
          </small>
        </section>
      )}
      <h3>枢密院研判 · 天下威胁 {s.league.threat}</h3>
      <p>各国每半年重估兵力与邻敌，战事或疆域有变时提前调整。</p>
      {!ids.length && <p>天下已定，诸国方略不再生效。</p>}
      {x.goals
        .filter((g) => ids.includes(g.id))
        .map((g) => (
          <button key={g.id} className="cen-link" onClick={() => v.rival(g.id)}>
            <b>
              {realmName(s, g.id)} · {ways[g.way]}
            </b>
            <em>{g.target >= 0 ? realmName(s, g.target) : "自守"} ›</em>
            <small>
              {ambitions[g.id] ?? "巩固本土"} · {dual(s, g.since)}
            </small>
          </button>
        ))}
    </>
  );
}
function Academy(v: View) {
  const { x, s, update } = v;
  const ids = lands(s),
    [city, post] = useState(ids.includes(v.town) ? v.town : ids[0]),
    [tab, choose] = useState(0);
  return (
    <>
      <div className="cen-tabs">
        {["新秀", "将领", "文官"].map((t, i) => (
          <button key={t} aria-pressed={tab === i} onClick={() => choose(i)}>
            {t}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <>
          <p>
            世家子弟每岁入册，六岁起随季受业。学识三十、年满十八即可出仕。文职任劝农使增税，武职任守备参军助守。每州各一人。
          </p>
          <Town s={s} ids={ids} town={city} select={post} label="派任州" />
          {x.people.map((p, i) => {
            const age = personAge(s, p),
              dead = age >= p.life;
            return (
              <section key={p.name}>
                <h3>
                  {p.name} · {dead ? "享年 " + p.life : age} 岁
                  <em>
                    {p.military ? "武学" : "经学"} {p.training}
                  </em>
                </h3>
                <p>
                  {clans[p.family]} ·{" "}
                  {dead
                    ? "已故"
                    : p.service < 0
                      ? "未出仕"
                      : s.cities[p.service].name +
                        (p.military ? "守备参军" : "劝农使") +
                        " +" +
                        (3 + Math.floor(p.training / 10))}
                </p>
                {!dead && (
                  <div className="cen-actions">
                    <button
                      disabled={
                        age < 6 ||
                        p.training >= 100 ||
                        (p.last >= 0 && p.last + 90 > s.day)
                      }
                      onClick={() => update((g) => school(g, i), "授课已毕")}
                    >
                      授课 180 两
                    </button>
                    {p.service >= 0 ? (
                      <button
                        onClick={() =>
                          update((g) => recallScholar(g, i), "已召回")
                        }
                      >
                        召回
                      </button>
                    ) : (
                      <button
                        disabled={age < 18 || p.training < 30}
                        onClick={() =>
                          update((g) => school(g, i, city), "任命已下")
                        }
                      >
                        派任 200 两
                      </button>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </>
      ) : tab === 1 ? (
        <>
          <p>将领会随年岁、伤病与历练改变战力。高龄将领卸下差遣后可告老。</p>
          {s.officers.map((o, i) =>
            i > 0 && o.hired ? (
              <section key={o.id}>
                <b>
                  {o.name} · {biography(s, i).age} 岁
                </b>
                <em>{file(s, i).status}</em>
                <small>
                  统率 {o.skill} · 忠诚 {o.loyal} · 历练 {file(s, i).xp}
                </small>
                {inService(s, i) && file(s, i).injury > s.day && (
                  <button
                    className="wide"
                    onClick={() => update((g) => edict(g, "延医", i), "已延医")}
                  >
                    延医 · 余 {file(s, i).injury - s.day} 日
                  </button>
                )}
              </section>
            ) : null,
          )}
        </>
      ) : (
        <>
          <p>
            文官到任后每月登记。五十岁后可能患病，七十岁起致仕。文武兼任者沿用将录。
          </p>
          {!x.elders.length && (
            <button className="wide" onClick={() => v.go(7)}>
              月初编录在职文官 · 查纪事
            </button>
          )}
          {x.elders.map((p) => (
            <section key={p.name}>
              <b>
                {p.name} · {Math.floor(((p.death || s.day) - p.born) / 360)} 岁
              </b>
              <em>
                {p.death
                  ? "辞世"
                  : p.retired
                    ? "致仕"
                    : (s.civil.posts.find((o) => o.name === p.name)?.seat ??
                      "待任")}
              </em>
              {p.ill > s.day && !p.retired && (
                <button
                  className="wide"
                  onClick={() => update((g) => tend(g, p.name), "已诊治")}
                >
                  抱病 · 延医 150 两
                </button>
              )}
            </section>
          ))}
        </>
      )}
    </>
  );
}
function Families({ x, s, update }: View) {
  return (
    <>
      <p>
        诸家每季可议一次。姻亲与赏田能提高相关官将的忠诚，也会壮大家势。势力超过七十会助长兼并，恩望低于三十五会动摇将心。
      </p>
      {x.houses.map((h, k) => (
        <section key={k}>
          <h3>
            {clans[k]}
            <em>{h.married ? "宗室姻亲" : parties[k]}</em>
          </h3>
          <Readings
            items={[
              ["势力", h.power],
              ["恩望", h.favor],
              [
                "门生在任",
                x.people.filter((p) => p.family === k && p.service >= 0).length,
              ],
            ]}
          />
          <p>
            {parties[k]} · 朝中声势 {s.politics.favor[k] >= 0 ? "+" : ""}
            {s.politics.favor[k]}
          </p>
          <div className="cen-actions">
            {["联姻", "赏田", "清丈"].map((t, j) => (
              <button
                key={t}
                disabled={
                  (!j && h.married) || (h.last >= 0 && s.day < h.last + 90)
                }
                onClick={() => update((g) => household(g, k, j), t + "已办")}
              >
                {t}
                <small>{[900, 450, 300][j]} 两</small>
              </button>
            ))}
          </div>
          {h.last >= 0 && s.day < h.last + 90 && (
            <small>{dual(s, h.last + 90)} 可再议</small>
          )}
        </section>
      ))}
    </>
  );
}
const effects = [
  "减兼并，税基 +8%",
  "减冗官，提高兵源与税基",
  "加快受业，逐季提升文教",
  "全境守备加成 6",
];
function Dynasty({ x, s, update }: View) {
  const e = x.crisis;
  return (
    <>
      {e && (
        <section className="cen-alarm">
          <h3>
            {s.cities[e.city].name} · {troubles[e.kind]}
          </h3>
          <p>
            余 {e.due - s.day}{" "}
            日。朝廷处置可安民，委托地方将壮大当地世家。失期可能引发流亡、威望受损或叛乱。
          </p>
          <div className="cen-actions">
            <button
              onClick={() => update((g) => decision(g, false), "朝廷已处置")}
            >
              朝廷 1,000 两{e.kind === 3 ? "及五千石" : ""}
            </button>
            <button
              onClick={() => update((g) => decision(g, true), "已委托地方")}
            >
              地方 100 两
            </button>
          </div>
        </section>
      )}
      <Readings
        items={[
          ["文化", x.culture],
          ["民力损耗", x.fatigue],
          ["土地兼并", x.land],
          ["冗官", x.palace],
          ["朝野支持", support(x)],
          ["已行新法", x.policy.filter((n) => n === 1).length],
        ]}
      />
      <section>
        <h3>变法与考成</h3>
        <p>
          各法耗银 1,800
          两、一道政令，试行九十日。期满支持达到四十即可推行。支持取诸家平均恩望与文化均值，久战会削弱支持。失败损失五点声望，可重试。
        </p>
        {reforms.map((n, i) => (
          <button
            key={i}
            className="cen-link"
            disabled={!!x.project || x.policy[i] === 1}
            onClick={() => update((g) => reform(g, i), "新法开始试行")}
          >
            <b>{n}</b>
            <em>
              {x.policy[i] === 1
                ? "施行中"
                : x.project?.id === i
                  ? "余 " + (x.project.due - s.day) + " 日"
                  : x.policy[i] === 2
                    ? "重试 ›"
                    : "试行 ›"}
            </em>
            <small>{effects[i]}</small>
          </button>
        ))}
      </section>
      <p>
        新政满一年后，兼并、冗官、争储、天灾与边镇问题可能酿成急务。统一后盛世考课另需兼并、冗官、民力损耗均低于
        70。
      </p>
    </>
  );
}
export function CenturyDesk(v: Props) {
  const { s, update, initial, go } = v,
    x = s.century;
  const [town, select] = useState(v.city);
  if (!x)
    return (
      <div className="century">
        <section>
          <h3>旧档 · 新政尚未启用</h3>
          <p>
            启用后从今日开始记录疆域与密报，按新规推演人口、列国和世家。现有地盘、军团、钱粮和官职保留。预案需另行颁行。启用后本局不能关闭，可先在菜单导出存档。
          </p>
          <button
            className="teal wide"
            onClick={() => update(initCentury, "新政已启")}
          >
            启用新政
          </button>
        </section>
      </div>
    );
  const view = { ...v, x, town, select };
  return (
    <div className="century">
      <div className="cen-head">
        <b>{dual(s)}</b>
        <span>
          银 {fmt(s.money)} 两 · 令 {s.points}
        </span>
      </div>
      <div className="cen-menu">
        {chapters.map((t, i) => {
          const Icon = icons[i];
          return (
            <button
              key={t}
              aria-pressed={initial === i}
              onClick={(e) => {
                e.currentTarget.closest(".content")?.scrollTo(0, 0);
                go(i);
              }}
            >
              <Icon size={15} />
              {t}
              {i === 6 && x.crisis ? "·" : ""}
            </button>
          );
        })}
      </div>
      {initial === 0 ? (
        <Frontier {...view} />
      ) : initial === 1 ? (
        <Atlas {...view} />
      ) : initial === 2 ? (
        <Households {...view} />
      ) : initial === 3 ? (
        <Foreign {...view} />
      ) : initial === 4 ? (
        <Academy {...view} />
      ) : initial === 5 ? (
        <Families {...view} />
      ) : initial === 6 ? (
        <Dynasty {...view} />
      ) : (
        <>
          {x.log.map(({ day, text }, i) => (
            <section key={i}>
              <small>{dual(s, day)}</small>
              {text}
            </section>
          ))}
        </>
      )}
    </div>
  );
}
export function CenturyLink({ s, open }: { s: Game; open: () => void }) {
  return (
    <button className="cen-entry" onClick={open}>
      <Compass size={24} />
      <span>
        <b>经略天下</b>
        <small>
          {s.century?.crisis
            ? troubles[s.century.crisis.kind] + " · 待裁"
            : s.century
              ? "边防预案 · 舆图 · 户籍 · 世家与变法"
              : "旧档可启用新政"}
        </small>
      </span>
      <ChevronRight size={18} />
    </button>
  );
}
