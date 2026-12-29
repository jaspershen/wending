import { useState } from "react";
import { type Game, available } from "./game.ts";
import { type Zone } from "./regions.ts";
import { general } from "./ratings.ts";
import {
  currentPetition,
  exchange,
  fillStaff,
  postName,
  roles,
  slate,
  verdictStaff,
} from "./appointments.ts";

type Props = {
  s: Game;
  update: (op: (g: Game) => string, msg: string) => void;
};
function label(s: Game, i: number) {
  if (i < 1) return "空缺";
  const g = general(s, i);
  return (
    s.officers[i].name +
    " · 统" +
    g.command +
    " 守" +
    g.defense +
    " 忠" +
    g.loyal +
    (g.injury ? " · 负伤" : "")
  );
}
export function StaffRequest(props: Props) {
  const r = currentPetition(props.s);
  return r ? <Request key={r.p.day} {...props} {...r} /> : null;
}
function Request({
  s,
  update,
  p,
  z,
  proposed,
}: Props & NonNullable<ReturnType<typeof currentPetition>>) {
  const [choice, choose] = useState(proposed);
  const eligible = (i: number) =>
    i > 0 && available(s, i) && !general(s, i).injury;
  const can = eligible(choice);
  const verdict = choice === proposed ? "准奏" : "另行任命";
  return (
    <section className="edict-box staff-order">
      <h3>
        {z.name} · {postName(p.role)}
        {p.personal ? "调任请示" : "换防"}
      </h3>
      <b>
        {p.author}
        {p.personal ? "上表" : "奏请换将"}
      </b>
      <small>{p.reason}</small>
      <small>现任　{label(s, z[p.role])}</small>
      <small>
        拟任　{label(s, proposed)}
        {!eligible(proposed) && "（暂不可调）"}
      </small>
      <label>
        人选
        <select
          aria-label="换将人选"
          value={choice}
          onChange={(e) => choose(+e.target.value)}
        >
          {s.officers.map((o, i) =>
            eligible(i) || choice === i ? (
              <option value={i} key={o.id} disabled={!eligible(i)}>
                {label(s, i)}
              </option>
            ) : null,
          )}
        </select>
      </label>
      <div className="tabs">
        <button
          onClick={() =>
            update((g) => verdictStaff(g, p.day, null), "已驳回，原任不动")
          }
        >
          驳回
        </button>
        <button
          className="teal"
          disabled={!can || !s.points}
          onClick={() =>
            update(
              (g) => verdictStaff(g, p.day, s.officers[choice].id),
              "已任命" + s.officers[choice].name,
            )
          }
        >
          {verdict} · 1 政令
        </button>
      </div>
      <small>暂缓可直接返回。未批复前保留原任。</small>
    </section>
  );
}
export function Vacancies({ s, update }: Props) {
  if (
    !s.regional ||
    !s.zones.some(
      (z) =>
        (z.chief === -1 || z.deputy === -1) &&
        z.cities.some((i) => s.cities[i].owner === s.side),
    )
  )
    return null;
  const plan = slate(s);
  if (!plan.length) return <small>军区有空缺，暂无可调任将领。</small>;
  return (
    <details className="edict-box staff-order">
      <summary>补任空缺 · 拟任 {plan.length} 席</summary>
      <small>
        原任保留。优先从候补军官中选任，不足时调用空闲将领。边区重守御，内地重忠诚。
      </small>
      {plan.map(({ id, role, i }) => (
        <small key={id + role}>
          {s.zones.find((z) => z.id === id)?.name}
          {postName(role)} · {s.officers[i].name}
          {s.officers[i].hired ? "（调任）" : ""}
        </small>
      ))}
      <button
        className="wide teal"
        disabled={!s.points}
        onClick={() =>
          update(
            (g) => fillStaff(g, JSON.stringify(plan)),
            "已补任 " + plan.length + " 席",
          )
        }
      >
        一键补任 · 1 政令
      </button>
    </details>
  );
}
export function Exchange({
  s,
  update,
  z,
  done,
}: Props & { z: Zone; done: () => void }) {
  const posts = (district: Zone) =>
    roles.flatMap((r) =>
      district[r] > 0 &&
      !(
        r === "chief" && s.authority.marches.some((m) => m.zone === district.id)
      )
        ? [{ i: district[r], name: district.name + postName(r) }]
        : [],
    );
  const local = posts(z),
    other = s.zones
      .filter(
        (d) => d !== z && d.cities.some((i) => s.cities[i].owner === s.side),
      )
      .flatMap(posts);
  const [a, setA] = useState(local[0]?.i ?? -1),
    [b, setB] = useState(-1);
  return (
    <>
      {s.authority.marches.some((m) => m.zone === z.id) && (
        <small>主将仍掌节钺，须先在朝堂削藩。副将可单独更换。</small>
      )}
      {!!local.length && !!other.length && (
        <details className="edict-box staff-order">
          <summary>与其他军区对调</summary>
          <label>
            本区
            <select
              aria-label="本区调出"
              value={a}
              onChange={(e) => setA(+e.target.value)}
            >
              {local.map((o) => (
                <option key={o.i} value={o.i}>
                  {o.name.slice(-2)} · {s.officers[o.i].name}
                </option>
              ))}
            </select>
          </label>
          <label>
            对调
            <select
              aria-label="外区调入"
              value={b}
              onChange={(e) => setB(+e.target.value)}
            >
              <option value={-1}>选择军区与将领</option>
              {other.map((o) => (
                <option key={o.i} value={o.i}>
                  {o.name} · {s.officers[o.i].name}
                </option>
              ))}
            </select>
          </label>
          {b > 0 && (
            <>
              <small>调出　{label(s, a)}</small>
              <small>调入　{label(s, b)}</small>
              <button
                className="teal wide"
                disabled={!s.points}
                onClick={() =>
                  update((g) => {
                    const err = exchange(g, a, b);
                    if (!err) done();
                    return err;
                  }, "两军区已对调将领")
                }
              >
                确认对调 · 1 政令
              </button>
            </>
          )}
        </details>
      )}
    </>
  );
}
