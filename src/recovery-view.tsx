import { dual } from "./era.ts";
import { useState } from "react";
import { Sprout, BookOpen, MapPin } from "lucide-react";
import { type Game, factions, fmt } from "./game.ts";
import { district } from "./regions.ts";
import { room } from "./accounts.ts";
import {
  type Plan,
  type Town,
  conditions,
  requestOf,
  plans,
  measures,
  pendingTowns,
  byNeed,
  mandate,
  agreements,
  promises,
  agree,
  aidError,
  relief,
  indexOfTown,
  upkeep,
  restoration,
} from "./recovery.ts";

type Props = {
  s: Game;
  update: (fn: (g: Game) => string, msg: string) => void;
};
type Actions = {
  locate: (i: number) => void;
  tax: (i: number) => void;
  court: () => void;
};
const alert = (t: Town) => t.warned >= 0;
const status = (t: Town) =>
  t.settled >= 0
    ? "常治"
    : alert(t)
      ? "旧部集结"
      : t.ties >= 40 && !t.pact
        ? "可议乡约"
        : t.plan;
export function RecoveryLink({ s, open }: { s: Game; open: () => void }) {
  const waiting = pendingTowns(s),
    danger = waiting.filter(alert).length;
  return (
    <button className="wide watch-link" onClick={open}>
      <Sprout size={17} />
      <b>战后治理</b>
      <span className={danger ? "caution" : ""}>
        {danger
          ? danger + " 州告急"
          : waiting.length
            ? waiting.length + " 州待治 · 民族融合"
            : "新附州府 · 民族融合"}
      </span>
    </button>
  );
}
function Gauge({
  label,
  n,
  goal,
  danger = false,
}: {
  label: string;
  n: number;
  goal: number;
  danger?: boolean;
}) {
  return (
    <div className={"local-meter" + (danger ? " opposition" : "")}>
      <span>{label}</span>
      <div>
        <i style={{ width: n + "%" }} />
        <em style={{ left: goal + "%" }} />
      </div>
      <b>{n}</b>
    </div>
  );
}
function Policy({ s, towns, update }: { towns: Town[] } & Props) {
  const [plan, set] = useState<Plan>(towns[0].plan);
  const q = measures[plan],
    count = towns.length,
    changed = towns.filter((t) => t.plan !== plan).length;
  const cost =
    upkeep(s) + towns.reduce((n, t) => n + q.money - measures[t.plan].money, 0);
  const names = towns.map((t) => t.city);
  return (
    <section className="watch-line">
      <strong>
        {count > 1
          ? "合颁方针 · " + count + " 州"
          : "治州方针 · " + towns[0].city}
      </strong>
      <select
        aria-label="治州方针"
        value={plan}
        onChange={(e) => set(e.target.value as Plan)}
      >
        {plans.map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
      <small>{q.text}</small>
      <div className="local-cost">
        <b>每月合计</b>
        <span>
          {fmt(q.money * count)} 两 · {fmt(q.grain * count)} 石
        </span>
      </div>
      <small>
        施行后全国战后拨款每月 {fmt(cost)}{" "}
        两。先办常规州政，再按旧部声势从高到低拨款。留库银 1,000 两。
      </small>
      {cost > room(s, "州政") && (
        <small className="caution">本年州政余额不足一次全额拨付。</small>
      )}
      <button
        className="teal wide"
        disabled={!s.points || !changed}
        onClick={() => {
          if (
            count > 1 &&
            !confirm(
              "将 " +
                changed +
                " 州改为" +
                plan +
                "，所选各州每月共用 " +
                fmt(q.money * count) +
                " 两、" +
                fmt(q.grain * count) +
                " 石。确认颁令？",
            )
          )
            return;
          update((g) => mandate(g, names, plan), "方针已颁，下月初施行");
        }}
      >
        {changed ? "颁行方针 · 1 政令" : "现行方针"}
      </button>
    </section>
  );
}
function Profile({
  s,
  t,
  update,
  locate,
  tax,
  court,
}: { t: Town } & Props & Actions) {
  const i = indexOfTown(t),
    c = s.cities[i],
    local = conditions(s, t),
    done = t.settled >= 0;
  const why = aidError(s, t),
    request = requestOf(t);
  return (
    <>
      <section className={"watch-line" + (alert(t) ? " critical" : "")}>
        <div className="local-heading">
          <strong>{c.name}</strong>
          <span>
            {district(i, s).name} · {factions[t.former]}旧地
          </span>
        </div>
        <small>
          {dual(s, t.since)}
          {t.way} · {done ? dual(s, t.settled) + "转常治" : t.plan}
        </small>
        <Gauge label="安定" n={t.calm} goal={80} />
        <Gauge label="交融" n={t.ties} goal={80} />
        <Gauge label="旧部声势" n={t.risk} goal={20} danger />
        <small>
          安定、交融均达 80，旧部声势降至 20 及以下，月初转常治并停止拨款。
        </small>
        {alert(t) && (
          <p className="local-warning">
            旧部已集结。{dual(s, t.warned + 30)}起月初声势仍达 90，
            {restoration(s, t)
              ? "可能据城起兵。"
              : "当前只会扰市，损伤民心与富裕。"}
            请尽快赈济或降税。
          </p>
        )}
        <div className="local-cost">
          <span>
            民心 {c.love} · 富裕 {c.wealth}
          </span>
          <span>流民 {fmt(c.refugees)}</span>
        </div>
        <small>
          已安置 {fmt(t.returned)} 人 · 累计支用 {fmt(t.spent)} 两、
          {fmt(t.food)} 石
        </small>
        <small>{t.last}</small>
        <div className="tabs">
          <button onClick={() => locate(i)}>
            <MapPin size={14} /> 舆图
          </button>
          <button onClick={() => tax(i)}>赋税 {local.rate}%</button>
          <button onClick={court}>任知州</button>
        </div>
        {!done && (
          <small>
            知州 {local.governor ?? "空缺"}
            {local.help ? " · 安定与交融每月 +" + local.help : ""} ·{" "}
            {local.guard ? "驻防有力" : "防备薄弱"} ·{" "}
            {local.trade ? "商路通畅" : "上期无互市商税"}
          </small>
        )}
      </section>
      {!done && (alert(t) || t.calm < 50) && (
        <small>急需稳定时可在下方「紧急赈济」立即发粮。</small>
      )}
      <section className="watch-line">
        <strong>
          <BookOpen size={16} /> 民族融合 · {t.pact || "共议乡约"}
        </strong>
        <small>{request.story}</small>
        {!done && (!t.pact || t.pact === request.pact) && (
          <small className="local-request">
            {t.pact ? "已应乡请" : "乡民所请"} · {request.pact}，每月交融额外
            +2。
          </small>
        )}
        {t.pact ? (
          <small>
            {promises[t.pact]}
            {done ? "（常治后已结项）" : ""}
          </small>
        ) : done ? (
          <small>已转入常治。</small>
        ) : t.ties < 40 ? (
          <small>
            交融达 40
            后，可与各族代表共立一份乡约。互市通译、合办乡学能加快进度。
          </small>
        ) : (
          <>
            <small>
              选择一份乡约，直至转常治。立约用一道政令，不再另收银粮。
            </small>
            {agreements.map((p) => (
              <button
                key={p}
                className="choice"
                disabled={!s.points}
                onClick={() => {
                  if (
                    confirm(
                      "与" +
                        t.city +
                        "各族代表议定「" +
                        p +
                        "」？本次治理期间不可更改。",
                    )
                  )
                    update((g) => agree(g, t.city, p), "乡约已立");
                }}
              >
                {p}
                <small>{promises[p]}</small>
              </button>
            ))}
          </>
        )}
      </section>
      {!done && (
        <>
          <Policy key={t.city} s={s} towns={[t]} update={update} />
          <section className="watch-line">
            <strong>紧急赈济</strong>
            <small>
              动用州政 120 两和常用粮 600 石，安置至多 500 人。安定 +18，民心
              +12，旧部声势 −35。
            </small>
            <button
              className="wide"
              disabled={!!why}
              onClick={() => {
                if (confirm("立即拨付 120 两、600 石赈济" + c.name + "？"))
                  update((g) => relief(g, t.city), "已发放赈济");
              }}
            >
              赈济{t.city} · 1 政令
            </button>
            {why && <small>{why}</small>}
          </section>
        </>
      )}
    </>
  );
}
function Batch({
  s,
  update,
  towns,
  show,
}: { towns: Town[]; show: (t: Town) => void } & Props) {
  const [realm, filter] = useState(-1);
  const group = towns.filter((t) => realm < 0 || t.former === realm);
  return (
    <>
      <select
        aria-label="按原属势力统筹"
        value={realm}
        onChange={(e) => filter(+e.target.value)}
      >
        <option value={-1}>全部待治州府 · {towns.length}</option>
        {Array.from(new Set(towns.map((t) => t.former))).map((i) => (
          <option key={i} value={i}>
            {factions[i]}旧地
          </option>
        ))}
      </select>
      <section className="watch-line">
        <strong>施政范围 · {group.length} 州</strong>
        <small>按旧部声势排序。点州名可单独治理。</small>
        <div className="local-list">
          {group.map((t) => (
            <button key={t.city} onClick={() => show(t)}>
              <b>{t.city}</b>
              <span className={alert(t) ? "caution" : ""}>
                {status(t)} · {t.risk}
              </span>
            </button>
          ))}
        </div>
      </section>
      {group.length > 0 && (
        <Policy key={realm} s={s} update={update} towns={group} />
      )}
    </>
  );
}
export function RecoveryDesk({
  s,
  update,
  initial,
  locate,
  tax,
  court,
}: { initial: string } & Props & Actions) {
  const queue = pendingTowns(s).sort(byNeed),
    towns = [...queue, ...s.recovery.towns.filter((t) => t.settled >= 0)];
  const [tab, pick] = useState(0),
    [name, set] = useState(initial);
  const t = towns.find((t) => t.city === name) ?? towns[0];
  const left = room(s, "州政");
  return (
    <section className="watch-desk career-book recovery">
      <div className="watch-banner">
        <div>
          <b>新附州府</b>
          <span>政令 {s.points}</span>
        </div>
        <div>
          待治 {queue.length} · 预警 {queue.filter(alert).length} · 常治{" "}
          {towns.length - queue.length}
        </div>
        <div>
          州政余款 {left === Infinity ? "不限" : fmt(left) + " 两"}
          <span>月拨 {fmt(upkeep(s))} 两</span>
        </div>
      </div>
      <div className="tabs">
        {["州务", "统筹", "治报"].map((n, i) => (
          <button
            key={n}
            className={i === tab ? "teal" : ""}
            onClick={() => pick(i)}
          >
            {n}
          </button>
        ))}
      </div>
      {tab === 0 &&
        (t ? (
          <>
            <select
              aria-label="选择新附州府"
              value={t.city}
              onChange={(e) => set(e.target.value)}
            >
              {towns.map((x) => (
                <option key={x.city} value={x.city}>
                  {x.city} · {status(x)}
                </option>
              ))}
            </select>
            <Profile
              s={s}
              update={update}
              t={t}
              locate={locate}
              tax={tax}
              court={court}
            />
          </>
        ) : (
          <section className="watch-line">
            <strong>暂无新附州府</strong>
            <p>
              攻克敌城、接受割地、受降或和平纳土后，可在此安置流民、恢复市集，与各族代表共议乡约。
            </p>
            <small>
              旧存档已有的州府照常治理。只有升级后新接管的州府会列入本册。
            </small>
          </section>
        ))}
      {tab === 1 &&
        (queue.length ? (
          <Batch
            s={s}
            update={update}
            towns={queue}
            show={(x) => {
              set(x.city);
              pick(0);
            }}
          />
        ) : (
          <small>目前没有待治州府。</small>
        ))}
      {tab === 2 &&
        (s.recovery.news.length ? (
          s.recovery.news.map((e, i) => (
            <section className="watch-line" key={i}>
              <small>{dual(s, e.day)}</small>
              {e.text}
            </section>
          ))
        ) : (
          <small>还没有治报。月初结算，季报与急报另送军报。</small>
        ))}
      <details className="watch-line">
        <summary>治理要诀与起事条件</summary>
        <p>
          月初实征不超过 20% 有助安定，超过 40%
          激化矛盾。欠饷、断粮也会壮大旧部。任命知州、军区驻军达到三千或亲自坐镇有助安抚。
        </p>
        <p>
          旧部声势达 75 先预警，此后至少 30 日且声势达
          90，已灭或正交战的故国旧部可据城起事。每月最多失一州，京师、御营及受攻城池受保护。停战期或不具备起兵条件时只会扰市。
        </p>
        <small>
          乡情为本局情境设定，各族共用同一套治理规则。州政额度或钱粮不足时暂行免费方针，条件恢复后自动续办。
        </small>
      </details>
    </section>
  );
}
