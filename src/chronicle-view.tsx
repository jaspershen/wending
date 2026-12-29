import { dual } from "./era.ts";
import { SpecialCouncil } from "./special-view.tsx";
import { useState } from "react";
import { BookOpen, Landmark, UsersRound } from "lucide-react";
import { type Game, fmt } from "./game.ts";
import { civilOffice, profile } from "./civil.ts";
import {
  briefing,
  category,
  decideStory,
  duration,
  scholars,
} from "./chronicle.ts";
import { posting } from "./people.ts";
import { hasWater } from "./works.ts";

type Props = {
  s: Game;
  update: (f: (g: Game) => void | string, msg?: string) => void;
  back: () => void;
  court: () => void;
  generals: () => void;
};
export function StoryLink({ s, open }: { s: Game; open: () => void }) {
  const z = s.chronicle,
    e = z.pending;
  return (
    <button className="choice court-link" onClick={open}>
      <BookOpen />
      天下纪事{e ? " · 待裁定" : ""}
      <small>
        {e
          ? e.city +
            " · " +
            e.kind +
            " · 余 " +
            Math.max(0, e.day + duration - s.day) +
            " 日"
          : z.follow
            ? dual(s, z.follow.due) + " · 灾后归田"
            : "历史人物 · 灾情 · 朝政 · 军国"}
      </small>
    </button>
  );
}
export function Chronicle({ s, update, back, court, generals }: Props) {
  const z = s.chronicle,
    e = z.pending,
    latest = z.history[0],
    info = e && briefing(s, e);
  const [tab, select] = useState(0),
    [picked, choose] = useState(-1);
  const city = s.cities.find((c) => c.id === e?.city);
  function resolve(i: number) {
    if (!e) return;
    update((g) => decideStory(g, e.day, i));
    choose(-1);
  }
  const name =
    e?.kind === "沈伦献策" ? "沈伦" : e?.kind === "吕余庆入幕" ? "吕余庆" : "";
  const guest = name ? profile(s, name) : null;
  const cao = s.officers.findIndex((o) => o.id === "曹彬");
  return (
    <section className="court-view chronicles">
      <div className="court-seal">
        <div className="row">
          <strong>{dual(s)}</strong>
          <b>{s.officers[0].name}</b>
        </div>
        <small>
          库银 {fmt(s.money)} 两　军粮 {fmt(s.grain)} 石
        </small>
      </div>
      <div className="tabs court-tabs">
        {["当下", "纪事 " + z.history.length, "人物"].map((t, i) => (
          <button
            key={i}
            className={tab === i ? "teal" : ""}
            aria-pressed={tab === i}
            onClick={() => select(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 0 &&
        (e && info ? (
          <section className="edict-box">
            <div className="story-head">
              <span>{category(e)}</span>
              <div>
                <h3>{e.kind}</h3>
                <small>
                  {e.city} · 余 {Math.max(0, e.day + duration - s.day)} 日
                </small>
              </div>
            </div>
            {info.stale ? (
              <>
                <small>{info.stale}</small>
                <button onClick={() => resolve(2)}>收入纪事</button>
              </>
            ) : (
              <>
                <small className="story-cause">{e.cause}</small>
                <p>{info.body}</p>
                {guest && (
                  <small>
                    政治 {guest.politics}　理财 {guest.finance}　民政{" "}
                    {guest.civic}　廉洁 {guest.honest}
                  </small>
                )}
                {category(e) === "灾情" && city && (
                  <small>
                    当前水利
                    {hasWater(city)
                      ? "已完工，救灾费用减半"
                      : "尚未完工，竣工后可减轻灾损"}
                    。
                  </small>
                )}
                <SpecialCouncil s={s} update={update} story />
                {info.options.map((o, i) => (
                  <button
                    key={i}
                    className="story-option"
                    aria-pressed={i === picked}
                    disabled={!!o.error}
                    onClick={() => choose(i)}
                  >
                    <b>{o.title}</b>
                    {o.error && <em>{o.error}</em>}
                    <small>{o.preview}</small>
                  </button>
                ))}
                {picked >= 0 && (
                  <button
                    className="wide teal"
                    disabled={!!info.options[picked].error}
                    onClick={() => resolve(picked)}
                  >
                    裁定 · {info.options[picked].title}
                  </button>
                )}
                <small>
                  {dual(s, e.day + duration)} 前可在「奏报」续办。逾期按「
                  {info.options[2].title}」处理，不另扣钱粮。
                </small>
                <button className="wide" onClick={back}>
                  暂缓裁定
                </button>
                {info.source && (
                  <details>
                    <summary>史事背景</summary>
                    <small>{info.source} 对话、时点及选择均为本局推演。</small>
                  </details>
                )}
              </>
            )}
          </section>
        ) : (
          <>
            {latest && (
              <section className="edict-box story-outcome">
                <div className="story-head">
                  <span>已录</span>
                  <div>
                    <h3>{latest.kind}</h3>
                    <small>
                      {dual(s, latest.end)} · {latest.city}
                    </small>
                  </div>
                </div>
                <b>{latest.decision}</b>
                <p>{latest.result}</p>
                {nameOfHire(latest.decision) && (
                  <button className="teal wide" onClick={court}>
                    前往中枢任命
                  </button>
                )}
                {latest.decision === "授以军职，听候调遣" && (
                  <button className="teal wide" onClick={generals}>
                    查看麾下将领
                  </button>
                )}
                {z.follow && (
                  <small>
                    后续 · {dual(s, z.follow.due)} 复议{z.follow.city}灾后归田。
                  </small>
                )}
              </section>
            )}
            <section className="edict-box">
              <h3>静候来报</h3>
              <small>
                推进时间，人物际遇、灾情与军国大事会随本局变化。新事送达时暂停，若遇战斗或使臣，先处理紧要事务。
              </small>
              <small>
                史事仅作背景。州情、人物去留、时间和结果依本局推演。
              </small>
              <button className="wide" onClick={back}>
                返回舆图
              </button>
            </section>
          </>
        ))}
      {tab === 1 && (
        <section className="edict-box">
          <h3>往事录</h3>
          <small>保留最近三十六件已结事项，点标题展开。</small>
          {!z.history.length && <small>尚无已结事项。</small>}
          {z.history.map((v) => (
            <details className="story-record" key={v.day}>
              <summary>
                {v.kind} · {v.city}
                <small>
                  {dual(s, v.end)} · {v.decision}
                </small>
              </summary>
              <small>
                {dual(s, v.day)}　{v.cause}
              </small>
              <p>{v.result}</p>
            </details>
          ))}
        </section>
      )}
      {tab === 2 && (
        <>
          {scholars.map((n, i) => {
            const p = profile(s, n),
              joined = z.joined.includes(n);
            return (
              <section key={n} className="edict-box">
                <div className="row">
                  <h3>{n}</h3>
                  <b>
                    {joined
                      ? civilOffice(s, n) || "待任命"
                      : z.seen.includes(i ? "吕余庆入幕" : "沈伦献策")
                        ? "未延揽"
                        : "未登场"}
                  </b>
                </div>
                <small>
                  {i
                    ? "长于州政、整顿吏治，可出任宰相或知州。"
                    : "长于理财与安民。任职后有机会呈上义仓之议。"}
                </small>
                <small>
                  政治 {p.politics}　理财 {p.finance}　民政 {p.civic}　廉洁{" "}
                  {p.honest}
                </small>
                {joined && (
                  <button onClick={court}>
                    <Landmark size={16} /> 文官任命
                  </button>
                )}
              </section>
            );
          })}
          <section className="edict-box">
            <div className="row">
              <h3>曹彬</h3>
              <b>{posting(s, cao) || "在野"}</b>
            </div>
            <small>
              统率 {s.officers[cao].skill} ·
              在野时有机会投帖自荐，也可从将领名册招揽。已在麾下则不重复登场。
            </small>
            <button onClick={generals}>
              <UsersRound size={16} /> 将领名册
            </button>
          </section>
        </>
      )}
    </section>
  );
}
const nameOfHire = (decision: string) => decision.startsWith("延揽");
