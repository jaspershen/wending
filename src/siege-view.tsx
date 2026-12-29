import { reliefOdds, odds } from "./council.ts";
import { dual } from "./era.ts";
import { OrdersHint } from "./doctrine-view.tsx";
import { useState } from "react";
import {
  type Game,
  fmt,
  strength,
  commandCandidates,
  holdCity,
  relieve,
} from "./game.ts";
import { type Invasion, strengthOf } from "./invasions.ts";
import { pressure, type ReliefOption } from "./blockade.ts";
type Props = {
  s: Game;
  r: Invasion;
  update: (fn: (g: Game) => string, msg?: string, close?: boolean) => void;
};
export function SiegeDesk({ s, r, update }: Props) {
  const p = pressure(s, r),
    h = r.siege,
    days = h ? s.day - h.since : 0,
    remaining = r.march?.food ?? 99;

  const [all, expand] = useState(false);
  const candidates = commandCandidates(s, undefined, true).sort(
    (i, j) => s.officers[j].skill - s.officers[i].skill,
  );
  const [leader, set] = useState(
    candidates.find((i) => i !== 0) ?? candidates[0] ?? -1,
  );
  const list = reliefOdds(s, r, leader);
  const [chosen, pick] = useState<ReliefOption | null>(null);
  const [value, write] = useState("");
  const n = /^\d+$/.test(value) ? Number(value) : 0;
  const legion = chosen && s.legions.find((a) => a.banner.id === chosen.key);
  function send() {
    if (!chosen) return;
    const staff = legion
      ? {
          deputies: legion.banner.deputies,
          generals: legion.support.filter(
            (i) => !legion.banner.deputies.includes(i),
          ),
        }
      : { deputies: [], generals: [] };
    const rows = legion ? [] : [{ source: chosen.rows[0].source, count: n }];
    const general = legion?.leader ?? leader;
    update((g) => relieve(g, general, staff, 0, rows, chosen.key), "", true);
  }
  const max = chosen?.rows[0] ? s.cities[chosen.origin] : undefined;
  const repair = h && h.repaired >= 0 && s.day - h.repaired < 3;
  return (
    <section className="watch-desk career-book relief-desk">
      <section className="watch-banner">
        <div>
          <b>
            {s.cities[r.target].name} ·{" "}
            {h ? "已守 " + days + " 日" : "城防推演"}
          </b>
          <span>敌 {fmt(strengthOf(r))}</span>
        </div>
        <div>
          坚固 {p.fort} / 100<span>城内驻军 {fmt(p.garrison)}</span>
        </div>
        <div className="siege-meter">
          <i style={{ width: p.fort + "%" }} />
        </div>
        <div>
          每日约 −{p.damage} 点、{fmt(p.grain)} 石
          <span>约可守 {p.days} 日</span>
        </div>
      </section>
      <OrdersHint s={s} r={r} />
      <div className="watch-line">
        <strong>守城待援</strong>
        <small>
          未派援军时每三日再报。军务可提前改令，援军在途仍可抢修。缺粮每日多损 5
          点，坚固耗尽陷城。敌军撤围取决于粮草、士气、战损和援军。
          {r.march && (
            <>
              敌粮约 {remaining} 日 · 士气 {r.march.will}。
            </>
          )}
        </small>
        <button
          className="wide teal"
          onClick={() => update((g) => holdCity(g), "已令固守", true)}
        >
          {h ? "继续固守" : "闭城固守"} · 三日后再报
        </button>
        <button
          className="wide"
          disabled={!!repair || s.money < 300 || s.grain < 300 || p.fort >= 100}
          onClick={() =>
            update((g) => holdCity(g, true), "抢修完毕，继续固守", true)
          }
        >
          {repair
            ? "抢修后需间隔三日"
            : "抢修固守 +" + Math.min(18, 100 - p.fort) + " · 300 两、300 石"}
        </button>
      </div>
      <section className="watch-line">
        <strong>就近驰援 · 按抵达时间排序</strong>
        <small>
          点选一营或待命军团，城中同时固守。按主将、守军、城防和敌军战力粗估，未计途中损耗与临阵变数。
        </small>
        {(all ? list : list.slice(0, 3)).map((o, i) => {
          const late = o.days >= p.days || o.days >= remaining;
          return (
            <button
              className={
                "relief-row" + (chosen?.title === o.title ? " picked" : "")
              }
              key={i}
              onClick={() => {
                pick(o);
                write(String(o.count));
              }}
            >
              <div>
                <b>{o.title}</b>
                <strong>{o.days ? o.days + " 日" : "本城"}</strong>
              </div>
              <small>
                {o.key !== undefined ? s.cities[o.origin].name + " · " : ""}
                {fmt(o.count)} 人 · {late ? "" : "估计胜算 " + o.rate + "% · "}{" "}
                <span className={late ? "caution" : ""}>
                  {late
                    ? "恐赶不上"
                    : o.power >= strengthOf(r)
                      ? "兵力占优"
                      : "兵力偏少"}
                </span>
              </small>
            </button>
          );
        })}
        {!list.length && (
          <small>暂无可单独驰援的部队，可以在下方自选多营合兵。</small>
        )}
        {list.length > 3 && (
          <button className="wide" onClick={() => expand(!all)}>
            {all ? "收起其余军队" : "查看全部 " + list.length + " 支"}
          </button>
        )}
        {chosen && (
          <div className="relief-selection">
            <b>{chosen.title}</b>
            <small>
              {dual(s, s.day + chosen.days)} 到达
              {chosen.days >= Math.min(p.days, remaining) ? " · 恐赶不上" : ""}
            </small>
            {legion ? (
              <small>整团出动，保留原有主副将及番号。</small>
            ) : (
              <>
                <label>
                  领军
                  <select
                    aria-label="推荐援军主将"
                    value={leader}
                    onChange={(e) => set(+e.target.value)}
                  >
                    {candidates.map((i) => (
                      <option key={i} value={i}>
                        {s.officers[i].name}
                        {i === 0 ? "（亲征）" : ""} · {s.officers[i].skill}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  人数
                  <input
                    inputMode="numeric"
                    maxLength={9}
                    aria-label="推荐援军人数"
                    value={value}
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
                <small>
                  {max?.name}可调 {fmt(strength(s, chosen.rows[0].source))}{" "}
                  人，至少一千。当前折算{" "}
                  {fmt(Math.round((n * chosen.power) / chosen.count))}。
                  {n >= 1000 &&
                    n <= strength(s, chosen.rows[0].source) &&
                    chosen.days < Math.min(p.days, remaining) &&
                    "改令后估计胜算 " +
                      odds(s, r, (n * chosen.power) / chosen.count, leader) +
                      "%。"}
                  {n * chosen.power < strengthOf(r) * chosen.count && (
                    <span className="caution">战力低于来敌。</span>
                  )}
                  {leader < 0 ? "暂无空闲主将。" : ""}
                </small>
              </>
            )}
            <button
              className="wide teal"
              disabled={
                !legion &&
                (n < 1000 ||
                  n > strength(s, chosen.rows[0].source) ||
                  leader < 0)
              }
              onClick={send}
            >
              派出援军 · {fmt(n)} 人
            </button>
          </div>
        )}
      </section>
    </section>
  );
}
