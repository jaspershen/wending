import { date, factions, fmt, type Game } from "./game.ts";
import { corpsName, incoming, officersOf, strengthOf } from "./invasions.ts";

export function EnemyOrders({
  s,
  locate,
  pick,
  owner,
}: {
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
          {pick ? "待守" : ""}
        </b>
        <span>{pick ? "同日接战" : date(rows[0].arrival) + "抵达"}</span>
      </div>
      {allied.length > 1 && (
        <small>
          {allied.map((i) => factions[i]).join("、")}联合进攻，各国可分别议和。
        </small>
      )}
      {rows.map((r) => {
        const selected = !!pick && current === r;
        const target = s.cities[r.target].name;
        return (
          <div
            className={"enemy-corps" + (selected ? " selected" : "")}
            key={r.target}
          >
            <div>
              <b>
                {factions[r.owner]} · {corpsName(s, r)}
              </b>
              <strong>{fmt(strengthOf(r))} 人</strong>
            </div>
            <div>
              <span>
                {officersOf(r)} → {target}
              </span>
              {pick ? (
                selected ? (
                  <b>正在布防</b>
                ) : (
                  <button onClick={() => pick(r.target)}>先守{target}</button>
                )
              ) : (
                locate && (
                  <button onClick={() => locate(r.target)}>定位{target}</button>
                )
              )}
            </div>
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
              先分派各城援军，再按派遣顺序逐场指挥。已派兵将不能兼守他城。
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
