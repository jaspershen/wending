import { steppe } from "./liao.ts";
import { terrain } from "./arms.ts";
import { rankOf } from "./patents.ts";
import { general } from "./ratings.ts";
import { GeneralStats, shortStats } from "./ratings-view.tsx";
import { frontier, frontierIndex, hetao } from "./frontier.ts";
import { realmName } from "./foreign.ts";
import { rulerBio } from "./dynasty.ts";
import { ForeignTies } from "./world-view.tsx";
import { EnemyOrders } from "./incursion.tsx";
import { enemyField } from "./invasions.ts";
import { prestige, defectorRealm } from "./captivity.ts";
import { service, domestic } from "./command.ts";
import { people, courtPeople, posting } from "./people.ts";
import { courtSeat, seatTitle } from "./war.ts";
import { bases, color, district, depot } from "./regions.ts";
import { CityTroops } from "./administration.tsx";
import { useState } from "react";
import {
  ArrowLeft,
  Crown,
  ChevronRight,
  Flag,
  Shield,
  UsersRound,
  Castle,
  Landmark,
} from "lucide-react";
import { seats } from "./prefectures.ts";
import { geo, west, span, north, depth } from "./atlas-data.ts";
import {
  roads,
  fmt,
  rolls,
  fieldArmy,
  type Game,
  cityTroops,
  sum,
} from "./game.ts";
import { fills, inks, type Realm } from "./realms.ts";

