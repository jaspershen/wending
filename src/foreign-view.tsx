import { useSubpage } from "./navigation.tsx";
import { dual } from "./era.ts";
import { useState } from "react";
import { ChevronRight, Landmark } from "lucide-react";
import { type Game, factions, fmt } from "./game.ts";
import { rulerHeld, prestige } from "./captivity.ts";
import {
  type Court,
  blocs,
  modifiers,
  minor,
  policy,
  prince,
} from "./foreign-state.ts";
import {
  alive,
  monarch,
  realmName,
  influence,
  leaders,
  measures,
  plot,
  quote,
} from "./foreign.ts";

export function CourtsLink({
  s,
  open,
  id,
}: {
  s: Game;
  open: () => void;
  id?: number;
}) {
  const rows = s.foreign.courts.filter(
    (c) => (!id || id === c.id) && alive(s, c.id),
  );
  if (!rows.length) return null;
  const alert = rows.filter((c) => c.crisis && !rulerHeld(s, c.id)).length;
  return (
    <button className="wide watch-link" onClick={open}>
      <Landmark size={18} />
      <b>{id ? "查看朝廷" : "列国朝廷"}</b>
      <span>
        {alert
          ? alert + " 国告急"
          : id
            ? policy(s, rows[0])
            : rows.length + " 国 · 朝局与更替"}
      </span>
      <ChevronRight size={16} />
    </button>
  );
}
function status(s: Game, c: Court) {
  return rulerHeld(s, c.id) ? "国主被俘" : c.crisis ? plot(c) : policy(s, c);
}
const signed = (n: number) => (n > 0 ? "+" + n : String(n));
type Props = {
  s: Game;
  initial: number;
  update: (f: (g: Game) => string, ok: string) => void;
  inspect: (id: number) => void;
};
export function ForeignDesk({ s, initial, update, inspect }: Props) {
  const [id, select] = useState(initial),
    [mode, tab] = useState(0),
    [choice, choose] = useState(0);
  const [directory, browse] = useState(initial === 0);
  const rows = s.foreign.courts
    .filter((c) => alive(s, c.id))
    .sort((a, b) => Number(!!b.crisis) - Number(!!a.crisis));
  const c = rows.find((x) => x.id === id);
  useSubpage(c && directory ? "列国朝廷 · " + realmName(s, id) : "", () => {
    select(0);
    tab(0);
  });
  const news = s.foreign.news.filter((e) => !c || e.id === id);
  const dispatches = (
    <div className="watch-line">
      <b>{c ? realmName(s, id) : "列国"}邸报</b>
      {!news.length && <small>暂未收到朝局变动的消息。</small>}
      {news.map((e, i) => (
        <div key={i} className="court-news">
          <small>{dual(s, e.day)}</small>
          {e.text}
        </div>
      ))}
    </div>
  );
  if (!c)
    return (
      <section className="watch-desk">
        <div className="watch-banner">
          <div>
            <b>列国形势</b>
            <span>{rows.length} 国在册</span>
          </div>
          每月初一议政。败仗损君威，战事久则武将得势。危机爆发后有三十日可干预。
        </div>
        <div className="tabs">
          {["朝局总览", "列国邸报"].map((n, i) => (
            <button
              key={n}
              className={mode === i ? "teal" : ""}
              onClick={() => tab(i)}
            >
              {n}
            </button>
          ))}
        </div>
        {mode ? (
          dispatches
        ) : (
          <div className="watch-line court-list">
            <div>
              <span>国号</span>
              <span>君主</span>
              <span>君威</span>
              <span>朝局</span>
            </div>
            {rows.map((r) => (
              <button
                key={r.id}
                className={r.crisis ? "danger" : ""}
                onClick={() => {
                  browse(true);
                  select(r.id);
                  tab(0);
                  choose(0);
                }}
              >
                <b>{realmName(s, r.id)}</b>
                <span>{monarch(s, r.id)}</span>
                <span>{r.mandate}</span>
                <span>{status(s, r)}</span>
              </button>
            ))}
          </div>
        )}
        <small>
          点国号查看三派与干预方案。宗室候选、文臣与新朝君主为本局推演，武将代表随实际任职变化。国号改变后承继疆域、条约与战事。
        </small>
      </section>
    );
  const held = rulerHeld(s, id),
    names = leaders(s, c),
    m = modifiers(s, id);
  const action = c.crisis ? 3 : choice,
    q = quote(s, c, action);
  return (
    <section className="watch-desk">
      <div className="watch-title">
        {!directory && (
          <button
            onClick={() => {
              browse(true);
              select(0);
              tab(0);
            }}
          >
            全部朝廷
          </button>
        )}
        <button onClick={() => inspect(id)}>查看势力 ›</button>
      </div>
      <div className="watch-banner">
        <div>
          <b>
            {realmName(s, id)} · {monarch(s, id)}
          </b>
          <span>{status(s, c)}</span>
        </div>
        <div>
          君威 {c.mandate}　声望 {prestige(s, id)}　邦交 {signed(c.favor)}
        </div>
        {!!c.generation && (
          <div>
            {dual(s, c.since)} 即位 {c.dynasty > 0 ? "· 原" + factions[id] : ""}{" "}
            · 推演
          </div>
        )}
        <div>{c.trend}</div>
      </div>
      {held ? (
        <div className="watch-line">国主在押，暂缓废立与政争。</div>
      ) : c.crisis ? (
        <div className="watch-line critical">
          <strong>
            {c.crisis}谋划{plot(c)} · {Math.max(0, c.due - s.day)} 日后决断
          </strong>
          <small>
            若君威高于该派权势加 35，国主可自行平乱。否则将拥立
            {prince(c, c.crisis === "武将")}。可扶保国主，或静候事变。
          </small>
        </div>
      ) : (
        minor(s, c) && (
          <div className="watch-line">幼主在位，辅臣掌政，君威逐月承压。</div>
        )
      )}
      <div className="tabs">
        {["三派", "干预", "邸报"].map((n, i) => (
          <button
            key={n}
            className={mode === i ? "teal" : ""}
            onClick={() => tab(i)}
          >
            {n}
          </button>
        ))}
      </div>
      {mode === 2 ? (
        dispatches
      ) : mode === 1 ? (
        <div className="watch-line">
          <div className="watch-title">
            <b>干预朝局</b>
            <small>库银 {fmt(s.money)} 两</small>
          </div>
          {!c.crisis && (
            <div className="tabs">
              {measures.slice(0, 3).map((p, i) => (
                <button
                  key={i}
                  className={action === i ? "teal" : ""}
                  onClick={() => choose(i)}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}
          <p>{measures[action].detail}</p>
          <small>
            消耗 1 政令与 {q.cost} 两{q.intel ? "（刺探军情已减 150 两）" : ""}
            。六十日内不能再扶植派系，危机中仍可救援。邦交上限
            25，每季向中立回落 1 点。
          </small>
          <button
            className="wide teal"
            disabled={!!q.error}
            onClick={() => {
              update(
                (g) => influence(g, id, action),
                "已遣使 · " + measures[action].name,
              );
              tab(0);
            }}
          >
            {q.error || "派使 · " + measures[action].name}
          </button>
        </div>
      ) : (
        <>
          <div className="watch-line">
            <div className="watch-title">
              <b>朝堂权势</b>
              <small>三派合计 100</small>
            </div>
            <div className="court-bar">
              {c.power.map((n, i) => (
                <span key={i} style={{ width: n + "%" }} />
              ))}
            </div>
            {names.map((n, i) => (
              <div className="court-row" key={i}>
                <b>{blocs[i]}</b>
                <span>{n}</span>
                <strong>{c.power[i]}</strong>
                <small>{["守成", "主和", "主战"][i]}</small>
              </div>
            ))}
            <small>
              权势达 40 可主导国策。一派权势达 60，或君威不足 50 且一派达
              47，便会谋变。君威低至 25 时，最强一派直接发难。君威达到
              70，国主有机会提前分权。
            </small>
          </div>
          <div className="watch-line">
            <b>对我朝的影响</b>
            <div>使节成功率 {signed(m.envoy)} 个百分点</div>
            <div>议和筹码 {signed(m.peace)} 两</div>
            <small>
              {m.aggression < 0
                ? "倾向自保，较少主动出兵。"
                : m.aggression > 0
                  ? "主战派当权，更易出兵。"
                  : "出兵意愿如常。"}
              声望差另计，派使前可查最终胜算。
            </small>
          </div>
        </>
      )}
    </section>
  );
}
