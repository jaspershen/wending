import { Sponsor } from "./council-view.tsx";
import { GeneralStats } from "./ratings-view.tsx";
import { dual } from "./era.ts";
import { realmName } from "./foreign.ts";
import { useState } from "react";
import {
  BookOpen,
  ChevronRight,
  ScrollText,
  Swords,
  GraduationCap,
  UsersRound,
  HeartHandshake,
} from "lucide-react";
import { type Game, type Battle, fmt, available } from "./game.ts";
import { people, posting } from "./people.ts";
import { service } from "./command.ts";
import {
  type Edict,
  subjects,
  natures,
  natureText,
  biography,
  file,
  inService,
  expertise,
  relation,
  contacts,
  link,
  cohesion,
  prices,
  edict,
  feasible,
  fieldBonus,
  seminarError,
  seminar,
  tuition,
  atSchool,
} from "./careers.ts";

type Props = { s: Game; update: (f: (g: Game) => string, msg: string) => void };
const signed = (n: number) => (n > 0 ? "+" + n : String(n));
const names = ["统率", "武力", "智谋", "政治", "魅力"];
const useText = [
  "全军野战与指挥",
  "骑兵占四分之一的野战",
  "江河地形野战",
  "进入攻城阶段",
  "驰援与守城",
  "军区主副将每月理政",
];
export function CareerBrief({
  s,
  i,
  open,
}: {
  s: Game;
  i: number;
  open: () => void;
}) {
  const p = file(s, i),
    bio = biography(s, i);
  return (
    <button
      className="career-link"
      aria-label={s.officers[i].name + "将录"}
      onClick={open}
    >
      <BookOpen size={15} />
      <b>{natures[bio.nature]}</b>
      <span>
        {p.status !== "在世"
          ? p.status
          : p.injury > s.day
            ? "负伤"
            : p.wins + " 胜 " + p.losses + " 负"}
      </span>
      <ChevronRight size={15} />
    </button>
  );
}
export function Compatibility({ s, team }: { s: Game; team: number[] }) {
  const ids = [...new Set(team.filter((i) => i > 0))],
    amount = cohesion(s, ids);
  const wounded = ids
    .filter((i) => file(s, i).injury > s.day)
    .map((i) => s.officers[i].name);
  const pairs = ids.flatMap((i, k) =>
    ids.slice(k + 1).flatMap((j) => {
      const t = link(s, i, j);
      return t
        ? [
            s.officers[i].name +
              "与" +
              s.officers[j].name +
              " · " +
              (t.teacher ? "师徒 " : "") +
              (t.sworn ? "结义 " : "") +
              relation(t) +
              " " +
              signed(t.score),
          ]
        : [];
    }),
  );
  if (ids.length < 2 && !wounded.length) return null;
  return (
    <div className="career-compat">
      <b>同阵协同 {signed(amount)}%</b>
      {pairs.slice(0, 3).map((t) => (
        <small key={t}>{t}</small>
      ))}
      {wounded.length > 0 && <small>负伤 · {wounded.join("、")}</small>}
    </div>
  );
}
export function StaffEffect({ s, b }: { s: Game; b: Battle }) {
  const q = fieldBonus(s, b);
  return (
    <div className="career-compat">
      <b>
        {subjects[q.focus]} · 将领攻势 {signed(q.attack)}%
      </b>
      <small>
        含同阵协同 {signed(q.joint)}%　减伤 {q.protection}%
        {(q.commission.attack > 0 || q.commission.guard > 0) && (
          <small>
            其中官品与军职 · 攻势 +{q.commission.attack}%　减伤 +
            {q.commission.guard}%
          </small>
        )}
      </small>
    </div>
  );
}
function place(s: Game, i: number) {
  const v = service(s, i);
  return (
    [v >= 0 ? realmName(s, v) : "", posting(s, i)]
      .filter(Boolean)
      .join(" · ") || "在野"
  );
}
export function Careers({ s, initial, update }: Props & { initial: number }) {
  const [id, set] = useState(initial);
  const [tab, show] = useState(0);
  const ids = s.officers.flatMap((_, i) => (i ? [i] : []));
  const o = s.officers[id],
    bio = biography(s, id),
    p = file(s, id);
  const status = place(s, id);
  const applicants = ids
    .filter((i) => inService(s, i) && i !== id)
    .sort((a, b) => s.officers[b].skill - s.officers[a].skill);
  const ties = contacts(s, id);
  const tutor = ties.find(({ t }) => t.teacher && t.teacher !== o.id);
  const [peer, pick] = useState(tutor?.j ?? applicants[0] ?? -1);
  const [major, study] = useState(p.major);
  const why = seminarError(s, id, major);
  const [scope, filter] = useState(0);
  const matches = (scope: number) =>
    ids.filter(
      (i) =>
        scope === 0 ||
        (scope === 1
          ? inService(s, i)
          : scope === 2
            ? !!file(s, i).injury
            : scope === 3
              ? contacts(s, i).some(({ t }) => t.score < 0)
              : file(s, i).status !== "在世"),
    );
  const shown = matches(scope);
  function select(i: number) {
    if (!shown.includes(i)) filter(0);
    set(i);
    show(0);
    study(file(s, i).major);
    pick(
      contacts(s, i).find(
        ({ t }) => t.teacher && t.teacher !== s.officers[i].id,
      )?.j ??
        ids
          .filter((j) => j !== i && inService(s, j))
          .sort((a, b) => s.officers[b].skill - s.officers[a].skill)[0] ??
        -1,
    );
  }
  const candidates = [...new Set([...applicants, ...ties.map((x) => x.j)])];
  const t = link(s, id, peer);
  const row = (act: Edict, label: string, who = peer, disabled = false) => {
    const reason = feasible(s, act, id, who, major);
    const target = ["拜师", "出师", "赐宴", "结义", "调解"].includes(act)
      ? s.officers[who]?.name
      : "";
    return (
      <button
        className="wide"
        disabled={disabled || !!reason}
        onClick={() => {
          if (
            !confirm(
              o.name +
                " · " +
                label +
                (act === "致仕"
                  ? "，解除师徒关系，收回军印与食邑，停发俸禄。满 75 岁后辞世，无法再起复"
                  : "") +
                (target ? " · " + target : "") +
                "，消耗 1 道政令" +
                (prices[act] ? "及 " + prices[act] + " 两" : "") +
                "，确认下旨？",
            )
          )
            return;
          update(
            (g) => edict(g, act, id, who, major),
            o.name + " · " + act + "已办",
          );
        }}
      >
        <span>
          {label}
          {prices[act] ? " · " + prices[act] + " 两" : ""}
        </span>
        {reason && <small>{reason}</small>}
      </button>
    );
  };
  return (
    <section className="watch-desk career-book">
      <div className="career-tools">
        <select
          aria-label="将录筛选"
          value={scope}
          onChange={(e) => {
            const x = +e.target.value,
              list = matches(x);
            if (list.length && !list.includes(id)) select(list[0]);
            filter(x);
          }}
        >
          {["列国将领", "麾下", "负伤", "有嫌隙", "致仕与辞世"].map((v, i) => (
            <option key={i} value={i}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <select
        aria-label="查阅将领"
        value={shown.includes(id) ? id : -1}
        onChange={(e) => select(+e.target.value)}
      >
        {!shown.includes(id) && (
          <option value={-1} disabled>
            {shown.length ? "请选择将领" : "暂无符合条件的将领"}
          </option>
        )}
        {shown.map((i) => (
          <option key={i} value={i}>
            {s.officers[i].name} · {place(s, i)}
          </option>
        ))}
      </select>
      {shown.includes(id) && (
        <>
          <div className="watch-banner">
            <div>
              <b>{o.name}</b>
              <span>
                {bio.age} 岁 · {natures[bio.nature]}
              </span>
            </div>
            <div>
              {status} ·{" "}
              {p.injury > s.day
                ? "负伤至" + dual(s, p.injury)
                : p.status === "在世"
                  ? "忠诚 " + o.loyal
                  : ""}
            </div>
            <div className="career-nature">{natureText[bio.nature]}</div>
            <section className="career-stats">
              {names.map((n, j) => (
                <span key={n}>
                  {n}
                  <b>{bio.stats[j]}</b>
                </span>
              ))}
            </section>
          </div>
          <GeneralStats s={s} i={id} explain />
          <div className="career-count">
            <span>
              参战 <b>{p.wins + p.losses}</b>
            </span>
            <span>
              胜 <b>{p.wins}</b>
            </span>
            <span>
              战功 <b>{o.merit}</b>
            </span>
            <span>
              历练 <b>{p.xp}</b>
            </span>
          </div>
          <div className="tabs">
            {["成长", "交游", "履历"].map((v, i) => (
              <button
                key={v}
                aria-pressed={tab === i}
                className={tab === i ? "teal" : ""}
                onClick={() => show(i)}
              >
                {v}
              </button>
            ))}
          </div>
          {!tab && (
            <>
              <div className="theater-card">
                <div className="theater-head">
                  <b>
                    <Swords size={16} /> 专长
                  </b>
                  <small>每 20 点升一级</small>
                </div>
                {subjects.map((v, i) => (
                  <div key={v} className="career-progress">
                    <b>{v}</b>
                    <div>
                      <i style={{ width: p.practice[i] + "%" }} />
                    </div>
                    <span>
                      {expertise(p.practice[i])} 级 · {p.practice[i]}
                    </span>
                  </div>
                ))}
                <small>
                  每 50 历练增加 1 统率，最多 500 历练。统率最高
                  100。专长按战场阶段生效，武力、智谋随历练提高攻势与减伤。
                </small>
                {inService(s, id) && (
                  <>
                    <div className="theater-head">
                      <b>
                        <GraduationCap size={17} /> 主修 · {subjects[p.major]}
                      </b>
                      <small>政令 {s.points}</small>
                    </div>
                    <select
                      aria-label="选择主修"
                      value={major}
                      onChange={(e) => study(+e.target.value)}
                    >
                      {subjects.map((v, i) => (
                        <option key={i} value={i}>
                          {v} · {useText[i]}
                        </option>
                      ))}
                    </select>
                    <section className="practice-box">
                      <strong>武学进修</strong>
                      {p.course ? (
                        <>
                          <progress
                            aria-label="进修进度"
                            max={10}
                            value={10 - p.course.left}
                          />
                          <span>
                            {subjects[p.course.subject]} ·{" "}
                            {atSchool(s, id) ? "进修中" : "暂停中"} · 还需{" "}
                            {p.course.left} 日
                          </span>
                        </>
                      ) : (
                        <>
                          <span>
                            {subjects[major]} +
                            {Math.min(20, 100 - p.practice[major])} · 历练 +
                            {Math.min(20, 500 - p.xp)} · 1 政令
                          </span>
                          <button
                            className="wide teal"
                            disabled={!!why}
                            onClick={() =>
                              update(
                                (g) => seminar(g, id, major),
                                "已安排进修，推进日期生效",
                              )
                            }
                          >
                            进修{subjects[major]}十日 · {tuition} 两
                          </button>
                          {why && <small>{why}</small>}
                        </>
                      )}
                      <small>
                        五项军事专长合计每 20 点，战力与防守各 +1，最多
                        +8。出征、负伤或被俘时暂停。
                      </small>
                    </section>
                    {major !== p.major && row("研习", "改修" + subjects[major])}
                    <small>
                      {tutor
                        ? "师从" +
                          s.officers[tutor.j].name +
                          "，下次授课 " +
                          dual(s, tutor.t.next) +
                          "。"
                        : "主修用于师徒授课。可在「交游」中拜师。"}
                      军区主副将主修治政时，每月研习，政治达到 80
                      可提高辖州民心。
                    </small>
                    {p.injury > s.day && row("延医", "延医治伤")}
                    <button className="wide teal" onClick={() => show(1)}>
                      查看交游与师承
                    </button>
                  </>
                )}
                {p.status === "致仕" && row("复出", "起复任用")}
              </div>
              {inService(s, id) && (
                <details className="theater-card">
                  <summary>致仕与起复</summary>
                  <small>
                    年满五十或参战五次且无职务时可致仕，保留履历，解除师徒之约，暂停任用。致仕者年满七十五后会辞世，届时无法起复。在任者不会因年龄被自动撤换。
                  </small>
                  {row("致仕", "准予致仕")}
                </details>
              )}
            </>
          )}
          {tab === 1 && (
            <>
              <div className="theater-card">
                <div className="theater-head">
                  <b>
                    <UsersRound size={16} /> 交游 {ties.length}
                  </b>
                  <small>同阵协同上限 ±10%</small>
                </div>
                {!ties.length && (
                  <small>
                    暂无交往。并肩作战、同守军区或赐宴后可建立关系。
                  </small>
                )}
                <small>与本朝将领交好，更易招降，落入敌手后也更愿归朝。</small>
                {ties
                  .sort((a, b) => Math.abs(b.t.score) - Math.abs(a.t.score))
                  .map(({ t, j }) => (
                    <button
                      className="career-tie"
                      key={j}
                      onClick={() => pick(j)}
                      aria-pressed={peer === j}
                    >
                      <b>{s.officers[j].name}</b>
                      <span>
                        {t.teacher
                          ? t.teacher === o.id
                            ? "门生 · "
                            : "恩师 · "
                          : ""}
                        {t.sworn ? "义亲 · " : ""}
                        {relation(t)} {signed(t.score)}
                      </span>
                      <small>
                        {t.last} · {place(s, j)}
                      </small>
                    </button>
                  ))}
              </div>
              {inService(s, id) && (
                <div className="theater-card">
                  <div className="theater-head">
                    <b>
                      <HeartHandshake size={17} /> 御前裁定
                    </b>
                    <small>
                      {fmt(s.money)} 两 · 政令 {s.points}
                    </small>
                  </div>
                  {candidates.length > 0 ? (
                    <>
                      <select
                        aria-label="交游对象"
                        value={peer}
                        onChange={(e) => pick(+e.target.value)}
                      >
                        {candidates.map((j) => (
                          <option key={j} value={j}>
                            {s.officers[j].name} · 统率 {s.officers[j].skill} ·{" "}
                            {place(s, j)}
                          </option>
                        ))}
                      </select>
                      <Sponsor s={s} update={update} id={id} peer={peer} />
                      <Compatibility s={s} team={[id, peer]} />
                      {t && t.teacher === s.officers[peer]?.id
                        ? row("出师", "解除师徒之约")
                        : row("拜师", "拜" + s.officers[peer]?.name + "为师")}
                      {t && t.score < 0
                        ? row("调解", "调解嫌隙")
                        : row("赐宴", "赐宴联谊")}
                      {!t?.sworn && row("结义", "准许结义")}
                      <small>
                        每令消耗 1
                        道政令。每人限一段师徒关系，每十日双方均空闲且无伤方可授课。名师魅力越高，弟子受益越多。结义使双方忠诚各增
                        3。
                      </small>
                      {tutor && (
                        <small>
                          {available(s, id) &&
                          available(s, tutor.j) &&
                          p.injury <= s.day &&
                          file(s, tutor.j).injury <= s.day
                            ? "可授课"
                            : "授课暂缓"}{" "}
                          · 下次查验 {dual(s, tutor.t.next)}
                        </small>
                      )}
                    </>
                  ) : (
                    <small>暂无可交往的麾下将领。</small>
                  )}
                </div>
              )}
              {peer > 0 && (inService(s, id) || t) && (
                <button className="wide" onClick={() => select(peer)}>
                  查阅{s.officers[peer]?.name}将录
                </button>
              )}
            </>
          )}
          {tab === 2 && (
            <div className="theater-card">
              <b>
                <ScrollText size={16} /> 近事 · {p.history.length}
              </b>
              {!p.history.length && (
                <small>
                  本局尚无记录。升级前战功保留，参战次数与交游从本版起记录。
                </small>
              )}
              {p.history.map((e, i) => (
                <div className="career-note" key={i}>
                  <small>{dual(s, e.day)}</small>
                  {e.text}
                </div>
              ))}
              {people[o.id] && (
                <details>
                  <summary>人物小传</summary>
                  {people[o.id][1]}
                </details>
              )}
            </div>
          )}
          <small>
            年龄、性格和关系为游戏设定。参战、胜负与交游自 V0.41 起记录。
          </small>
        </>
      )}
    </section>
  );
}
