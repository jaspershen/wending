import { dual } from "./era.ts";
import { KitLine } from "./arsenal-view.tsx";
import { realmName } from "./foreign.ts";
import { StaffEffect } from "./careers-view.tsx";
import { useState } from "react";
import {
  CloudRain,
  Sun,
  Cloud,
  Snowflake,
  Mountain,
  Castle,
  Waves,
  Trees,
  Shield,
  Swords,
  Footprints,
  Flag,
  Wind,
  Crosshair,
  Ship,
  Hammer,
  ChevronRight,
} from "lucide-react";
import {
  type Game,
  type Legion,
  type Battle,
  fieldCounts,
  sum,
  fmt,
  date,
  rolls,
} from "./game.ts";
import {
  forage,
  apportion,
  branches,
  ranks,
  advice,
  kits,
  sky,
  terrain,
  drill,
  distribute,
  validTable,
  doctrine,
  effects,
  tableFor,
  deployed,
  refit,
  type Table,
} from "./arms.ts";
type Props = {
  s: Game;
  update: (fn: (g: Game) => string, msg: string) => void;
};
const colors = [
  "#245b53",
  "#62977d",
  "#993c2c",
  "#c3783e",
  "#927127",
  "#397894",
  "#655676",
];
const icons = [Shield, Footprints, Flag, Wind, Crosshair, Ship, Hammer];
const tips = [
  "平原利重骑突击。",
  "山路崎岖，宜用轻步兵。",
  "水军利渡江，工兵可架桥。",
  "关隘易守，宜带工程兵、弓弩兵。",
];
export function Weather({ id, day }: { id: number; day: number }) {
  const w = sky(id, day);
  const Icon =
    w.weather === "大雪"
      ? Snowflake
      : w.weather === "晴"
        ? Sun
        : w.weather === "阴"
          ? Cloud
          : CloudRain;
  const Land = [Trees, Mountain, Waves, Castle][terrain(id)];
  return (
    <span className="arms-weather">
      <Land size={15} />
      {w.land}
      <i />
      <Icon size={15} />
      {w.season} · {w.weather}
    </span>
  );
}
function Meter({ row }: { row: number[] }) {
  return (
    <div className="arms-band" aria-hidden="true">
      {row.map(
        (n, i) =>
          n > 0 && (
            <span key={i} style={{ backgroundColor: colors[i], flex: n }} />
          ),
      )}
    </div>
  );
}
export function Recon({
  s,
  id,
  day = s.day,
  row,
  enemy = s.cities[id].owner,
  defense = false,
}: {
  s: Game;
  id: number;
  day?: number;
  row?: number[];
  enemy?: number;
  defense?: boolean;
}) {
  const w = sky(id, day);
  const e =
    row && sum(row) > 0 ? effects(id, day, row, enemy, defense) : undefined;
  return (
    <div className="arms-recon">
      <div>
        <b>
          {s.cities[id].name} ·{" "}
          {day === s.day ? "今日" : date(day).split("年")[1]}
        </b>
        <Weather id={id} day={day} />
      </div>
      <small>
        {tips[terrain(id)]}
        {w.weather === "大雪"
          ? "大雪阻行，骑兵受限。"
          : w.weather === "暴雨"
            ? "暴雨迟行，齐射受损。"
            : w.weather === "小雨"
              ? "小雨略减弓弩威力。"
              : ""}
        {enemy >= 0 &&
          enemy !== s.side &&
          " 对阵" + realmName(s, enemy) + " · " + doctrine(enemy).name}
      </small>
      {e && (
        <div className="arms-numbers">
          <span>
            {defense ? "守备" : "野战"} <b>{e.attack}%</b>
          </span>
          <span>
            敌攻 <b>{e.pressure}%</b>
          </span>
          {!defense && (
            <span>
              破城 <b>{e.breach}%</b>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
function Roll({ row }: { row: number[] }) {
  return (
    <details className="arms-roll">
      <summary>七兵种点验 · {fmt(sum(row))} 人</summary>
      <Meter row={row} />
      <div>
        {branches.map((v, i) => (
          <span key={v}>
            <i style={{ background: colors[i] }} />
            {v}
            <b>{fmt(row[i])}</b>
          </span>
        ))}
      </div>
    </details>
  );
}
export function BattleGround({
  s,
  b,
  compact = false,
}: {
  s: Game;
  b: Battle;
  compact?: boolean;
}) {
  const row = deployed(s, b);
  if (!row || !b.arms) return <small>沿用旧军令 · 本战按原规则结算</small>;
  const day =
    "arrival" in b && typeof b.arrival === "number"
      ? Math.max(s.day, b.arrival)
      : s.day;
  return (
    <details className="arms-battle" open={!compact}>
      <summary>
        <Weather id={b.target} day={day} /> {day > s.day ? "抵达" : "接战"}
      </summary>
      <Recon
        s={s}
        id={b.target}
        day={day}
        row={row}
        enemy={b.arms.enemy}
        defense={b.defense && !b.sortie}
      />
      <KitLine s={s} b={b} />
      <StaffEffect s={s} b={b} />
      <Roll row={row} />
      {b.arms.forage > 100 && (
        <small>骑兵马料 · 接战耗粮 +{b.arms.forage - 100}%</small>
      )}
    </details>
  );
}
export function Kit({
  value,
  change,
  label,
}: {
  value?: number;
  change: (k?: number) => void;
  label: string;
}) {
  return (
    <label className="arms-kit">
      {label}
      <select
        aria-label={label}
        value={value ?? -1}
        onChange={(e) =>
          change(+e.target.value < 0 ? undefined : +e.target.value)
        }
      >
        <option value={-1}>依三军编制</option>
        {kits.map((k, i) => (
          <option key={i} value={i}>
            {k.name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function LegionKit({ s, a, update }: Props & { a: Legion }) {
  const [draft, set] = useState(a.banner.kit);
  const ready = !a.wing && !a.routes.length && !a.retreat && a.ready <= s.day;
  return (
    <details className="arms-battle">
      <summary>兵种 · {kits[a.banner.kit ?? -1]?.name ?? "依三军编制"}</summary>
      {ready && <Kit label="军团配兵" value={draft} change={set} />}
      <Roll
        row={distribute(
          fieldCounts(a),
          tableFor(s, ready ? draft : a.banner.kit),
        )}
      />
      {ready && draft !== a.banner.kit && (
        <button
          className="wide teal"
          onClick={() =>
            update((g) => refit(g, a.banner.id, draft), "军团已改编")
          }
        >
          改编本军 · 1 政令
        </button>
      )}
    </details>
  );
}
export function ArmsLink({ open }: { open: () => void }) {
  return (
    <button className="wide watch-link" onClick={open}>
      <Swords size={17} />
      <b>兵种与天时</b>
      <span>三军编制</span>
      <ChevronRight size={15} />
    </button>
  );
}
export function Armory({ s, update, city }: Props & { city: number }) {
  const [draft, set] = useState<Table>(() => structuredClone(s.arms)),
    [tier, tab] = useState(1);
  const [id, locate] = useState(
    s.cities[city] && s.cities[city].owner !== s.side
      ? city
      : s.cities.findIndex((c) => c.owner !== s.side),
  );
  const [offset, when] = useState(0);
  const i = id < 0 ? 0 : id;
  const row = draft[tier],
    total = sum(row),
    ok = validTable(draft),
    changed = JSON.stringify(s.arms) !== JSON.stringify(draft);
  const replace = (r: number[]) =>
    set(draft.map((v, j) => (tier === j ? r : v)));
  const troops = rolls(s)[tier].total;
  const actual =
    total === 100
      ? distribute(
          ranks.map((_, i) => (tier === i ? troops : 0)),
          draft,
        )
      : null;
  const foe = s.cities[i].owner;
  const w = sky(i, s.day + offset);
  return (
    <section className="watch-desk arms-desk">
      <div className="watch-banner">
        <div>
          <b>三军编制</b>
          <span>政令 {s.points}</span>
        </div>
        <div>各军独立配兵 · 不改变兵额与军阶</div>
      </div>
      <div className="tabs">
        {ranks.map((r, i) => (
          <button
            key={i}
            aria-pressed={tier === i}
            className={tier === i ? "teal" : ""}
            onClick={() => tab(i)}
          >
            {r}
            {sum(draft[i]) !== 100 ? " !" : ""}
          </button>
        ))}
      </div>
      <div className="theater-card edict-form">
        <div className="theater-head">
          <b>
            {ranks[tier]} · {fmt(troops)} 人
          </b>
          <strong className={total === 100 ? "" : "arms-bad"}>
            合计 {total}%
          </strong>
        </div>
        <Meter row={row} />
        <label>
          套用编制
          <select
            aria-label="套用编制"
            value={kits.findIndex((k) => k.row.every((n, j) => row[j] === n))}
            onChange={(e) => replace([...kits[+e.target.value].row])}
          >
            <option value={-1} disabled>
              自定配比
            </option>
            {kits.map(({ name }, i) => (
              <option key={i} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {branches.map((v, j) => {
          const Icon = icons[j];
          return (
            <div className="arms-rank" key={v}>
              <Icon size={18} style={{ color: colors[j] }} />
              <b>{v}</b>
              <span>{actual ? fmt(actual[j]) : "—"}</span>
              <input
                aria-label={v + "比例"}
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={row[j] || ""}
                placeholder="0"
                onChange={(e) =>
                  replace(
                    row.map((n, k) =>
                      k === j
                        ? Math.min(
                            100,
                            Math.max(0, Math.floor(+e.target.value)),
                          )
                        : n,
                    ),
                  )
                }
              />
              <span>%</span>
              <small>{advice[j]}</small>
            </div>
          );
        })}
        {total === 100 && forage(row) > 100 && (
          <small>该军单独接战，骑兵马料使耗粮增加 {forage(row) - 100}%。</small>
        )}
        {total !== 100 && (
          <button
            className="wide"
            disabled={!total}
            onClick={() => replace(apportion(100, row))}
          >
            按当前比例配平至 100%
          </button>
        )}
        <small>
          人数按该军全国总额折算。改编只影响后续出动。已出征军团及单独指定编制的军团沿用原令。
        </small>
        <div className="tabs">
          <button onClick={() => set(structuredClone(s.arms))}>撤回修改</button>
          <button
            className="teal"
            disabled={!ok || !changed || s.points < 1}
            onClick={() => update((g) => drill(g, draft), "三军编制已更新")}
          >
            颁令 · 1 政令
          </button>
        </div>
      </div>
      <div className="theater-card edict-form">
        <b>兵棋推演 · {ranks[tier]}</b>
        <div className="theater-grid">
          <label>
            目标州
            <select
              aria-label="推演目标州"
              value={i}
              onChange={(e) => locate(+e.target.value)}
            >
              {s.cities.map((c, j) => (
                <option key={j} value={j}>
                  {c.name} · {realmName(s, c.owner)}
                </option>
              ))}
            </select>
          </label>
          <label>
            日期
            <select
              aria-label="推演日期"
              value={offset}
              onChange={(e) => when(+e.target.value)}
            >
              {[0, 5, 10, 15, 30, 60, 90, 120, 180, 270].map((n) => (
                <option key={n} value={n}>
                  {n ? n + " 日后" : "今日"}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Recon
          s={s}
          id={i}
          day={s.day + offset}
          row={total === 100 ? row : undefined}
          enemy={
            foe === s.side
              ? (s.invasions.find((r) => r.target === i)?.owner ?? 0)
              : foe
          }
          defense={foe === s.side}
        />
        <details className="arms-roll">
          <summary>对比七套预设</summary>
          <table className="arms-table">
            <thead>
              <tr>
                <th>配兵</th>
                <th>{foe === s.side ? "守备" : "野战"}</th>
                <th>破城</th>
                <th>耗粮</th>
              </tr>
            </thead>
            <tbody>
              {kits.map((k) => {
                const e = effects(
                  i,
                  s.day + offset,
                  k.row,
                  foe,
                  foe === s.side,
                );
                return (
                  <tr key={k.name}>
                    <td>
                      <button onClick={() => replace([...k.row])}>
                        {k.name}
                      </button>
                    </td>
                    <td>{e.attack}%</td>
                    <td>{foe === s.side ? "—" : e.breach + "%"}</td>
                    <td>{forage(k.row)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <small>点预设名可试配，颁令后生效。</small>
        </details>
        <small>
          {dual(s, s.day + offset)} · {date(w.until).split("年")[1]}更新天气。以
          100%
          为基准，野战与破城越高越好，敌攻越低越好。未计将领、军阶、士气及难度。己方州按守备推演，未遇袭时假定敌方步骑均衡。
        </small>
      </div>
    </section>
  );
}
