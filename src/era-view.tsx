import { useState } from "react";
import { type Game, date } from "./game.ts";
import { reign, proposals, adjudicate } from "./era.ts";
export function EraLink({ s, open }: { s: Game; open: (v: string) => void }) {
  if (!s.side) return null;
  return (
    <button
      className="watch-link wide era-link"
      onClick={() => open("议定年号")}
    >
      <b>{s.calendar.petition ? "群臣请改元" : "改元"}</b>
      <span>{reign(s)} · 议定年号 ›</span>
    </button>
  );
}
export function EraDesk({
  s,
  update,
}: {
  s: Game;
  update: (f: (g: Game) => string, msg?: string) => void;
}) {
  const { edicts, petition, start } = s.calendar;
  const [chosen, set] = useState(""),
    [own, write] = useState("");
  const name = chosen || own.trim();
  const done = edicts.at(-1)?.day === s.day;
  const enact = (choice: string | null) => {
    update(
      (g) => adjudicate(g, choice),
      choice ? "诏告天下，改元" + choice : "已批复沿用旧号",
    );
    set("");
    write("");
  };
  return (
    <section className="watch-desk era-desk">
      <div className="watch-banner">
        <div>
          <b>{reign(s)}</b>
          <span>公元 {date(s.day)}</span>
        </div>
        <div>
          {petition
            ? petition.reason + "，群臣上表请改元。"
            : done
              ? "改元诏已颁行天下。"
              : "皇帝召集群臣，议定新年号。"}
        </div>
      </div>
      {!done && (
        <section className="watch-line">
          <strong>群臣拟号</strong>
          {proposals(s).map((p) => (
            <button
              className="era-option"
              key={p.name}
              aria-pressed={p.name === chosen}
              onClick={() => {
                set(p.name);
                write("");
              }}
            >
              <b>{p.name}</b>
              <span>
                {p.by}
                <small>{p.reason}</small>
              </span>
            </button>
          ))}
          <label>
            御定年号
            <input
              value={own}
              aria-label="御定年号"
              placeholder="自拟一至四个汉字"
              onChange={(e) => {
                set("");
                write(e.target.value);
              }}
            />
          </label>
          <small>
            即日启用，以本年为元年。下个正月初一进入二年，原有纪事保留当时的年号。
          </small>
          <button
            className="wide teal"
            disabled={!name}
            onClick={() => enact(name)}
          >
            颁诏改元{name ? " · " + name + "元年" : ""}
          </button>
          {petition && (
            <button className="wide" onClick={() => enact(null)}>
              驳回奏请，沿用旧号
            </button>
          )}
        </section>
      )}
      <section className="watch-line">
        <strong>历次改元</strong>
        {[...edicts].reverse().map((e) => (
          <div className="era-row" key={e.day}>
            <b>{e.name}元年</b> · {e.by}
            <small>{date(e.day)} 颁诏</small>
          </div>
        ))}
        <div className="era-row">
          {s.side === 8 ? "开泰" : "建隆"}元年 · 立国
          <small>{date(start)}</small>
        </div>
        {done && <small>今日已颁诏，次日可再议。</small>}
      </section>
    </section>
  );
}
