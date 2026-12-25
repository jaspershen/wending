import { useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Flag,
  Shield,
  UsersRound,
  Castle,
  Landmark,
  MapPin,
} from "lucide-react";
import { geo } from "./geography.ts";
import { factions, fmt, type Game } from "./game.ts";
import { fills, inks, type Realm } from "./realms.ts";

export const districts = geo.cities.map(([x, y]) => ({ x: x / 10, y: y / 8 }));
// Anchors are inside the corresponding districts and away from city names.
const anchors = [
  [531, 454],
  [257, 395],
  [429, 343],
  [421, 214],
  [482, 254],
  [745, 111],
  [577, 262],
  [813, 332],
  [732, 414],
  [616, 550],
  [607, 678],
  [799, 709],
  [401, 710],
  [477, 527],
  [153, 607],
];
const priority = [1, 3, 5, 10, 11, 12, 14, 6, 7, 8, 9, 13, 0, 4, 2];

export function TerritoryMap({
  s,
  relief,
  all,
  inspect,
  selected,
}: {
  s: Game;
  relief: string;
  all: Realm[];
  inspect: (id: number) => void;
  selected: number;
}) {
  const [hover, setHover] = useState(-1);
  const lines = geo.borders.filter(
    ({ a, b }) => s.cities[a].owner !== s.cities[b].owner,
  );
  return (
    <>
      <svg
        className="atlas"
        viewBox="0 0 1000 800"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <clipPath id="coast">
            <path d={geo.land} />
          </clipPath>
        </defs>
        <rect width="100%" height="100%" fill="#b9d9df" />
        <path
          d={geo.land}
          className="coastal-shelf"
          stroke="#ddedf0"
          fill="#eee2c5"
        />
        <path d={geo.land} stroke="#60796d" fill="#e9dfbf" />
        {geo.districts.map((d, i) => {
          const owner = s.cities[i].owner;
          return (
            <path
              key={i}
              className="district"
              data-city={s.cities[i].name}
              data-owner={factions[owner]}
              d={d}
              stroke={fills[owner]}
              fill={fills[owner]}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") setHover(owner);
              }}
              onPointerLeave={() => setHover(-1)}
              onClick={() => inspect(owner)}
            />
          );
        })}
        <g className="cartography">
          <image
            clipPath="url(#coast)"
            className="hills"
            href={relief}
            width="1000"
            height="800"
            preserveAspectRatio="none"
          />
          <path
            d="M100 0v800M200 0v800M300 0v800M400 0v800M500 0v800M600 0v800M700 0v800M800 0v800M900 0v800M0 100h1000M0 200h1000M0 300h1000M0 400h1000M0 500h1000M0 600h1000M0 700h1000"
            className="atlas-grid"
            stroke="#364d461e"
            fill="none"
          />
          {hover !== -1 &&
            geo.districts.map(
              (d, i) =>
                hover === s.cities[i].owner && (
                  <path key={i} d={d} fill="#fff9ce38" />
                ),
            )}
          <g
            fill="none"
            stroke="#765f4870"
            strokeDasharray="3 4"
            className="limits"
          >
            {geo.borders.map(({ a, b, d }) => (
              <path key={a + "-" + b} d={d} />
            ))}
          </g>
          <g fill="none" strokeLinejoin="round" strokeLinecap="round">
            <path d={geo.r2} stroke="#347e983f" className="stream" />
            <path d={geo.r1} stroke="#448ea7a8" className="tributary" />
            <path d={geo.r0} stroke="#def4ee" className="shore" />
            <path d={geo.r0} stroke="#4587a0" className="river" />
            <path
              d={geo.lakes}
              stroke="#518996"
              fill="#accfdd"
              className="lake"
            />
            <path d={geo.land} stroke="#446776" className="coastline" />
            {lines.map(({ a, b, d }) => (
              <path
                className="frontier"
                key={a + "-" + b}
                d={d}
                stroke="#fff3d6"
              />
            ))}
            {lines.map(({ a, b, d }) => (
              <path
                className="frontier-ink"
                key={a + "-" + b}
                d={d}
                stroke="#4f3c32"
              />
            ))}
            {selected >= 0 && (
              <path
                d={geo.districts[selected]}
                fill="#fff4b146"
                stroke="#fff3b9"
                className="chosen-land"
              />
            )}
          </g>
        </g>
      </svg>
      <span className="sea" style={{ left: "94%", top: "50%" }}>
        黄海
      </span>
      <span className="sea" style={{ left: "94%", top: "83%" }}>
        东海
      </span>
      <span className="sea bohai" style={{ left: "75%", top: "27%" }}>
        渤海
      </span>
      <span className="neutral">剧本外</span>
      <div className="north" aria-hidden="true">
        北
        <svg
          viewBox="0 0 64 64"
          width="54"
          height="54"
          fill="none"
          stroke="currentColor"
        >
          <circle cx="32" cy="32" r="21" strokeDasharray="1 2.3" />
          <circle cx="32" cy="32" r="18" />
          <path
            d="M4 32L28 28L32 3L36 28L60 32L36 36L32 61L28 36Z"
            fill="#f7edcc"
          />
          <path
            d="M32 3L28 28L32 32L36 36L32 61V32L60 32L36 28L32 32L4 32L28 36L32 32Z"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      </div>
      <span className="water-label yellow">黄河</span>
      <span className="water-label yangtze">长江</span>
      {all.map(({ cities, id, name }) => {
        const anchor = priority.find((i) => cities.includes(i))!;
        const [x, y] = anchors[anchor];
        return (
          <button
            key={id}
            className={"realm-label label-" + anchor}
            aria-label={"查看" + name + "势力"}
            style={{ left: x / 10 + "%", top: y / 8 + "%", color: inks[id] }}
            onClick={() => inspect(id)}
          >
            {name}
          </button>
        );
      })}
    </>
  );
}
export function RealmDirectory({
  s,
  all,
  inspect,
}: {
  s: Game;
  all: Realm[];
  inspect: (id: number) => void;
}) {
  const [order, sort] = useState(0);
  const rows = [...all].sort((a, b) =>
    order === 1
      ? b.guards - a.guards
      : order === 2
        ? b.population - a.population
        : 0,
  );
  return (
    <section className="realm-directory">
      <div className="realm-date">
        {rows.length} 方势力 · {s.cities.length} 座城池{" "}
        <span>{["城池", "驻军", "人口"][order]}占比</span>
      </div>
      <div className="power-share">
        {rows.map((row) => (
          <button
            key={row.id}
            style={{
              flex:
                order === 0
                  ? row.cities.length
                  : order === 1
                    ? row.guards
                    : row.population,
              background: fills[row.id],
            }}
            aria-label={row.name + "占比"}
            onClick={() => inspect(row.id)}
          />
        ))}
      </div>
      <div className="realm-columns realm-head">
        <span>国号</span>
        {["城池", "驻军", "人口"].map((name, i) => (
          <button key={i} aria-pressed={order === i} onClick={() => sort(i)}>
            {name}
            {i === order ? " ↓" : ""}
          </button>
        ))}
      </div>
      {rows.map((row) => (
        <button
          className="realm-columns realm-row"
          key={row.id}
          aria-label={row.name}
          onClick={() => inspect(row.id)}
        >
          <span className="realm-identity">
            <i
              style={{ background: fills[row.id], borderColor: inks[row.id] }}
            />
            <span>
              <b>{row.name}</b>
              <small>{row.relation}</small>
            </span>
          </span>
          <b>{row.cities.length}</b>
          <b>{fmt(row.guards)}</b>
          <b>{fmt(row.population)}</b>
          <ChevronRight size={15} />
        </button>
      ))}
      <small>点列名排序，点国号查看详情。驻军仅计城防兵力。</small>
    </section>
  );
}
export function RealmProfile({
  s,
  info,
  back,
  inspect,
  locate,
}: {
  s: Game;
  info: Realm;
  back: () => void;
  inspect: (id: number) => void;
  locate: (i: number) => void;
}) {
  const {
    id,
    name,
    cities,
    relation,
    guards,
    population,
    mobile,
    neighbors,
    defense,
    love,
    refugees,
  } = info;
  return (
    <section className="realm-profile" key={id}>
      <button className="back-to-realms" onClick={back}>
        <ArrowLeft size={16} />
        全部势力
      </button>
      <div
        className="realm-banner"
        style={{
          borderColor: inks[id],
          background: "linear-gradient(115deg," + fills[id] + "bd,transparent)",
        }}
      >
        <span style={{ background: inks[id] }}>
          <Flag size={22} />
        </span>
        <h3>{name}</h3>
        <span>{relation}</span>
      </div>
      <div className="realm-numbers">
        {(
          [
            [Castle, "城池", cities.length],
            [Shield, "驻军", guards],
            [UsersRound, "人口", population],
          ] as const
        ).map(([Icon, k, n]) => (
          <div key={k}>
            <small>
              <Icon size={15} />
              {k}
            </small>
            <b>{fmt(n)}</b>
          </div>
        ))}
      </div>
      <div className="realm-summary">
        平均城防 {defense}　平均民心 {love}　流民 {fmt(refugees)}
      </div>
      {mobile !== null && (
        <div className="mobile-army">
          <b>另有可调兵力 {fmt(mobile)}</b>
          <small>
            亲军 {fmt(s.personal)}　禁军 {fmt(s.regular)}
          </small>
        </div>
      )}
      <h4>通路相连的势力</h4>
      <div className="neighbors">
        {neighbors.length
          ? neighbors.map((n) => (
              <button
                key={n}
                style={{
                  color: inks[n],
                  background: fills[n] + "4d",
                  borderColor: inks[n] + "88",
                }}
                onClick={() => inspect(n)}
              >
                {factions[n]}
              </button>
            ))
          : "暂无"}
      </div>
      <h4>辖下城池</h4>
      <div className="realm-columns realm-head">
        <span>城池</span>
        <span>城防</span>
        <span>驻军</span>
        <span>人口</span>
      </div>
      {cities.map((i) => {
        const c = s.cities[i];
        return (
          <button
            className="realm-columns realm-row city-link"
            key={c.id}
            onClick={() => locate(i)}
            aria-label={"定位" + c.name}
          >
            <span>
              <MapPin size={15} />
              {c.name}
            </span>
            <span>{c.wall}</span>
            <span>{fmt(c.guards)}</span>
            <span>{fmt(c.pop)}</span>
            <ChevronRight size={15} />
          </button>
        );
      })}
      <small>
        <Landmark size={14} /> 点击城名可返回地图定位。图中疆界按剧本城池划分。
      </small>
    </section>
  );
}
