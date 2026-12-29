import { dual } from "./era.ts";
import { useState } from "react";
import { Landmark, ScrollText, ChevronRight } from "lucide-react";
import { type Game, fmt, council } from "./game.ts";
import { unemployed } from "./command.ts";
import {
  at,
  appoint,
  budgets,
  cabinetSlate,
  candidates,
  civilOffice,
  decree,
  duties,
  effects,
  grant,
  inherited,
  ministries,
  policies,
  profile,
  recommend,
  terms,
  titleOf,
  type Scholar,
} from "./civil.ts";

type Props = {
  s: Game;
  update: (op: (g: Game) => string | void, msg?: string) => void;
};
export function CourtLink({ s, open }: { s: Game; open: () => void }) {
  const z = s.civil;
  return (
    <button className="choice court-link" onClick={open}>
      <Landmark />
      文官与朝廷
      <ChevronRight />
      <small>
        {z.budget
          ? z.policy + " · 月限 " + fmt(z.budget) + " 贯"
          : "任命宰辅与知州，委任地方治理"}
        {z.unread ? " · 新奏 " + z.unread : ""}
      </small>
    </button>
  );
}
function Ratings({ o }: { o: Scholar }) {
  return (
    <div className="ratings">
      {["政治", "理财", "民政", "廉洁", "忠诚", "野心"].map((k, i) => (
        <span key={k}>
          {k}{" "}
          <b>
            {[o.politics, o.finance, o.civic, o.honest, o.loyal, o.ambition][i]}
          </b>
        </span>
      ))}
    </div>
  );
}
function SelectOffice({ s, update, seat }: { seat: string } & Props) {
  const central = ministries.includes(seat),
    old = at(s, seat),
    choices = candidates(s, seat);
  if (old) choices.unshift(profile(s, old.name));
  const [name, setName] = useState(choices[0].name),
    [policy, setPlan] = useState(old?.policy ?? inherited);
  const officer = choices.find((o) => o.name === name) ?? choices[0];
  const fan = s.officers.findIndex((o) => o.id === "范质");
  return (
    <div className="edict-box">
      <div className="row">
        <h3>{titleOf(seat)}</h3>
        <span>{old ? "现任 · " + old.name : "空缺"}</span>
      </div>
      {central ? (
        <small>{duties[ministries.indexOf(seat)]}</small>
      ) : (
        <small>
          {old && old.last >= 0
            ? dual(s, old.last) + " · " + old.work
            : "未有施政记录"}
        </small>
      )}
      <label>
        人选
        <select
          aria-label="文官人选"
          value={officer.name}
          onChange={(e) => setName(e.target.value)}
        >
          {choices.map((o) => (
            <option key={o.name} value={o.name}>
              {o.name}
              {o.name === old?.name
                ? " · 现任"
                : o.local
                  ? " · 地方荐举"
                  : " · 朝臣"}
            </option>
          ))}
        </select>
      </label>
      <Ratings o={officer} />
      {!central && (
        <label>
          州策
          <select
            aria-label="本州方针"
            value={policy}
            onChange={(e) => setPlan(e.target.value)}
          >
            {[inherited, ...policies].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      )}
      <div className="tabs">
        {old && (
          <button onClick={() => update((g) => appoint(g, seat, ""), "已免职")}>
            免职
          </button>
        )}
        <button
          className="teal"
          disabled={old?.name === officer.name && policy === old.policy}
          onClick={() =>
            update(
              (g) => appoint(g, seat, officer.name, policy),
              "任命与方针已更新",
            )
          }
        >
          {old?.name === officer.name ? "核定方针" : "任命" + officer.name} · 1
          令
        </button>
      </div>
      {!central && s.civil.auto && (
        <small>已允许自动补缺，免职后下月可再荐任。</small>
      )}
      <details>
        <summary>其他人选与任职规则</summary>
        <small>
          文武不能兼任。这里列出可用朝臣和五名地方荐举人选。地方人选为虚构人物，能力为游戏设定。廉洁、忠诚偏低或野心高于忠诚时，更易损耗经费。
        </small>
        {["赵普", "范质", "王溥", "薛居正", "窦仪"].map((n) => (
          <small key={n}>
            {n} ·{" "}
            {civilOffice(s, n) ||
              (choices.some((o) => o.name === n)
                ? "可任命"
                : n === "范质" && unemployed(s, fan)
                  ? "在野"
                  : "另有职务或未归附")}
          </small>
        ))}
        {unemployed(s, fan) && (
          <button
            className="wide"
            onClick={() => update((g) => council(g, "招揽", fan), "范质已入朝")}
          >
            招揽范质 · 1,500 贯
          </button>
        )}
      </details>
    </div>
  );
}
export function Court({
  s,
  update,
  initial,
  city,
}: { initial: number; city: number } & Props) {
  const z = s.civil,
    chief = at(s, "宰相"),
    active = !!z.budget && !!chief;
  const owned = s.cities.filter((c) => c.owner === s.side);
  const appointed = z.posts.filter((p) => !ministries.includes(p.seat)).length;
  const [tab, show] = useState(initial),
    [seat, select] = useState(ministries[0]),
    [query, search] = useState("");
  const [town, pick] = useState(
    s.cities[city].owner === s.side ? s.cities[city].id : owned[0]?.id,
  );
  const [policy, plan] = useState(z.policy),
    [budget, setBudget] = useState(z.budget || 1200),
    [auto, setAuto] = useState(z.budget ? z.auto : true),
    [term, horizon] = useState(z.until > s.day ? -1 : 0);
  const slate = cabinetSlate(s);
  const fill = !chief;
  const list = owned.filter((c) =>
    (c.name + (at(s, c.id)?.name ?? "空缺")).includes(query.trim()),
  );
  const chosen = list.find((c) => c.id === town) ?? list[0];
  function go(i: number) {
    show(i);
    if (i === 3 && z.unread)
      update((g) => {
        g.civil.unread = 0;
      });
  }
  return (
    <section className="court-view">
      <div className="court-seal">
        <div className="row">
          <strong>{active ? z.policy : "州政待旨"}</strong>
          <span>{chief ? "宰相 " + chief.name : "宰相空缺"}</span>
        </div>
        <small>
          知州 {appointed}/{owned.length}　
          {active ? "月限 " + fmt(z.budget) + " 贯" : "未拨经费"}　政令{" "}
          {s.points}
        </small>
        {active && (
          <small>
            {dual(s, s.day + 30 - (s.day % 30))}呈奏 ·{" "}
            {z.until ? dual(s, z.until) + "到期" : "长期施行"}
          </small>
        )}
      </div>
      <div className="tabs court-tabs">
        {[
          "国策",
          "中枢",
          "州府",
          "月报" + (z.unread ? " " + z.unread : ""),
        ].map((v, i) => (
          <button
            key={i}
            className={tab === i ? "teal" : ""}
            onClick={() => go(i)}
          >
            {v}
          </button>
        ))}
      </div>
      {tab === 0 && (
        <>
          <div className="edict-box">
            <div className="row">
              <h3>颁行国策</h3>
              <small>府库 {fmt(s.money)} 贯</small>
            </div>
            <div className="mandates">
              {policies.map((p) => (
                <button
                  aria-pressed={p === policy}
                  key={p}
                  className={policy === p ? "teal" : ""}
                  onClick={() => plan(p)}
                >
                  {p}
                </button>
              ))}
            </div>
            <small>{effects[policies.indexOf(policy)]}</small>
            <label>
              每月上限
              <select
                aria-label="每月上限"
                value={budget}
                onChange={(e) => setBudget(+e.target.value)}
              >
                {budgets.slice(1).map((n) => (
                  <option key={n} value={n}>
                    {fmt(n)} 贯 · 最多 {Math.min(owned.length, n / grant)} 州
                  </option>
                ))}
              </select>
            </label>
            <label>
              施行期限
              <select
                aria-label="施行期限"
                value={term === -1 && !z.until ? 0 : term}
                onChange={(e) => horizon(+e.target.value)}
              >
                {z.until > s.day && <option value={-1}>沿用原期限</option>}
                {terms.map((n) => (
                  <option key={n} value={n}>
                    {n ? n / 360 + " 年" : "长期施行"}
                  </option>
                ))}
              </select>
            </label>
            <label className="recruit-auto">
              <input
                type="checkbox"
                checked={auto}
                onChange={(e) => setAuto(e.target.checked)}
              />
              由宰相荐任空缺知州，含新占州府
            </label>
            <small>
              每月初一结算，每份名额预留 20 贯，按实拨付。府库留 1,000
              贯。经费不足时按需轮办。不动钦定税率，不征兵。
            </small>
            {!auto && appointed === 0 && (
              <small className="caution">
                目前尚无知州，需在「州府」任命后才能施政。
              </small>
            )}
            {fill && (
              <div className="slate">
                <b>拟任中枢</b>
                <small>
                  {slate.map((p) => p.seat + " " + p.name).join("、")}
                  。任文职后不可兼领军职。
                </small>
                <button className="wide" onClick={() => go(1)}>
                  自行任命
                </button>
              </div>
            )}
            <button
              className="wide teal"
              onClick={() =>
                update(
                  (g) =>
                    decree(
                      g,
                      {
                        policy,
                        budget,
                        term: term === -1 && !z.until ? 0 : term,
                        auto,
                      },
                      fill,
                    ),
                  "已颁令，月初呈奏",
                )
              }
            >
              {fill ? "照准任命并颁令" : "颁布国策"} · 1 政令
            </button>
            {z.budget > 0 && (
              <button
                className="wide"
                onClick={() =>
                  update(
                    (g) =>
                      decree(g, {
                        policy: z.policy,
                        budget: 0,
                        term: 0,
                        auto: z.auto,
                      }),
                    "官职保留，已停拨",
                  )
                }
              >
                暂停治理 · 1 政令
              </button>
            )}
          </div>
          {z.reports[0] && (
            <button className="choice" onClick={() => go(3)}>
              <ScrollText />
              {z.reports[0].title}
              <small>{z.reports[0].lines[0]}</small>
            </button>
          )}
        </>
      )}
      {tab === 1 && (
        <>
          <div className="ministry-grid">
            {ministries.map((m) => (
              <button
                key={m}
                className={seat === m ? "teal" : ""}
                onClick={() => select(m)}
              >
                <span>{m}</span>
                <b>{at(s, m)?.name ?? "空缺"}</b>
              </button>
            ))}
          </div>
          <SelectOffice
            key={seat + at(s, seat)?.name}
            seat={seat}
            s={s}
            update={update}
          />
        </>
      )}
      {tab === 2 && (
        <>
          <div className="edict-box">
            <label>
              查找
              <input
                type="search"
                placeholder="州名、知州或空缺"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            {chosen ? (
              <>
                <select
                  aria-label="所辖州府"
                  value={chosen.id}
                  onChange={(e) => pick(e.target.value)}
                >
                  {list.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {at(s, c.id)?.name ?? "空缺"}
                    </option>
                  ))}
                </select>
                <small className="civil-stats">
                  <span>人口 {fmt(chosen.pop)}</span>
                  <span>民心 {chosen.love}</span>
                  <span>富裕 {chosen.wealth}</span>
                  <span>城防 {chosen.wall}</span>
                </small>
              </>
            ) : (
              <small>没有匹配州府</small>
            )}
            {appointed < owned.length && (
              <button
                className="wide"
                disabled={!chief}
                onClick={() => update((g) => recommend(g), "空缺已补齐")}
              >
                {chief ? "荐任全部空缺 · 1 政令" : "需先任命宰相"}
              </button>
            )}
          </div>
          {chosen && (
            <SelectOffice
              key={chosen.id + at(s, chosen.id)?.name}
              seat={chosen.id}
              s={s}
              update={update}
            />
          )}
        </>
      )}
      {tab === 3 && (
        <>
          {!z.reports.length && (
            <p>
              尚无月报。
              {active
                ? "推进到下月初一后，宰相会呈报施政成效。"
                : "请在国策页颁令，开启地方治理。"}
            </p>
          )}
          {z.reports.map((r, i) => (
            <details className="edict-box" key={r.day} open={i === 0}>
              <summary>
                <small>{dual(s, r.day)}</small>
                <b>{r.title}</b>
              </summary>
              {r.lines.map((t, j) => (
                <p key={j}>{t}</p>
              ))}
            </details>
          ))}
          <small>
            保留最近十二份月报。可在「州府」查各知州最近一次施政结果。
          </small>
        </>
      )}
    </section>
  );
}
