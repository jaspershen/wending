import { dual } from "./era.ts";
import { useState } from "react";
import { ChevronRight, Landmark, ScrollText } from "lucide-react";
import { type Game, fmt } from "./game.ts";
import { depot } from "./regions.ts";
import { at } from "./civil.ts";
import { inService } from "./careers.ts";
import {
  authority,
  administration,
  compliance,
  lord,
  lordZone,
  measures,
  musterState,
  rebellionRisk,
  remitRate,
  standing,
  strategies,
  type March,
  type Measure,
} from "./authority.ts";
import {
  capitalDebate,
  decidePolicy,
  decreeMarch,
  establish,
  nominations,
  proposal,
  policyCost,
} from "./provinces.ts";

type Props = {
  s: Game;
  update: (f: (g: Game) => string, msg: string) => void;
  open: (tab: string) => void;
  muster: () => void;
};
export function AuthorityLink({ s, open }: Pick<Props, "s" | "open">) {
  if (s.side !== 7 || !s.regional) return null;
  return (
    <button className="wide watch-link" onClick={() => open("削藩与集权")}>
      <Landmark size={16} />
      削藩与集权
      <span>
        {s.authority.enabled ? "集权 " + authority(s) + "%" : "议设藩镇"}
      </span>
      <ChevronRight size={16} />
    </button>
  );
}
const delta = (x: number) => (x > 0 ? "+" + x : String(x));
function Order({ s, update, m, muster }: Props & { m: March }) {
  const z = lordZone(s, m)!,
    o = lord(s, m)!,
    base = depot(s, z.hub);
  const status = musterState(s, m),
    risk = rebellionRisk(s, m);
  const [act, select] = useState<Measure>(
    status === "迟调"
      ? "征调城防军"
      : status === "拒命"
        ? "抚慰藩镇"
        : compliance(s, m) >= 70
          ? "调任入京"
          : "杯酒释兵权",
  );
  const p = proposal(s, m, act);
  const force = act === "武力削藩";
  return (
    <div className="watch-line seal-order">
      <div className="seal-row">
        <strong>
          {z.name} · {o.name}
        </strong>
        <span className={risk ? "caution" : ""}>起兵风险 {risk}%</span>
      </div>
      <small>
        {s.cities[base].name}大营 · 城防军 {fmt(s.cities[base].guards)} 人 ·{" "}
        {status}
        {status === "待集结"
          ? "至" + dual(s, m.muster)
          : status === "奉调"
            ? "至" + dual(s, m.expiry - 1)
            : ""}
      </small>
      <div className="seal-grid">
        {["控制", "忠诚", "戒备", "服从"].map((v, i) => (
          <span key={v}>
            {v}
            <b>{[m.control, o.loyal, m.tension, compliance(s, m)][i]}</b>
          </span>
        ))}
      </div>
      <details>
        <summary>
          解京 {remitRate(s, m)}% · 镇库 {fmt(m.treasury)} 贯 · 辖州明细
        </summary>
        <small>
          {z.cities
            .filter((i) => s.cities[i].owner === s.side)
            .map((i) => s.cities[i].name)
            .join("、")}
        </small>
        <small>
          上月留税 {fmt(m.retained)} 贯。镇库每月有 30 贯即用于最穷一州，富裕
          +1。{m.civil ? "监司已驻。" : ""}知州施政效力{" "}
          {Math.round(administration(s, base) * 100)}%。
        </small>
      </details>
      <div className="seal-actions">
        {measures.map((x) => (
          <button
            key={x}
            className={x === act ? "teal" : ""}
            aria-pressed={x === act}
            onClick={() => select(x)}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="seal-preview">
        <b>
          {act} · {fmt(p.cost)} 贯
        </b>
        <small>{p.detail}</small>
        <small>
          {[
            p.control && "控制 " + delta(p.control),
            p.loyal && "忠诚 " + delta(p.loyal),
            p.tension && "戒备 " + delta(p.tension),
            p.tension >= 12 && "其余各镇戒备 +6",
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
        {p.release && p.control > 0 && (
          <small>控制达到 100，军区转为直辖。</small>
        )}
        {p.error && <small className="caution">{p.error}</small>}
      </div>
      <button
        disabled={!!p.error}
        className={"wide " + (force ? "red" : "teal")}
        onClick={() => {
          if (force && !confirm("讨伐" + o.name + "将立即引发叛乱，确定出兵？"))
            return;
          update((g) => decreeMarch(g, m.zone, act), act + " · 已颁令");
        }}
      >
        {force ? "下诏讨伐" : "颁令 · 1 政令"}
      </button>
      {(status === "奉调" || status === "听调") && (
        <button className="wide" onClick={muster}>
          前往军务点兵
        </button>
      )}
    </div>
  );
}
const briefs = [
  "",
  "安抚节度使，再收财权。各镇服从 +6，削藩增加的本镇戒备少 5 点。",
  "优先攻南唐、后蜀、吴越、荆南、南汉、武平。对这六国作战，战力提高 8%。",
  "先稳太原、幽燕方向。对北汉和辽作战，战力提高 8%。",
  "增拨州政，知州施政效力提高 12 个百分点。对外作战不加成。",
  "分兵多路，同时进取。全线战力提高 4%，每月军心 −2。",
];
function Council({ s, update }: Props) {
  const a = s.authority,
    [p, choose] = useState(a.policy || 1);
  const chief = at(s, "宰相")?.name,
    names = ["", "赵光义", "赵普", "石守信", "范质", "曹彬"];
  const active = (name: string) =>
    s.civil.posts.some((v) => v.name === name) ||
    inService(
      s,
      s.officers.findIndex((o) => o.name === name),
    );
  const recommend = a.marches.some((m) => rebellionRisk(s, m) > 0)
    ? 1
    : s.money < 4000 || s.grain < 10000
      ? 4
      : s.wars[1] || s.wars[2]
        ? 3
        : 2;
  const bill = policyCost(s, p);
  return (
    <div className="watch-line seal-order">
      <strong>全国战略会议</strong>
      <small>
        {chief || "中书"}议 ·{" "}
        {recommend === 1
          ? "诸镇未服，可先收心。"
          : recommend === 4
            ? "国库承压，当先休养。"
            : recommend === 3
              ? "北境在战，宜先整军北上。"
              : "南方诸国林立，可择一进取。"}
        建议「{strategies[recommend]}」。
      </small>
      <div className="seal-agenda">
        {strategies.map(
          (v, i) =>
            i > 0 && (
              <button
                key={v}
                className={p === i ? "teal" : ""}
                onClick={() => choose(i)}
              >
                <b>{v}</b>
                <span>
                  {i === a.policy
                    ? "施行中"
                    : active(names[i])
                      ? names[i] + "议"
                      : "备议"}
                </span>
              </button>
            ),
        )}
      </div>
      <div className="seal-preview">
        <b>{strategies[p]}</b>
        <small>
          {active(names[p]) ? names[p] + "奏 · " : "备议 · "}
          {briefs[p]}
        </small>
        <small>
          拨付{bill.line} {bill.cost} 贯，施行满 30 日可改议。
        </small>
        {a.next > s.day && <small>下次议政　{dual(s, a.next)}</small>}
        {bill.error && <small className="caution">{bill.error}</small>}
      </div>
      <button
        className="wide teal"
        disabled={p === a.policy || s.day < a.next || !!bill.error || !s.points}
        onClick={() => update((g) => decidePolicy(g, p), "国策已定")}
      >
        {p === a.policy ? "施行中" : "采纳国策 · 1 政令"}
      </button>
    </div>
  );
}
export function AuthorityDesk(props: Props) {
  const { s, update, open } = props,
    a = s.authority,
    v = authority(s),
    [tab, setTab] = useState(0),
    [id, pick] = useState(-1);
  if (!a.enabled) {
    const rows = nominations(s);
    return (
      <section className="watch-desk">
        <div className="watch-line">
          <h3>议设藩镇</h3>
          <p>
            旧档沿用原制。启用后，下列军区改由节度使统辖，地方可留税、迟调或抗命。优先保留现任主将。主将空缺时可任命闲将，或延请尚未出仕的宿将。
          </p>
          {rows.map(({ z, chief, control, loyal }) => (
            <p key={z.id}>
              {z.name} · {s.officers[chief].hired ? "" : "延请"}
              {s.officers[chief].name} · 控制 {control} · 忠诚{" "}
              {s.officers[chief].hired ? s.officers[chief].loyal : loyal}
            </p>
          ))}
          <small>
            潞州、寿州、徐州、大名所在军区各计一次，跳过京师和无合适人选的军区。可先自行任命主将。启用后本局不再重复设藩。
          </small>
          <button
            className="wide teal"
            disabled={!rows.length}
            onClick={() => {
              if (
                confirm("按此名单启用藩镇？不会追扣旧税，启用后本局不可关闭。")
              )
                update((g) => establish(g), "已授节钺");
            }}
          >
            按名单启用
          </button>
        </div>
      </section>
    );
  }
  const m = a.marches.find((x) => x.zone === id) ?? a.marches[0];
  const days = s.day - a.since;
  return (
    <section className="watch-desk seal-desk">
      <div className="watch-banner">
        <div>
          <b>中央集权 {v}%</b>
          {standing(v)}
        </div>
        <div className="seal-bar">
          <i style={{ width: v + "%" }} />
        </div>
        <div>
          {a.marches.length} 镇 · {strategies[a.policy]}
          <span>{fmt(s.money)} 贯</span>
        </div>
      </div>
      <div className="tabs">
        {["诸镇", "战略会议", "邸报"].map((t, i) => (
          <button
            className={tab === i ? "teal" : ""}
            key={t}
            onClick={() => setTab(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {a.luoyang === 1 && (
        <div className="watch-line">
          <b>迁都洛阳之议</b>
          <small>群臣请先西巡察看。仅改变御驾驻地，京师仍在开封。</small>
          <div className="actions">
            {["暂缓 · 声望 +3", "移驻洛阳"].map((t, i) => (
              <button
                key={i}
                onClick={() => update((g) => capitalDebate(g, !!i), "已裁定")}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}
      {tab === 0 && (
        <>
          {m ? (
            <>
              <div className="seal-list">
                {a.marches.map((r) => (
                  <button
                    key={r.zone}
                    className={r === m ? "selected" : ""}
                    onClick={() => pick(r.zone)}
                    aria-pressed={r === m}
                  >
                    <b>{r.lord}</b>
                    <span>{musterState(s, r)}</span>
                    <small>
                      {lordZone(s, r)?.name} · {r.control}%
                    </small>
                  </button>
                ))}
              </div>
              <Order {...props} key={m.zone} m={m} />
              <details className="watch-line">
                <summary>调兵、削藩和起兵规则</summary>
                <small>
                  服从度取决于朝廷控制、将领忠诚、集权、戒备与国策。低于 35
                  拒命，35 至 64 需先征调，65
                  起直接听调。只限制外调城防军，本镇仍可就地防御，亲军和禁军随时可调。
                </small>
                <small>
                  同镇每十日可处置一次，征调另计。控制满百或交印后恢复直辖。每支交战中的叛军令集权降低
                  25 点。各镇每少 10 点控制，集权约降 3
                  点，影响实缴、州政和军令。
                </small>
                <small>
                  下次查验{" "}
                  {dual(
                    s,
                    a.since + Math.max(60, (Math.floor(days / 30) + 1) * 30),
                  )}
                  ，以后每 30 日一次。戒备达到 30
                  的高危藩镇可能联动。将领忠诚过低仍会单独反叛。
                </small>
              </details>
            </>
          ) : (
            <div className="watch-line">
              节钺已收，诸州均由朝廷直辖。若仍有叛军，可回朝堂平叛。
            </div>
          )}
        </>
      )}
      {tab === 1 && <Council {...props} />}
      {tab === 2 && (
        <div className="watch-line">
          <b>
            <ScrollText size={16} /> 藩镇邸报
          </b>
          {a.news.length ? (
            a.news.map((n, i) => (
              <p key={i}>
                <small>{dual(s, n.day)}</small>
                {n.text}
              </p>
            ))
          ) : (
            <p>诸镇新立，尚无邸报。</p>
          )}
        </div>
      )}
      <button className="wide" onClick={() => open("朝堂")}>
        返回朝堂
      </button>
    </section>
  );
}
