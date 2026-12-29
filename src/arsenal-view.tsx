import { dual } from "./era.ts";
import { experience, fitted } from "./service-roll.ts";
import { useState } from "react";
import {
  Anvil,
  Shield,
  Crosshair,
  Castle,
  Flag,
  ChevronRight,
  ScrollText,
} from "lucide-react";
import { type Game, type Battle, fmt } from "./game.ts";
import { deployed } from "./arms.ts";
import {
  designs,
  levels,
  batches,
  lots,
  markets,
  workshops,
  study,
  forge,
  trade,
  research,
  pattern,
  offer,
  policy,
  allocation,
  manifest,
  bonus,
  describe,
  equip,
} from "./arsenal.ts";

const symbols = [Shield, Crosshair, Castle, Flag];
const actions = ["减伤", "增伤", "破门增伤", "野战增伤"];
export function ArsenalLink({ s, open }: { s: Game; open: () => void }) {
  const z = s.arsenal,
    n = z.queue.length + Number(!!z.project) + z.caravans.length;
  return (
    <button className="wide watch-link" onClick={open}>
      <Anvil size={18} />
      <b>军器监</b>
      <span>{n ? n + " 项在办" : "研制 · 造械 · 马市"}</span>
      <ChevronRight size={16} />
    </button>
  );
}
export function KitLine({ s, b }: { s: Game; b: Battle }) {
  const row = deployed(s, b);
  if (!row || b.outcome) return null;
  const t = fitted(
      s,
      b,
      b.arms?.load ?? (!b.duration ? allocation(s, b, row) : undefined),
    ),
    xp = experience(s, b);
  if (!t || !t.issued.some(Boolean))
    return xp ? (
      <small className="kit-line">军团经验 · 进攻 +{+xp.toFixed(1)}%</small>
    ) : null;
  const p = bonus(row, b.target, t);
  return (
    <small className="kit-line">
      {xp > 0 && (
        <>
          经验加成 +{+xp.toFixed(1)}%<br />
        </>
      )}
      {b.arms?.load || b.duration ? "已配发" : "预计接战配发"} ·{" "}
      {manifest(t.issued)}
      <br />
      {[
        [p.protection, "减伤"],
        [p.missiles, "弩兵增伤"],
        [p.cavalry, "野战增伤"],
        [p.breach, "破门增伤"],
      ]
        .filter(([v]) => Number(v) > 0)
        .map(([v, label]) => label + " " + Number(v).toFixed(1) + "%")
        .join(" · ")}
    </small>
  );
}
type Props = {
  s: Game;
  back: () => void;
  update: (fn: (g: Game) => string, msg: string) => void;
};
export function Arsenal({ s, back, update }: Props) {
  const z = s.arsenal,
    p = z.project;
  const [tab, show] = useState(0),
    [item, choose] = useState(0),
    [size, setSize] = useState(1),
    [source, pick] = useState(0),
    [amount, setAmount] = useState(500),
    [sell, side] = useState(false),
    [rates, setRates] = useState([...z.rates]);
  const q = pattern(s, item, size),
    bid = offer(s, source, amount, sell),
    ready = z.stock.some(Boolean);
  const order = (fn: (g: Game) => string, msg: string, cost = 0) => {
    if (
      cost >= 1500 &&
      !confirm("支出 " + fmt(cost) + " 两和一道政令，确认下令？")
    )
      return;
    update(fn, msg);
  };
  return (
    <section className="watch-desk forge-desk">
      <div className="watch-banner">
        <div>
          <b>武库 · 在库数量</b>
          <span>政令 {s.points}</span>
        </div>
        <div className="forge-stock">
          {designs.map((d, i) => {
            const Icon = symbols[i];
            return (
              <span key={d.name}>
                <Icon size={17} />
                {d.name}
                <b>{fmt(z.stock[i])}</b>
              </span>
            );
          })}
        </div>
        <div>
          <span>库银 {fmt(s.money)} 两</span>
          <span>{dual(s)}</span>
        </div>
      </div>
      <div className="tabs">
        {["研制", "造械", "马市", "配发", "簿册"].map((t, i) => (
          <button
            key={t}
            className={tab === i ? "teal" : ""}
            onClick={() => show(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 0 && (
        <>
          <small>
            各军自带常备兵器。精良装备可直接造买，研制提高其效能，四项各有三级。研制与造械可以同时进行。
          </small>
          {p && (
            <section className="forge-card underway">
              <div>
                <b>{designs[p.i].study} · 研制中</b>
                <strong>余 {p.due - s.day} 日</strong>
              </div>
              <progress value={s.day - p.start} max={p.due - p.start} />
              <small>预计{dual(s, p.due)}完成，后续配发生效。</small>
            </section>
          )}
          {designs.map((d, i) => {
            const Icon = symbols[i],
              v = z.tech[i],
              r = research(s, i),
              power = d.base + d.step * v;
            return (
              <section className="forge-card" key={i}>
                <div>
                  <b>
                    <Icon size={17} />
                    {d.study}
                  </b>
                  <span>
                    {levels[v]} · {v}/3
                  </span>
                </div>
                <small>
                  {d.use}
                  {i === 2 ? "，" : ""}
                  {actions[i]} {power}%
                  {v < 3 ? " → " + (power + d.step) + "%" : ""}。
                  {i === 3 ? "非平原效果减半。" : "每级另缩短该项基准工期 5%。"}
                </small>
                {v < 3 && p?.i !== i && (
                  <button
                    className="teal wide"
                    disabled={!!r.error}
                    onClick={() => order((g) => study(g, i), "已立项", r.cost)}
                  >
                    {r.error || "研制"} · {fmt(r.cost)} 两 · {r.days} 日
                  </button>
                )}
              </section>
            );
          })}
          <small>
            以上为对应兵种足额装备时的效力，全军加成按实际装备人数占比折算。每项命令耗一道政令。
          </small>
        </>
      )}
      {tab === 1 && (
        <>
          <section className="forge-card">
            <div>
              <b>军工作坊</b>
              <span>排产 {z.queue.length}/3</span>
            </div>
            <label>
              器械
              <select
                aria-label="器械"
                value={item}
                onChange={(e) => choose(+e.target.value)}
              >
                {designs.slice(0, 3).map((d, i) => (
                  <option value={i} key={i}>
                    {d.name} · {levels[z.tech[i]]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              批数
              <select
                aria-label="造械批数"
                value={size}
                onChange={(e) => setSize(+e.target.value)}
              >
                {batches.map((n) => (
                  <option key={n} value={n}>
                    {n} 批 · {fmt(n * designs[item].lot)} {designs[item].unit}
                  </option>
                ))}
              </select>
            </label>
            <small>
              本朝已建工坊 {workshops(s)} 座，合计研制提速与工坊加成，工期缩短{" "}
              {q.order.speed}%。下单后锁定工期，按顺序入库。
            </small>
            <div className="forge-quote">
              <b>{describe(item, designs[item].lot * size)}</b>工期 {q.days} 日
              · {dual(s, q.order.due)}交付
            </div>
            <button
              className="teal wide"
              disabled={!!q.error}
              onClick={() =>
                order((g) => forge(g, item, size), "已排产", q.cost)
              }
            >
              {q.error || "下令制造"} · {fmt(q.cost)} 两 · 1 政令
            </button>
          </section>
          {z.queue.map((b, i) => (
            <section className="forge-card" key={b.start}>
              <div>
                <b>{describe(b.i, designs[b.i].lot * b.lots)}</b>
                <span>{i ? "排队" : "制造中"}</span>
              </div>
              <progress
                value={Math.max(0, s.day - b.start)}
                max={b.due - b.start}
              />
              <small>
                {dual(s, b.due)}交付 · 余 {b.due - s.day} 日
              </small>
            </section>
          ))}
          <small>
            每座已建工坊缩短 3% 基准工期，最多
            30%。云梯仅供攻城，可和后勤投石车或盾车配合。
          </small>
        </>
      )}
      {tab === 2 && (
        <>
          <section className="forge-card">
            <div>
              <b>战马互市</b>
              <span>
                在途 {fmt(z.caravans.reduce((n, c) => n + c.count, 0))} 匹
              </span>
            </div>
            <div className="forge-sides">
              {["购入", "出售"].map((v, i) => (
                <button
                  key={v}
                  className={sell === !!i ? "teal" : ""}
                  onClick={() => side(!!i)}
                >
                  {v}
                </button>
              ))}
            </div>
            <label>
              马源
              <select
                aria-label="选择马市"
                value={source}
                onChange={(e) => pick(+e.target.value)}
              >
                {markets.map((m, i) => {
                  const a = offer(s, i, 500, sell);
                  return (
                    <option key={m.id} value={i}>
                      {a.name} · {a.price} 两 / 百匹
                    </option>
                  );
                })}
              </select>
            </label>
            <label>
              数量
              <select
                aria-label="交易匹数"
                value={amount}
                onChange={(e) => setAmount(+e.target.value)}
              >
                {lots.map((n) => (
                  <option key={n} value={n}>
                    {fmt(n)} 匹
                  </option>
                ))}
              </select>
            </label>
            <small>
              {sell ? "官营回款" : bid.terms} · 本月余量 {fmt(bid.room)} 匹
            </small>
            <div className="forge-quote">
              <b>
                {bid.name} · {sell ? "收入" : "支出"} {fmt(bid.cost)} 两
              </b>
              {sell
                ? "即刻出库，按官营收入记账。"
                : bid.days + " 日在途 · " + dual(s, s.day + bid.days) + "入厩"}
            </div>
            <button
              className="wide teal"
              disabled={!!bid.error}
              onClick={() =>
                order(
                  (g) => trade(g, source, amount, sell),
                  sell ? "售马入账" : "马队已出发",
                  sell ? 0 : bid.cost,
                )
              }
            >
              {bid.error ||
                (sell ? "售出 " : "购入 ") + fmt(amount) + " 匹 · 1 政令"}
            </button>
          </section>
          {z.caravans.map((v, i) => (
            <div className="forge-quote" key={i}>
              {offer(s, v.market, 500).name} · {fmt(v.count)} 匹　余{" "}
              {v.due - s.day} 日
            </div>
          ))}
          <small>
            买卖共用每月额度。买价随季节变化，盟国减一成，附庸减一成半。交战或内乱时封市，已交割的马队仍会抵达。官牧只供调购。配发良马不会增加兵额。
          </small>
        </>
      )}
      {tab === 3 && (
        <>
          <section className="forge-card">
            <div>
              <b>接战自动配发</b>
              <span>按各军所需</span>
            </div>
            {designs.map((d, i) => (
              <label key={i}>
                {d.name}
                <select
                  aria-label={d.name + "配发"}
                  value={rates[i]}
                  onChange={(e) =>
                    setRates(
                      rates.map((r, j) => (i === j ? +e.target.value : r)),
                    )
                  }
                >
                  {[100, 50, 0].map((n) => (
                    <option key={n} value={n}>
                      {n === 100 ? "足额" : n === 50 ? "半数" : "保留在库"}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button
              className="teal wide"
              disabled={!s.points || rates.every((v, i) => v === z.rates[i])}
              onClick={() => order((g) => policy(g, rates), "配发令已生效")}
            >
              核定配发 · 1 政令
            </button>
            <small>
              第一刻交战时按到场兵种领用，库存不足则发完为止。取胜损耗
              5%，败退或交战后撤回损耗
              15%，向上取整。未接战撤回不损耗。军团战后保留余装，需调拨时在军团档案缴回。
            </small>
          </section>
          <h4>优先配发 · 出征各路</h4>
          <small>提前补足随军缺额，锁定本战技术等级，覆盖自动比例。</small>
          {!s.fronts.length && (
            <small>暂无出征军团。守城与截击按自动配发令领用。</small>
          )}
          {s.fronts.map((f) => {
            const row = deployed(s, f),
              t = f.arms?.load,
              full = row ? allocation(s, f, row, true) : null;
            const desc = full ? manifest(full.issued) : "";
            return (
              <section className="forge-card" key={f.target}>
                <div>
                  <b>
                    {s.cities[f.target].name} · {s.officers[f.leader].name}
                  </b>
                  <span>{t ? "已领用" : f.duration ? "交战中" : "待接战"}</span>
                </div>
                <KitLine s={s} b={f} />
                {!t && !f.duration && (
                  <>
                    <small>可优先领用　{desc || "暂无匹配库存"}</small>
                    <button
                      className="wide teal"
                      disabled={!s.points || !desc || !ready}
                      onClick={() =>
                        order((g) => equip(g, f.target), "装备已随军")
                      }
                    >
                      优先配发 · 1 政令
                    </button>
                  </>
                )}
              </section>
            );
          })}
        </>
      )}
      {tab === 4 && (
        <>
          <h4>
            <ScrollText size={17} /> 军器簿册
          </h4>
          <small>
            研制、造械、购马均列入国家财政的军需支出。仅保留最近五十条记录。
          </small>
          {z.news.length ? (
            z.news.map((e, i) => (
              <div className="forge-entry" key={i}>
                <small>{dual(s, e.day)}</small>
                {e.text}
              </div>
            ))
          ) : (
            <small>尚无军器收支。</small>
          )}
        </>
      )}
      <button className="wide forge-back" onClick={back}>
        返回军务
      </button>
    </section>
  );
}
