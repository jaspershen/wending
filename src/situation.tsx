import { forceText } from "./recon.ts";
import { unit } from "./theaters.ts";
import { PowerLine } from "./ratings-view.tsx";
import { dual } from "./era.ts";
import { realmName } from "./foreign.ts";
import { ConvoyMap } from "./supply-view.tsx";
import {
  Flag,
  Shield,
  Swords,
  ChevronRight,
  Footprints,
  Crown,
  MapPin,
} from "lucide-react";
import { districts } from "./atlas.tsx";
import { progress, type Deployment } from "./deployments.ts";
import { terrain } from "./arms.ts";
import { travel, fmt, corps, sum, type Game } from "./game.ts";
import { foreignStaff } from "./command.ts";
import { district, foreignDistrict } from "./regions.ts";

type Point = { x: number; y: number };
function destination(d: Deployment) {
  const town = districts[d.target];
  if (!d.meet) return town;
  const source = districts[d.meet.origin],
    k = d.meet.fraction;
  return {
    x: town.x + (source.x - town.x) * k,
    y: town.y + (source.y - town.y) * k,
  };
}
function itinerary(day: number, d: Deployment) {
  const route = d.route,
    ids = route?.path;
  if (!route || !ids || ids.length < 2) return;
  const times = ids
    .slice(1)
    .map((i, k) => travel(ids[k], i) + Number(terrain(i) !== 0));
  let elapsed = progress(day, route) * sum(times);
  let k = 0;
  while (k < times.length - 1 && elapsed >= times[k]) {
    elapsed -= times[k];
    k++;
  }
  const a = districts[ids[k]],
    b = districts[ids[k + 1]],
    t = elapsed / times[k];
  return {
    steps: ids.map((i) => districts[i]),
    k,
    now: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
  };
}
export function at(day: number, d: Deployment): Point {
  const trip = itinerary(day, d);
  if (trip) return trip.now;
  const end = destination(d);
  if (!d.route) return end;
  const start = districts[d.route.origin],
    t = progress(day, d.route);
  return {
    x: start.x + (end.x - start.x) * t,
    y: start.y + (end.y - start.y) * t,
  };
}
const side = (s: Game, d: Deployment) =>
  d.allied
    ? "ally"
    : d.owner === s.side
      ? "home"
      : s.wars[d.owner] || d.kind === "来袭"
        ? "foe"
        : "foreign";
type Box = [number, number, number, number];
type Marker = { point: Point; label: Point; rows: Deployment[] };
export function placeForces(
  s: Game,
  rows: Deployment[],
  width: number,
  height: number,
  selected: number,
  capitals: Set<number>,
) {
  const groups = new Map<string, Deployment[]>();
  const important = new Set<number>([selected]);
  for (const d of rows) {
    if (
      d.kind === "驻军" &&
      d.target !== selected &&
      ((d.estimate === "待探" && !capitals.has(d.target)) ||
        (!d.count && !d.estimate))
    )
      continue;
    const r = d.route;
    if (d.kind !== "驻军") important.add(d.target);
    if (r) important.add(r.origin);
    const key = r
      ? [
          d.owner,
          r.origin,
          d.target,
          r.departed,
          r.arrival,
          d.meet?.origin,
        ].join("/")
      : "town" + d.target + "/" + d.owner;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(d);
  }
  const priority = ([d]: Deployment[]) =>
    !d.route && d.target === selected
      ? 7
      : d.route
        ? 6
        : important.has(d.target)
          ? 5
          : capitals.has(d.target)
            ? 4
            : d.owner === s.side
              ? 3
              : s.wars[d.owner]
                ? 2
                : 1;
  const boxes: Box[] = [],
    markers: Marker[] = [],
    marked = new Set<number>();
  const pixel = (p: Point) => ({
    x: (width * p.x) / 100,
    y: (height * p.y) / 100,
  });
  const tracks = [...groups.values()]
    .filter(([d]) => !!d.route)
    .map(([d]) => ({
      from: pixel(districts[d.route!.origin]),
      to: pixel(destination(d)),
      now: pixel(at(s.day, d)),
      trip: itinerary(s.day, d),
      meeting: !!d.meet,
      enemy: d.kind === "来袭",
      target: d.target,
    }));
  // Keep labels in screen pixels. Leaders attach displaced banners to the
  // exact city/column, and low-priority garrisons fall back to city dots.
  for (const group of [...groups.values()].sort(
    (a, b) => priority(b) - priority(a) || b[0].count - a[0].count,
  )) {
    const d = group[0],
      p = pixel(at(s.day, d)),
      dual =
        group.some((e) => e.kind === "驻军") &&
        group.some(
          (e) => e.kind !== "驻军" || e.owner !== s.cities[e.target].owner,
        );
    const half = dual ? 32 : 22;
    const candidates = [
      [0, -1],
      [0, 1],
      [1, 0],
      [-1, 0],
      [1, -1],
      [-1, -1],
      [1, 1],
      [-1, 1],
      [0, -2],
      [0, 2],
      [2, 0],
      [-2, 0],
      [2, 1],
      [2, -1],
      [-2, 1],
      [-2, -1],
      [1, 2],
      [-1, 2],
      [1, -2],
      [-1, -2],
    ];
    let chosen: Point | undefined;
    for (const [dx, dy] of candidates.slice(
      0,
      priority(group) >= 5 ? candidates.length : 2,
    )) {
      const x = p.x + dx * 51,
        y = p.y + dy * (half + 11);
      if (x < 40 || x > width - 40 || y < half || y > height - half) continue;
      if (
        boxes.some(
          ([u, v, w, h]) =>
            Math.abs(x - u) < w + 40 && Math.abs(y - v) < half + h + 4,
        )
      )
        continue;
      if (
        tracks.some((t) =>
          [t.now, t.to, t.from].some(
            (q) => Math.abs(x - q.x) < 42 && Math.abs(y - q.y) < half + 6,
          ),
        )
      )
        continue;
      chosen = { x, y };
      break;
    }
    if (!chosen) continue;
    boxes.push([chosen.x, chosen.y, 38, half]);
    if (!d.route) marked.add(d.target);
    markers.push({ point: p, label: chosen, rows: group });
  }
  for (const line of tracks)
    if (line.trip) line.trip.steps = line.trip.steps.map(pixel);
  return { boxes, markers, marked, tracks, points: districts.map(pixel) };
}

