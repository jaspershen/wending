import { dual } from "./era.ts";
import { useState } from "react";
import { Landmark } from "lucide-react";
import { type Game, fmt, rations } from "./game.ts";
import {
  type Limits,
  type Line,
  type Bond,
  terms,
  ledger,
  totals,
  fiscalYear,
  lines,
  dueBy,
  unrestricted,
  maturity,
  outstanding,
  receipts,
  expenses,
  nextYear,
} from "./accounts.ts";
import {
  outlook,
  planError,
  enactBudget,
  recommend,
  quoteBond,
  credit,
  issueBond,
  repay,
  moves,
  type Transfer,
  transferError,
  transferReserve,
  releasePolicy,
} from "./fiscal.ts";

type Props = {
  s: Game;
  update: (op: (g: Game) => string, msg: string) => void;
};
const num = (str: string) => (/^\d+$/.test(str) ? Number(str) : NaN);
const signed = (n: number) => (n > 0 ? "+" : "") + fmt(n);
function row(key: string, n: number, unit = "贯") {
  return (
    <div className="account-row" key={key}>
      <span>{key}</span>
      <b className={n < 0 ? "caution" : ""}>
        {fmt(n === 0 ? 0 : n)} {unit}
      </b>
    </div>
  );
}
function Amount({
  label,
  value,
  set,
}: {
  label: string;
  value: string;
  set: (n: string) => void;
}) {
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      maxLength={10}
      value={value}
      placeholder={label.endsWith("年度预算") ? "不限" : "金额"}
      onChange={(e) => set(e.target.value)}
    />
  );
}
export function FiscalLink({ s, open }: { s: Game; open: () => void }) {
  const due = dueBy(s, s.day + 30);
  return (
    <button className="wide watch-link" onClick={open}>
      <Landmark size={17} />
      <b>国家财政</b>
      <span className={due > s.money ? "caution" : ""}>
        {due ? "近月应还 " + fmt(due) : "年度预算 · 国债 · 储备"}
      </span>
    </button>
  );
}
const entries = (caps: Limits) =>
  Object.fromEntries(
    lines.map((k) => [k, caps[k] < 0 ? "" : String(caps[k])]),
  ) as Record<Line, string>;
