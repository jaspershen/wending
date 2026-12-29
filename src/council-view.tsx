import { compareIncome } from "./council.ts";
import { routeDays } from "./arms.ts";
import { useState } from "react";
import {
  balance,
  readBook,
  seatsOfPower,
  mandates,
  empower,
  verdict,
  pave,
  relay,
  dispatchGroup,
  palaces,
  patron,
  readiness,
  sponsor,
} from "./council.ts";
import {
  type Game,
  fmt,
  fieldCounts,
  sum,
  travel,
  date,
  links,
} from "./game.ts";
import { at, profile } from "./civil.ts";
import { member } from "./theaters.ts";
import { roadTo } from "./supply.ts";
import { realmName } from "./foreign.ts";
import { link } from "./careers.ts";
type Props = { s: Game; update: (f: (g: Game) => string, msg: string) => void };
export function Mandates({
  s,
  update,
  appoint,
  orders,
}: { appoint: () => void; orders: () => void } & Props) {
  const z = readBook(s),
    [i, pick] = useState(
      Math.max(
        0,
        z.grants.findIndex((a) => a.ask),
      ),
    );
  return (
    <section className="edict">
      <header>
        <small>中书门下 · 分权理政</small>
        <strong>{z.grants.filter((x) => x.enabled).length} / 4 已授权</strong>
        <p>各职按年限银，改令不清零。下任沿用本职权限，可随时收回。</p>
      </header>
      <div className="tabs">
        {seatsOfPower.map((t, j) => (
          <button
            key={j}
            className={i === j ? "teal" : ""}
            onClick={() => pick(j)}
          >
            {t}
            {z.grants[j].ask ? " !" : ""}
          </button>
        ))}
      </div>
      <Grant key={i} {...{ s, update, i, appoint, orders }} />
      <h3>代办簿</h3>
      {z.news.length === 0 ? (
        <p>尚无诏令。未授权时，原有州政、战区与购粮设置照常运作。</p>
      ) : (
        z.news.map((n, j) => (
          <p key={j}>
            <small>{date(n.day)}</small> {n.text}
          </p>
        ))
      )}
    </section>
  );
}
function Grant({
  s,
  update,
  i,
  appoint,
  orders,
}: Props & { i: number; appoint: () => void; orders: () => void }) {
  const a = readBook(s).grants[i],
    seat = seatsOfPower[i],
    o = at(s, seat),
    person = o ? profile(s, o.name) : null;
  const [limit, set] = useState(String(a.cap)),
    [men, count] = useState(String(a.men));
  return (
    <section>
      <h3>
        {o?.name ?? (i === 3 ? "各战区主帅" : "尚未任命")} ·{" "}
        {a.enabled
          ? i !== 3 && !person
            ? "待补任"
            : a.ask
              ? "待裁决"
              : "代办中"
          : "未授权"}
      </h3>
      {person ? (
        <small>
          政务 {person.politics} · 理财 {person.finance} · 清廉 {person.honest}{" "}
          · 忠诚 {person.loyal}
        </small>
      ) : (
        <button className="wide" onClick={i === 3 ? orders : appoint}>
          {i === 3 ? "战区授权与调兵上限" : "前往任命"}
        </button>
      )}
      <p>
        {i === 3 ? "每五日" : "每月初一"} · {mandates[i]}。
        {
          [
            "只批安民、屯田与建设，急奏留御批。",
            "训练未满 90 先整训，达标后募兵。",
            "每次购粮取决于理财、品行与剩余额度。",
            "限营粮不足五日、无在途粮队的战区前军，仍受战争预算约束。",
          ][i]
        }
      </p>
      <label>
        年限银（两）
        <input
          aria-label="年限银"
          type="number"
          min={a.spent}
          value={limit}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {i === 1 && (
        <label>
          年募兵上限
          <input
            type="number"
            min={a.raised}
            value={men}
            onChange={(e) => count(e.target.value)}
          />
        </label>
      )}
      <small>
        已用 {fmt(a.spent)} / {fmt(a.cap)} 两
        {i === 1 ? " · 已募 " + fmt(a.raised) + " 人" : ""}
        。不得突破国库留银或七日常粮底线。忠诚低于 50 暂停。
      </small>
      {a.ask && <p className="caution">请旨 · {a.ask}</p>}
      <button
        className="wide teal"
        disabled={!limit || !men}
        onClick={() =>
          update((g) => empower(g, i, true, +limit, +men), seat + "授权已生效")
        }
      >
        {a.enabled ? "修订授权" : "颁诏授权"}
      </button>
      {a.enabled && (
        <button
          className="wide"
          onClick={() =>
            update((g) => empower(g, i, false, a.cap, a.men), "已收回授权")
          }
        >
          收回授权
        </button>
      )}
    </section>
  );
}
export function Forecast({
  s,
  extra = 0,
  grain = 0,
}: {
  s: Game;
  extra?: number;
  grain?: number;
}) {
  const p = balance(s, extra, grain),
    alt = compareIncome(s);
  return (
    <details className="edict" open={p.start < 0 || p.net < 0}>
      <summary>
        未来三十日 · {p.net >= 0 ? "常项余" : "常项缺"}银 {fmt(Math.abs(p.net))}{" "}
        两
      </summary>
      <p>
        预计收入 {fmt(p.income)} · 军饷官俸及治理 {fmt(p.fixed)} · 军需{" "}
        {fmt(p.war)} · 常粮折银 {fmt(p.food)}
      </p>
      <p>
        到期本息及欠饷 {fmt(p.obligations)} 两。
        {extra ? "预留本次出兵用银与缺粮购入费用后，" : ""}可用 {fmt(p.start)}{" "}
        两。
        {p.start < 0
          ? "现银不足，请先筹资。"
          : p.months === null
            ? "常项可维持收支。"
            : "按此缺口约可支撑 " + fmt(p.months) + " 个整月。"}
      </p>
      {alt && (
        <p>
          若从「府库 → 开源筹粮」免本开办{alt.free.join("、")}，常项预计每月
          {alt.net < 0 ? "缺" : "余"}银 {fmt(Math.abs(alt.net))} 两，需{" "}
          {alt.free.length} 令。
        </p>
      )}
      <small>
        按下次征收、当前兵额及年内日均军需估算，常粮按补回日耗计算。未计临时缴获、后续扩军与税率变化。
      </small>
    </details>
  );
}
export function Review({ s }: { s: Game }) {
  const z = readBook(s),
    v = verdict(s),
    [i, set] = useState(0);
  const a = [v, ...z.history],
    m = a[i] ?? v,
    prev = a[i + 1];
  const delta = (n: number) =>
    n ? "（" + (n > 0 ? "+" : "") + fmt(n) + "）" : "";
  return (
    <details className="edict">
      <summary>
        帝王考评 · {v.score} 分　
        {v.score >= 85
          ? "治世"
          : v.score >= 70
            ? "守成"
            : v.score >= 55
              ? "待振"
              : "多艰"}
      </summary>
      <select
        aria-label="历年国势"
        value={i}
        onChange={(e) => set(+e.target.value)}
      >
        {a.map((x, k) => (
          <option key={k} value={k}>
            {k ? date(x.day) : "当今"} · {x.name} · {x.score} 分
          </option>
        ))}
      </select>
      <p>
        辖 {m.towns} 州{prev && delta(m.towns - prev.towns)} · 人口{" "}
        {fmt(m.people)} · 兵力 {fmt(m.army)} · 胜绩 {m.wins}
      </p>
      <p>
        库银 {fmt(m.money)}
        {prev && delta(m.money - prev.money)} 两 · 粮 {fmt(m.grain)} 石 · 民心{" "}
        {m.love} · 声望 {m.glory}
      </p>
      <small>
        民心三成、声望二成半、军心与疆域各一成半，余看粮饷。每年正月初一存一次，保留百年。旧档从接续后记录。
      </small>
      <h3>战场复盘</h3>
      {z.minutes.length ? (
        z.minutes.map((n, j) => (
          <p key={j}>
            <small>{date(n.day)}</small> {n.text}
          </p>
        ))
      ) : (
        <small>此后战斗结束会留下最近三十六份记录。</small>
      )}
    </details>
  );
}
export function Palace({ s, update }: Props) {
  const z = readBook(s),
    [k, set] = useState(z.palace || 1),
    [name, pick] = useState(z.ward || s.house.children[0]?.name || "");
  if (s.side !== 7 || !s.house.children.length) return null;
  return (
    <details className="edict">
      <summary>
        后宫与储位 ·{" "}
        {z.ward ? palaces[z.palace] + " 扶持" + z.ward : "尚未偏立"}
      </summary>
      <p>
        后宫三席为游戏设定。每季可议一次。委托内廷抚育需六百两与一令，相应课业加一。受扶持者继位时将领忠诚额外
        +2，旁人继位则 −2。撤回只耗一令。
      </p>
      <select
        aria-label="内廷教养"
        value={k}
        onChange={(e) => set(+e.target.value)}
      >
        {palaces.map((p, i) => (
          <option key={i} value={i}>
            {p}
            {i ? ["", " · 政务", " · 兵法", " · 经义"][i] : ""}
          </option>
        ))}
      </select>
      {!!k && (
        <select
          aria-label="抚育皇子"
          value={name}
          onChange={(e) => pick(e.target.value)}
        >
          {s.house.children.map((c) => (
            <option key={c.name}>{c.name}</option>
          ))}
        </select>
      )}
      <button
        className="wide teal"
        disabled={
          (z.audience >= 0 && s.day < z.audience + 90) || (!k && !z.ward)
        }
        onClick={() => update((g) => patron(g, k, name), "内廷奉旨")}
      >
        {z.audience >= 0 && s.day < z.audience + 90
          ? date(z.audience + 90) + " 再议"
          : k
            ? "委托抚育"
            : "撤回扶持"}
      </button>
    </details>
  );
}
export function Sponsor({
  s,
  update,
  id,
  peer,
}: Props & { id: number; peer: number }) {
  const pair = s.courtBook?.pair;
  if (pair)
    return (
      <p>
        保举中 · {s.officers[pair.i].name}举{s.officers[pair.j].name}，
        {date(pair.due)}考功。
      </p>
    );
  return (
    <details className="edict">
      <summary>同僚保举 · 交情 {link(s, id, peer)?.score ?? 0}</summary>
      <small>
        交情达 12 可保举一人。九十日内获新功则两人交情 +10，忠诚各升 3、4
        点。未获功则交情 −5、举主忠诚 −2。离任作罢。
      </small>
      <button
        className="wide"
        onClick={() => update((g) => sponsor(g, id, peer), "已记入国史")}
      >
        {s.officers[id].name}保举{s.officers[peer]?.name} · 一令
      </button>
    </details>
  );
}
export function AtlasOrders({
  s,
  update,
  city,
  defend,
  locate,
}: Props & { city: number; defend: () => void; locate: (i: number) => void }) {
  const [ids, choose] = useState<number[]>([]),
    [confirm, ask] = useState(false),
    c = s.cities[city],
    own = c.owner === s.side;
  const threat = s.invasions.find((x) => x.target === city),
    route = roadTo(s, city),
    supply = s.fronts.find((b) => b.target === city)?.train,
    info = readiness(s, city);
  const troops = s.legions
    .filter(
      (a) =>
        !a.wing &&
        a.ready <= s.day &&
        !a.retreat &&
        !member(s, a.banner.id) &&
        a.city !== city,
    )
    .sort((a, b) => travel(a.city, city) - travel(b.city, city));
  return (
    <section className="edict">
      <header>
        <small>
          {realmName(s, c.owner)} · {own ? "本境" : "境外"}
        </small>
        <strong>
          {c.name} · {links[city].length} 条邻接道路
        </strong>
        <p>
          {city === info.capital
            ? "京师"
            : route.days
              ? "京师粮道 " +
                route.days +
                " 日 · " +
                route.path.map((i) => s.cities[i].name).join(" → ")
              : "暂无直通京师的粮道"}
        </p>
        {supply && (
          <p>
            营粮 {fmt(supply.stock)} 石 ·{" "}
            {supply.convoy
              ? "粮队还有 " + supply.convoy.left + " 日抵达"
              : "无粮队在途"}
          </p>
        )}
      </header>
      {threat && (
        <button className="red wide" onClick={defend}>
          敌军来袭 · 查看截击与救援
        </button>
      )}
      {own && (
        <details>
          <summary>驿路 · {relay(s, city) ? "已设驿" : "尚未设驿"}</summary>
          <small>
            每处驿站减少途经军粮损耗 2 个百分点，途经商路月税加 12
            两。失守后停用。
          </small>
          {!relay(s, city) && (
            <button
              className="wide"
              onClick={() => update((g) => pave(g, city), "驿站已设")}
            >
              设驿 · 一令及 1,200 两
            </button>
          )}
        </details>
      )}
      <h3>
        {own ? "调集军团" : "进攻军团"} · {troops.length} 支可选
      </h3>
      <small>
        {own
          ? "可勾选多军，命令将中止各军原有任务。遇袭请另下救援令。"
          : "须先宣战。单军攻城，多军协同请在战区安排会战。"}
        仅列未编入战区的待命军团。
      </small>
      {troops.map((a) => (
        <label className="corps-order" key={a.banner.id}>
          <input
            type="checkbox"
            checked={ids.includes(a.banner.id)}
            onChange={(e) => {
              ask(false);
              choose(
                e.target.checked
                  ? own
                    ? [...ids, a.banner.id]
                    : [a.banner.id]
                  : ids.filter((x) => x !== a.banner.id),
              );
            }}
          />
          <span>
            <b>
              {a.banner.name} · {fmt(sum(fieldCounts(a)))} 人
            </b>
            <small>
              {s.officers[a.leader]?.name} · {s.cities[a.city].name} · 路程约{" "}
              {own ? travel(a.city, city) : routeDays(s, a, city)} 日
            </small>
          </span>
        </label>
      ))}
      {!!troops.length && (
        <button
          className="teal wide"
          disabled={!ids.length}
          onClick={() => {
            if (!confirm) return ask(true);
            update((g) => dispatchGroup(g, ids, city), "军令已发");
            ask(false);
            choose([]);
          }}
        >
          {confirm
            ? "确认向" + c.name + "下令"
            : (own ? "移驻" : "进攻") + " · " + ids.length + " 支军团"}
        </button>
      )}
      <h3>邻接州府 · {info.neighbors.length} 处外境</h3>
      <div className="ov-grid">
        {links[city].map((i) => (
          <button key={i} onClick={() => locate(i)}>
            {s.cities[i].name} · {travel(i, city)} 日
          </button>
        ))}
      </div>
    </section>
  );
}