type Layout = ReturnType<typeof placeForces>;
function Track({ track }: { track: Layout["tracks"][number] }) {
  const { to: b, now, enemy, trip } = track;
  const a = trip ? trip.steps.at(-2)! : track.from;
  const points = (steps: Point[]) =>
    steps.map((p) => p.x + "," + p.y).join(" ");
  const path = points(trip?.steps ?? [a, b]);
  const done = points(
    trip ? [...trip.steps.slice(0, trip.k + 1), now] : [a, now],
  );
  const dx = b.x - a.x,
    dy = b.y - a.y,
    length = Math.hypot(dx, dy);
  if (!length) return null;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const color = trip ? "#3c4999" : enemy ? "#ac301a" : "#075c50";
  const x = Math.max(0, length - 10);
  return (
    <g
      className="army-track"
      data-target={track.target}
      strokeLinecap="round"
      fill="none"
    >
      <polyline
        points={path}
        strokeLinejoin="round"
        stroke="#fff3ce"
        strokeWidth="6"
      />
      <polyline
        points={path}
        strokeLinejoin="round"
        stroke={color}
        strokeWidth="3"
        strokeDasharray="6 6"
      />
      {!enemy && (
        <polyline
          points={done}
          strokeLinejoin="round"
          stroke={color}
          strokeWidth="3.5"
        />
      )}
      <g transform={`translate(${a.x} ${a.y}) rotate(${angle})`}>
        {length > 22 && (
          <path
            transform={`translate(${x} 0)`}
            d="M0 0L-14 -7L-11 0L-14 7Z"
            fill={color}
            stroke="#fff1c6"
            strokeWidth="1.5"
          />
        )}
      </g>
      <circle
        cx={now.x}
        cy={now.y}
        r="6"
        stroke="#fff1c6"
        strokeWidth="2"
        fill={color}
      />
    </g>
  );
}
export function ForceLayer({
  supply,
  layout,
  s,
  select,
  selected,
}: {
  layout: Layout;
  supply: (city: number) => void;
  s: Game;
  select: (row: Deployment) => void;
  selected: number;
}) {
  return (
    <>
      <svg className="march-lines">
        {layout.markers.map(({ point: p, label: q }, i) => (
          <line
            key={i}
            x1={p.x}
            y1={p.y}
            x2={q.x}
            y2={q.y}
            stroke="#3b3020"
            strokeWidth="1.4"
          />
        ))}
        {layout.tracks.map((t, i) => (
          <Track key={i} track={t} />
        ))}
        {layout.tracks
          .filter((t) => t.meeting)
          .map(({ to }, i) => (
            <g
              key={i}
              className="field-contact"
              transform={`translate(${to.x} ${to.y})`}
            >
              <circle r="10" stroke="#ffe4ac" strokeWidth="2" fill="#802f1c" />
              <Swords x={-7} y={-7} size={14} color="#fff3d8" />
            </g>
          ))}
        <ConvoyMap
          s={s}
          points={layout.points}
          boxes={layout.boxes}
          open={supply}
        />
      </svg>
      {layout.markers.map(({ label, rows }, i) => {
        const d = rows[0],
          town = s.cities[d.target].name;
        const local = (r: Deployment) =>
          r.kind === "驻军" && r.owner === s.cities[r.target].owner;
        const mobile = rows.filter((r) => !local(r)),
          guards = rows.filter(local);
        const assistance = mobile.some((r) => r.status === "协防");
        const clash = !!(
          !assistance &&
          mobile.length &&
          guards.length &&
          d.owner !== s.side
        );
        const name =
          d.kind === "来袭"
            ? d.status === "预计来袭"
              ? "预计来袭"
              : "敌军来袭"
            : d.route
              ? (rows.length > 1 ? "合兵" : d.status) +
                " · " +
                (d.route.arrival - s.day) +
                "日"
              : town;
        return (
          <button
            key={i}
            className={
              "army-tag " +
              (d.route ? "moving " : d.target === selected ? "chosen " : "") +
              side(s, d)
            }
            aria-label={
              (d.route
                ? s.cities[d.route.origin].name + "至" + town + " · " + name
                : town) + " · 兵力部署"
            }
            style={{ left: label.x, top: label.y }}
            onClick={() => select(d)}
          >
            <strong>{name}</strong>
            {[mobile, guards].map((part, j) => {
              if (!part.length) return null;
              const Icon = d.route
                ? Footprints
                : clash
                  ? Swords
                  : !j
                    ? Flag
                    : d.target === s.hq
                      ? Crown
                      : Shield;
              const label =
                assistance && !j
                  ? "宋援"
                  : clash && part.length === 1
                    ? part[0].commander.split("、")[0]
                    : "";
              return (
                <span
                  key={j}
                  className={side(s, part[0])}
                  data-estimate={part.some((r) => r.estimate)}
                >
                  {part.some(
                    (r) => r.estimate && r.estimate !== "待探",
                  ) ? null : label ? (
                    <em>{label}</em>
                  ) : (
                    <Icon size={13} />
                  )}{" "}
                  {forceText(part, true)}
                </span>
              );
            })}
          </button>
        );
      })}
    </>
  );
}
type Props = { s: Game; rows: Deployment[]; jump: (row: Deployment) => void };
const routeText = (s: Game, row: Deployment) =>
  (row.route ? s.cities[row.route.origin].name + " → " : "") +
  s.cities[row.target].name;