const uses = {
  州政: "治州与战后安抚",
  兴业: "工程、商路与修城",
  募兵: "征募与自动补员",
  购粮: "手动与月初采买",
};
function Budget({ s, update }: Props) {
  const p = s.fiscal.plan,
    a = ledger(s).amounts,
    o = outlook(s);
  const [draft, write] = useState(entries(p.caps)),
    [days, target] = useState(p.days),
    [floor, reserve] = useState(String(p.floor));
  const caps = Object.fromEntries(
    lines.map((k) => [k, draft[k] === "" ? -1 : num(draft[k])]),
  ) as Limits;
  const plan = { caps, days, floor: num(floor) },
    error = planError(s, plan);
  const extra = lines.reduce((n, k) => n + Math.max(0, caps[k] - a[k]), 0),
    remaining = o.left - extra;
  const grainGap = caps.购粮 < 0 ? 0 : o.food - Math.max(0, caps.购粮 - a.购粮);
  const edited =
    days !== p.days ||
    num(floor) !== p.floor ||
    lines.some((k) => caps[k] !== p.caps[k]);
  return (
    <>
      <section className="watch-line">
        {o.shortfall > 0 && (
          <small className="caution">
            {dual(s, o.nextTax)} 收税前，军饷与到期本息预计还差{" "}
            {fmt(o.shortfall)} 贯。
            {s.fiscal.locked ? "可先启用封存款。" : "请提前筹款。"}
          </small>
        )}
        <details>
          <summary>
            年内可安排{" "}
            <b className={o.left < 0 ? "caution" : ""}>{fmt(o.left)} 贯</b> ·
            展开测算
          </summary>
          {row("可用库钱", s.money)}
          {row("州税", o.taxes)}
          {row("商税与朝贡", o.trade + o.gifts)}
          {row("官营收入", o.added.money)}
          {row("军屯与官田", o.added.grain, "石")}
          {row("军饷含欠饷", -o.wages)}
          {row("官俸与食邑", -o.officials)}
          {row("到期本息含逾期", -o.debt)}
          <small>
            按现有兵力、人口、税令与在建工程估至十二月末。另需约 {fmt(o.food)}{" "}
            贯补粮，州政余期授权最多 {fmt(o.civil)}{" "}
            贯。战耗、缴获与临时支出另计。
          </small>
        </details>
        <small>
          余 {o.days} 日 · 还可收税 {o.months} 次 · 已扣军饷、官俸和到期本息
        </small>
      </section>
      <section className="watch-line">
        <strong>年度限额 · 贯{edited ? "（草案）" : ""}</strong>
        <small>填全年总额，留空不限，填 0 停支。元旦沿用限额，已用归零。</small>
        <div className="tabs">
          <button
            onClick={() => write(entries(recommend(s, num(floor))))}
            disabled={!Number.isSafeInteger(num(floor))}
          >
            代拟预算
          </button>
          <button onClick={() => write(entries(unrestricted()))}>全不限</button>
          <button
            disabled={!edited}
            onClick={() => {
              write(entries(p.caps));
              target(p.days);
              reserve(String(p.floor));
            }}
          >
            还原
          </button>
        </div>
        {lines.map((k) => (
          <div className="budget-item" key={k}>
            <label>
              <span>
                <b>{k}</b> <small>{uses[k]}</small>
              </span>
              <Amount
                label={k + "年度预算"}
                value={draft[k]}
                set={(v) => write({ ...draft, [k]: v })}
              />
            </label>
            <div className="budget-track">
              <i
                style={{
                  width:
                    (caps[k] > 0 ? Math.min(100, (a[k] * 100) / caps[k]) : 0) +
                    "%",
                }}
              />
            </div>
            <small>
              已用 {fmt(a[k])} · 现行 {p.caps[k] < 0 ? "不限" : fmt(p.caps[k])}
              {caps[k] >= 0 && (
                <span className={caps[k] < a[k] ? "caution" : ""}>
                  {" "}
                  · 余 {fmt(caps[k] - a[k])}
                </span>
              )}
            </small>
          </div>
        ))}
        <small>
          代拟时先留底钱，再保购粮和州政，余款平分给兴业与募兵。核准前可改。
        </small>
      </section>
      <section className="watch-line">
        <label>
          月初自动购粮
          <select
            aria-label="月初自动购粮"
            value={days}
            onChange={(e) => target(+e.target.value)}
          >
            {[0, 15, 30, 45, 60].map((n) => (
              <option key={n} value={n}>
                {n ? "补至 " + n + " 日" : "关闭"}
              </option>
            ))}
          </select>
        </label>
        <label>
          采买留底（贯）
          <Amount label="采买留底" value={floor} set={reserve} />
        </label>
        <small>
          仅限自动采买。月初按当日军粮消耗补足常用粮，受购粮额度与留底限制。其他项目仍需下令或授权。
        </small>
      </section>
      <section className={"watch-line" + (remaining < 0 ? " critical" : "")}>
        {Number.isSafeInteger(remaining) &&
          row("用足限额后预计余钱", remaining)}
        {grainGap > 0 && (
          <small className="caution">
            按现有军粮日耗，年内购粮额度预计还差 {fmt(grainGap)} 贯。
          </small>
        )}
        {edited && lines.some((k) => caps[k] === a[k]) && (
          <small className="caution">
            核准后本年暂停支出 ·{" "}
            {lines.filter((k) => caps[k] === a[k]).join("、")}
          </small>
        )}
        <small>
          未扣不限额项目和临时支出。
          {remaining < 0 ? "预计有缺口，请酌情削减或筹款。" : ""}
          限额不预扣库钱。
        </small>
        <button
          className="wide teal"
          disabled={!!error}
          onClick={() => update((g) => enactBudget(g, plan), "年度预算已核准")}
        >
          核准预算 · 1 政令
        </button>
        {error && <small className={edited ? "caution" : ""}>{error}</small>}
      </section>
    </>
  );
}
function Debt({ s, b, update }: Props & { b: Bond }) {
  const left = outstanding(b);
  const [value, set] = useState(String(Math.min(s.money, left)));
  const n = num(value);
  return (
    <section className={"watch-line" + (b.late ? " critical" : "")}>
      <b>
        第 {b.id} 号 · {b.late ? "已逾期" : dual(s, maturity(b)) + " 到期"}
      </b>
      <small>
        {dual(s, b.day)} 借 {fmt(b.principal)} 贯 · 全期 {b.rate}% · 已还{" "}
        {fmt(b.paid)} 贯
      </small>
      {row("尚欠本息", left)}
      <label>
        偿还（贯）
        <Amount label={"偿还第" + b.id + "号"} value={value} set={set} />
      </label>
      <div className="tabs">
        <button onClick={() => set(String(Math.min(left, s.money)))}>
          尽数偿还
        </button>
        <button
          className="teal"
          disabled={!(n > 0 && n <= left && n <= s.money && s.points)}
          onClick={() => {
            if (confirm("偿还第 " + b.id + " 号国债 " + fmt(n) + " 贯？"))
              update((g) => repay(g, b.id, n), "偿还成功");
          }}
        >
          还款 · 1 政令
        </button>
      </div>
    </section>
  );
}
function Bonds({ s, update }: Props) {
  const [value, set] = useState("1000"),
    [months, term] = useState(6);
  const n = num(value),
    q = quoteBond(s, n, months),
    c = credit(s);
  return (
    <>
      <section className="watch-line">
        <strong>发行国债 · 尚可借 {fmt(c.left)} 贯</strong>
        <small>
          未还本金 {fmt(c.used)} / {fmt(c.limit)} 贯 ·
          依常税与声望核定，最多六笔。
        </small>
        <label>
          本金（百贯起）
          <Amount label="发行本金" value={value} set={set} />
        </label>
        <div className="tabs">
          {terms.map((t) => (
            <button
              key={t}
              className={t === months ? "teal" : ""}
              onClick={() => term(t)}
            >
              {t} 个月
            </button>
          ))}
        </div>
        {n > 0 && (
          <>
            {row("全期利息 " + q.rate + "%", q.fee)}
            {row(dual(s, q.due) + " 应还", q.total)}
          </>
        )}
        <button
          className="wide teal"
          disabled={!!q.error}
          onClick={() => {
            if (
              confirm(
                "借入 " +
                  fmt(n) +
                  " 贯，" +
                  dual(s, q.due) +
                  " 须还 " +
                  fmt(q.total) +
                  " 贯。确认发行？",
              )
            )
              update((g) => issueBond(g, n, months), "国债已发行");
          }}
        >
          发行国债 · 1 政令
        </button>
        {q.error && <small className="caution">{q.error}</small>}
        <small>
          先付息再还本，提前还款不减息。到期在军饷、官俸之后自动扣款。每笔首次逾期声望
          −3，每日续偿，清欠前暂停发债。
        </small>
      </section>
      {s.fiscal.bonds.length ? (
        s.fiscal.bonds.map((b) => (
          <Debt key={b.id} s={s} b={b} update={update} />
        ))
      ) : (
        <small>暂无未清国债。</small>
      )}
    </>
  );
}
function Stores({ s, update }: Props) {
  const [act, choose] = useState<Transfer>(moves[0]),
    [value, set] = useState("1000");
  const f = s.fiscal,
    n = num(value),
    i = moves.indexOf(act),
    max = [s.money, f.locked, s.grain, f.stores][i],
    unit = i < 2 ? "贯" : "石",
    err = transferError(s, act, n);
  const daily = rations(s);
  return (
    <>
      <section className="watch-line">
        {row("封存库钱", f.locked)}
        {row("常用粮", s.grain, "石")}
        {row("战略储备粮", f.stores, "石")}
        <small>
          封存库钱须手动启用，欠饷和还债也不会动用。入储粮不供日常消耗或调运。
        </small>
        <div className="budget-moves">
          {moves.map((m) => (
            <button
              key={m}
              className={act === m ? "teal" : ""}
              onClick={() => choose(m)}
            >
              {m}
            </button>
          ))}
        </div>
        <label>
          数量（{unit}）<Amount label="调拨数量" value={value} set={set} />
        </label>
        <div className="tabs">
          <button onClick={() => set(String(Math.floor(max / 2)))}>半数</button>
          <button onClick={() => set(String(max))}>全部</button>
        </div>
        {err ? (
          <small className="caution">{err}</small>
        ) : (
          row(act + "后原处余量", max - n, unit)
        )}
        <button
          className="wide teal"
          disabled={!!err}
          onClick={() => {
            if (confirm(act + " " + fmt(n) + " " + unit + "？"))
              update((g) => transferReserve(g, act, n), act + "已办妥");
          }}
        >
          {act} · 1 政令
        </button>
      </section>
      <section className="watch-line">
        <strong>断粮自动开仓 · {f.release ? "已开启" : "已关闭"}</strong>
        <small>
          每日耗粮 {fmt(daily)} 石，常用粮不足时仅补当日缺口。本年已自动开仓{" "}
          {fmt(f.drawn)} 石。
        </small>
        <button
          className="wide"
          disabled={!s.points}
          onClick={() =>
            update((g) => releasePolicy(g, !f.release), "开仓设置已更新")
          }
        >
          {f.release ? "停用" : "启用"}自动开仓 · 1 政令
        </button>
      </section>
    </>
  );
}
function Books({ s }: { s: Game }) {
  const f = s.fiscal,
    [id, pick] = useState(0),
    closed = f.history[id - 1],
    b = closed ?? ledger(s),
    a = b.amounts,
    t = totals(b),
    caps = closed?.limits ?? f.plan.caps;
  return (
    <>
      <select
        aria-label="决算年份"
        value={id}
        onChange={(e) => pick(+e.target.value)}
      >
        <option value={0}>{fiscalYear(s.day)} 年 · 本年账簿</option>
        {f.history.map((h, i) => (
          <option key={h.start} value={i + 1}>
            {fiscalYear(h.start)} 年决算
          </option>
        ))}
      </select>
      <section className="watch-line">
        <b>
          {dual(s, b.start)} 至{" "}
          {dual(s, closed ? nextYear(b.start) - 1 : s.day)}
        </b>
        {row("期初库钱", b.opening)}
        {row("收入", t.income)}
        {row("支出", -t.outgo)}
        {row("收支结余", t.net)}
        {row("举债", a.举债)}
        {row("还本", -a.还本)}
        {row("期末库钱", t.closing)}
        {row("其中封存", closed?.sealed ?? f.locked)}
        {row("未清本息", closed?.debt ?? dueBy(s, Infinity))}
        {row("战略储备粮", closed?.grain ?? f.stores, "石")}
        <small>
          借款与还本单列，利息计入支出。库钱含封存款。旧档自升级日起记账，保留近五年决算。
        </small>
      </section>
      <section className="watch-line">
        <strong>收入明细</strong>
        {receipts.map((k) => row(k, a[k]))}
      </section>
      <section className="watch-line">
        <strong>支出明细</strong>
        {expenses.map((k) => row(k, a[k]))}
      </section>
      <section className="watch-line">
        <strong>预算执行 · 已用 / 全年限额</strong>
        {lines.map((k) => (
          <div className="account-row" key={k}>
            {k}
            <b>
              {fmt(a[k])} / {caps[k] < 0 ? "不限" : fmt(caps[k])}
            </b>
          </div>
        ))}
      </section>
      {!closed && f.notes.length > 0 && (
        <section className="watch-line">
          <strong>近期财政纪要</strong>
          {f.notes.map((e, i) => (
            <div key={i} className="career-note">
              <small>{dual(s, e.day)}</small>
              {e.text}
            </div>
          ))}
        </section>
      )}
    </>
  );
}
export function FiscalDesk({ s, update, back }: Props & { back: () => void }) {
  const [tab, pick] = useState(0),
    due = dueBy(s, s.day),
    net = totals(ledger(s)).net;
  return (
    <section className="watch-desk career-book budget">
      <div className="watch-banner">
        <div>
          <b>{fiscalYear(s.day)} 年 · 国库</b>政令 {s.points}
        </div>
        <div>
          可用库钱 <b>{fmt(s.money)} 贯</b>
        </div>
        <div>
          本年收支结余 <span>{signed(net)} 贯</span>
        </div>
        <div>
          未清本息 <span>{fmt(dueBy(s, Infinity))} 贯</span>
        </div>
      </div>
      {due > 0 && (
        <button className="wide caution" onClick={() => pick(1)}>
          逾期 {fmt(due)} 贯 · 查看国债
        </button>
      )}
      <div className="tabs">
        {["预算", "国债", "储备", "决算"].map((t, i) => (
          <button
            key={t}
            className={tab === i ? "teal" : ""}
            onClick={() => pick(i)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="annual-plan" hidden={tab !== 0}>
        <Budget s={s} update={update} />
      </div>
      {tab === 1 && <Bonds s={s} update={update} />}
      {tab === 2 && <Stores s={s} update={update} />}
      {tab === 3 && <Books s={s} />}
      <button className="wide" onClick={back}>
        返回府库 · 赋税与购粮
      </button>
    </section>
  );
}
