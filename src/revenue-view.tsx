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
  freeVentures,
  openFree,
  leased,
  rentShops,
  tradeBase,
  paysSilver,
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
  边市互易:
    "与接壤且未交战的势力开市，每方每月 100 两。边道全被战事阻断时停收。",
  官营矿冶:
    "每处山地或关隘月入 22 两，当地工坊建成后再增 30 两。受袭州暂停生产。",
  官舟揽运:
    "水域州每处 48 两，疏通漕运后升至 72 两。已开港每处另增 60 两，畅通商路每条另增 80 两。",
  军屯积谷: "城防军就地耕作。按月初在营人数和人口计产，调兵在外会减产。",
  官营织造: "按各州富裕度售卖官织品，每座已完工的工坊另增 24 两。",
  官田招佃: "招佃收租，以人口计产，每处已完工的水利另增 140 石。",
};
const signed = (n: number) => (n > 0 ? "+" : "") + fmt(n);
export function RevenueLink({ s, open }: { s: Game; open: () => void }) {
  const y = yieldOf(s),
    rent = leased(s) ? 0 : tradeBase(s).rent;
  return (
    <button className="wide watch-link" onClick={open}>
      <Wheat size={17} />
      <b>开源筹粮</b>
      <span>
        {rent
          ? "招租可得 " + fmt(rent) + " 两 ›"
          : fmt(y.money) + " 两 · " + fmt(y.grain) + " 石"}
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
  const base = tradeBase(s),
    out = production(s, base),
    y = yieldOf(s, 1, out),
    lease = leased(s),
    free = freeVentures(s),
    freeSilver = free.filter(paysSilver).reduce((n, k) => n + out[k], 0),
    freeFood = free
      .filter((k) => !paysSilver(k))
      .reduce((n, k) => n + out[k], 0),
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
          白银 {fmt(s.money)} 两<span>常粮 {fmt(s.grain)} 石</span>
        </div>
        <div>
          下期增收 <b>{fmt(y.money)} 两</b>
          <span>入粮 {fmt(y.grain)} 石</span>
        </div>
      </div>
      <section className="watch-line lease">
        <div>
          <strong>官铺招租</strong>
          <span>每年一次</span>
        </div>
        {lease ? (
          <small className="funded">
            本年已收 {fmt(lease.amount)} 两 · 明年正月可续租
          </small>
        ) : (
          <>
            <small>
              按辖州、富裕度和市集收取年租。开放夜市后租银增加 25%，不加征州税。
            </small>
            {!s.points && <small className="caution">本旬政令已用尽。</small>}
            <button
              className="wide teal"
              disabled={!base.rent || !s.points}
              onClick={() =>
                update(rentShops, "租银 " + fmt(base.rent) + " 两已入库")
              }
            >
              立即收租 · +{fmt(base.rent)} 两 · 1 令
            </button>
          </>
        )}
        {free.length > 0 && (
          <div className="venture">
            <b>免本开办 · {free.join("、")}</b>
            <small>
              {freeSilver || freeFood ? "预计每月新增" : ""}
              {[
                freeSilver ? "白银 " + fmt(freeSilver) + " 两" : "",
                freeFood ? "军粮 " + fmt(freeFood) + " 石" : "",
              ]
                .filter(Boolean)
                .join("、") || "收益随局势变化"}
              。
            </small>
            <button
              className="wide teal"
              disabled={s.points < free.length}
              onClick={() => update(openFree, "免本项目已开办，月初自动入库")}
            >
              一键开办免本项目 · {free.length} 令
            </button>
            {s.points < free.length && (
              <small>政令不足，可在下方逐项开办。</small>
            )}
          </div>
        )}
      </section>
      <section className="watch-line">
        <strong>{dual(s, s.day + daysToTax(s))} 入库</strong>
        <div className="balance">
          <span>
            月粮差额{" "}
            <b className={margin < 0 ? "caution" : ""}>{signed(margin)} 石</b>
          </span>
          <span>
            购粮前结余{" "}
            <b className={net < 0 ? "caution" : ""}>{signed(net)} 两</b>
          </span>
        </div>
        <small>
          按现有税贡和兵力估算，已扣军饷、官俸、到期债务和日常军粮，未计购粮、战耗和临时支出。
          {margin < 0
            ? "按现价补足缺粮需 " +
              fmt(Math.ceil(-margin / grainPrice)) +
              " 两，购粮后预计月结余 " +
              signed(net - Math.ceil(-margin / grainPrice)) +
              " 两。"
            : ""}
        </small>
        {untilNext > 0 && (
          <button className="wide" onClick={buy}>
            月初前缺粮约 {fmt(untilNext)} 石 · 去购粮
          </button>
        )}
        {r.last > 0 && (
          <small>
            上期项目实收 {fmt(r.money)} 两、{fmt(r.grain)} 石。
          </small>
        )}
      </section>
      <div className="watch-line">
        <strong>
          常设项目 · 已办 {r.opened.length} / {ventures.length}
        </strong>
        <small>
          开办只付一次，每月初自动入库。兴业余款{" "}
          {reserve === Infinity ? "不限" : fmt(reserve) + " 两"}。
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
                    : "每月 +" + fmt(out[k]) + (paysSilver(k) ? " 两" : " 石")}
                </strong>
              </div>
              <small>{reasons[k]}</small>
              {k === "边市互易" && (
                <small>可互易 {base.partners.length} 方</small>
              )}
              {k === "官营矿冶" && (
                <small>
                  矿区 {base.mines} 处 · 配套工坊 {base.foundries} 座
                </small>
              )}
              {k === "官舟揽运" && (
                <small>
                  水域 {base.wharves} 州 · 港口 {base.ports} 处 · 畅通商路{" "}
                  {base.routes} 条
                </small>
              )}
              {!on && cost > 0 && paysSilver(k) && out[k] > 0 && (
                <small>预计 {Math.ceil(cost / out[k])} 个月收回开办费</small>
              )}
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
                    开办{k} · {cost ? fmt(cost) + " 两" : "免本"} · 1 令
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
                "放弃下一期盐茶收入，立即收取 " + fmt(saltPrice(s)) + " 两？",
              )
            )
              update(sellSalt, "预售款已入库");
          }}
        >
          {r.advance
            ? "盐引已预售"
            : !r.opened.includes("盐茶专营")
              ? "请先开办盐茶专营"
              : "预售盐引 · 得 " + fmt(saltPrice(s)) + " 两 · 1 令"}
        </button>
        <div className="venture">
          <b>平粜余粮 · 十石换一两白银</b>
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
          <small>仅限常用粮，储备粮不动。购粮仍按一两白银买八石。</small>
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
                : "平粜 · 得 " + fmt(n / 10) + " 两 · 1 令"}
          </button>
        </div>
      </section>
      <button className="wide" onClick={finance}>
        查看府库 · 购粮与预算
      </button>
    </section>
  );
}