export function SituationList({
  s,
  rows,
  jump,
  enabled,
  toggle,
}: Props & { enabled: boolean; toggle: () => void }) {
  const field = rows
    .filter((d) => d.kind !== "驻军")
    .sort((a, b) => Number(b.kind === "来袭") - Number(a.kind === "来袭"));
  const camps = rows.filter(
    (d) => d.kind === "驻军" && d.owner === s.side && d.count > 0,
  );
  return (
    <>
      <button className="wide teal" onClick={toggle}>
        {enabled ? "隐藏地图兵力与路线" : "显示地图兵力与路线"}
      </button>
      <div className="army-key">
        <b className="home">我军</b>
        <b className="foe">敌军</b>
        {rows.some((d) => d.allied) && <b className="ally">盟军</b>}
        <b className="foreign">他国</b>
      </div>
      <small>
        我军按名册实报，盟军依通报。邻州由边哨估报，腹地无报则待探。点地图任一州可派密探，得手后
        30
        日内显示该州实数。实线为已行路程，虚线为余程，红色虚线为敌军进攻方向，金色点线为粮道，点「粮」可调度后勤。点下方部队可定位，点地图军标看详情。
      </small>
      {(
        [
          ["战场与行军", field],
          ["我方驻军", camps],
          [
            "他国驻军情报",
            rows.filter(
              (d) =>
                d.kind === "驻军" &&
                d.owner !== s.side &&
                d.estimate !== "待探",
            ),
          ],
        ] as const
      ).map(([title, list]) => (
        <section key={title} className="army-directory">
          <h4>
            {title} · {list.length}
          </h4>
          {!list.length && <small>暂无记录。</small>}
          {list.map((d, i) => (
            <button key={i} onClick={() => jump(d)}>
              <span>
                <strong>{routeText(s, d)}</strong>
                <small>
                  {d.name} · {d.source ?? d.status}
                  {d.route ? " · 余 " + (d.route.arrival - s.day) + " 日" : ""}
                </small>
              </span>
              <b className={side(s, d)}>{d.estimate ?? fmt(d.count)}</b>
              <ChevronRight size={16} />
            </button>
          ))}
        </section>
      ))}
    </>
  );
}
export function SituationDetail({
  s,
  rows,
  jump,
  target,
  picked,
  scout,
  locate,
  command,
  dispatchUnit,
  zone,
  inspect,
}: {
  picked?: Deployment;
  scout: () => void;
  target: number;
  locate: (i: number) => void;
  command: () => void;
  dispatchUnit: (id: number) => void;
  zone: () => void;
  inspect: () => void;
} & Props) {
  const city = s.cities[target],
    mine = city.owner === s.side;
  const staff = mine
    ? []
    : foreignStaff(s, city.owner).filter(
        (p) => p.zone === foreignDistrict(s, target),
      );
  const troops = rows.filter((d) => d.target === target);
  const local = troops.filter((d) => !d.route);
  const moving = troops
    .filter((d) => d.route)
    .sort(
      (a, b) =>
        Number(b === picked) - Number(a === picked) ||
        a.route!.arrival - b.route!.arrival,
    );
  const sections: [string, Deployment[]][] = [
    ["驻扎与交战", local],
    ["在途", moving],
  ];
  if (picked?.route) sections.reverse();
  const summary = (home: boolean) =>
    forceText(
      local.filter((d) =>
        home ? d.owner === s.side : d.owner === city.owner && !d.allied,
      ),
    );
  return (
    <>
      <div className="disposition">
        <h3>
          {city.name} · {realmName(s, city.owner)}
        </h3>
        <div>
          <span>
            我军在场 <b>{summary(true)}</b>
          </span>
          {local.some((d) => d.allied) && (
            <span>
              盟军{" "}
              <b>
                {fmt(sum(local.filter((d) => d.allied).map((d) => d.count)))}
              </b>
            </span>
          )}
          {!mine && (
            <span>
              {realmName(s, city.owner)} <b>{summary(false)}</b>
            </span>
          )}
          {mine && moving.some((d) => d.kind === "来袭") && (
            <span>
              预计来袭{" "}
              <b>{forceText(moving.filter((d) => d.kind === "来袭"))}</b>
            </span>
          )}
        </div>
      </div>
      {!mine && (
        <button className="wide teal" onClick={scout}>
          刺探{city.name}军情
        </button>
      )}
      <div className="army-links">
        <button onClick={() => locate(target)}>定位州城</button>
        <button onClick={mine ? zone : inspect}>
          {mine ? district(target, s).name : "查看势力"}
        </button>
        <button className="teal" onClick={command}>
          军务调度
        </button>
      </div>
      {sections.map(
        ([title, list]) =>
          list.length > 0 && (
            <section key={title} className="army-list">
              <h4>
                {title} · {list.length}
              </h4>
              {list.map((d, i) => {
                const a =
                  d.corpsId === undefined ? undefined : unit(s, d.corpsId);
                return (
                  <div className={"army-row " + side(s, d)} key={i}>
                    <div>
                      <strong>{d.name}</strong>
                      <b>
                        {d.estimate === "待探"
                          ? "待探"
                          : (d.estimate ?? fmt(d.count)) + " 人"}
                      </b>
                    </div>
                    <small>
                      {d.source} · {d.status}
                      {d.commander
                        ? " · " +
                          (d.route && d.kind === "军团" ? "军团将领 " : "") +
                          d.commander
                        : ""}
                      {d.ready && d.ready > s.day
                        ? " · " + dual(s, d.ready) + "待命"
                        : ""}
                    </small>
                    {d.kind === "驻军" &&
                      !mine &&
                      d.owner === city.owner &&
                      !d.estimate &&
                      !d.commander &&
                      staff.length > 0 && (
                        <small>
                          {foreignDistrict(s, target).name} ·{" "}
                          {staff
                            .map((p) => p.role + s.officers[p.id].name)
                            .join("、")}
                        </small>
                      )}
                    {a && (
                      <small>
                        本阵士气 {a.morale} · <PowerLine s={s} a={a} />
                      </small>
                    )}
                    {d.corpsId !== undefined && d.owner === s.side && (
                      <button
                        className="ov-command"
                        onClick={() => dispatchUnit(d.corpsId!)}
                      >
                        调度{d.name}
                        <ChevronRight size={16} />
                      </button>
                    )}
                    {d.counts && (
                      <small>
                        {corps
                          .map((c, k) =>
                            d.counts![k]
                              ? c.name + " " + fmt(d.counts![k])
                              : "",
                          )
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    )}
                    {d.route && (
                      <>
                        <button onClick={() => jump(d)}>
                          <MapPin size={15} />
                          {routeText(s, d)}
                          <ChevronRight size={15} />
                        </button>
                        <small>
                          {dual(s, d.route.arrival)}
                          {d.kind === "来袭" ? "预计" : " "}抵达 · 余{" "}
                          {d.route.arrival - s.day} 日
                        </small>
                        {d.status === "预计来袭" && (
                          <small>
                            斥候推测，来路、将领和目标可能随战局改变。
                          </small>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </section>
          ),
      )}
    </>
  );
}
