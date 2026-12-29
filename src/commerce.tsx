import { dual } from "./era.ts";
import { realmName } from "./foreign.ts";
import { useState } from "react";
import { Sprout, Hammer, Store, Route } from "lucide-react";
import { fmt, type Game } from "./game.ts";
import { geo } from "./atlas-data.ts";
import { daysToTax } from "./finance.ts";
import {
  capacity,
  customs,
  industry,
  grant,
  invest,
  sectors,
  markets,
  quote,
  openLine,
  closeLine,
  toggleMigration,
  movers,
  totalDuty,
} from "./economy.ts";

function Road({ s, path }: { s: Game; path: number[] }) {
  const points = path.map((i) => geo.cities[i]);
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const left = Math.min(...xs),
    top = Math.min(...ys),
    w = Math.max(...xs) - left,
    h = Math.max(...ys) - top;
  const width = Math.max(165, w + 60, (h + 44) * 2.6),
    height = width / 2.6;
  const x = left + (w - width) / 2,
    y = top + (h - height) / 2;
  const route = points.map((p) => p.join(",")).join(" ");
  return (
    <div className="silk-map">
      <svg viewBox={[x, y, width, height].join(" ")} aria-hidden="true">
        <path d={geo.land} fill="#eee1ba" />
        {path.map((i, k) => (
          <path
            key={i}
            d={geo.districts[i]}
            fill={
              s.cities[i].owner !== s.side
                ? "#d29b63"
                : k
                  ? "#a5b897"
                  : "#74a08b"
            }
            stroke="#fff3cd"
            strokeWidth={width / 320}
          />
        ))}
        <path
          d={geo.r0}
          stroke="#5596a6"
          fill="none"
          strokeWidth={width / 220}
        />
        {geo.cities.map(
          ([cx, cy], i) =>
            cx > x &&
            cx < x + width &&
            cy > y &&
            cy < y + height && (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={width / 166}
                fill="#59452366"
              />
            ),
        )}
        <polyline
          points={route}
          stroke="#fff7dd"
          strokeWidth={width / 58}
          fill="none"
        />
        <polyline
          points={route}
          stroke="#a8351e"
          strokeWidth={width / 110}
          fill="none"
        />
        {points.map(([cx, cy], k) => (
          <circle
            key={k}
            cx={cx}
            cy={cy}
            r={width / (!k || k === path.length - 1 ? 47 : 85)}
            fill={k ? "#ab3523" : "#155147"}
            stroke="#fff8db"
            strokeWidth={width / 180}
          />
        ))}
      </svg>
      <small>{path.map((i) => s.cities[i].name).join(" → ")}</small>
    </div>
  );
}
const effects = [
  "每月新增 100 人，农产可供商旅贩运",
  "每月额外增加 1 富裕度，工坊供应器物",
  "提高起点和终点的商税收益",
];
const icons = [Sprout, Hammer, Store];
type Props = {
  s: Game;
  local: number;
  report: boolean;
  back: (i: number) => void;
  update: (f: (g: Game) => string, msg: string) => void;
};
export function Commerce({ s, local, report, back, update }: Props) {
  const [tab, pick] = useState(report ? 3 : 0),
    [city, select] = useState(s.cities[local]?.owner === s.side ? local : s.hq);
  const [dest, choose] = useState(""),
    [zone, filter] = useState(0),
    [month, turn] = useState(0);
  const c = s.cities[city],
    e = s.economy,
    b = e.reports[month],
    { focus, scores } = industry(s, city);
  const own = s.cities.flatMap((v, i) => (v.owner === s.side ? [i] : []));
  const options =
    tab === 0
      ? markets(s, c.id).filter(
          (r) => !zone || (zone === 1) === (r.owner === s.side),
        )
      : [];
  const plan = options.find((r) => r.to === dest) ?? options[0];
  const selectCity = (
    <label>
      {tab ? "州府" : "起点"}
      <select
        value={city}
        onChange={(ev) => {
          select(+ev.target.value);
          choose("");
        }}
      >
        {own.map((i) => (
          <option value={i} key={i}>
            {s.cities[i].name} · {fmt(s.cities[i].pop)} 人
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <section className="court-view commerce">
      <div className="court-seal">
        <div className="row">
          <strong>
            商路 {e.routes.length} / {capacity}
          </strong>
          <b>月商税 +{fmt(customs(s))} 两</b>
        </div>
        <small>
          {fmt(s.money)} 两 · 政令 {s.points} · {daysToTax(s)} 日后结算
        </small>
      </div>
      <div className="tabs court-tabs">
        {["商路", "百业", "迁徙", "月报"].map((t, i) => (
          <button
            key={t}
            aria-pressed={tab === i}
            className={tab === i ? "teal" : ""}
            onClick={() => pick(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 0 && (
        <>
          {e.routes.length > 0 && (
            <section className="edict-box">
              <h3>在册商路</h3>
              {e.routes.map((r) => {
                const q = quote(s, r);
                return (
                  <details key={r.from + "/" + r.to}>
                    <summary>
                      {r.from} → {r.to}　{q.reason || "+" + fmt(q.duty) + " 两"}
                    </summary>
                    {q.path.length > 0 && <Road s={s} path={q.path} />}
                    <small>
                      {q.reason
                        ? "暂时停运，路通后自动恢复。"
                        : q.goods + " · 每月初一收取商税。"}
                      撤路不退还开办费。
                    </small>
                    <button
                      onClick={() =>
                        update((g) => closeLine(g, r), "已撤销商路")
                      }
                    >
                      撤销商路 · 1 政令
                    </button>
                  </details>
                );
              })}
            </section>
          )}
          {e.routes.length < capacity && (
            <section className="edict-box">
              <h3>
                <Route size={19} /> 开辟商路
              </h3>
              {selectCity}
              <div className="tabs court-tabs">
                {["全部", "境内", "外埠"].map((t, i) => (
                  <button
                    key={t}
                    aria-pressed={zone === i}
                    className={zone === i ? "teal" : ""}
                    onClick={() => {
                      filter(i);
                      choose("");
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
              {!plan ? (
                <small>当前没有可通商的终点。请改选起点或查看其他市场。</small>
              ) : (
                <>
                  <label>
                    终点
                    <select
                      value={plan.to}
                      onChange={(ev) => choose(ev.target.value)}
                    >
                      {options.map((r) => (
                        <option value={r.to} key={r.to}>
                          {r.owner === s.side ? "境内" : realmName(s, r.owner)}{" "}
                          · {r.to}　+{r.duty} 两/月
                        </option>
                      ))}
                    </select>
                  </label>
                  <Road s={s} path={plan.path} />
                  <div className="row">
                    <b>
                      {plan.goods} · {plan.path.length - 1} 段
                    </b>
                    <b>月商税 +{plan.duty} 两</b>
                  </div>
                  <button
                    className="teal wide"
                    disabled={plan.cost > s.money || !s.points}
                    onClick={() =>
                      update(
                        (g) => openLine(g, plan),
                        plan.from + "至" + plan.to + "商路已开通",
                      )
                    }
                  >
                    {plan.cost > s.money ? "库银不足" : "开通商路"} ·{" "}
                    {plan.cost} 两
                  </button>
                  <small>
                    耗 1 政令，约 {Math.ceil(plan.cost / plan.duty)}{" "}
                    个月回本。按当前商税从高到低排列。粮蔬由民间贩运，不动用军粮。
                  </small>
                </>
              )}
            </section>
          )}
          <small>
            商队沿己方州道通行。外埠收益较高，两国开战或无路可通时停运。起点的农业、手工业择强供货，两地商业越兴旺，商税越高。
          </small>
        </>
      )}
      {tab === 1 && (
        <>
          <section className="edict-box">
            <h3>州府百业</h3>
            {selectCity}
            <div className="row">
              富裕 {c.wealth} · 民心 {c.love}
              <b>{focus ? "扶持" + focus : "未定重点"}</b>
            </div>
            <small>
              每州可扶持一业，指数提高 20，最高 100。初设或改办均花 {grant} 两和
              1 政令，改办时停止原有扶持。
            </small>
            {sectors.map((t, i) => {
              const Icon = icons[i];
              return (
                <div key={t} className="silk-sector">
                  <div>
                    <b>
                      <Icon size={16} /> {t}　{scores[i]}
                    </b>
                    <div>
                      <i style={{ width: scores[i] + "%" }} />
                    </div>
                  </div>
                  <button
                    disabled={!s.points || s.money < grant || focus === t}
                    onClick={() =>
                      update((g) => invest(g, c.id, t), c.name + "已扶持" + t)
                    }
                  >
                    {focus === t ? "已扶持" : "扶持" + t}
                  </button>
                  <small>{effects[i]}</small>
                </div>
              );
            })}
            <small>
              农业看人口、民心、水利与农桑。手工业看人口、富裕、市集与工坊。商业受富裕、市集、港口、漕运和夜市影响。
            </small>
            <button onClick={() => back(city)}>前往州城建设</button>
          </section>
          {e.focus.length > 0 && (
            <section className="edict-box">
              <h3>扶持名册</h3>
              {e.focus.map((f) => {
                const i = s.cities.findIndex((v) => v.id === f.city);
                return (
                  <button
                    key={i}
                    disabled={s.cities[i].owner !== s.side}
                    onClick={() => select(i)}
                  >
                    {f.city} · {f.sector}
                    {s.cities[i].owner !== s.side ? " · 失守停办" : ""}
                  </button>
                );
              })}
            </section>
          )}
        </>
      )}
      {tab === 2 && (
        <section className="edict-box">
          <h3>州际迁徙 · {e.free ? "已开放" : "已暂停"}</h3>
          <small>
            允许百姓从受战火、重税困扰的州迁往毗邻的己方安定州府。产业、民心和通商机会也会吸引人口。迁出地税基与兵源随之减少。
          </small>
          <button
            className="teal wide"
            disabled={!s.points}
            onClick={() =>
              update(toggleMigration, e.free ? "已暂停迁徙" : "已准百姓迁徙")
            }
          >
            {e.free ? "暂停迁徙" : "开放迁徙"} · 1 政令
          </button>
          <small>
            每月初一最多六批，每州只参加一次。迁出不超过本州人口的 2%，至少留
            5,000 人。迁徙不改变全国总人口。
          </small>
          {b && (
            <button onClick={() => pick(3)}>
              查阅月报 · 迁居 {fmt(movers(b))} 人
            </button>
          )}
        </section>
      )}
      {tab === 3 && (
        <section className="edict-box">
          <h3>商贸月报</h3>
          {!b ? (
            <small>
              开辟商路、扶持产业或开放迁徙后，每月初一呈报，保留最近十二期。
            </small>
          ) : (
            <>
              <label>
                月份
                <select value={month} onChange={(ev) => turn(+ev.target.value)}>
                  {e.reports.map((v, i) => (
                    <option key={v.day} value={i}>
                      {dual(s, v.day)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="row">
                <b>实收商税</b>
                <b>+{fmt(totalDuty(b))} 两</b>
              </div>
              {b.receipts.map((r) => (
                <small key={r.from + "/" + r.to}>
                  {r.from} → {r.to}　{r.reason || "+" + r.duty + " 两"}
                </small>
              ))}
              <div className="row">
                <b>州际迁居</b>
                <b>{fmt(movers(b))} 人</b>
              </div>
              {b.flows.map((f) => (
                <small key={f.from}>
                  {f.from} → {f.to}　{fmt(f.count)} 人 · {f.reason}
                </small>
              ))}
              <small>
                扶农新增 {fmt(b.growth)} 人，{b.workshops} 州因扶持手工业增富。
              </small>
            </>
          )}
        </section>
      )}
      <button className="wide" onClick={() => back(-1)}>
        返回发展经济
      </button>
    </section>
  );
}
