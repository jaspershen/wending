import { dual } from "./era.ts";
import { useState } from "react";
import { Wheat } from "lucide-react";
import { fmt, payroll, rations, type Game } from "./game.ts";
import { daysToTax, grainPrice, monthlyTax } from "./finance.ts";
import { room } from "./accounts.ts";
import { customs } from "./economy.ts";
import { expectedTribute } from "./embassy.ts";
import { stipend } from "./patents.ts";
import { dueBy } from "./accounts.ts";
import {
  production,
  setup,
  saltPrice,
  ventures,
  ventureError,
  establishVenture,
  sellSalt,
  sellGrain,
  yieldOf,
  type Venture,
} from "./revenue.ts";

const reasons: Record<Venture, string> = {
  盐茶专营: "按各州富裕度收取专营收益，急用时可预售下期盐引。",
  军屯积谷: "城防军就地耕作。按月初在营人数和人口计产，调兵在外会减产。",
  官营织造: "按各州富裕度售卖官织品，每座已完工的工坊另增 24 贯。",
  官田招佃: "招佃收租，以人口计产，每处已完工的水利另增 140 石。",
};
const signed = (n: number) => (n > 0 ? "+" : "") + fmt(n);
export function RevenueLink({ s, open }: { s: Game; open: () => void }) {
  const y = yieldOf(s);
  return (
    <button className="wide watch-link" onClick={open}>
      <Wheat size={17} />
      <b>开源筹粮</b>
      <span>
        {!s.revenue.opened.length
          ? "免本开办 · 盐茶与军屯"
          : fmt(y.money) + " 贯 · " + fmt(y.grain) + " 石"}
      </span>
    </button>
  );
}
export function RevenueDesk({
  s,
  update,
  finance,
  buy,
}: {
  s: Game;
  update: (fn: (g: Game) => string, msg: string) => void;
  finance: () => void;
  buy: () => void;
}) {
  const [value, set] = useState("1000"),
    n = /^\d+$/.test(value) ? Number(value) : 0;
  const y = yieldOf(s),
    out = production(s),
    r = s.revenue,
    food = rations(s) * 30,
    margin = y.grain - food;
  const net =
    monthlyTax(s) +
    customs(s) +
    expectedTribute(s) +
    y.money -
    payroll(s) * 30 -
    s.arrears -
    stipend(s).total -
    dueBy(s, s.day + 30);
  const reserve = room(s, "兴业");
  const untilNext =
    (daysToTax(s) - 1) * rations(s) -
    s.grain -
    (s.fiscal.release ? s.fiscal.stores : 0);
  return (
    <section className="watch-desk career-book raise">
      <div className="watch-banner">
        <div>
          <b>开源筹粮</b>
          <span>政令 {s.points}</span>
        </div>
        <div>
          可用 {fmt(s.money)} 贯<span>常粮 {fmt(s.grain)} 石</span>
        </div>
        <div>
          下期增收 <b>{fmt(y.money)} 贯</b>
          <span>入粮 {fmt(y.grain)} 石</span>
        </div>
      </div>
      <section className="watch-line">
        <strong>{dual(s, s.day + daysToTax(s))} 入库</strong>
        <div className="balance">
          <span>
            月粮差额{" "}
            <b className={margin < 0 ? "caution" : ""}>{signed(margin)} 石</b>
          </span>
          <span>
            月钱差额{" "}
            <b className={net < 0 ? "caution" : ""}>{signed(net)} 贯</b>
          </span>
        </div>
        <small>
          按现有税贡和兵力估算，已扣军饷、官俸、到期债务和日常军粮，未计购粮、战耗和临时支出。
          {margin < 0
            ? "补足月粮缺口约需 " +
              fmt(Math.ceil(-margin / grainPrice)) +
              " 贯。"
            : ""}
        </small>
        {untilNext > 0 && (
          <button className="wide" onClick={buy}>
            月初前缺粮约 {fmt(untilNext)} 石 · 去购粮
          </button>
        )}
        {r.last > 0 && (
          <small>
            上期项目实收 {fmt(r.money)} 贯、{fmt(r.grain)} 石。
          </small>
        )}
      </section>
      <div className="watch-line">
        <strong>常设项目 · 已办 {r.opened.length} / 4</strong>
        <small>
          开办只付一次，每月初自动入库。兴业余款{" "}
          {reserve === Infinity ? "不限" : fmt(reserve) + " 贯"}。
        </small>
        {ventures.map((k) => {
          const on = r.opened.includes(k),
            err = ventureError(s, k),
            cost = setup[k];
          return (
            <section key={k} className="venture">
              <div>
                <b>{k}</b>
                <strong>
                  {on && k === "盐茶专营" && r.advance
                    ? "下期已预售"
                    : "每月 +" +
                      fmt(out[k]) +
                      (k === "盐茶专营" || k === "官营织造" ? " 贯" : " 石")}
                </strong>
              </div>
              <small>{reasons[k]}</small>
              {on ? (
                <small className="funded">已开办 · 按月入库</small>
              ) : (
                <>
                  <button
                    className="wide teal"
                    disabled={!!err}
                    onClick={() =>
                      update((g) => establishVenture(g, k), k + "已开办")
                    }
                  >
                    开办{k} · {cost ? fmt(cost) + " 贯" : "免本"} · 1 令
                  </button>
                  {err && <small className="caution">{err}</small>}
                </>
              )}
            </section>
          );
        })}
      </div>
      <section className="watch-line">
        <strong>应急周转</strong>
        <small>
          按现价七五折提前收款。预售后下期盐茶收入归商户，再下期恢复。
        </small>
        <button
          className="wide"
          disabled={
            !s.points ||
            r.advance ||
            !r.opened.includes("盐茶专营") ||
            !saltPrice(s)
          }
          onClick={() => {
            if (
              confirm(
                "放弃下一期盐茶收入，立即收取 " + fmt(saltPrice(s)) + " 贯？",
              )
            )
              update(sellSalt, "预售款已入库");
          }}
        >
          {r.advance
            ? "盐引已预售"
            : !r.opened.includes("盐茶专营")
              ? "请先开办盐茶专营"
              : "预售盐引 · 得 " + fmt(saltPrice(s)) + " 贯 · 1 令"}
        </button>
        <div className="venture">
          <b>平粜余粮 · 十石换一贯</b>
          <label>
            售粮（石）
            <input
              aria-label="平粜数量"
              inputMode="numeric"
              maxLength={10}
              value={value}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <button
            className="wide"
            onClick={() =>
              set(String(Math.max(0, Math.floor((s.grain - food) / 10) * 10)))
            }
          >
            留足三十日军粮
          </button>
          <small>仅限常用粮，储备粮不动。购粮仍按一贯八石。</small>
          <button
            className="wide teal"
            disabled={!s.points || !n || n % 10 !== 0 || n > s.grain}
            onClick={() => {
              if (
                confirm(
                  "出售 " +
                    fmt(n) +
                    " 石，余粮 " +
                    fmt(s.grain - n) +
                    " 石，确认平粜？",
                )
              )
                update((g) => sellGrain(g, n), "售粮款已入库");
            }}
          >
            {!n || n % 10
              ? "请填十的倍数"
              : n > s.grain
                ? "常用粮不足"
                : "平粜 · 得 " + fmt(n / 10) + " 贯 · 1 令"}
          </button>
        </div>
      </section>
      <button className="wide" onClick={finance}>
        查看府库 · 购粮与预算
      </button>
    </section>
  );
}
