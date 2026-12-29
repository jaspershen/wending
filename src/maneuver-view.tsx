import { Ratings, shortStats } from "./ratings-view.tsx";
import { dual } from "./era.ts";
import { OrdersHint } from "./doctrine-view.tsx";
import { realmName } from "./foreign.ts";
import { useState } from "react";
import {
  type Game,
  available,
  fmt,
  intercept,
  musterPlan,
  recallSortie,
  strength,
} from "./game.ts";
import { type Invasion } from "./invasions.ts";
import {
  type Tactic,
  tactics,
  brief,
  scout,
  clearFields,
  fieldPlan,
} from "./maneuvers.ts";
import { suggestions, rescueFor } from "./blockade.ts";
import { landNames, terrain } from "./arms.ts";
import { Swords } from "lucide-react";

type Props = {
  s: Game;
  update: (fn: (g: Game) => string, msg?: string, close?: boolean) => void;
};
const hints: Record<Tactic, string> = {
  正面迎击: "会齐后径直迎击，最省时间。城外作战没有城墙掩护。",
  设伏: "多用一日布伏。山地、关隘易于隐蔽。若被识破，前六刻战力降低。",
  侧翼包抄:
    "多用一日部署，两处驻地同时出兵。按最晚一路计时，前六刻战力提高 25%。",
  绕后断粮: "多用两日迂回。得手可焚去七日军粮，切断补给。即使撤兵，效果仍在。",
  声东击西: "多用一日佯动，诱使敌将分兵。统率和准确情报有助于骗过对手。",
};
function Orders({ s, r, update }: { r: Invasion } & Props) {
  const opts = suggestions(s, r),
    target = r.target;
  const [t, select] = useState<Tactic>("正面迎击");
  const [key, pick] = useState(opts[0]?.key);
  const [camps, set] = useState(() =>
    opts
      .filter((o) => o.rows.length)
      .slice(0, 1)
      .map((o) => ({ source: o.rows[0].source, value: String(o.count) })),
  );
  const candidates = s.officers
    .flatMap((_, i) => (available(s, i) ? [i] : []))
    .sort((a, b) => s.officers[b].skill - s.officers[a].skill);
  const [leader, appoint] = useState(
    candidates.find((i) => i !== 0) ?? candidates[0] ?? -1,
  );
  const legion = s.legions.find((a) => a.banner.id === key);
  const rows = legion
    ? []
    : camps.map((u) => ({
        source: u.source,
        count: /^\d+$/.test(u.value) ? +u.value : 0,
      }));
  const general = legion?.leader ?? leader;
  const plan = fieldPlan(s, r, t, rows, key);
  const error = plan.error || (general < 0 ? "暂无可用主将" : "");
  const choices = opts.filter((o) => o.rows.length);
  const next =
    choices.find(
      (o) =>
        !camps.some((u) => u.source === o.rows[0].source) &&
        (!camps.length ||
          o.origin !==
            choices.find((q) => q.rows[0].source === camps[0].source)?.origin),
    ) ?? choices.find((o) => !camps.some((u) => u.source === o.rows[0].source));
  return (
    <section className="field-orders">
      <div className="field-tactics">
        {tactics.map((name) => (
          <button
            key={name}
            aria-pressed={t === name}
            onClick={() => select(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <small>{hints[t]}</small>
      <label>
        部队
        <select
          aria-label="野战部队"
          value={key ?? ""}
          onChange={(e) => pick(e.target.value ? +e.target.value : undefined)}
        >
          <option value="">从各营点兵</option>
          {opts
            .filter((o) => o.key !== undefined)
            .map((o) => (
              <option key={o.key} value={o.key}>
                {o.title} · {o.days}日
              </option>
            ))}
        </select>
      </label>
      {legion ? (
        <small>{s.cities[legion.city].name}整团出动，保留番号与将领。</small>
      ) : (
        <>
          <label>
            主将
            <select
              aria-label="野战主将"
              value={leader}
              onChange={(e) => appoint(+e.target.value)}
            >
              {candidates.map((i) => (
                <option key={i} value={i}>
                  {s.officers[i].name}
                  {i === 0 ? "（亲征）" : ""} · {shortStats(s, i)}
                </option>
              ))}
            </select>
          </label>
          {camps.map(({ source, value }, i) => (
            <div className="field-camp" key={i}>
              <select
                aria-label={"截击兵源" + (i + 1)}
                value={source}
                onChange={(e) =>
                  set(
                    camps.map((u, j) =>
                      i === j
                        ? {
                            source: +e.target.value,
                            value: String(
                              choices.find(
                                (o) => o.rows[0].source === +e.target.value,
                              )!.count,
                            ),
                          }
                        : u,
                    ),
                  )
                }
              >
                {choices.map((o) => (
                  <option
                    key={o.rows[0].source}
                    value={o.rows[0].source}
                    disabled={camps.some(
                      (u, j) => j !== i && u.source === o.rows[0].source,
                    )}
                  >
                    {o.title} · {o.days} 日
                  </option>
                ))}
              </select>
              <div>
                <input
                  aria-label={"截击人数" + (i + 1)}
                  inputMode="numeric"
                  maxLength={9}
                  value={value}
                  onChange={(e) =>
                    set(
                      camps.map((u, j) =>
                        i === j ? { source, value: e.target.value } : u,
                      ),
                    )
                  }
                />
                <span> / {fmt(strength(s, source))} 人</span>
                {camps.length > 1 && (
                  <button onClick={() => set(camps.filter((_, j) => j !== i))}>
                    移除
                  </button>
                )}
              </div>
            </div>
          ))}
          {next && (
            <button
              className="wide"
              onClick={() =>
                set([
                  ...camps,
                  { source: next.rows[0].source, value: String(next.count) },
                ])
              }
            >
              ＋ 增调一营
            </button>
          )}
        </>
      )}
      {error ? (
        <small className="caution">{error}</small>
      ) : (
        <div className="field-preview">
          <b>{dual(s, plan.met)} · 城外接战</b>
          <br />
          集结 {plan.muster - s.day} 日 · 距敌抵城还余 {r.arrival - plan.met} 日
          <br />
          合兵 {fmt(plan.count)} 人 · 行军粮 {fmt(plan.cost)} 石
          {legion ? (
            <Ratings s={s} a={legion} />
          ) : (
            <Ratings
              s={s}
              staff={{ leader: general, deputies: [], generals: [] }}
              counts={musterPlan(s, target, rows, 1000, true).counts}
              title="截击预估"
            />
          )}
        </div>
      )}
      <button
        className="wide teal"
        disabled={!!error}
        onClick={() =>
          update(
            (g) => intercept(g, target, t, general, rows, key),
            "机动军令已发",
          )
        }
      >
        下令{t} · {s.cities[target].name}
      </button>
    </section>
  );
}
function Road({ s, r, update }: Props & { r: Invasion }) {
  const [opened, toggle] = useState(false);
  const info = brief(s, r),
    f = rescueFor(s, r),
    m = r.march!,
    id = r.target,
    city = s.cities[id].name;
  return (
    <section className="watch-line" id={"road-" + id}>
      <div className="field-heading">
        <strong>
          {realmName(s, r.owner)} → {city}
        </strong>
        <b>
          {landNames[terrain(id)]} · 余 {r.arrival - s.day} 日
        </b>
      </div>
      <div className="field-road">
        <span>{s.cities[r.origin].name}</span>
        <i>
          <em style={{ left: 10 * (s.day - r.departed) + "%" }} />
          {f?.sortie && (
            <b style={{ left: (f.arrival - r.departed) * 10 + "%" }}>⚔</b>
          )}
        </i>
        <span>{city}</span>
      </div>
      <b>
        {info.leader} · {info.range} 人
      </b>
      <small>
        {info.exact
          ? "军情已核实 · 敌粮约 " + m.food + " 日 · 士气 " + m.will
          : "可信度 " + info.confidence + "% · 谨防敌军虚报设伏"}
        {m.cut ? " · 粮道已断" : ""}
        {m.cleared ? " · 已清野" : ""}
      </small>
      {info.exact &&
        s.officers.map((o, i) =>
          o.id === r.leader ? (
            <small key={i}>
              敌将 {o.name} · {shortStats(s, i)}
            </small>
          ) : null,
        )}
      <OrdersHint s={s} r={r} />
      <div className="field-actions">
        {!info.exact && (
          <button
            disabled={!s.points || s.money < 120}
            onClick={() => update((g) => scout(g, id), "斥候已核实军情")}
          >
            侦察 · 120 两
          </button>
        )}
        {!m.cleared && (
          <button
            disabled={!s.points}
            onClick={() => {
              if (
                confirm(
                  "坚壁清野将消耗一令，" +
                    city +
                    "民心减 4、富裕减 3，敌军围城耗粮翻倍，不能就地补给。确定？",
                )
              )
                update((g) => clearFields(g, id), "坚壁清野");
            }}
          >
            坚壁清野
          </button>
        )}
      </div>
      {f?.sortie ? (
        <>
          <p className="field-preview">
            {s.officers[f.leader].name} · {f.sortie.tactic} · {fmt(f.start)} 人
            <br />
            {dual(s, f.arrival)} 预计交锋
          </p>
          <Ratings s={s} a={f} />
          <button
            className="wide"
            onClick={() => {
              if (confirm("已拨行军粮不退，撤回此路部队？"))
                update((g) => recallSortie(g, id), "已撤回");
            }}
          >
            撤回截击部队
          </button>
        </>
      ) : (
        <>
          <button
            className="wide teal"
            aria-expanded={opened}
            onClick={() => toggle(!opened)}
          >
            {opened ? "收起军令" : "调兵截击"} · {city}
          </button>
          {opened && (
            <Orders
              key={s.rescues.length + "-" + s.day}
              s={s}
              r={r}
              update={update}
            />
          )}
        </>
      )}
    </section>
  );
}
export function Maneuvers({ s, update }: Props) {
  const roads = s.invasions.filter((r) => r.march && r.arrival > s.day);
  if (!roads.length) return null;
  return (
    <section className="watch-desk career-book maneuvers">
      <div className="watch-banner">
        <div>
          <b>
            <Swords size={18} /> 军团机动 · {roads.length} 路
          </b>
        </div>
        政令 {s.points} ·{fmt(s.money)} 两 · 粮 {fmt(s.grain)} 石
        <div>侦察、清野各用一令。红点标敌军，交剑处为预计接战地点。</div>
      </div>
      {roads.map((r) => (
        <Road s={s} r={r} key={r.departed + "-" + r.target} update={update} />
      ))}
    </section>
  );
}
