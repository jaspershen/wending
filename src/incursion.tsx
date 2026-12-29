import { invasionEstimate } from "./ratings.ts";
import { dual } from "./era.ts";
import { OrdersHint } from "./doctrine-view.tsx";
import { realmName } from "./foreign.ts";
import { brief } from "./maneuvers.ts";
import { pressure, rescueFor, awaitingOrders } from "./blockade.ts";
import { fmt, type Game } from "./game.ts";
import { corpsName, incoming } from "./invasions.ts";

export function EnemyOrders({
  s,
  locate,
  pick,
  owner,
  resume,
  repair,
}: {
  resume?: (id: number) => void;
  repair?: (id: number) => void;
  s: Game;
  locate?: (city: number) => void;
  pick?: (target: number) => void;
  owner?: number;
}) {
  const rows = s.invasions.filter(
    (r) => owner === undefined || r.owner === owner,
  );
  if (!rows.length) return null;
  const allied = Array.from(
    new Set([
      ...s.invasions.map((a) => a.owner),
      ...s.defenses.map((b) => b.assault!.owner),
    ]),
  );
  const current = incoming(s);
  return (
    <section className="enemy-orders">
      <div className="attack-title">
        <b>
          {allied.length > 1 ? "联军来袭" : "敌军动向"} · {rows.length} 路
          {pick
            ? " · 待令 " +
              rows.filter((r) => awaitingOrders(s, r)).length +
              " 路"
            : ""}
        </b>
        <span>
          {rows.some((r) => r.siege)
            ? "守城中"
            : pick
              ? "同日接战"
              : dual(s, rows[0].arrival) + "抵达"}
        </span>
      </div>
      {allied.length > 1 && (
        <small>
          {allied.map((i) => realmName(s, i)).join("、")}
          联合进攻，各国可分别议和。
        </small>
      )}
      {rows.map((r) => {
        const intel = brief(s, r);
        const rating = intel.exact ? invasionEstimate(s, r) : null;
        const selected = !!pick && current === r;
        const target = s.cities[r.target].name,
          f = rescueFor(s, r);
        return (
          <div
            className={"enemy-corps" + (selected ? " selected" : "")}
            key={r.target}
            id={"raid-" + r.target}
          >
            <div>
              <b>
                {realmName(s, r.owner)} · {corpsName(s, r)}
              </b>
              <strong>{intel.range} 人</strong>
            </div>
            <div>
              <span>
                {intel.leader} → {target}
              </span>
              {pick ? (
                selected ? (
                  <b>正在布防</b>
                ) : awaitingOrders(s, r) ? (
                  <button onClick={() => pick(r.target)}>先守{target}</button>
                ) : null
              ) : (
                locate && (
                  <button onClick={() => locate(r.target)}>定位{target}</button>
                )
              )}
            </div>
            {rating && (
              <small>
                {rating.formation} · 士气 {rating.will} · 预计战斗力{" "}
                {fmt(rating.power)}
              </small>
            )}
            <OrdersHint s={s} r={r} />
            {r.siege && (
              <small>
                已守 {s.day - r.siege.since} 日 · 坚固 {r.siege.fort} · 预计可守{" "}
                {pressure(s, r).days} 日<br />
                {f ? (
                  s.officers[f.leader].name +
                  "率 " +
                  fmt(
                    f.start + f.pending.reduce((n, w) => n + w.unit.count, 0),
                  ) +
                  " 人，先锋" +
                  dual(s, f.arrival) +
                  "抵达"
                ) : resume ? (
                  <button onClick={() => resume(r.target)}>
                    改令驰援{target}
                  </button>
                ) : (
                  "等待援军"
                )}
              </small>
            )}
            {f && r.siege && repair && (
              <button
                disabled={
                  r.siege.fort >= 100 ||
                  (r.siege.repaired >= 0 && s.day - r.siege.repaired < 3)
                }
                onClick={() => repair(r.target)}
              >
                {r.siege.repaired >= 0 && s.day - r.siege.repaired < 3
                  ? "距下次抢修 " + (r.siege.repaired + 3 - s.day) + " 日"
                  : "抢修" + target + " · 300 贯、300 石"}
              </button>
            )}
            {!intel.exact ? (
              <small>可信度 {intel.confidence}% · 军务可派斥候核实</small>
            ) : (
              <details>
                <summary>
                  兵源 · {r.columns.length} 州{r.deputy ? "　主副将" : ""}
                </summary>
                <small>
                  主将 {r.leader || "偏将"}
                  {r.deputy && "　副将 " + r.deputy}
                </small>
                {r.columns.map((c) => (
                  <div key={c.city}>
                    <span>{s.cities[c.city].name}</span>
                    <b>{fmt(c.count)} 人</b>
                  </div>
                ))}
              </details>
            )}
          </div>
        );
      })}
      {pick ? (
        <>
          {s.defenses.map((f) => (
            <small key={f.target}>
              已派 {s.officers[f.leader].name} 率{" "}
              {fmt(f.start + f.pending.reduce((n, w) => n + w.unit.count, 0))}{" "}
              人守{s.cities[f.target].name}
            </small>
          ))}
          {s.defenses.length + rows.length > 1 && (
            <small>
              各城分别布防。就地部队立即迎战，远方援军按行程抵达。已派兵将不能兼守他城。
            </small>
          )}
        </>
      ) : (
        <small>
          攻占敌方出发地可截断该路攻势。也可趁敌军抽兵，进攻其后方。
        </small>
      )}
    </section>
  );
}