export const districts = geo.cities.map(([x, y]) => ({
  x: ((x + west) * 100) / span,
  y: ((y + north) * 100) / depth,
}));
const anchors = [
  ["汝州", 43, 31],
  ["汾州", 51, 20],
  ["临潢府", 62, -9],
  ["洪州", 66, 53],
  ["遂州", 23, 47],
  ["婺州", 85, 53],
  ["江陵", 47, 48],
  ["汝州", 43, 31],
  ["洛阳", 54, 37],
  ["桂州", 46, 74],
  ["邵州", 49, 60],
] as const;
export function TerritoryMap({
  land,
  s,
  relief,
  all,
  inspect,
  selected,
  detail,
  marked,
  pick,
  defense,
  zone,
  width,
  height,
}: {
  land: boolean;
  defense: boolean;
  zone: (i: number) => void;
  width: number;
  height: number;
  s: Game;
  relief: string;
  all: Realm[];
  inspect: (id: number) => void;
  selected: number;
  detail: boolean;
  marked?: Set<number>;
  pick: (i: number) => void;
}) {
  const [hover, setHover] = useState(-1);
  const keyFor = (i: number) =>
    defense && s.cities[i].owner === s.side
      ? 1000 + district(i, s).id
      : s.cities[i].owner;
  const lines = geo.borders.filter(({ a, b }) => keyFor(a) !== keyFor(b));
  const marks: { x: number; y: number; w: number }[] = [];

  return (
    <>
      <svg
        className="atlas"
        viewBox={[-west, -north, span, depth].join(" ")}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="pasture"
            patternUnits="userSpaceOnUse"
            width="21"
            height="21"
            patternTransform="rotate(32)"
          >
            <path d="M0 0 V21" stroke="#fff7dd" strokeWidth="5" opacity=".37" />
          </pattern>
          <linearGradient id="terrain-blend">
            <stop stopColor="white" stopOpacity="0" />
            <stop offset=".13" stopColor="white" />
          </linearGradient>
          <mask id="terrain-edge">
            <rect width="960" height="1040" fill="url(#terrain-blend)" />
          </mask>
          <clipPath id="coast">
            <path d={geo.land} />
          </clipPath>
        </defs>
        <rect x={-west} y={-north} width="100%" height="100%" fill="#b9d9df" />
        <path
          d={geo.land}
          className="coastal-shelf"
          stroke="#ddedf0"
          fill="#eee2c5"
        />
        <path d={geo.land} stroke="#60796d" fill="#e9dfbf" />
        {geo.districts.map((d, i) => {
          const owner = s.cities[i].owner;
          const ours = defense && owner === s.side;
          const fill = land
            ? ["#b7ca80", "#b09068", "#75bed4", "#dc7752"][terrain(i)]
            : defense
              ? ours
                ? color(district(i, s).id)
                : ["#d5cdb4", "#cfcbbe", "#bccac5"][owner % 3]
              : fills[owner];
          return (
            <path
              key={i}
              className="district"
              data-city={s.cities[i].name}
              data-owner={realmName(s, owner)}
              d={d}
              stroke={fill}
              fill={fill}
              data-zone={ours ? district(i, s).name : undefined}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse" && (!detail || defense))
                  setHover(keyFor(i));
              }}
              onPointerLeave={() => setHover(-1)}
              onClick={() =>
                defense
                  ? ours
                    ? zone(i)
                    : inspect(owner)
                  : detail
                    ? pick(i)
                    : inspect(owner)
              }
            />
          );
        })}
        <g className="cartography">
          {!land &&
            !defense &&
            geo.districts.map((d, i) =>
              steppe(i) && s.cities[i].owner === 2 ? (
                <path
                  key={i}
                  d={d}
                  fill="url(#pasture)"
                  stroke="#674e42"
                  strokeOpacity=".7"
                  strokeDasharray="6 5"
                  strokeWidth="1.5"
                />
              ) : null,
            )}
          <image
            clipPath="url(#coast)"
            className="hills"
            mask="url(#terrain-edge)"
            href={relief}
            width="960"
            height="1040"
            preserveAspectRatio="none"
          />
          {(!detail || defense) &&
            hover !== -1 &&
            geo.districts.map(
              (d, i) =>
                hover === keyFor(i) && <path key={i} d={d} fill="#fff9ce38" />,
            )}
          <g
            fill="none"
            stroke="#765f4870"
            strokeDasharray="3 4"
            className="limits"
          >
            {detail &&
              geo.borders.map(({ a, b, d }) => (
                <path key={a + "-" + b} d={d} />
              ))}
          </g>
          <g fill="none" strokeLinejoin="round" strokeLinecap="round">
            <path
              d="M334 -218 Q378 -194 411 -193 T511 -213 Q554 -222 593 -204 T693 -230 M674 -2 Q700 -18 740 -8 T820 -13 Q860 -12 902 -23 Q928 -20 917 6 T890 71 L871 84 M944 19 Q932 28 937 49 T911 70"
              stroke="#447f98"
              className="tributary"
            />
            <path
              d="M694 -216Q685 -237 707 -251 Q719 -222 694 -216Z"
              fill="#91c5d6"
              stroke="#518996"
              className="lake"
            />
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
            <g
              fill="none"
              stroke="#927549"
              strokeDasharray="8 6"
              strokeWidth="2.5"
              opacity=".65"
            >
              <path d="M-345 214L-309 234 -267 245 -208 194 -129 136 -92 117 -57 98 -23 133 25 162 68 173 112 206 252 198M-294 74L-231 82 -181 58 -115 42 -92 117" />
              <path
                stroke="#255e7b"
                d="M743 724Q792 749 831 753M772 677Q825 681 857 717"
              />
            </g>
            <g
              stroke="#967c50"
              opacity=".31"
              fill="none"
              strokeLinejoin="round"
            >
              {[
                [781, -207],
                [795, -177],
                [809, -146],
                [816, -115],
                [832, -91],
                [659, -89],
                [689, -76],
                [625, -55],
                [575, 46],
                [617, 56],
                [706, 57],
                [952, 17],
                [-303, 396],
                [-242, 387],
                [-134, 382],
                [-76, 392],
                [-24, 364],
                [-274, 606],
                [-204, 590],
                [-159, 561],
                [-87, 580],
                [-109, 655],
                [-171, 722],
                [-333, 347],
                [-224, 828],
                [-159, 848],
                [-101, 811],
              ].map(([x, y], i) => (
                <path
                  key={i}
                  transform={
                    "translate(" +
                    x +
                    "," +
                    y +
                    ") scale(" +
                    (0.7 + (i % 4) * 0.13) +
                    ")"
                  }
                  d="M-46 8 L-24 -9 -17 -6 0 -32 29 1 39 -5 52 10 M-17 -6 L-29 11 M-8 -16 L-2 -12 4 -17 14 -12 M6 -10 L15 4 M-9 -3 L-18 9"
                />
              ))}
            </g>
            <g
              textAnchor="middle"
              fill="#866941"
              fontSize="28"
              letterSpacing="6"
              opacity=".8"
            >
              <text x="297" y="-123" fontSize="30">
                漠北
              </text>
              <text x="493" y="-48" fontSize="24">
                漠南
              </text>
              <text x="715" y="-129" fontSize="21">
                松漠
              </text>
              <text x="345" y="25" fontSize="21">
                阴山
              </text>
              <text x="-193" y="341">
                昆仑山
              </text>
              <text x="-166" y="497">
                青藏高原
              </text>
            </g>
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
            {land && detail && (
              <path
                stroke="#664620"
                strokeOpacity=".42"
                strokeWidth="0.85"
                vectorEffect="non-scaling-stroke"
                d={roads
                  .map(
                    ([a, b]) =>
                      "M" +
                      geo.cities[a].join(" ") +
                      "L" +
                      geo.cities[b].join(" "),
                  )
                  .join("")}
              />
            )}
            {detail &&
              selected >= 0 &&
              !marked &&
              roads.map(([a, b]) => {
                if (a !== selected && b !== selected) return null;
                const [x, y] = geo.cities[a],
                  [u, v] = geo.cities[b];
                return (
                  <path
                    key={a + "-" + b}
                    d={`M${x} ${y}L${u} ${v}`}
                    stroke="#663513"
                    strokeWidth="1.6"
                    strokeDasharray="5 4"
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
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
      <span className="sea" style={{ left: "91%", top: "48%" }}>
        黄海
      </span>
      <span className="sea" style={{ left: "91%", top: "70%" }}>
        东海
      </span>
      <span className="sea bohai" style={{ left: "81%", top: "41%" }}>
        渤海
      </span>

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
      {defense &&
        bases(s).map((i) => {
          if (marked?.has(i)) return null;
          const loc = districts[i],
            z = district(i, s),
            label = z.name.slice(0, -2);
          const x = (loc.x * width) / 100,
            y = (loc.y * height) / 100,
            w = 14 + label.length * 13;
          const crowded = marks.some(
            (m) =>
              Math.abs(m.x - x) < (w + m.w) / 2 + 3 && Math.abs(m.y - y) < 26,
          );
          if (!crowded) marks.push({ x, y, w });
          return (
            <button
              key={i}
              className={"zone-marker" + (crowded ? " compact" : "")}
              style={{
                left: loc.x + "%",
                top: loc.y + "%",
                background: color(z.id),
              }}
              aria-label={"查看" + z.name}
              onClick={() => zone(i)}
            >
              {!crowded && label}
            </button>
          );
        })}
      {!defense &&
        !detail &&
        all.map(({ cities, id, name }) => {
          const [seat, ax, ay] = anchors[id] ?? ["", 0, 0];
          const home = cities.some((i) => s.cities[i].id === seat);
          const offset =
            frontier(id) &&
            cities.some((i) => s.cities[i].id === frontier(id)!.seat)
              ? [
                  [37, 70],
                  [35, 30],
                  [27, 23],
                  [13, 19],
                  [7, 32],
                  [89, 82],
                  [53.2, 20.8],
                ][frontierIndex(id)]
              : undefined;
          const { x, y } = offset
            ? {
                x: (offset[0] * 1350) / span,
                y: ((offset[1] * 11.9 - 150 + north) * 100) / depth,
              }
            : home
              ? {
                  x: ((ax * 9.6 + west) * 100) / span,
                  y: ((ay * 10.4 + north) * 100) / depth,
                }
              : districts[cities.find((i) => s.cities[i].cap) ?? cities[0]];
          return (
            <button
              key={id}
              className={
                "realm-label" + (frontier(id) ? " frontier-label" : "")
              }
              aria-label={"查看" + name + "势力"}
              style={{ left: x + "%", top: y + "%", color: inks[id] }}
              onClick={() => inspect(id)}
            >
              {name}
            </button>
          );
        })}
    </>
  );
}

export function CitySearch({
  s,
  locate,
  ids,
  personnel,
  dispatch,
  realm,
}: {
  s: Game;
  locate: (i: number) => void;
  ids?: number[];
  personnel?: (id: number) => void;
  dispatch?: (id: number) => void;
  realm?: (id: number) => void;
}) {
  const [text, setText] = useState("");
  const query = text.trim();
  const found = (ids ?? s.cities.map((_, i) => i)).filter((i) => {
    const c = s.cities[i];
    return [
      c.name,
      seats[i][4],
      i === 5 ? "南京幽州" : "",
      realmName(s, c.owner),
      c.owner === 10 ? "湖南武平军" : c.owner === 2 ? "契丹" : "",
    ].some((t) => t.includes(query));
  });
  const officers =
    query && personnel
      ? s.officers.flatMap((o, i) => (i && o.name.includes(query) ? [i] : []))
      : [];
  const forces = [...s.legions, ...s.fronts].filter(
    (b) => query && dispatch && b.banner?.name.includes(query),
  );
  const nations =
    query && realm
      ? [...new Set(s.cities.map((c) => c.owner))].filter((i) =>
          realmName(s, i).includes(query),
        )
      : [];
  return (
    <section className="city-search">
      <label>
        <input
          type="search"
          placeholder={
            ids ? "州名、别称、今地或势力" : "州府、将领、军团或势力"
          }
          aria-label="搜索州府"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <b>
          {ids
            ? found.length + " 城"
            : found.length +
              officers.length +
              forces.length +
              nations.length +
              " 项"}
        </b>
      </label>
      {nations.map((i) => (
        <button className="search-hit" key={i} onClick={() => realm?.(i)}>
          势力 · {realmName(s, i)} ›
        </button>
      ))}
      {forces.map((a) => (
        <button
          className="search-hit"
          key={a.banner!.id}
          onClick={() => dispatch?.(a.banner!.id)}
        >
          军团 · {a.banner!.name} ·{" "}
          {s.cities["city" in a ? a.city : a.target].name} ›
        </button>
      ))}
      {officers.map((i) => {
        const rank = rankOf(s, s.officers[i].id),
          a = [...s.legions, ...s.fronts, ...s.rescues, ...s.defenses].find(
            (a) => a.leader === i || a.deputy === i || a.support.includes(i),
          );
        return (
          <button className="search-hit" key={i} onClick={() => personnel?.(i)}>
            将领 · {s.officers[i].name} · {general(s, i).age} 岁 · 忠诚{" "}
            {s.officers[i].loyal}
            <small>
              {rank.active ? rank.ranks[rank.office] + " · " : ""}
              {a
                ? (a.banner?.name ?? "出征") +
                  " · " +
                  s.cities["city" in a ? a.city : a.target].name +
                  " · " +
                  (a.banner?.mission?.status ?? ("city" in a ? "驻营" : "作战"))
                : (posting(s, i) || "在野") + " · 将录与交游"}{" "}
              ›
            </small>
          </button>
        );
      })}
      {!(found.length + officers.length + forces.length + nations.length) && (
        <p>未找到，请试试简称或别名。</p>
      )}
      {!!found.length && (
        <div className="realm-columns realm-head">
          <span>州府</span>
          <span>{ids ? "城防" : "势力"}</span>
          <span>防区兵力</span>
          <span>人口</span>
        </div>
      )}
      {found.map((i) => {
        const base = s.cities[i].owner === s.side ? depot(s, i) : i;
        const c = s.cities[i],
          alias = seats[i][4].split("/").filter(Boolean);
        return (
          <button
            key={c.id}
            className="realm-columns realm-row city-link"
            onClick={() => locate(i)}
            aria-label={"定位" + c.name}
          >
            <span>
              <b>{c.name}</b>
              {alias.length > 0 && (
                <small>
                  {alias.find((a) => a.includes(query)) || alias[0]}
                </small>
              )}
            </span>
            <span style={{ color: inks[c.owner] }}>
              {ids ? c.wall : realmName(s, c.owner)}
            </span>
            <span>{fmt(sum(cityTroops(s, base)))}</span>
            <span>{fmt(c.pop)}</span>
            <ChevronRight size={15} />
            {c.owner === s.side && (
              <small className="area-hint">
                {district(i, s).name} · {s.cities[base].name}大营共辖
              </small>
            )}
            <CityTroops s={s} id={base} />
            {base !== i && !!(c.royal || c.imperial) && (
              <small className="area-hint">
                另驻本州 · 亲军 {fmt(c.royal)}　禁军 {fmt(c.imperial)}
              </small>
            )}
          </button>
        );
      })}
    </section>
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
        <span>{["城池", "城防军", "人口"][order]}占比</span>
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
        {["城池", "城防军", "人口"].map((name, i) => (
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
              <small>
                {frontier(row.id)?.region ?? row.relation}
                {frontier(row.id) && s.wars[row.id] ? " · 交战" : ""}
              </small>
            </span>
          </span>
          <b>{row.cities.length}</b>
          <b>{fmt(row.guards)}</b>
          <b>{fmt(row.population)}</b>
          <ChevronRight size={15} />
        </button>
      ))}
      <small>
        点国号查辖城。城防军一栏不含亲军和禁军。中原州府参考《新五代史·职方考》。西域在图上压缩显示，行程按原经纬度计算。边地据点、兵额和将领为剧本设定，台湾诸社为架空联盟。
      </small>
    </section>
  );
}
function RealmFigures({ s, id }: { s: Game; id: number }) {
  const { ruler, names } = courtPeople(s, id);
  const [expanded, expand] = useState(false);
  const [current, show] = useState("");
  const [title, bio] =
    people[ruler] ??
    (id === s.side
      ? ["本朝君主", rulerBio(s)]
      : ["推演新君", "本局推演中登基。可在列国朝廷查看派系、继位与政变经过。"]);
  const founder = domestic(id)
    ? s.officers.find((o) => o.id === ruler)
    : undefined;
  const reigning = founder
    ? "自立军主"
    : id === 7
      ? "大宋皇帝"
      : id === 8
        ? "赵氏之主"
        : title;
  const status =
    id === s.side
      ? id === 0
        ? "在位"
        : s.path
      : courtSeat(s, id) < 0
        ? "国主被俘"
        : seatTitle(s, courtSeat(s, id)) +
          " · " +
          s.cities[courtSeat(s, id)].name;
  const story =
    id === s.side && s.side !== 0 && s.house.gen > 1
      ? rulerBio(s)
      : id === 7
        ? "陈桥驿诸军拥戴赵匡胤，他受禅建宋，在开封登基。从殿前都点检到一国之君，昔日同袍如今分掌各军。"
        : id === 8
          ? "陈桥驿变后，赵匡胤带领归附的将士拥兵自立，与后周分治。此为本局推演。"
          : bio;
  return (
    <section className="figures">
      <div className="ruler-bio">
        <div>
          <Crown size={18} />
          <b>{ruler}</b>
          <span>{reigning}</span>
        </div>
        <p>{story}</p>
        <small>
          本局 · {status}　{id === s.side ? "我方" : "君主"}声望{" "}
          {prestige(s, id)}
        </small>
      </div>
      {founder && (
        <p>
          亲自领军 · {shortStats(s, s.officers.indexOf(founder))} · 统率{" "}
          {founder.skill} · 战功 {founder.merit}
        </p>
      )}
      {names.length > 0 && (
        <div className="figures-heading">
          <strong>将领与臣僚 · {names.length}</strong>
          <small>点姓名读小传</small>
        </div>
      )}
      {(expanded ? names : names.slice(0, 4)).map((n) => {
        const [role, text] = people[n] ?? ["宗室", rulerBio(s)],
          index = s.officers.findIndex((o) => o.name === n);
        const o = s.officers[index],
          post = posting(s, index),
          realm = service(s, index);
        const duty =
          (defectorRealm(s, index) === id && realm === id ? "降将 · " : "") +
          (realm >= 0 && realm !== id ? realmName(s, realm) + " · " : "") +
          (post || "在野");
        return (
          <div className="person-line" key={n}>
            <button
              aria-expanded={current === n}
              aria-label={"查看" + n + "小传"}
              onClick={() => show(current === n ? "" : n)}
            >
              <b>{n}</b>
              <span>{duty}</span>
              <ChevronRight size={16} />
            </button>
            {current === n && (
              <div className="person-text">
                <p>
                  <b>{role}</b>　{text}
                </p>
                {o && <GeneralStats s={s} i={index} />}
                {o && (
                  <small>
                    本局 · {realm >= 0 ? realmName(s, realm) + " · " : ""}
                    {post || "在野"}　{general(s, index).age} 岁 · 统率{" "}
                    {o.skill}· 战功 {o.merit}
                  </small>
                )}
              </div>
            )}
          </div>
        );
      })}
      {names.length > 4 && (
        <button className="wide bio-more" onClick={() => expand(!expanded)}>
          {expanded ? "收起名录" : "展开全部 " + names.length + " 人"}
        </button>
      )}
      <small className="bio-note">
        小传记述人物生平。本局归属和任职随战况变化。
      </small>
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
  back?: () => void;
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
  const throne = courtSeat(s, id);
  return (
    <section className="realm-profile" key={id}>
      {back && (
        <button className="back-to-realms" onClick={back}>
          <ArrowLeft size={16} />
          全部势力
        </button>
      )}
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
      {frontier(id) && (
        <div className="realm-summary">
          {frontier(id)!.region} ·{" "}
          {id === 75 || id === hetao ? "架空联盟" : "边地势力"} ·{" "}
          {frontier(id)!.army}
        </div>
      )}
      <div className="realm-numbers">
        {(
          [
            [Castle, "城池", cities.length],
            [Shield, "城防军", guards],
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
      {id === hetao && (
        <small>
          河套骑军以骑兵为主，擅长平原突击。贺兰口为关隘，胜州故城临黄河，宜据险阻击。
        </small>
      )}
      <ForeignTies s={s} id={id} />
      {mobile === null && enemyField(s, id) > 0 && (
        <>
          <div className="realm-summary">
            在外 {fmt(enemyField(s, id))} 人　全国{" "}
            {fmt(guards + enemyField(s, id))} 人
          </div>
          <EnemyOrders s={s} owner={id} locate={locate} />
        </>
      )}
      {mobile === null &&
        (throne >= 0 ? (
          <button
            className="wide throne-location"
            onClick={() => locate(throne)}
          >
            <Castle size={17} /> {seatTitle(s, throne)} ·{" "}
            {s.cities[throne].name}{" "}
            <small>
              {id === hetao
                ? "盟首驻地"
                : domestic(id)
                  ? "军府所在"
                  : "国主驻跸"}
            </small>
            <ChevronRight size={16} />
          </button>
        ) : (
          <div className="realm-summary">
            国主被俘 · 余部仍据 {cities.length} 州
          </div>
        ))}
      {id === 2 && (
        <div className="neighbors liao-seats">
          {(
            [
              ["上京", "临潢府"],
              ["东京", "辽阳府"],
              ["南京", "幽州"],
            ] as const
          ).map(([title, name]) => {
            const i = cities.find((k) => s.cities[k].name === name);
            return i === undefined || i === throne ? null : (
              <button key={name} onClick={() => locate(i)}>
                {title} · {name}
              </button>
            );
          })}
        </div>
      )}
      {mobile !== null && (
        <div className="mobile-army">
          <b>全国兵力 {fmt(guards + mobile + fieldArmy(s))}</b>
          <small>
            亲军 {fmt(rolls(s)[0].total)}　禁军 {fmt(rolls(s)[1].total)}
            　全军出动 {fmt(fieldArmy(s))}
          </small>
        </div>
      )}
      <RealmFigures s={s} id={id} />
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
                {realmName(s, n)}
              </button>
            ))
          : "暂无"}
      </div>
      {id === 2 && (
        <small>
          建隆元年以临潢府为上京，辽阳府为东京，幽州为南京。北部斜纹标示部族牧地与通道，按战略据点管理，边界为示意。
        </small>
      )}
      {id === 10 && <small>武平军 · 周行逢所据湖南诸州。</small>}
      {id === 3 && (
        <small>泉、漳二州由留从效掌握，剧本按名义归属列入南唐。</small>
      )}
      <h4>辖下州府</h4>
      <CitySearch s={s} locate={locate} ids={cities} />
      <small>
        <Landmark size={14} /> 点击城名可返回地图定位。图中疆界按剧本城池划分。
      </small>
    </section>
  );
}
