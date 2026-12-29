import { dual } from "./era.ts";
import { customs } from "./economy.ts";
import { useState } from "react";
import {
  Anchor,
  Hammer,
  Store,
  Waves,
  Sailboat,
  Sprout,
  MoonStar,
  Coins,
  ScrollText,
  Check,
} from "lucide-react";
import {
  ORDERS_PER_TEN_DAYS,
  fmt,
  date,
  payroll,
  rations,
  develop,
  type Game,
} from "./game.ts";
import { ordinary, daysToTax, monthlyTax, grainPrice } from "./finance.ts";
import {
  reforms,
  projects,
  isPort,
  localBlock,
  constructionError,
  type Construction,
} from "./works.ts";

type Props = {
  trade: () => void;
  s: Game;
  local: number;
  update: (f: (g: Game) => string, msg: string) => void;
};
const icons = [Store, Hammer, Waves, Anchor];
const policies = [Sailboat, Sprout, MoonStar];
const signed = (n: number) => (n >= 0 ? "+" : "") + fmt(n);
const eta = (s: Game, n: number) =>
  n === -1 ? "已施行" : date(s.day + n).split("年")[1] + "生效";
export function Growth({ s, local, update, trade }: Props) {
  const [tab, setTab] = useState(local < 0 ? 0 : 1);
  const [project, pick] = useState(0);
  const [filter, search] = useState("");
  const [chosen, select] = useState<number[]>(() =>
    local >= 0 && !localBlock(s.cities[local], 0) ? [local] : [],
  );
  const own = s.cities.flatMap((c, i) => (c.owner === s.side ? [i] : []));
  const income = monthlyTax(s),
    pay = payroll(s),
    daily = rations(s);
  const duties = customs(s);
  const balance =
    duties + income - 30 * pay - Math.ceil((30 * daily) / grainPrice);
  const reserve =
    s.arrears +
    (daysToTax(s) - 1) * pay +
    Math.ceil(Math.max(0, daysToTax(s) * daily - s.grain) / grainPrice);
  const task = projects[project];
  const rows = own
    .map((i) => {
      const c = s.cities[i];
      const blocked = localBlock(c, project);
      return {
        c,
        i,
        blocked,
        gain: blocked
          ? 0
          : ordinary(c, s.reforms, project) - ordinary(c, s.reforms),
      };
    })
    .filter(({ c }) => project !== 3 || isPort(c))
    .sort(
      (a, b) =>
        Number(!!a.blocked) - Number(!!b.blocked) ||
        b.gain - a.gain ||
        a.i - b.i,
    );
  const shown = rows.filter(({ c }) => c.name.includes(filter.trim()));
  const selected = rows.filter((r) => chosen.includes(r.i));
  const gain = selected.reduce((v, r) => v + r.gain, 0),
    cost = selected.length * task.cost;
  const order: Construction = { kind: "local", index: project, ids: chosen };
  const error = constructionError(s, order);
  const underway = own.filter((i) => s.cities[i].works.some((n) => n > 0));
  const complete = own.filter((i) => s.cities[i].works.some((n) => n === -1));
  function issue(order: Construction, price: number, msg: string) {
    if (
      s.money - price < reserve &&
      !confirm("支出后可能不够支付下次收税前的军饷和购粮费用，仍要下令吗？")
    )
      return;
    update((g) => develop(g, order), msg);
    if (order.kind === "local") select([]);
  }
  function best(n: number) {
    select(
      shown
        .filter((r) => !r.blocked)
        .slice(0, n)
        .map((r) => r.i),
    );
  }
  return (
    <section className="treasury growth">
      <div className="fiscal-head">
        <div>
          <span>
            <Coins size={15} />
            库钱
          </span>
          <b>{fmt(s.money)} 贯</b>
        </div>
        <div>
          <span>
            <ScrollText size={15} />
            政令
          </span>
          <b>
            {s.points} / {ORDERS_PER_TEN_DAYS}
          </b>
        </div>
        <div>
          <span>预计月税 {fmt(income)} 贯</span>
          <strong>结余 {signed(balance)} 贯</strong>
        </div>
      </div>
      <button className="choice court-link" onClick={trade}>
        <Sailboat />
        商贸与民生
        <small>州府百业 · 人口迁徙 · 预计商税 +{fmt(duties)} 贯/月</small>
      </button>
      <div className="tabs">
        {["全国新政", "州城建设", "建设进度"].map((x, i) => (
          <button
            key={x}
            aria-pressed={tab === i}
            className={tab === i ? "teal" : ""}
            onClick={() => setTab(i)}
          >
            {x}
          </button>
        ))}
      </div>
      {tab === 0 && (
        <>
          {reforms.map((p, index) => {
            const Icon = policies[index],
              state = s.reforms[index],
              o: Construction = { kind: "reform", index };
            const after = s.reforms.map((v, i) => (i === index ? -1 : v));
            const increase = own.reduce(
              (n, i) =>
                n +
                ordinary(s.cities[i], after) -
                ordinary(s.cities[i], s.reforms),
              0,
            );
            const why = constructionError(s, o);
            return (
              <section key={p.name} className="ledger reform">
                <div>
                  <h3>
                    <Icon size={18} />
                    {p.name}
                  </h3>
                  {state !== 0 ? (
                    <b>{eta(s, state)}</b>
                  ) : (
                    <b>月增 {fmt(increase)} 贯</b>
                  )}
                </div>
                <small>{p.detail}</small>
                {!state ? (
                  <div>
                    <span>
                      {fmt(p.cost)} 贯 · {p.days} 日
                    </span>
                    <button
                      disabled={!!why}
                      aria-label={"推行" + p.name}
                      className={!why ? "teal" : ""}
                      onClick={() => issue(o, p.cost, p.name + " · 已颁令")}
                    >
                      {why || "推行 · 1 政令"}
                    </button>
                  </div>
                ) : (
                  state > 0 && <progress value={p.days - state} max={p.days} />
                )}
              </section>
            );
          })}
        </>
      )}
      {tab === 1 && (
        <>
          <div className="works-picker">
            {projects.map((p, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={i}
                  aria-pressed={i === project}
                  className={i === project ? "teal" : ""}
                  onClick={() => {
                    pick(i);
                    search("");
                    select(
                      local >= 0 && !localBlock(s.cities[local], i)
                        ? [local]
                        : [],
                    );
                  }}
                >
                  <Icon size={19} />
                  {p.name}
                </button>
              );
            })}
          </div>
          <small>
            {task.detail}每州 {fmt(task.cost)} 贯，工期 {task.days} 日。
          </small>
          <div className="field-action">
            <input
              aria-label="搜索建设州城"
              type="search"
              placeholder={project === 3 ? "搜索港口" : "搜索州名"}
              value={filter}
              onChange={(e) => search(e.target.value)}
            />
            <button onClick={() => best(5)}>增收前五</button>
            <button onClick={() => select([])}>清空</button>
          </div>
          <div className="works-list" key={project + filter}>
            {shown.map(({ c, i, gain, blocked }) => {
              const yes = chosen.includes(i);
              return (
                <button
                  key={c.id}
                  aria-pressed={yes}
                  aria-label={"选取" + c.name}
                  disabled={!!blocked}
                  onClick={() =>
                    select(yes ? chosen.filter((x) => x !== i) : [...chosen, i])
                  }
                >
                  <span>{yes && <Check size={14} />}</span>
                  <b>{c.name}</b>
                  <small>富裕 {c.wealth}</small>
                  <strong>{blocked || "月增 " + fmt(gain) + " 贯"}</strong>
                </button>
              );
            })}
            {!shown.length && (
              <small>暂无符合条件的{project === 3 ? "港口" : "州城"}</small>
            )}
          </div>
          <div className="ledger">
            <div>
              {chosen.length} 州 · 共 {fmt(cost)} 贯<b>月增 {fmt(gain)} 贯</b>
            </div>
            {!!chosen.length && (
              <small>
                {selected
                  .slice(0, 5)
                  .map((r) => r.c.name)
                  .join("、")}
                {selected.length > 5 ? "等" : ""} · {dual(s, s.day + task.days)}
                竣工
              </small>
            )}
            <button
              className="wide red"
              disabled={!!error}
              onClick={() =>
                issue(
                  order,
                  cost,
                  task.name + " · " + chosen.length + " 州开工",
                )
              }
            >
              {error || "开工 · 1 政令"}
            </button>
          </div>
        </>
      )}
      {tab === 2 && (
        <>
          <section className="ledger">
            <h3>
              上期兴业增收 ·{" "}
              {s.taxDay < 0 ? "尚未结算" : fmt(s.taxGain) + " 贯"}
            </h3>
            {reforms.map((r, i) => (
              <div key={i}>
                {r.name}
                <b>{!s.reforms[i] ? "未推行" : eta(s, s.reforms[i])}</b>
              </div>
            ))}
          </section>
          <section className="ledger">
            <h3>在建 · {underway.length} 州</h3>
            {underway.map((i) => {
              const c = s.cities[i],
                n = c.works.findIndex((v) => v > 0);
              return (
                <div key={i}>
                  {c.name} · {projects[n].name}
                  <b>余 {c.works[n]} 日</b>
                </div>
              );
            })}
            {!underway.length && (
              <small>在「州城建设」中选择工程和州城即可开工。</small>
            )}
          </section>
          <section className="ledger">
            <h3>已建成 · {complete.length} 州</h3>
            {complete.map((i) => {
              const c = s.cities[i];
              return (
                <div key={i}>
                  {c.name}
                  <b>
                    {c.works
                      .flatMap((v, j) => (v === -1 ? [projects[j].name] : []))
                      .join("、")}
                  </b>
                </div>
              );
            })}
          </section>
        </>
      )}
      {tab === 0 && !s.reforms[0] && !s.reforms[1] && (
        <small>
          开局可先推行漕运和农桑，再到「州城建设」选增收前五的州开设市集，竣工后兴办工坊。
        </small>
      )}
      <details>
        <summary>查看收支估算方法</summary>
        <small>
          月增按当前人口、富裕度和常规上缴比例估算，假定已下令的项目全部完成。各项增幅按基础税额相加。预计月税仅计入下次征收当日或之前竣工的项目。结余扣除
          30 日军饷与购粮预算。工程费只在开工时扣除。
        </small>
      </details>
    </section>
  );
}
