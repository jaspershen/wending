import { useState, useRef, useLayoutEffect } from "react";
import { ScrollText, Flag } from "lucide-react";
import {
  type Game,
  type Front,
  type Legion,
  stagingSites,
  fmt,
  factions,
  campName,
  formation,
} from "./game.ts";
import { realmName } from "./foreign.ts";
import { general } from "./ratings.ts";
import { goals } from "./strategy.ts";
import { ongoing } from "./war.ts";
import {
  grainUsed,
  type Ceiling,
  usage,
  suspend,
  authorize,
  checkBudget,
} from "./war-budget.ts";
import {
  type Draft,
  draft,
  conference,
  estimate,
  candidates,
  launch,
} from "./planning.ts";

import { configure } from "./replacement.ts";

type Props = { s: Game; update: (f: (g: Game) => string, msg: string) => void };
const fields: [keyof Ceiling, string, string][] = [
  ["silver", "白银", "两"],
  ["grain", "军粮", "石"],
  ["men", "同时参战", "人"],
  ["extra", "累计自动补员", "人"],
  ["guard", "京师至少留守", "人"],
  ["losses", "伤亡上限", "人"],
  ["days", "授权期限", "日"],
];
function Refill({
  threshold,
  veterans,
  onChange,
}: {
  threshold: number;
  veterans: boolean;
  onChange: (p: { threshold: number; veterans: boolean }) => void;
}) {
  return (
    <div className="refill-box">
      <label className="field-action">
        自动补员
        <select
          value={threshold}
          onChange={(e) => onChange({ threshold: +e.target.value, veterans })}
        >
          <option value={0}>关闭</option>
          {[100, 95, 90, 85, 80, 75, 70, 60, 50].map((n) => (
            <option key={n} value={n}>
              低于编制 {n}%
            </option>
          ))}
        </select>
      </label>
      {threshold > 0 && (
        <>
          <label className="consent">
            <input
              type="checkbox"
              checked={veterans}
              onChange={(e) =>
                onChange({ threshold, veterans: e.target.checked })
              }
            />
            准用本战降卒中的老兵补城防军
          </label>
          <small>
            交战期间驻定后就近补至满编，尽量保留三军比例。每百人耗银 1 两、粮 10
            石，各自向上取整。新兵会摊薄经验，补兵到齐再出发。
          </small>
        </>
      )}
    </div>
  );
}
export function RefillOrders({ s, a, update }: Props & { a: Legion | Front }) {
  const k = a.banner!,
    p = k.refill;
  const [choice, set] = useState({
    threshold: p?.threshold ?? 0,
    veterans: p?.veterans ?? false,
  });
  return (
    <section className="war-box">
      <strong>
        兵员调拨 · {p ? "低于 " + p.threshold + "% 补齐" : "手动"}
      </strong>
      <Refill {...choice} onChange={set} />
      {p?.note && <b className="short">{p.note}</b>}
      {p && !s.wars[k.enemy] && <small>当前未交战，待奉命参战后启用。</small>}
      {p && s.wars[k.enemy] && !ongoing(s, k.enemy)?.budget && (
        <small>此战未设限额，可至战役筹划设定。</small>
      )}
      {choice.threshold !== (p?.threshold ?? 0) ||
      (choice.threshold && choice.veterans !== p?.veterans) ? (
        <button
          className="teal"
          onClick={() =>
            update(
              (g) => configure(g, k.id, choice.threshold, choice.veterans),
              "补员军令已更新",
            )
          }
        >
          保存补员军令
        </button>
      ) : null}
    </section>
  );
}
export function CampaignDesk({
  s,
  update,
  back,
  selected,
  enlist,
}: Props & { back: () => void; selected: number; enlist: () => void }) {
  const ids = factions.flatMap((_, i) =>
    i !== s.side &&
    (s.wars[i] || (s.truce[i] <= s.day && stagingSites(s, i).length))
      ? [i]
      : [],
  );
  const [enemy, select] = useState(
    s.conflicts.find((w) => !w.result && w.budget?.hold)?.enemy ??
      (ids.includes(selected)
        ? selected
        : (ids.find((i) => s.wars[i]) ?? (ids.includes(3) ? 3 : ids[0]))),
  );
  return (
    <section className="command war-desk">
      <div className="row">
        <strong>
          <ScrollText size={18} /> 战役筹划
        </strong>
        <button onClick={back}>返回军务</button>
      </div>
      {!ids.length ? (
        <p>暂无接壤或交战的势力。</p>
      ) : (
        <>
          <label className="field-action">
            目标势力
            <select value={enemy} onChange={(e) => select(+e.target.value)}>
              {ids.map((i) => (
                <option key={i} value={i}>
                  {realmName(s, i)} ·{" "}
                  {ongoing(s, i)?.budget?.hold
                    ? "待复核"
                    : s.wars[i]
                      ? "交战中"
                      : "未宣战"}
                </option>
              ))}
            </select>
          </label>
          <Desk
            key={enemy + "-" + Number(!!ongoing(s, enemy)?.budget)}
            s={s}
            update={update}
            enemy={enemy}
            enlist={enlist}
          />
        </>
      )}
    </section>
  );
}
function Desk({
  s,
  enemy,
  update,
  enlist,
}: Props & { enemy: number; enlist: () => void }) {
  const [d, set] = useState(() => draft(s, enemy));
  const top = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLElement>(null);
  const scrollTop = () => top.current?.closest(".content")?.scrollTo(0, 0);
  useLayoutEffect(() => {
    scrollTop();
  }, [enemy]);
  const viewForm = () =>
    requestAnimationFrame(() =>
      form.current?.scrollIntoView({ block: "start" }),
    );
  const [meeting, meet] = useState(false),
    [advice, adopt] = useState("");
  const [confirm, ask] = useState(false);
  const w = ongoing(s, enemy),
    b = w?.budget,
    u = w && usage(s, w);
  const [editing, edit] = useState(!b);
  const [raising, raise] = useState(!w);
  const change = (v: Partial<Draft>) => {
    set({ ...d, ...v });
    ask(false);
  };
  const q = estimate(s, d),
    r = q.info,
    sites = stagingSites(s, enemy),
    officers = candidates(s);
  const review = w ? checkBudget(s, w, d.limits) : "";
  const forces = [...s.legions, ...s.fronts].filter(
    (a) => a.banner?.enemy === enemy,
  );
  const tally = (k: keyof Ceiling) => (u ? fmt(u[k]) : "0");
  const risk =
    q.grain + (u?.grain ?? 0) > d.limits.grain ||
    q.silver + (u?.silver ?? 0) > d.limits.silver ||
    q.days + (u?.days ?? 0) > d.limits.days ||
    q.high + (u?.losses ?? 0) >= d.limits.losses;
  return (
    <>
      <div ref={top} hidden />
      {b && u && (
        <section className="war-box">
          <strong>
            <Flag size={16} /> {realmName(s, enemy)}战役 ·{" "}
            {b.hold ? "暂停" : "执行中"}
          </strong>
          {b.hold && <b className="war-alert">{b.hold}。请修订授权或撤军。</b>}
          <div className="war-stats">
            {fields.map(([k, title, unit]) => (
              <div key={k}>
                <small>
                  {k === "guard" ? "京师现有 / 底线" : title + " · " + unit}
                </small>
                <b>
                  {tally(k)} / {fmt(b.limits[k])}
                </b>
                <progress
                  aria-label={title}
                  value={u[k]}
                  max={Math.max(1, b.limits[k])}
                />
              </div>
            ))}
          </div>
          <small>
            本战累计实耗 {fmt(grainUsed(s, w))}{" "}
            石（含授权前及守城）。暂停会停止新出击、调拨和自动运粮。已交战的部队会继续作战，请留意营粮，必要时撤军。
          </small>
          <div className="row">
            <button
              onClick={() => {
                if (!editing) viewForm();
                else change({ limits: { ...b.limits } });
                edit(!editing);
                ask(false);
              }}
            >
              {editing ? "收起授权" : "修订授权"}
            </button>
            {b.request && (
              <button
                className="teal"
                onClick={() => {
                  change({ limits: { ...b.request! } });
                  edit(true);
                  viewForm();
                }}
              >
                按请示填入
              </button>
            )}
            {!b.hold && (
              <button
                onClick={() => update((g) => suspend(g, enemy), "已暂停战役")}
              >
                暂停战役
              </button>
            )}
          </div>
        </section>
      )}
      {w && (
        <section className="war-box">
          <strong>参战军团 · {forces.length}</strong>
          <small>在「军务 → 军团 → 军团档案」调整编制和补员军令。</small>
          {forces.map((a) => (
            <div className="row" key={a.banner!.id}>
              <span>
                {a.banner!.name} · {s.officers[a.leader]?.name ?? "待任命"}
              </span>
              <small>
                {a.banner!.refill
                  ? "自动补员 " + a.banner!.refill.threshold + "%"
                  : "手动补员"}
              </small>
            </div>
          ))}
          {forces.some((a) => a.banner?.refill?.note.includes("兵源不足")) && (
            <button onClick={enlist}>兵源不足 · 前往募兵</button>
          )}
          <button
            onClick={() => {
              raise(!raising);
              ask(false);
            }}
          >
            {raising ? "收起增派方案" : "筹划增派军团"}
          </button>
        </section>
      )}
      <div className="high-command">
        <div>
          <strong>
            {realmName(s, enemy)} · {r.towns} 州
          </strong>
          <span>{r.intel ? "密探已核实" : "边报估算"}</span>
        </div>
        <div>
          <span>敌军合计</span>
          <b>{r.troops}</b>
        </div>
        <div>
          <span>其中野战兵力</span>
          <b>{r.field}</b>
        </div>
        <div>
          <span>建议主力 {fmt(r.advised)}</span>
          <span>
            备兵 {fmt(raising ? q.reserve : Math.ceil(r.advised / 5000) * 1000)}
          </span>
        </div>
        <div>
          他国干预风险 · {r.risk}
          {r.allies.length
            ? "　" + r.allies.map((i) => realmName(s, i)).join("、")
            : ""}
        </div>
      </div>
      {raising && (
        <>
          <button onClick={() => meet(!meeting)} className="wide">
            {meeting ? "收起廷议" : "召开战役特别会议"}
          </button>
          {meeting && (
            <section className="war-box">
              <strong>军前廷议 · 采纳后仍可修改</strong>
              {conference(s, d).map((v, i) => (
                <div className="war-opinion" key={v.title}>
                  <b>
                    {v.who} · {v.title}
                  </b>
                  <small>{v.reason}</small>
                  <button
                    onClick={() => {
                      meet(false);
                      adopt(v.title);
                      if (i === 4) {
                        raise(false);
                        ask(false);
                      } else {
                        change(v.changes);
                        edit(true);
                      }
                    }}
                  >
                    {i === 4 ? "暂缓出兵" : "采纳 · " + v.title}
                  </button>
                </div>
              ))}
              <button
                onClick={() => {
                  meet(false);
                  adopt("自定方略");
                }}
              >
                全部驳回 · 自定方略
              </button>
            </section>
          )}
          {advice && <b>当前方略 · {advice}</b>}
          <section className="war-box">
            <strong>拟定军令 · 每十日奏报</strong>
            <label className="field-action">
              目标
              <select
                value={d.goal}
                onChange={(e) =>
                  change({ goal: e.target.value as Draft["goal"] })
                }
              >
                {goals.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
            <label className="field-action">
              集结
              <select
                value={d.site}
                onChange={(e) => change({ site: +e.target.value })}
              >
                {sites.map((i) => (
                  <option key={i} value={i}>
                    {s.cities[i].name}
                  </option>
                ))}
              </select>
            </label>
            {q.border.length > 0 && (
              <small>
                毗邻{q.border.map((i) => s.cities[i].name).join("、")}
                。具体进军路线由主将选择。
              </small>
            )}
            {(["leader", "deputy"] as const).map((k) => (
              <label className="field-action" key={k}>
                {k === "leader" ? "主将" : "副将"}
                <select
                  value={d[k]}
                  onChange={(e) => change({ [k]: +e.target.value })}
                >
                  <option value={-1}>
                    {k === "leader" ? "请选择" : "不设副将"}
                  </option>
                  {officers.map((i) => (
                    <option value={i} key={i}>
                      {s.officers[i].name} · 战力 {general(s, i).attack}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label className="field-action">
              兵力
              <input
                type="number"
                min={1000}
                inputMode="numeric"
                value={d.count || ""}
                onChange={(e) => change({ count: +e.target.value })}
              />
            </label>
            <label className="field-action">
              调兵
              <select
                value={Number(d.nearby)}
                onChange={(e) => change({ nearby: !!+e.target.value })}
              >
                <option value={0}>禁军优先</option>
                <option value={1}>就近集结</option>
              </select>
            </label>
            <details>
              <summary>兵源明细 · {q.gather} 日会齐</summary>
              {q.rows.map((r, i) => (
                <div key={r.source} className="row">
                  <span>{campName(s, r.source)}</span>
                  <span>
                    {fmt(r.count)} 人 · {q.plan.routes[i]?.arrival - s.day} 日
                  </span>
                </div>
              ))}
            </details>
            <small>
              {formation(q.plan.counts)}。京师余 {fmt(q.remaining)} 人。
            </small>
            <Refill
              threshold={d.threshold}
              veterans={d.veterans}
              onChange={change}
            />
          </section>
          <section className="war-box">
            <strong>战前推演 · 达成目标约 {q.chance}%</strong>
            {q.host && <span>可能迎战{q.host}</span>}
            <small>
              {q.route
                ? "京仓至邻近敌州最快 " + q.route + " 日，已计入运粮损耗。"
                : "邻近敌州暂无畅通粮道，请先疏通。"}
            </small>
            <div className="war-stats">
              <div>
                <small>预计用时</small>
                <b>{q.days} 日</b>
              </div>
              <div>
                <small>预计伤亡</small>
                <b>
                  {fmt(q.low)}–{fmt(q.high)} 人
                </b>
              </div>
              <div>
                <small>预计用银</small>
                <b>{fmt(q.silver)} 两</b>
              </div>
              <div>
                <small>预计发粮</small>
                <b>{fmt(q.grain)} 石</b>
              </div>
            </div>
            <small>
              按敌情、将领、兵种、目标与难度估算，含攻城器械预留。实际战况会变，预备兵不提前征调。
            </small>
            {risk && (
              <b className="war-alert">按推演可能超出授权，中途需再请示。</b>
            )}
            {(s.grain < q.grain || s.money < q.silver) && (
              <b className="war-alert">
                现有库银或国粮不足全程，请预筹后续供应。
              </b>
            )}
          </section>
        </>
      )}
      {!raising && !w && (
        <button
          onClick={() => {
            raise(true);
            adopt("");
          }}
        >
          重新筹划出兵
        </button>
      )}
      {editing && (
        <section ref={form} className="war-box">
          <strong>战争预算 · {realmName(s, enemy)}全线共用</strong>
          <small>
            现银 {fmt(s.money)} 两 · 国粮 {fmt(s.grain)}{" "}
            石。授权不冻结钱粮，修订不清零。发粮按出库累计，余粮归仓不恢复额度。常饷、日粮和守城另计。
          </small>
          {fields.map(([k, title, unit]) => (
            <label key={k} className="field-action">
              {title}
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={Number.isNaN(d.limits[k]) ? "" : d.limits[k]}
                onChange={(e) =>
                  change({
                    limits: { ...d.limits, [k]: e.target.valueAsNumber },
                  })
                }
              />
              {unit}
            </label>
          ))}
          {w && (
            <>
              {review && <small className="war-alert">{review}</small>}
              <button
                disabled={!!review}
                onClick={() => {
                  update(
                    (g) => authorize(g, enemy, d.limits),
                    "战争预算已核准",
                  );
                  edit(false);
                  ask(false);
                  scrollTop();
                }}
              >
                {b?.hold ? "批准并恢复战役" : b ? "核准修订" : "仅设战争预算"}
              </button>
            </>
          )}
        </section>
      )}
      {raising &&
        (q.error ? (
          <b className="war-alert">{q.error}</b>
        ) : confirm ? (
          <section className="war-box">
            <strong>
              {w ? "增派" : "宣战 · "}
              {realmName(s, enemy)}战役
            </strong>
            <span>
              {s.officers[d.leader].name}领 {fmt(d.count)} 人赴
              {s.cities[d.site].name}，奉命{d.goal}
              。全线核准银 {fmt(d.limits.silver)} 两、粮 {fmt(d.limits.grain)}{" "}
              石，期限 {d.limits.days} 日。确认后立即调兵。
            </span>
            <button
              className="teal"
              onClick={() => {
                update((g) => launch(g, d), "军令已下，战役开始");
                ask(false);
                raise(false);
                edit(false);
                scrollTop();
              }}
            >
              {w ? "确认增派" : "确认宣战并出兵"}
            </button>
            <button onClick={() => ask(false)}>返回修改</button>
          </section>
        ) : (
          <button
            disabled={!!b?.hold}
            className="wide teal"
            onClick={() => ask(true)}
          >
            {b?.hold ? "请先恢复战役" : "复核出兵军令"}
          </button>
        ))}
    </>
  );
}
