import { realmName } from "./foreign.ts";
import { useState } from "react";
import { Swords, MapPin, Handshake, ScrollText } from "lucide-react";
import { date, factions, fmt, type Game } from "./game.ts";
import { inks } from "./realms.ts";
import { includesRealm, other, type Dispatch } from "./world.ts";
import { domestic } from "./command.ts";

export function ForeignTies({ s, id }: { s: Game; id: number }) {
  const rows = s.world.relations.filter((p) => includesRealm(p, id));
  return rows.length ? (
    <small className="foreign-ties">
      {rows.map((p) => {
        const x = other(p, id);
        return (
          <span key={x} data-state={p.kind}>
            {p.kind === "结盟" ? "盟友" : p.kind} · {realmName(s, x)}
          </span>
        );
      })}
    </small>
  ) : null;
}
function title(s: Game, e: Dispatch) {
  const a = realmName(s, e.a),
    b = realmName(s, e.b),
    city = s.cities[e.city]?.name;
  switch (e.kind) {
    case "攻克":
      return a + "攻克" + b + "的" + city;
    case "守住":
      return b + "守住" + city + "，击退" + a;
    case "宣战":
      return a + "向" + b + "宣战";
    case "议和":
      return a + "与" + b + "议和";
    case "盟满":
      return a + "与" + b + "盟约期满";
    case "结盟":
      return a + "与" + b + "结盟";
    case "吞并":
      return a + "吞并" + b;
  }
}
export function WorldDesk({
  s,
  locate,
  inspect,
}: {
  s: Game;
  locate: (id: number) => void;
  inspect: (id: number) => void;
}) {
  const [realm, focus] = useState(-1),
    [category, filter] = useState("全部"),
    [limit, more] = useState(10);
  const { news, relations } = s.world;
  const countries = new Set(s.cities.map((c) => c.owner));
  const ids = factions.flatMap((_, i) =>
    i !== s.side &&
    !domestic(i) &&
    i < s.wars.length &&
    (countries.has(i) || news.some((e) => includesRealm(e, i)))
      ? [i]
      : [],
  );
  const rows = relations.filter((r) => realm < 0 || includesRealm(r, realm));
  const events = news.filter(
    (e) =>
      (realm < 0 || includesRealm(e, realm)) &&
      (category === "全部" ||
        (category === "战报"
          ? ["攻克", "守住"].includes(e.kind)
          : category === "吞并"
            ? e.kind === "吞并"
            : !["攻克", "守住", "吞并"].includes(e.kind))),
  );
  return (
    <div className="world-desk">
      <section className="accord-banner">
        <div>
          <strong>列国形势</strong>
          <span>{date(s.day)}</span>
        </div>
        <div className="accord-stats">
          {["交战", "结盟", "停战"].map((k) => (
            <span key={k}>
              {k} <b>{relations.filter((r) => r.kind === k).length}</b>
            </span>
          ))}
        </div>
      </section>
      <small>
        每月初更新。只列其他国家之间的往来，与我方的关系见「邦交」。
      </small>
      <div className="world-filter">
        <select
          aria-label="筛选国家"
          value={realm}
          onChange={(e) => {
            focus(+e.target.value);
            more(10);
          }}
        >
          <option value={-1}>全部国家</option>
          {ids.map((i) => (
            <option value={i} key={i}>
              {realmName(s, i)}
              {countries.has(i) ? "" : " · 已灭"}
            </option>
          ))}
        </select>
        <select
          aria-label="筛选纪事"
          value={category}
          onChange={(e) => {
            filter(e.target.value);
            more(10);
          }}
        >
          {["全部", "战报", "外交", "吞并"].map((k) => (
            <option key={k} value={k}>
              {k === "全部" ? "全部纪事" : k}
            </option>
          ))}
        </select>
      </div>
      {category === "全部" && (
        <section className="world-pairs">
          {(["交战", "结盟", "停战"] as const).map((kind) =>
            rows
              .filter((r) => r.kind === kind)
              .map((r) => {
                const Icon =
                  kind === "交战"
                    ? Swords
                    : kind === "结盟"
                      ? Handshake
                      : ScrollText;
                return (
                  <div className="world-pair" key={r.a + "-" + r.b}>
                    <div>
                      <button
                        style={{ color: inks[r.a] }}
                        onClick={() => inspect(r.a)}
                      >
                        {realmName(s, r.a)}
                      </button>
                      <span data-state={kind}>
                        <Icon size={16} />
                        {kind}
                      </span>
                      <button
                        style={{ color: inks[r.b] }}
                        onClick={() => inspect(r.b)}
                      >
                        {realmName(s, r.b)}
                      </button>
                    </div>
                    {r.kind === "交战" ? (
                      <small>
                        历时 {s.day - r.since + 1} 日　攻克 {r.wonA} / {r.wonB}{" "}
                        州<br />
                        折损 {fmt(r.lostA)} / {fmt(r.lostB)} 人
                      </small>
                    ) : (
                      <small>
                        至 {date(r.until)} · 余 {r.until - s.day} 日
                      </small>
                    )}
                  </div>
                );
              }),
          )}
          {!rows.length && (
            <small>
              {s.world.news.length
                ? "暂无现行战事或条约。"
                : "暂无战事或条约。下次议事在" +
                  date(s.day + 30 - (s.day % 30)) +
                  "。"}
            </small>
          )}
        </section>
      )}
      <section className="world-journal">
        <h4>列国纪事</h4>
        {!events.length && <small>暂无相关纪事。</small>}
        {events.slice(0, limit).map((e, i) => (
          <div className="world-entry" key={i}>
            <div>
              <time>{date(e.day)}</time>
              {e.city >= 0 && (
                <button
                  aria-label={"定位战场" + s.cities[e.city].name}
                  onClick={() => locate(e.city)}
                >
                  <MapPin size={14} />
                  {s.cities[e.city].name}
                </button>
              )}
            </div>
            <b data-state={e.kind}>{title(s, e)}</b>
            <small>{e.detail}</small>
          </div>
        ))}
        {events.length > limit && (
          <button className="wide" onClick={() => more(limit + 10)}>
            查看更早纪事
          </button>
        )}
      </section>
    </div>
  );
}
