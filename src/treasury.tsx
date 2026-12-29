import { useSubpage } from "./navigation.tsx";
import { dual } from "./era.ts";
import { marchFor, remitRate } from "./authority.ts";
import { RevenueLink } from "./revenue-view.tsx";
import { yieldOf } from "./revenue.ts";
import { FiscalLink } from "./fiscal-view.tsx";
import { dueBy } from "./accounts.ts";
import { stipend } from "./patents.ts";
import { expectedTribute } from "./embassy.ts";
import { Retirement } from "./retirement-view.tsx";
import { customs } from "./economy.ts";
import { bonus } from "./works.ts";
import { useState } from "react";
import { ChevronRight, Coins, Wheat } from "lucide-react";
import {
  ORDERS_PER_TEN_DAYS,
  army,
  postedRoyal,
  posted,
  localArmy,
  fieldArmy,
  fmt,
  payroll,
  rations,
  buyGrain,
  setTax,
  type Game,
} from "./game.ts";
import {
  forecast,
  daysToTax,
  monthlyTax,
  taxBase,
  taxOrders,
  defaultRate,
  taxError,
  grainError,
  grainPrice,
} from "./finance.ts";
import { MusterRoll } from "./administration.tsx";

const tabs = ["府库收支", "各州赋税", "市集购粮"] as const;
type Props = { s: Game; update: (f: (g: Game) => string, msg: string) => void };
const duration = (amount: number, daily: number) =>
  daily ? Math.floor(amount / daily) + " 日" : "暂无消耗";
const signed = (n: number) => (n > 0 ? "+" : "") + fmt(n);

