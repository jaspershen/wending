import { approximate } from "./recon.ts";
import { dual } from "./era.ts";
import { useState } from "react";
import { Swords, ChevronRight } from "lucide-react";
import {
  type Game,
  available,
  fmt,
  stagingSites,
  musterPlan,
  objectives,
} from "./game.ts";
import { type Schism, conflict, origins, warPower } from "./schism-state.ts";
import {
  provinces,
  survivors,
  operations,
  objection,
  intervene,
  options,
  corps,
  type Order,
} from "./schisms.ts";
import { monarch, realmName } from "./foreign.ts";
import { court } from "./foreign-state.ts";
import { domestic, foreignStaff } from "./command.ts";
import { courtSeat } from "./war.ts";
import { inks } from "./realms.ts";

const active = (s: Game) => s.schisms.wars.filter((w) => w.ended === -1);
export function SchismLink({
  s,
  open,
  id,
}: {
  s: Game;
  open: () => void;
  id?: number;
}) {
  if (
    s.side !== 7 ||
    (id !== undefined &&
      !conflict(s, id) &&
      !origins.includes(id) &&
      !domestic(id))
  )
    return null;
  const n = active(s).length,
    a = s.schisms.warnings.length;
  return (
    <button className="wide watch-link" onClick={open}>
      <Swords size={18} />
      <b>内战与干涉</b>
      <span>{n ? n + " 国内战" : a ? a + " 国将变" : "联络诸镇"}</span>
      <ChevronRight size={16} />
    </button>
  );
}
type Props = {
  s: Game;
  initial: number;
  update: (f: (g: Game) => string, ok: string) => void;
  inspect: (id: number) => void;
  deploy: (i: number) => void;
  locate: (i: number) => void;
};
function Issue({
  s,
  order,
  update,
}: {
  s: Game;
  order: Order;
  update: Props["update"];
}) {
  const plan = operations[order.kind],
    error = objection(s, order);
  return (
    <div>
      <small>{plan.detail}</small>
      <button
        className="wide teal"
        disabled={!!error}
        onClick={() =>
          update((g) => intervene(g, order), "诏令已发 · " + plan.name)
        }
      >
        {error ||
          plan.name +
            (plan.cost ? " · " + fmt(plan.cost) + " 两" : "") +
            (plan.grain ? " · " + plan.grain + " 石" : "") +
            " · 1 政令"}
      </button>
    </div>
  );
}
function Campaign({
  s,
  id,
  update,
}: {
  s: Game;
  id: number;
  update: Props["update"];
}) {
  const [enemy, target] = useState(-1),
    [city, site] = useState(-1),
    [chief, leader] = useState(-1),
    [count, troops] = useState(10000);
  const rivals = options(s, id).sort(
    (a, b) => stagingSites(s, b.id).length - stagingSites(s, a.id).length,
  );
  const opponent =
    rivals.find((p) => p.id === enemy)?.id ?? rivals[0]?.id ?? -1;
  const sites = stagingSites(s, opponent);
  const generals = s.officers
    .flatMap((o, i) => (i > 0 && available(s, i) ? [i] : []))
    .sort((i, j) => s.officers[j].skill - s.officers[i].skill);
  const order = {
    kind: 4,
    id,
    enemy: opponent,
    site: sites.includes(city) ? city : sites[0],
    leader: generals.includes(chief) ? chief : generals[0],
    troops: count,
  };
  const plan = corps(s, order);
  const muster = plan.rows.length ? musterPlan(s, plan.site, plan.rows) : null;
  return (
    <div className="schism-form">
      <label>
        攻打
        <select value={opponent} onChange={(e) => target(+e.target.value)}>
          {rivals.map((p) => (
            <option key={p.id} value={p.id}>
              {realmName(s, p.id)}
              {s.wars[p.id] ? " · 交战中" : " · 将宣战"}
            </option>
          ))}
        </select>
      </label>
      {sites.length > 0 && (
        <>
          <label>
            集结
            <select value={plan.site} onChange={(e) => site(+e.target.value)}>
              {sites.map((i) => (
                <option key={i} value={i}>
                  {s.cities[i].name}
                </option>
              ))}
            </select>
          </label>
          <label>
            主将
            <select
              value={plan.leader}
              onChange={(e) => leader(+e.target.value)}
            >
              {generals.map((i) => (
                <option key={i} value={i}>
                  {s.officers[i].name} · 统率 {s.officers[i].skill}
                </option>
              ))}
            </select>
          </label>
          <label>
            兵力
            <select value={count} onChange={(e) => troops(+e.target.value)}>
              {[5000, 10000, 20000, 30000].map((i) => (
                <option key={i} value={i}>
                  {fmt(i)} 人
                </option>
              ))}
            </select>
          </label>
          {muster && !muster.error && (
            <small>
              亲军、禁军、城防军各 {muster.counts.map(fmt).join(" / ")} 人，
              {dual(s, Math.max(...muster.routes.map((r) => r.arrival)))}{" "}
              会齐。期限 180 日，可在军务中改令。
            </small>
          )}
        </>
      )}
      <Issue s={s} order={order} update={update} />
    </div>
  );
}
function Line({
  s,
  w,
  initial,
  inspect,
  deploy,
  locate,
  update,
}: Props & { w: Schism }) {
  const [focus, choose] = useState(initial),
    [action, act] = useState(1);
  const rows = survivors(s, w);
  const id =
    rows.find((p) => p.id === focus)?.id ??
    rows.find((p) => p.id === w.backed)?.id ??
    rows[0]?.id;
  const p = rows.find((r) => r.id === id);
  if (!p) return null;
  const seat = courtSeat(s, id),
    targets = objectives(s, id);
  return (
    <>
      <div className="watch-line">
        <div className="watch-title">
          <b>{realmName(s, w.origin)}内战</b>
          <small>已历 {s.day - w.start} 日</small>
        </div>
        <div className="schism-strip">
          {rows.map((r) => (
            <span
              style={{
                background: inks[r.id],
                flex: provinces(s, r.id).length,
              }}
              key={r.id}
            />
          ))}
        </div>
        {rows.map((r) => {
          const towns = provinces(s, r.id);
          return (
            <button
              className="schism-party"
              aria-pressed={r.id === id}
              key={r.id}
              onClick={() => {
                choose(r.id);
                act(1);
              }}
            >
              <span>
                <b style={{ color: inks[r.id] }}>{realmName(s, r.id)}</b>　
                {monarch(s, r.id)}
              </span>
              <strong>{towns.length} 州</strong>
              <small>
                守军{" "}
                {approximate(towns.reduce((n, i) => n + s.cities[i].guards, 0))}{" "}
                · 折损 {fmt(r.loss)}
              </small>
              <small>
                {w.client === r.id
                  ? "已约称臣"
                  : s.wars[r.id]
                    ? "与宋交战"
                    : w.backed === r.id
                      ? "宋援"
                      : "支持 " + r.support}
              </small>
            </button>
          );
        })}
        <div className="watch-title">
          <b>{realmName(s, id)}军情</b>
          <button onClick={() => inspect(id)}>查看势力 ›</button>
        </div>
        <small>
          统兵{" "}
          {foreignStaff(s, id)
            .map((t) => s.officers[t.id].name)
            .join("、") || (seat >= 0 ? "国主亲领" : "偏将")}{" "}
          · 对宋支持 {p.support}
        </small>
        <small>
          白银 {fmt(p.money)} 两 · 粮 {fmt(p.grain)} 石 · 军备 {p.arms}
        </small>
        <small>
          战力 {Math.round(warPower(s, id) * 100)}% · 交战{" "}
          {options(s, id)
            .map((t) => realmName(s, t.id))
            .join("、") || "暂无"}
        </small>
        <div className="schism-actions">
          {seat >= 0 && (
            <button onClick={() => locate(seat)}>
              定位{s.cities[seat].name}
            </button>
          )}
          {targets.length > 0 && (
            <button onClick={() => deploy(targets[0])}>
              攻取{s.cities[targets[0]].name}
            </button>
          )}
        </div>
      </div>
      <div className="watch-line">
        <div className="watch-title">
          <b>{action === 3 ? "调停各方" : "支持 · " + realmName(s, id)}</b>
        </div>
        <div className="schism-actions">
          {[1, 2, 4, 3].map((i) => (
            <button
              key={i}
              className={action === i ? "teal" : ""}
              onClick={() => act(i)}
            >
              {operations[i].name}
            </button>
          ))}
        </div>
        {action === 4 ? (
          <Campaign s={s} id={id} update={update} key={id} />
        ) : (
          <Issue s={s} order={{ kind: action, id }} update={update} />
        )}
      </div>
      <small>
        可保持观望。选定一方援助后，该方存续期间不能改援他方。钱粮与扶立每隔 30
        日可办一次。战损只计本次内战，调停不终止大宋的战争。
      </small>
    </>
  );
}
export function SchismDesk(props: Props) {
  const { s, initial, deploy, update } = props,
    z = s.schisms;
  const wars = active(s),
    live = conflict(s, initial);
  const [mode, tab] = useState(
    domestic(initial) ? 2 : live || wars.length || z.warnings.length ? 0 : 1,
  );
  const [pick, select] = useState(live?.origin ?? initial);
  const w = wars.find((r) => r.origin === pick) ?? wars[0];
  const choices = origins.filter(
    (id) =>
      provinces(s, id).length &&
      !z.wars.some((x) => x.origin === id) &&
      !z.warnings.some((t) => t.origin === id),
  );
  const origin = choices.includes(pick)
    ? pick
    : choices.includes(3)
      ? 3
      : choices[0];
  const local = s.wars.flatMap((v, i) => (v && domestic(i) ? [i] : []));
  return (
    <section className="watch-desk">
      <div className="watch-banner">
        <div>
          <b>
            内战 {wars.length} · 宋境起兵 {local.length}
          </b>
          <span>声望 {s.glory}</span>
        </div>
        <div>
          白银 {fmt(s.money)} 两　粮 {fmt(s.grain)} 石　政令 {s.points}
        </div>
      </div>
      <div className="tabs">
        {["战局", "策动", "平叛", "纪事"].map((n, i) => (
          <button
            key={i}
            className={mode === i ? "teal" : ""}
            onClick={() => tab(i)}
          >
            {n}
          </button>
        ))}
      </div>
      {mode <= 1 &&
        z.warnings.map((t) => (
          <div className="watch-line critical" key={t.origin}>
            <b>{realmName(s, t.origin)}诸镇异动</b>
            <small>
              {dual(s, t.due)} 见分晓，尚余 {t.due - s.day} 日。
              {t.instigated ? "宗室已得宋援。" : "新政权未稳。"}
            </small>
          </div>
        ))}
      {mode === 0 &&
        (!w ? (
          <div className="watch-line">
            暂无内战。可去「策动」联络宗室，或静候列国生变。
          </div>
        ) : (
          <>
            {wars.length > 1 && (
              <div className="schism-form">
                <label>
                  战局
                  <select
                    value={w.origin}
                    onChange={(e) => select(+e.target.value)}
                  >
                    {wars.map((r) => (
                      <option key={r.origin} value={r.origin}>
                        {realmName(s, r.origin)}内战
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <Line {...props} key={w.origin} w={w} />
          </>
        ))}
      {mode === 1 && (
        <div className="watch-line schism-form">
          <b>联络地方势力</b>
          <small>
            政变后或君威衰微时，地方可能自行起兵。也可主动策动一次分裂。至少保有三州，京师与交战中的州不参与。
          </small>
          {origin ? (
            <>
              <label>
                目标
                <select
                  value={origin}
                  onChange={(e) => select(+e.target.value)}
                >
                  {choices.map((id) => (
                    <option key={id} value={id}>
                      {realmName(s, id)} · {provinces(s, id).length} 州
                    </option>
                  ))}
                </select>
              </label>
              <div>
                国主 {monarch(s, origin)}　君威 {court(s, origin)?.mandate}
              </div>
              <Issue s={s} update={update} order={{ kind: 0, id: origin }} />
              <small>
                国土较广时可能有两方割据。若局势变化导致起兵失败，使费不退。分裂后到「战局」选择继续援助或派军干涉。
              </small>
            </>
          ) : (
            <p>暂无可联络的势力。</p>
          )}
        </div>
      )}
      {mode === 2 && (
        <>
          <div className="watch-line">
            若宫变或未立储便驾崩，失位的成年皇子可能获低忠将领拥立。邻国可出兵接济叛军。
            {!local.length && "当前宋境安定。"}
          </div>
          {local.map((id) => {
            const r = z.domestic.find((t) => t.id === id),
              t = objectives(s, id)[0];
            return (
              <div key={id} className="watch-line">
                <b>
                  {realmName(s, id)} {r?.prince && "· 拥立" + r.prince}
                </b>
                <small>
                  {provinces(s, id)
                    .map((i) => s.cities[i].name)
                    .join("、")}{" "}
                  ·{" "}
                  {r && r.patron >= 0
                    ? realmName(s, r.patron) + "接济"
                    : "未见外援"}
                </small>
                {r && r.patron >= 0 && (
                  <Issue s={s} order={{ kind: 5, id }} update={update} />
                )}
                {t !== undefined && (
                  <button className="wide" onClick={() => deploy(t)}>
                    出兵平叛 · {s.cities[t].name}
                  </button>
                )}
              </div>
            );
          })}
        </>
      )}
      {mode === 3 && (
        <div className="watch-line">
          <b>内战纪事</b>
          {!z.news.length && <small>尚无变局。</small>}
          {z.news.map((n, i) => (
            <div key={i} className="court-news">
              <small>{dual(s, n.day)}</small>
              {n.text}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
