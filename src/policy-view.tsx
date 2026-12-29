import { useState } from "react";
import {
  type Game,
  fmt,
  capital,
  travel,
  imperialCommand,
  roads,
  objectives,
  fieldCounts,
  sum,
} from "./game.ts";
import { terrain, landNames } from "./arms.ts";
import { designs } from "./arsenal.ts";
import { dual } from "./era.ts";
import { bond, courts } from "./embassy.ts";
import { court } from "./foreign-state.ts";
import { realmName, monarch } from "./foreign.ts";
import { parties } from "./politics.ts";
import { age, completed } from "./dynasty.ts";
import { profile, ministries } from "./civil.ts";
import {
  credit,
  envoyBonus,
  availableCorps,
  cancelOrder,
  weights,
  categories,
  tasks,
  terms,
  targets,
  contenders,
  agree,
  distribution,
  divide,
  abandon,
  goodwill,
  alliedStrength,
  type Joint,
} from "./coalition.ts";
import {
  projects,
  site,
  buildSite,
  relocate,
  advances,
  studyAdvance,
  routines,
  courtLife,
  palace,
  inspectProvinces,
  officials,
  tryCase,
  emergencies,
  reliefCost,
  respond,
  orderScore,
} from "./statecraft.ts";
type Props = {
  s: Game;
  update: (fn: (g: Game) => string, msg: string) => void;
};
type Region = Props & { city: number };
const pages = ["联军", "州建", "起居", "巡按", "军改", "盛世", "纪要"];
function Town({
  s,
  id,
  set,
  label,
  ids,
}: {
  s: Game;
  id: number;
  set: (i: number) => void;
  label: string;
  ids: number[];
}) {
  return (
    <label>
      {label}
      <select
        aria-label={label}
        value={id}
        onChange={(e) => set(+e.target.value)}
      >
        {ids.map((i) => (
          <option key={i} value={i}>
            {s.cities[i].name} · {landNames[terrain(i)]} ·{" "}
            {fmt(s.cities[i].pop)}人
          </option>
        ))}
      </select>
    </label>
  );
}
function Partition({ s, update, j }: Props & { j: Joint }) {
  const q = distribution(s, j),
    live =
      s.cities.some((c) => c.owner === j.ally) &&
      !s.wars[j.ally] &&
      !j.outcome.includes("倒戈");
  const [portion, set] = useState(live ? q.share : 0),
    [town, give] = useState(-1);
  const money = Math.floor((q.money * portion) / 100),
    captives = Math.floor((q.prisoners * portion) / 100);
  return (
    <section>
      <h3>和谈 · 与{realmName(s, j.ally)}分配战果</h3>
      <div className="policy-ledger">
        <b>贡献</b>
        <b>我朝</b>
        <b>盟国</b>
        {categories.map((c, i) => (
          <div key={i}>
            <span>
              {c} {weights[i]}%
            </span>
            <span>{fmt(q.a[i])}</span>
            <span>{fmt(q.b[i])}</span>
          </div>
        ))}
      </div>
      <p>
        盟国贡献 {q.score}% · 原约 {j.share}% · 建议分 {q.share}%
      </p>
      <small>
        各项按双方占比分计，无记录项不计。分配基数为获赔与缴银 {fmt(q.money)}{" "}
        两、未处置俘兵 {fmt(q.prisoners)} 人。割地折抵 25 个百分点。
      </small>
      {live && (
        <>
          <label>
            给盟国 {portion}%
            <input
              aria-label="盟国分配比例"
              type="range"
              value={portion}
              min={0}
              max={100}
              onChange={(e) => set(+e.target.value)}
            />
          </label>
          <label>
            割地
            <select value={town} onChange={(e) => give(+e.target.value)}>
              <option value={-1}>不割地</option>
              {q.towns.map((i) => (
                <option value={i} key={i}>
                  {s.cities[i].name}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <p>
        拨银 {fmt(money)} 两 · 交俘 {fmt(captives)} 人 ·{" "}
        {!live
          ? "旧盟失效"
          : portion + (town < 0 ? 0 : 25) >= q.share
            ? "守约，信誉 +5"
            : "强取，信誉 −15"}
      </p>
      <button
        className="wide teal"
        onClick={() => {
          if (
            confirm(
              "确认分给" +
                realmName(s, j.ally) +
                money +
                " 两、俘兵 " +
                captives +
                " 人" +
                (town < 0 ? "" : "及" + s.cities[town].name) +
                "？",
            )
          )
            update((g) => divide(g, j.idx, portion, town), "和谈已结");
        }}
      >
        签署分配条约
      </button>
    </section>
  );
}
function PlanForm({ s, update, ally }: Props & { ally: number }) {
  const list = contenders(s, ally);
  const [unit, selectUnit] = useState(-1);
  const [war, choose] = useState(-1),
    [task, order] = useState(0),
    [goal, focus] = useState(-1),
    [men, muster] = useState(3000),
    [delay, setDay] = useState(20),
    [share, offer] = useState(40),
    [us, lead] = useState(true);
  const enemy = list.includes(war) ? war : list[0],
    available = targets(s, enemy, task, ally),
    target = available.includes(goal) ? goal : available[0];
  if (enemy === undefined)
    return (
      <p>
        尚无可协同的战场。我朝须已宣战，盟国与目标间无和约、同盟或宗藩关系。
      </p>
    );
  const availableUnits = availableCorps(s);
  const dispatchable = task < 2 && objectives(s, enemy).includes(target);
  const p = {
    ally,
    enemy,
    task,
    target,
    men,
    day: s.day + delay,
    us,
    share,
    ...(dispatchable && unit >= 0 ? { corps: unit } : {}),
  };
  const q = target === undefined ? null : terms(s, p);
  return (
    <>
      <label>
        共同敌国
        <select value={enemy} onChange={(e) => choose(+e.target.value)}>
          {list.map((i) => (
            <option key={i} value={i}>
              {realmName(s, i)}
            </option>
          ))}
        </select>
      </label>
      <div className="policy-grid">
        {tasks.map((t, i) => (
          <button
            key={t}
            aria-pressed={i === task}
            onClick={() => {
              order(i);
              focus(-1);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <small>
        {
          [
            "援军先破城防，在目标协同我军攻城。",
            "袭扰守军，伤亡较低，协助我军主攻。",
            "驰援己州，加固城防并协助迎敌。",
            "借道入境驻防，为我军开放途经盟国的粮道。",
          ][task]
        }
      </small>
      {!q ? (
        <p className="policy-warn">此方向没有连通的州府。请改选任务或敌国。</p>
      ) : (
        <>
          <Town s={s} label="目标州" ids={available} id={target} set={focus} />
          {dispatchable && (
            <label>
              我军
              <select
                aria-label="我军预令"
                value={unit}
                onChange={(e) => selectUnit(+e.target.value)}
              >
                <option value={-1}>自行调兵</option>
                {availableUnits.map((a) => (
                  <option value={a.banner.id} key={a.banner.id}>
                    {a.banner.name} · {fmt(sum(fieldCounts(a)))} 人
                  </option>
                ))}
              </select>
            </label>
          )}
          {task < 2 && (
            <small>
              {!dispatchable
                ? "该州未与我方接壤，盟军先行，我方可另攻敌境。"
                : p.corps !== undefined
                  ? "按行程倒推启程日，届时复核军令、粮草和战役预算。"
                  : "可选闲置常备军团预约出击，或自行调兵。"}
            </small>
          )}
          <label>
            主帅
            <select
              value={Number(us)}
              onChange={(e) => lead(!!+e.target.value)}
            >
              <option value={1}>我朝 · {s.officers[0].name}（协同强）</option>
              <option value={0}>
                {realmName(s, ally)} · {monarch(s, ally)}（先攻强）
              </option>
            </select>
          </label>
          <label>
            盟军人数
            <select value={men} onChange={(e) => muster(+e.target.value)}>
              {[1000, 3000, 6000, 10000].map((i) => (
                <option key={i} value={i}>
                  {fmt(i)} 人
                </option>
              ))}
            </select>
          </label>
          <label>
            会师
            <select value={delay} onChange={(e) => setDay(+e.target.value)}>
              {[5, 10, 20, 30].map((n) => (
                <option key={n} value={n}>
                  {n} 日后 · {dual(s, s.day + n)}
                </option>
              ))}
            </select>
          </label>
          <label>
            许盟国 {share}%
            <input
              aria-label="许诺分成"
              type="range"
              min="10"
              max="80"
              step="5"
              value={share}
              onChange={(e) => offer(+e.target.value)}
            />
          </label>
          <div className="policy-seal">
            <b>
              可调 {fmt(q.total)} 人 · 至少 {q.days} 日
            </b>
            {q.units.length ? (
              q.units.map((u) => (
                <small key={u.source}>
                  {fmt(u.n)} 人 ·{" "}
                  {u.path?.map((i) => s.cities[i].name).join(" → ")}
                </small>
              ))
            ) : (
              <small>无可用通路</small>
            )}
            <small>
              我朝出银 {fmt(q.fee)} 两 · 供粮 {fmt(men)} 石
            </small>
          </div>
          {q.error ? (
            <p className="policy-warn">{q.error}</p>
          ) : (
            <p>
              盟方同意。驻营三十日。
              {!s.world.relations.some(
                (w) =>
                  w.kind === "交战" &&
                  [w.a, w.b].includes(enemy) &&
                  [w.a, w.b].includes(ally),
              )
                ? "签署后盟友将向目标宣战。"
                : ""}
            </p>
          )}
          {q.minimum > share && q.error.startsWith("对方还价") && (
            <button
              className="wide"
              onClick={() => offer(Math.ceil(q.minimum / 5) * 5)}
            >
              按还价修改
            </button>
          )}
          <button
            className="wide teal"
            disabled={!!q.error}
            onClick={() =>
              update(
                (g) => agree(g, p),
                p.corps === undefined
                  ? "联军已出发，请自行调度我军"
                  : "联军已出发，我军预令已下",
              )
            }
          >
            签署军约 · 1 政令
          </button>
          <small>
            战后按原约与实际贡献均值议分。每场战争限约一国一次，盟军可能保存实力、单独议和或倒戈。
          </small>
        </>
      )}
    </>
  );
}
function Coalition({ s, update }: Props) {
  const ids = courts(s)
    .filter((i) => !!court(s, i))
    .sort((a, b) => Number(!!bond(s, b)) - Number(!!bond(s, a)));
  const [choice, set] = useState(-1);
  const id = ids.includes(choice) ? choice : ids[0],
    p = bond(s, id);
  const meetings = s.congress?.meetings ?? [];
  const last = s.congress?.gifts.find((g) => g.id === id);
  const j = meetings.find((j) => j.ally === id && j.status !== "已结");
  return (
    <>
      {meetings
        .filter((j) => j.status === "待分配")
        .map((j) => (
          <Partition key={j.idx} {...{ s, update, j }} />
        ))}
      {meetings
        .filter((j) => !["已结", "待分配"].includes(j.status))
        .map((j) => (
          <section key={j.idx}>
            <h3>
              {realmName(s, j.ally)} · {tasks[j.task]}
            </h3>
            <b>
              {j.status} · {s.cities[j.target].name} · {fmt(alliedStrength(j))}{" "}
              人
            </b>
            <small>
              {j.outcome ||
                "主帅 " +
                  (j.us ? s.officers[0].name : monarch(s, j.ally)) +
                  " · " +
                  (s.day < j.arrive
                    ? "余 " + (j.arrive - s.day) + " 日会师"
                    : "驻营余 " + (j.until - s.day) + " 日")}
            </small>
            {j.order ? (
              <small>{j.order}</small>
            ) : (
              j.corps !== undefined &&
              j.status === "行军" && (
                <button
                  onClick={() =>
                    update((g) => cancelOrder(g, j.idx), "已取消我军预令")
                  }
                >
                  取消我军预令
                </button>
              )
            )}
            <small>
              对{realmName(s, j.enemy)} · 盟军杀敌 {fmt(j.theirs[0])} · 折损{" "}
              {fmt(j.theirs[2])} · 许诺 {j.share}%
            </small>
          </section>
        ))}
      <section>
        <h3>鸿胪寺 · 信誉 {credit(s)}</h3>
        <small>
          使节成功率修正 {envoyBonus(s) >= 0 ? "+" : ""}
          {envoyBonus(s)} 个百分点。背盟损信誉，履约分利可恢复。
        </small>
        {id === undefined ? (
          <p>当前没有可往来的外国朝廷。</p>
        ) : (
          <>
            <label>
              往来国
              <select value={id} onChange={(e) => set(+e.target.value)}>
                {ids.map((i) => (
                  <option key={i} value={i}>
                    {realmName(s, i)} ·{" "}
                    {s.wars[i] ? "交战" : (bond(s, i)?.kind ?? "邦交")} · 好感{" "}
                    {court(s, i)?.favor}
                  </option>
                ))}
              </select>
            </label>
            <div className="policy-grid">
              <button
                disabled={s.wars[id] || (!!last && s.day - last.day < 90)}
                onClick={() => update((g) => goodwill(g, id), "修好使节已返")}
              >
                {last && s.day - last.day < 90
                  ? "修好余 " + (90 + last.day - s.day) + " 日"
                  : "修好 · 600 两"}
              </button>
              {p?.kind === "盟友" && (
                <button
                  onClick={() => {
                    if (
                      confirm(
                        "单方毁约将使信誉下降20、好感下降15、威胁上升10。十日内仍互不侵犯，确定吗？",
                      )
                    )
                      update((g) => abandon(g, id), "已解盟");
                  }}
                >
                  解除同盟
                </button>
              )}
            </div>
            {p?.kind === "盟友" ? (
              !j && (
                <>
                  <h3>联军会议 · 盟期余 {p.until - s.day} 日</h3>
                  <PlanForm key={id} {...{ s, update, ally: id }} />
                </>
              )
            ) : (
              <p>
                先在「外交」接受邀盟，或派使节缔盟。与盟国有共同作战目标后，在此协商出兵。
              </p>
            )}
          </>
        )}
      </section>
      {s.congress?.news.slice(0, 5).map((x, i) => (
        <small key={i}>
          {dual(s, x.day)} · {x.text}
        </small>
      ))}
    </>
  );
}
function Towns({ s, city, update }: Region) {
  const ids = s.cities.flatMap((c, i) => (c.owner === s.side ? [i] : []));
  const [target, choose] = useState(city),
    [from, setFrom] = useState(-1),
    [n, size] = useState(1000);
  const id = ids.includes(target) ? target : capital(s),
    c = s.cities[id];
  const sources = ids
    .filter((i) => i !== id)
    .sort((i, j) => s.cities[j].pop - s.cities[i].pop);
  const origin = sources.includes(from) ? from : sources[0];
  const edges = roads.flatMap(([a, b]) =>
    a === id ? [b] : b === id ? [a] : [],
  );
  return (
    <>
      <section>
        <Town s={s} label="治所" id={id} set={choose} ids={ids} />
        <div className="policy-seal">
          <b>
            {c.name} · {landNames[terrain(id)]}
          </b>
          <small>
            城防 {c.wall}　民心 {c.love}　富裕 {c.wealth}
          </small>
          <small>
            相邻 ·{" "}
            {edges
              .map((i) => s.cities[i].name + "(" + landNames[terrain(i)] + ")")
              .join("、")}
          </small>
        </div>
        <small>
          每州可同时营建一项新工程，计入兴业预算。地图选中己州后进入此页可直接治理。
        </small>
        {projects.map((p, k) => {
          const x = site(s, id, k);
          return (
            <div className="policy-line" key={k}>
              <div>
                <b>{p.name}</b>
                <small>{p.desc}</small>
              </div>
              <button
                disabled={!!x || (k === 2 && terrain(id) !== 2)}
                onClick={() =>
                  update((g) => buildSite(g, id, k), p.name + "已开工")
                }
              >
                {x
                  ? x.due
                    ? "余 " + (x.due - s.day) + " 日"
                    : "已建"
                  : k === 2 && terrain(id) !== 2
                    ? "非江河"
                    : p.silver + " 两 · " + p.days + "日"}
              </button>
            </div>
          );
        })}
      </section>
      {origin !== undefined && (
        <section>
          <h3>移民至{c.name}</h3>
          <Town s={s} label="迁出" id={origin} set={setFrom} ids={sources} />
          <label>
            户口
            <select value={n} onChange={(e) => size(+e.target.value)}>
              {[1000, 3000, 5000].map((i) => (
                <option key={i} value={i}>
                  {fmt(i)} 人
                </option>
              ))}
            </select>
          </label>
          <small>
            原州至少留五千人。有市坊民居则民心 +3，否则 −2。途中失地优先返乡。
          </small>
          <button
            className="wide teal"
            onClick={() =>
              update((g) => relocate(g, origin, id, n), "迁民队已启程")
            }
          >
            迁入 · {n / 5} 两 · {n / 2} 石 · {travel(origin, id) + 3} 日
          </button>
          {s.policies?.moves.map((m, i) => (
            <small key={i}>
              {s.cities[m.from].name} → {s.cities[m.to].name} · {m.n} 人 · 余{" "}
              {m.due - s.day} 日
            </small>
          ))}
        </section>
      )}
    </>
  );
}

function Palace({ s, update }: Props) {
  const r = courtLife(s),
    h = s.house;
  const [kid, pick] = useState(h.children[0]?.name ?? "");
  const until = r.last + 30 - s.day;
  return (
    <section>
      <h3>
        {s.officers[0].name} · {age(s)} 岁
      </h3>
      <div className="policy-seal">
        <b>
          体力 {h.health} · 亲情 {r.bond}
        </b>
        <small>
          听政税基 +{r.admin}% · 亲征伤害 +{r.martial}%
        </small>
      </div>
      <small>
        {imperialCommand(s)
          ? "御驾在外，暂不能安排起居。"
          : until > 0
            ? "下次安排尚余 " + until + " 日"
            : "每三十日可选一事，能力随新君即位重置。"}
      </small>
      {routines.map((v, k) => (
        <div key={v}>
          {k === 3 && (
            <label>
              皇子
              <select value={kid} onChange={(e) => pick(e.target.value)}>
                {h.children.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name} · {age(s, c.birth)} 岁 · 已修 {completed(c)} 课
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="policy-line">
            <div>
              <b>{v}</b>
              <small>
                {
                  [
                    "体力 −2，州税税基 +2%，上限 10%。",
                    "体力 −3，训练 +2，亲征伤害 +3%，上限 15%。",
                    "恢复体力 5 点。",
                    "亲授一课治政，体力 +1，亲情 +10，宗亲影响 +2。每 20 点亲情使继位支持 +1。",
                  ][k]
                }
              </small>
            </div>
            <button
              disabled={until > 0 || !!imperialCommand(s)}
              onClick={() => update((g) => palace(g, k, kid), v + "已毕")}
            >
              {[200, 500, 600, 400][k]} 两
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}
function Inspect({ s, update }: Props) {
  const list = officials(s),
    on = s.policies?.inspections;
  return (
    <>
      <section>
        <h3>御史台 · 地方巡按</h3>
        <p>
          按清廉、派系势力与听政能力评估风险。每月最多抽查一州，未巡按的账款流失计入杂支。巡按可将高风险州的账款流失降至三分之一，并追查责任。
        </p>
        <button
          className="wide teal"
          onClick={() => update(inspectProvinces, on ? "巡按已停" : "已开巡按")}
        >
          {on ? "停止巡按" : "开启巡按"} · 1 政令
        </button>
      </section>
      {s.policies?.cases.map((c) => (
        <section key={c.name}>
          <h3>
            {c.seat} · {c.name}亏空案
          </h3>
          <p>
            {parties[c.side]} · 亏空 {c.loss} 两
          </p>
          <small>
            严办免去原职，追缴全款，所属派系影响 −4。宽免追缴三分之一，派系影响
            +2。
          </small>
          <div className="policy-grid">
            {[true, false].map((v) => (
              <button
                key={String(v)}
                onClick={() => {
                  if (!v || confirm("确定严办" + c.name + "并免去原职？"))
                    update((g) => tryCase(g, c.name, c.day, v), "已裁定");
                }}
              >
                {v ? "严办" : "从宽"}
              </button>
            ))}
          </div>
        </section>
      ))}
      <section>
        <h3>知州考核 · {list.length} 州</h3>
        {!list.length && (
          <p>
            请先在朝堂任命地方知州。当前中枢任职{" "}
            {s.civil.posts.filter((c) => ministries.includes(c.seat)).length}{" "}
            人。
          </p>
        )}
        {list.map((p) => (
          <div className="policy-line" key={p.seat}>
            <div>
              <b>
                {p.seat} · {p.name}
              </b>
              <small>
                {parties[p.side]} · 清廉 {profile(s, p.name).honest}
              </small>
            </div>
            <span>风险 {p.risk}</span>
          </div>
        ))}
      </section>
    </>
  );
}
function Reform({ s, update }: Props) {
  const b = s.policies;
  return (
    <section>
      <h3>枢密院 · 军制革新</h3>
      <p>
        先在军器监研制至少一级，准备库存。每次消耗白银 2,000 两，试制 45
        日后全军生效。
      </p>
      {advances.map((a, i) => (
        <div key={a.name} className="policy-line">
          <div>
            <b>{a.name}</b>
            <small>{a.desc}</small>
            <small>
              {designs[a.i].study} {s.arsenal.tech[a.i]} 级 ·{" "}
              {designs[a.i].name} {s.arsenal.stock[a.i]}/{a.n}
            </small>
          </div>
          <button
            disabled={!!b?.lab || b?.tech.includes(i)}
            onClick={() => update((g) => studyAdvance(g, i), "已下令试制")}
          >
            {b?.lab?.k === i
              ? "余 " + (b.lab.due - s.day) + " 日"
              : b?.tech.includes(i)
                ? "已推广"
                : "试制"}
          </button>
        </div>
      ))}
    </section>
  );
}
function Peace({ s, update }: Props) {
  const e = s.policies?.empire,
    score = orderScore(s),
    cost = e && e.event >= 0 ? reliefCost(s, e) : null;
  return (
    <section>
      <h3>{e?.record === 8 ? "太平盛世" : "盛世考课"}</h3>
      <div className="policy-seal">
        <b>
          辖州 {s.cities.filter((c) => c.owner === s.side).length}/
          {s.cities.length} · 平均民心 {score.love}
        </b>
        <small>
          {score.ok
            ? "当前达标"
            : "目标 · 一统、民心 65、白银 5,000 两、粮 10,000 石"}
        </small>
      </div>
      <p>
        {s.century && (
          <>
            新政考核还要求土地兼并、冗官与民力损耗都低于 70。当前依次为{" "}
            {s.century.land}、{s.century.palace}、{s.century.fatigue}
            ，可在「经略天下」变法治理。
            <br />
          </>
        )}
        统一并完成新州治理后，在终章选择继续治国。每九十日一考，连续八季达标并及时平事，成就太平盛世。
      </p>
      {e && (
        <>
          <b>
            连续达标 {e.record}/8 · 已平 {e.resolved} · 失期 {e.failed}
          </b>
          {e.event < 0 ? (
            <small>下次考课还有 {e.next - s.day} 日</small>
          ) : (
            <>
              <h3>
                {s.cities[e.city].name} · {emergencies[e.event]}
              </h3>
              <small>
                余 {e.due - s.day} 日。失期将导致{cost?.risk}
                ，未达成的连续考绩归零。
              </small>
              <button
                className="teal wide"
                onClick={() => update((g) => respond(g, false), "中央已拨款")}
              >
                {cost?.act} · {cost?.silver} 两 · {cost?.grain} 石
              </button>
              <button
                className="wide"
                onClick={() => update((g) => respond(g, true), "地方筹办")}
              >
                {cost?.local} · 300 两 · 民心 −6
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}
export function PolicyDesk({
  s,
  city,
  update,
  initial,
}: Region & { initial: number }) {
  const [page, show] = useState(initial);
  const p = { s, update };
  const notes = s.policies?.notes ?? [];
  return (
    <div className="policy-desk">
      <div className="policy-title">
        <span>
          {dual(s)} · 政令 {s.points}
        </span>
        <span>银 {fmt(s.money)} 两</span>
        <span>粮 {fmt(s.grain)} 石</span>
      </div>
      <div className="policy-tabs">
        {pages.map((n, i) => (
          <button key={i} aria-pressed={page === i} onClick={() => show(i)}>
            {n}
          </button>
        ))}
      </div>
      {page === 0 ? (
        <Coalition {...p} />
      ) : page === 1 ? (
        <Towns city={city} {...p} />
      ) : page === 2 ? (
        <Palace {...p} />
      ) : page === 3 ? (
        <Inspect {...p} />
      ) : page === 4 ? (
        <Reform {...p} />
      ) : page === 5 ? (
        <Peace {...p} />
      ) : (
        <section>
          <h3>国策纪要</h3>
          {!notes.length && !s.congress?.news.length && (
            <p>尚无记录。此处保留最近四十条国策、三十六条联军记录。</p>
          )}
          {[...notes, ...(s.congress?.news ?? [])]
            .sort((a, b) => b.day - a.day)
            .map((x, i) => (
              <div key={i}>
                <small>{dual(s, x.day)}</small>
                {x.text}
              </div>
            ))}
        </section>
      )}
    </div>
  );
}