export function Treasury({
  s,
  update,
  initial,
  local,
  growth,
  budget,
  revenue,
}: {
  revenue: () => void;
  budget: () => void;
  initial: number;
  local: number;
  growth: () => void;
} & Props) {
  const [tab, pick] = useState(initial);
  const [city, select] = useState(local);
  useSubpage(tab === 1 && city >= 0 && local !== city ? "州府赋税" : "", () =>
    select(-1),
  );
  const [search, find] = useState("");
  const [sort, sortBy] = useState("预计上缴");
  const own = s.cities.flatMap((c, i) => (c.owner === s.side ? [i] : []));
  const gifts = expectedTribute(s),
    duties = customs(s),
    tax = monthlyTax(s),
    daily = rations(s),
    days = daysToTax(s),
    pay = payroll(s);
  const bill = stipend(s);
  const added = yieldOf(s),
    debt = dueBy(s, s.day + 30),
    food = Math.ceil(Math.max(0, daily * 30 - added.grain) / grainPrice);
  const cost = bill.total + pay * 30 + food + debt + s.arrears;
  const ids = own.filter((i) => {
    const c = s.cities[i];
    return (
      c.name.includes(search.trim()) &&
      (sort !== "临时征令" || c.taxOrder !== "照常") &&
      (sort !== "已调整" || c.rate !== defaultRate || c.taxOrder !== "照常")
    );
  });
  function by(i: number) {
    const c = s.cities[i];
    if (sort === "人口") return c.pop;
    if (sort === "富裕度") return c.wealth;
    if (sort === "上期实缴") return c.lastTax;
    return forecast(s, c).due;
  }
  ids.sort((a, b) => by(b) - by(a));
  return (
    <section className="treasury">
      <div className="tabs">
        {tabs.map((name, i) => (
          <button
            key={name}
            aria-pressed={tab === i}
            className={tab === i ? "teal" : ""}
            onClick={() => {
              select(-1);
              pick(i);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="fiscal-head">
        <div>
          <span>
            <Coins size={16} /> 白银
          </span>
          <b>{fmt(s.money)} 两</b>
        </div>
        <div>
          <span>
            <Wheat size={16} /> 库粮
          </span>
          <b>{fmt(s.grain)} 石</b>
        </div>
        <div>
          <span>{dual(s, s.day + days)} · 预计上缴</span>
          <strong>{fmt(tax)} 两</strong>
        </div>
      </div>
      <RevenueLink s={s} open={revenue} />
      <FiscalLink s={s} open={budget} />
      {s.side === 7 && tab === 0 && (
        <small>
          大宋财赋 ·
          州税税基为原来的三倍，商路计税货值、盐茶与边市收入提高五成。默认上缴仍为
          20%。
        </small>
      )}
      {tab !== 1 && <Retirement s={s} update={update} />}
      {tab === 0 && (
        <>
          <section className="ledger">
            <h3>月度收支 · {own.length} 州</h3>
            <div>
              {s.taxDay < 0 ? "上期实缴" : dual(s, s.taxDay) + " 实缴"}
              <b>{s.taxDay < 0 ? "尚未结算" : fmt(s.taxTotal) + " 两"}</b>
            </div>
            {s.taxGain > 0 && (
              <div>
                其中兴业增收<b>{fmt(s.taxGain)} 两</b>
              </div>
            )}
            <div>
              预计月税<b>+{fmt(tax)} 两</b>
            </div>
            <div>
              预计商税<b>+{fmt(duties)} 两</b>
            </div>
            <div>
              官营与屯田
              <b>
                +{fmt(added.money)} 两 · {fmt(added.grain)} 石
              </b>
            </div>
            <div>
              预计朝贡<b>+{fmt(gifts)} 两</b>
            </div>
            {s.embassy.received > 0 && (
              <div>
                上期实收朝贡<b>{fmt(s.embassy.received)} 两</b>
              </div>
            )}
            <div>
              三军月饷含欠饷<b>−{fmt(pay * 30 + s.arrears)} 两</b>
            </div>
            <div>
              官俸与食邑<b>−{fmt(bill.total)} 两</b>
            </div>
            <div>
              到期本息含逾期<b>−{fmt(debt)} 两</b>
            </div>
            <div>
              补足 30 日军粮<b>−{fmt(food)} 两</b>
            </div>
            <div>
              预计月结余
              <b
                className={
                  tax + duties + gifts + added.money < cost ? "caution" : ""
                }
              >
                {signed(tax + duties + gifts + added.money - cost)} 两
              </b>
            </div>
            <small>
              按现有兵力、人口及购足整月用粮估算，未扣存粮，未计预算限制、战耗和临时收支。
              {s.fiscal.plan.days
                ? "月初自动补至 " + s.fiscal.plan.days + " 日粮。"
                : "可在国家财政启用月初购粮。"}
            </small>
          </section>
          <button className="wide" onClick={growth}>
            发展经济
          </button>{" "}
          <small>
            日耗 {fmt(daily)} 石，现粮可供 {duration(s.grain, daily)}
            。城防军队平日就地供给。军饷每日扣除，欠饷优先补发，首次欠饷及每旬仍欠饷时军心减
            3。
          </small>
          <MusterRoll s={s} />
          <small>
            京师留守 {fmt(army(s))}　外驻亲军 {fmt(postedRoyal(s))}　外驻禁军{" "}
            {fmt(posted(s))}　城防军 {fmt(localArmy(s))}　出动{" "}
            {fmt(fieldArmy(s))}
          </small>
          <small>
            领地 {own.length} 州 · 人口{" "}
            {fmt(own.reduce((n, i) => n + s.cities[i].pop, 0))} 人
          </small>
          <small>
            政令 {s.points}/{ORDERS_PER_TEN_DAYS} · {10 - (s.day % 10)} 日后补满
          </small>
        </>
      )}
      {tab === 1 &&
        (city >= 0 && own.includes(city) ? (
          <TaxEditor
            key={city}
            s={s}
            id={city}
            update={update}
            back={() => select(-1)}
          />
        ) : (
          <>
            <div className="field-action">
              <input
                type="search"
                aria-label="搜索州城"
                placeholder={"搜索 " + own.length + " 州"}
                value={search}
                onChange={(e) => find(e.target.value)}
              />
              <select
                aria-label="赋税排序与筛选"
                value={sort}
                onChange={(e) => sortBy(e.target.value)}
              >
                {[
                  "预计上缴",
                  "上期实缴",
                  "富裕度",
                  "人口",
                  "临时征令",
                  "已调整",
                ].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </div>
            <small>
              点州名调整上缴比例或临时减免、加征。每月初一自动入库，距下次还有{" "}
              {days} 日。
            </small>
            <div className="tax-list">
              <div>
                <span>州城 / 人口</span>
                <span>富裕</span>
                <span>常例</span>
                <span>{sort === "上期实缴" ? "实缴" : "预计"} / 两</span>
              </div>
              {ids.map((i) => {
                const c = s.cities[i];
                return (
                  <button
                    key={i}
                    aria-label={"调整" + c.name + "赋税"}
                    onClick={(e) => {
                      e.currentTarget.closest(".content")?.scrollTo(0, 0);
                      select(i);
                    }}
                  >
                    <span>
                      <b>{c.name}</b>
                      <small>{fmt(c.pop)}</small>
                    </span>
                    <span>{c.wealth}</span>
                    <span>
                      {c.rate}%{c.taxOrder !== "照常" && <em>{c.taxOrder}</em>}
                    </span>
                    <b>
                      {sort === "上期实缴"
                        ? c.lastTax < 0
                          ? "—"
                          : fmt(c.lastTax)
                        : fmt(forecast(s, c).due)}
                    </b>
                    <ChevronRight size={14} />
                  </button>
                );
              })}
              {!ids.length && <p>没有符合条件的州城</p>}
            </div>
          </>
        ))}
      {tab === 2 && <Market s={s} update={update} />}
    </section>
  );
}
function TaxEditor({
  s,
  id,
  update,
  back,
}: Props & { id: number; back: () => void }) {
  const c = s.cities[id];
  const [value, change] = useState(String(c.rate));
  const [order, choose] = useState(c.taxOrder);
  const rate = value.trim() === "" ? NaN : Number(value);
  const error = taxError(s, id, rate, order);
  const uplift = bonus(c, s.reforms, daysToTax(s));
  const tax = forecast(s, c, rate, order),
    m = marchFor(s, id);
  const changed = rate !== c.rate || order !== c.taxOrder;
  return (
    <>
      <section className="ledger">
        <div className="tax-name">
          <h3>{c.name}</h3>
        </div>
        <div>
          人口 {fmt(c.pop)}
          <span>富裕 {c.wealth}</span>
          <span>民心 {c.love}</span>
        </div>
        <div>
          地方月税 {fmt(taxBase(c, uplift))} 两
          <span>上期 {c.lastTax < 0 ? "—" : fmt(c.lastTax) + " 两"}</span>
        </div>
        <small>
          基础税额 {fmt(taxBase(c))} 两 · 兴业加成 +{uplift}%。每万人在富裕度
          100 时产生 {c.owner === 7 ? 300 : 100}{" "}
          两基础月税。地方留用未上缴部分。
        </small>
      </section>
      <div className="field-action">
        常规上缴
        <input
          aria-label="常规上缴比例"
          inputMode="numeric"
          type="number"
          min="0"
          max="100"
          value={value}
          onChange={(e) => change(e.target.value)}
        />
        %
        <button onClick={() => change(String(defaultRate))}>
          默认 {defaultRate}%
        </button>
      </div>
      <input
        className="tax-rate"
        aria-label="拖动调整上缴比例"
        type="range"
        min="0"
        max="100"
        value={error ? 0 : rate}
        onChange={(e) => change(e.target.value)}
      />
      <b>下次征收 · 仅生效一次</b>
      <div className="tabs levy">
        {taxOrders.map((k) => (
          <button
            key={k}
            className={order === k ? "teal" : ""}
            aria-pressed={order === k}
            onClick={() => choose(k)}
          >
            {k}
          </button>
        ))}
      </div>
      {error ? (
        <strong className="caution">{error}</strong>
      ) : (
        <section className="ledger">
          <div>
            本次征税 {tax.percent}%<b>解京 {fmt(tax.due)} 两</b>
          </div>
          {m && (
            <div>
              {m.lord}所辖
              <b>
                解京 {remitRate(s, m)}% · 留镇 {100 - remitRate(s, m)}%
              </b>
            </div>
          )}
          <div>
            常例折合<b>{fmt(forecast(s, c, rate, "照常").due)} 两</b>
          </div>
          {changed && (
            <div>
              调整后全国月税
              <b>{fmt(monthlyTax(s) - forecast(s, c).due + tax.due)} 两</b>
            </div>
          )}
          <small>
            {tax.love || tax.wealth
              ? "结算时民心 " +
                signed(tax.love) +
                "，富裕度 " +
                signed(tax.wealth) +
                "，均受上下限约束。"
              : "民心与富裕度不变。"}{" "}
            上缴不超过 20% 可休养生息，超过 60% 会损害民生。加征按常例的 1.5
            倍计算，上限 100%。
          </small>
        </section>
      )}
      <button
        className="wide red"
        disabled={!!error || !changed}
        onClick={() => {
          update((g) => setTax(g, id, rate, order), c.name + "税令已定");
          back();
        }}
      >
        {changed ? "保存税令" : "税令未变"}
      </button>
    </>
  );
}
function Market({ s, update }: Props) {
  const daily = rations(s),
    price = (days: number) => Math.ceil((days * daily) / grainPrice);
  const [value, change] = useState(String(price(30)));
  const cost = Number(value),
    error = grainError(s, cost),
    left = s.money - cost;
  const reserve = s.arrears + payroll(s) * (daysToTax(s) - 1);
  const risk = left < reserve;
  return (
    <>
      <section className="ledger">
        <h3>市集粮价 · 白银 1 两换 {grainPrice} 石</h3>
        <div>
          每日用粮 {fmt(daily)} 石
          <b className={s.grain < daily * 8 ? "caution" : ""}>
            可供 {duration(s.grain, daily)}
          </b>
        </div>
        <small>
          按平日军需计算，出征与作战会额外耗粮。购粮立即入仓，不耗政令。
        </small>
      </section>
      <div className="field-action">
        花费
        <input
          type="number"
          inputMode="numeric"
          min="1"
          max={s.money}
          aria-label="购粮金额"
          value={value}
          onChange={(e) => change(e.target.value)}
        />
        两
      </div>
      <div className="tabs levy">
        {[10, 30, 90].map((d) => (
          <button
            key={d}
            disabled={!daily}
            onClick={() => change(String(price(d)))}
          >
            {d} 日粮
          </button>
        ))}
      </div>
      <section className="ledger">
        <div>
          购入军粮
          <b>
            {Number.isSafeInteger(cost) && cost > 0
              ? fmt(cost * grainPrice)
              : "—"}{" "}
            石
          </b>
        </div>
        {!error && (
          <>
            <div>
              购后存粮{" "}
              <b>
                {fmt(s.grain + cost * grainPrice)} 石 ·{" "}
                {duration(s.grain + cost * grainPrice, daily)}
              </b>
            </div>
            <div>
              购后库银<b>{fmt(left)} 两</b>
            </div>
          </>
        )}
        <small>
          {reserve
            ? "下次税款到账前还需预留 " + fmt(reserve) + " 两发饷，含欠饷。"
            : "明日先收税，再发军饷。"}
          攻克敌城可缴获 1,500 两和 2,600 石，议和也可索赔。
        </small>
        {(error || risk) && (
          <strong className="caution">
            {error || "购后库银不足以支付下次收税前的军饷。"}
          </strong>
        )}
      </section>
      <button
        className="wide red"
        disabled={!!error}
        onClick={() => {
          if (risk && !confirm("购粮后可能欠饷，仍要购买吗？")) return;
          update(
            (g) => buyGrain(g, cost),
            "购入 " + fmt(cost * grainPrice) + " 石军粮",
          );
        }}
      >
        购粮入仓{!error ? " · " + fmt(cost) + " 两" : ""}
      </button>
    </>
  );
}
