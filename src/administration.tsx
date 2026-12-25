import { useState } from "react";
import {
  Castle,
  Coins,
  Crown,
  Swords,
  Shield,
  UsersRound,
  Wheat,
  Flag,
} from "lucide-react";
import {
  capital,
  cityTroops,
  guardSlots,
  clamp,
  corps,
  enact,
  fmt,
  payroll,
  plan,
  policies,
  rolls,
  type Game,
  type Order,
} from "./game.ts";
const emblems = [Crown, Swords, Shield];
const acts = [UsersRound, Wheat, Coins, Flag, Swords, Castle];
const scopes = ["全国", "边境", "腹地"] as const;
const sign = (n: number) => (n >= 0 ? "+" : "−") + fmt(Math.abs(n));
export function CityTroops({ s, id }: { s: Game; id: number }) {
  const counts = cityTroops(s, id);
  return (
    <span className="city-troops" aria-label={s.cities[id].name + "驻防兵力"}>
      {corps.map((kind, i) => (
        <span key={kind.name}>
          {kind.name}
          <b>{fmt(counts[i])}</b>
        </span>
      ))}
    </span>
  );
}
export function MusterRoll({ s }: { s: Game }) {
  return (
    <section className="paybook">
      <div>
        <strong>三军名册</strong>
        <b>每日军饷 {fmt(payroll(s))} 贯</b>
      </div>
      <table>
        <thead>
          <tr>
            <th>军种</th>
            <th>总兵力</th>
            <th>出动</th>
            <th>战力</th>
            <th>日饷</th>
          </tr>
        </thead>
        <tbody>
          {rolls(s).map((r, i) => {
            const Icon = emblems[i];
            return (
              <tr key={r.name}>
                <th>
                  <Icon size={14} /> {r.name}
                </th>
                <td>{fmt(r.total)}</td>
                <td>{fmt(r.away)}</td>
                <td>{r.power}%</td>
                <td>{r.pay} 贯</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <small>
        出动含野战军团、行军及休整，已计入总兵力。外驻亲军和禁军保留原军种。日饷按每万人计。
      </small>
      {s.arrears > 0 && (
        <strong className="caution">
          欠饷 {fmt(s.arrears)} 贯，从次日起优先补发。
        </strong>
      )}
    </section>
  );
}
type Props = {
  s: Game;
  city: number;
  startLocal: boolean;
  focus: (id: number) => void;
  update: (effect: (g: Game) => string, msg: string) => void;
};
export function Administration({ s, city, startLocal, focus, update }: Props) {
  const [local, setLocal] = useState(startLocal);
  const [scope, setScope] = useState<(typeof scopes)[number]>("全国");
  const [kind, select] = useState(3);
  const [tier, recruit] = useState(1);
  const [limit, count] = useState("5");
  const [receipt, record] = useState("");
  const group = corps[tier],
    training = kind === 4;
  const order: Order = {
    kind,
    tier,
    scope: local ? city : scope,
    limit: training || local ? 1 : Number(limit),
  };
  const preview = plan(s, order),
    n = preview.ids.length;
  const place = local ? s.cities[city].name : scope + " " + n + " 城";
  const description =
    kind === 3
      ? "招募" + group.name + " " + fmt(preview.recruits) + " 人"
      : policies[kind][0];
  const result = [
    preview.money ? sign(preview.money) + " 贯" : "",
    preview.grain ? sign(preview.grain) + " 石" : "",
    preview.gain ? "安置 " + fmt(preview.gain) + " 人" : "",
    preview.recruits ? "人口 −" + fmt(preview.recruits) : "",
    preview.recruits
      ? "日饷合计 " +
        fmt(payroll(s, preview.recruits, kind === 3 ? tier : 2)) +
        " 贯"
      : "",
    kind === 5 ? "城防军队 +" + fmt(preview.recruits) : "",
    preview.glory
      ? "声望 " + sign(clamp(s.glory + preview.glory) - s.glory)
      : "",
    preview.drill
      ? "训练 " + sign(clamp(s.drill + preview.drill, 20) - s.drill)
      : "",
    preview.fear
      ? "猜忌 " + sign(preview.fear) + " → " + (s.fear + preview.fear)
      : "",
    training ? "军心 " + sign(clamp(s.trust + 3) - s.trust) : "",
  ]
    .filter(Boolean)
    .join("　");
  const issue = () => {
    const message = (training ? "全军" : place) + " · 已" + description;
    update((g) => enact(g, order), message);
    record(message + "　" + result);
  };
  return (
    <section className="civil">
      <div className="tabs">
        {["中央施政", "单城治理"].map((label, i) => (
          <button
            key={label}
            className={local === !!i ? "teal" : ""}
            aria-pressed={local === !!i}
            onClick={() => setLocal(!!i)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="civil-funds">
        <span>钱 {fmt(s.money)} 贯</span>
        <span>粮 {fmt(s.grain)} 石</span>
        <b>政令 {s.points}/4</b>
      </div>
      <div className="civil-acts">
        {[3, 1, 0, 5, 2, 4].map((k) => {
          const Icon = acts[k];
          return (
            <button key={k} aria-pressed={kind === k} onClick={() => select(k)}>
              <Icon size={15} />
              {policies[k][0]}
            </button>
          );
        })}
      </div>
      {kind === 3 && (
        <div className="corps-choice">
          {corps.map((t, i) => {
            const Icon = emblems[i];
            return (
              <button
                key={t.name}
                aria-pressed={tier === i}
                onClick={() => recruit(i)}
              >
                <Icon size={18} />
                <b>{t.name}</b>
                <span>战力 {t.power}%</span>
                <span>日饷 {t.pay} 贯</span>
              </button>
            );
          })}
        </div>
      )}
      <small>
        {kind === 3
          ? "每城耗 " +
            fmt(group.cost) +
            " 贯，征 " +
            fmt(group.levy) +
            " 人" +
            (tier === 2
              ? "留驻当地"
              : "入" + s.cities[capital(s)].name + "大营") +
            "。日饷按每万人计。"
          : (training ? "" : "每城") + policies[kind][1] + "。"}
      </small>
      {kind === 3 && tier === 1 && (
        <small>
          全国禁军 {fmt(guardSlots(s).total)} / {fmt(s.guardLimit)} · 可补{" "}
          {fmt(guardSlots(s).room)} 人。最后一城按空额征兵计费。
        </small>
      )}
      {!training &&
        (local ? (
          <div className="field-action">
            <select
              aria-label="治理城池"
              value={city}
              onChange={(e) => focus(+e.target.value)}
            >
              {s.cities.map(
                (c, i) =>
                  c.owner === s.side && (
                    <option key={i} value={i}>
                      {c.name} · 人口 {fmt(c.pop)}
                    </option>
                  ),
              )}
            </select>
            <span>民心 {s.cities[city].love}</span>
          </div>
        ) : (
          <>
            <div className="tabs scopes">
              {scopes.map((v) => (
                <button
                  key={v}
                  className={scope === v ? "teal" : ""}
                  aria-pressed={scope === v}
                  onClick={() => setScope(v)}
                >
                  {v}
                </button>
              ))}
            </div>
            <div className="field-action">
              <label htmlFor="city-limit">办理城数</label>
              <input
                id="city-limit"
                inputMode="numeric"
                type="number"
                min={1}
                max={preview.max}
                value={limit}
                onChange={(e) => count(e.target.value)}
              />
              <button onClick={() => count("5")}>5 城</button>
              <button
                disabled={!preview.max}
                onClick={() => count(String(preview.max))}
              >
                可办全部
              </button>
            </div>
            <small>
              {scope} {preview.possible} 城，符合条件 {preview.eligible}{" "}
              城，钱粮可办 {preview.max} 城。
              {
                [
                  "流民多者优先",
                  "民心低者优先",
                  "民心高者优先",
                  tier === 2 ? "军区城防兵少者优先" : "人口多者优先",
                  "",
                  "城防低者优先",
                ][kind]
              }
              。
            </small>
          </>
        ))}
      <section className="edict">
        <b>
          {training ? "全军" : place} · {description}
        </b>
        {n > 0 && <span>{result}</span>}
        {!local && !training && n > 0 && (
          <details>
            <summary>查看办理名单 · {n} 城</summary>
            <p>{preview.ids.map((i) => s.cities[i].name).join("、")}</p>
          </details>
        )}
        {preview.error && <strong className="caution">{preview.error}</strong>}
        {!training && !local && Number(limit) > preview.max && n > 0 && (
          <strong className="caution">本次仅办理 {n} 城</strong>
        )}
        <button className="wide red" disabled={!!preview.error} onClick={issue}>
          {local && !training ? "办理" : "颁令"}
          {training ? "" : " · " + n + " 城"} · 1 政令
        </button>
      </section>
      {receipt && <small role="status">上次办理　{receipt}</small>}
    </section>
  );
}
