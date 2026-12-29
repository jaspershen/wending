import { dual } from "./era.ts";
import { dues, warning } from "./patronage.ts";
import { realmName } from "./foreign.ts";
import { useState } from "react";
import { Swords, MapPin, Handshake, ScrollText } from "lucide-react";
import { factions, fmt, type Game } from "./game.ts";
import { inks } from "./realms.ts";
import { includesRealm, other, dispatchTitle } from "./world.ts";
import { domestic } from "./command.ts";

export function ForeignTies({ s, id }: { s: Game; id: number }) {
  const rows = s.world.relations.filter((p) => includesRealm(p, id));
  return rows.length ? (
    <small className="foreign-ties">
      {rows.map((p) => {
        const x = other(p, id);
        return (
          <span key={x} data-state={p.kind}>
            {p.kind === "宗藩"
              ? p.a === id
                ? "附庸"
                : "宗主"
              : p.kind === "结盟"
                ? "盟友"
                : p.kind}{" "}
            · {realmName(s, x)}
          </span>
        );
      })}
    </small>
  ) : null;
}
export function WorldDesk({
  s,
  locate,
  inspect,
  subvert,
}: {
  s: Game;
  locate: (id: number) => void;
  inspect: (id: number) => void;
  subvert: (id: number) => void;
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
  const acts = ["称臣", "续封", "脱藩", "纳土"];
  const rows = relations.filter((r) => realm < 0 || includesRealm(r, realm));
  const events = news.filter(
    (e) =>
      (realm < 0 || includesRealm(e, realm)) &&
      (category === "全部" ||
        (category === "宗藩"
          ? acts.includes(e.kind)
          : category === "战报"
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
          <span>{dual(s)}</span>
        </div>
        <div className="accord-stats">
          {["宗藩", "交战", "结盟", "停战"].map((k) => (
            <span key={k}>
              {k} <b>{relations.filter((r) => r.kind === k).length}</b>
            </span>
          ))}
        </div>
      </section>
      <small>
        每月初更新。只列其他国家之间的往来，与我方的关系见「邦交」。
      </small>
      <details>
        <summary>宗藩如何影响战局</summary>
        <small>
          宗主以贡款修缮都城。附庸被列国进攻时，宗主可从邻州出兵协防。主动攻打附庸前，留意宗主是否会对宋宣战。
        </small>
        <small>
          归心低于 25 时脱藩。约满时归心达到 55 可续约，达到 90
          且属国不超过十州、宗主兵力至少两倍，双方接壤、安定且无战事或涉宋约束时，可和平纳土。
        </small>
      </details>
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
          {["全部", "宗藩", "战报", "外交", "吞并"].map((k) => (
            <option key={k} value={k}>
              {k === "全部" ? "全部纪事" : k}
            </option>
          ))}
        </select>
      </div>
      {(category === "全部" || category === "宗藩") && (
        <section className="world-pairs">
          {(["宗藩", "交战", "结盟", "停战"] as const).map((kind) =>
            rows
              .filter(
                (r) =>
                  r.kind === kind && (category === "全部" || kind === "宗藩"),
              )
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
                        {kind === "宗藩" ? "庇护" : kind}
                      </span>
                      <button
                        style={{ color: inks[r.b] }}
                        onClick={() => inspect(r.b)}
                      >
                        {realmName(s, r.b)}
                      </button>
                    </div>
                    {r.kind === "宗藩" ? (
                      <section className="protectorate">
                        <div>
                          <b>归心 {r.trust}</b>
                          <meter min={0} max={100} value={r.trust} />
                          <span>余 {r.until - s.day} 日</span>
                        </div>
                        <small>
                          常贡 {fmt(dues(s, r.b))} 贯 / 月　已纳 {fmt(r.paid)}{" "}
                          贯
                        </small>
                        <small>
                          宗主出援 {fmt(r.aid)} 人次　折损 {fmt(r.losses)} 人
                        </small>
                        <small>
                          {warning(s, r.b) || "我朝正在与附庸交战。"}
                          {r.trust >= 90 ? "约满可能和平纳土。" : ""}
                        </small>
                        <button
                          className="wide teal"
                          onClick={() => subvert(r.b)}
                        >
                          遣使策反{realmName(s, r.b)}
                        </button>
                      </section>
                    ) : r.kind === "交战" ? (
                      <small>
                        历时 {s.day - r.since + 1} 日　攻克 {r.wonA} / {r.wonB}{" "}
                        州<br />
                        折损 {fmt(r.lostA)} / {fmt(r.lostB)} 人
                      </small>
                    ) : (
                      <small>
                        至 {dual(s, r.until)} · 余 {r.until - s.day} 日
                      </small>
                    )}
                  </div>
                );
              }),
          )}
          {category === "宗藩" && !rows.some((r) => r.kind === "宗藩") && (
            <small>暂无宗藩之约。每隔九十日，弱国有机会向强邻称臣。</small>
          )}
          {category === "全部" && !rows.length && (
            <small>
              {s.world.news.length
                ? "暂无现行战事或条约。"
                : "暂无战事或条约。下次议事在" +
                  dual(s, s.day + 30 - (s.day % 30)) +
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
              <time>{dual(s, e.day)}</time>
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
            <b data-state={e.kind}>{dispatchTitle(s, e)}</b>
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
