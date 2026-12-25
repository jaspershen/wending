import { MusterRoll } from "./administration.tsx";
import { useState } from "react";
import { Flag, MapPin, Swords, ScrollText, ChevronRight } from "lucide-react";
import {
  PERSONAL,
  post,
  posted,
  isGuard,
  isPost,
  guardSlots,
  configureGuard,
  guardDraft,
  rolls,
  JOINT,
  timings,
  type Timing,
  pendingCount,
  musterPlan,
  type Contingent,
  type Move,
  campLabel,
  remnants,
  readyCount,
  redirectPlan,
  formation,
  battleCounts,
  fieldArmy,
  available,
  CENTRAL,
  capital,
  station,
  strength,
  campName,
  totalArmy,
  transfer,
  reinforce,
  redirect,
  moveLabel,
  date,
  isAid,
  command,
  council,
  declareWar,
  factions,
  fmt,
  modes,
  near,
  reason,
  relocate,
  stage,
  start,
  stances,
  styles,
  sum,
  travel,
  type Front,
  type Game,
} from "./game.ts";
import { inks, realms } from "./realms.ts";
type Props = {
  s: Game;
  update: (
    effect: (g: Game) => string | void,
    msg?: string,
    close?: boolean,
  ) => void;
};
type Navigate = Props & {
  locate: (i: number) => void;
  deploy: (i: number) => void;
};
const names = (s: Game, b: Front) =>
  s.officers[b.leader].name +
  (b.deputy < 0 ? "" : " · " + s.officers[b.deputy].name);
function generals(s: Game, exclude: number, allowSelf = false) {
  return s.officers.flatMap((o, i) =>
    i !== exclude && (i !== 0 || allowSelf) && available(s, i) ? [i] : [],
  );
}
function options(s: Game, ids: number[]) {
  return ids.map((i) => {
    const o = s.officers[i];
    return (
      <option value={i} key={i}>
        {o.name} · {styles[o.style]} {o.skill}
      </option>
    );
  });
}
export function Position({ s, update, city }: { city: number } & Props) {
  const [dest, move] = useState(s.cities[city].owner === s.side ? city : s.hq);
  return (
    <section className="station">
      <div>
        <b>
          <Flag size={16} /> {s.side === 7 ? "御驾" : "主帅"}坐镇 ·{" "}
          {s.cities[s.hq].name}
        </b>
        <small>
          {s.hq === 0 ? "开封大营" : "行营"} · 政令 {s.points}/4
        </small>
      </div>
      <div>
        <select
          aria-label="选择坐镇城池"
          value={dest}
          onChange={(e) => move(+e.target.value)}
        >
          {s.cities.map(
            (c, i) =>
              c.owner === s.side && (
                <option key={i} value={i}>
                  {c.name}
                  {i === 0 ? "（京师）" : ""}
                </option>
              ),
          )}
        </select>
        <button
          disabled={s.hq === dest || !s.points}
          onClick={() =>
            update((g) => relocate(g, dest), "已移驻" + s.cities[dest].name)
          }
        >
          移驻 · 1 政令
        </button>
      </div>
      <small>从邻城督战，每日士气 +2。三军仍留在原营。</small>
    </section>
  );
}
function camps(s: Game) {
  return [
    CENTRAL,
    ...s.cities.flatMap((c, i) => (c.owner === s.side ? [i] : [])),
  ];
}
function posts(s: Game) {
  return s.cities.flatMap((c, i) => (c.imperial > 0 ? [post(i)] : []));
}
function muster(s: Game, city: number, min: number) {
  const local = [...posts(s), ...camps(s)]
    .filter((i) => i !== CENTRAL && strength(s, i) >= min)
    .sort(
      (a, b) =>
        travel(station(s, a), city) - travel(station(s, b), city) ||
        strength(s, b) - strength(s, a),
    );
  return [CENTRAL, PERSONAL, ...local].filter((i) => strength(s, i) >= min);
}
function CampOptions({
  s,
  ids,
  city,
  guardDest = false,
}: {
  s: Game;
  ids: number[];
  city?: number;
  guardDest?: boolean;
}) {
  return (
    <>
      {ids.map((i) => (
        <option key={i} value={i}>
          {guardDest && i >= 0
            ? s.cities[i].name + "禁军 · " + fmt(s.cities[i].imperial)
            : campName(s, i) + " · " + fmt(strength(s, i))}
          {city !== undefined ? " · " + travel(station(s, i), city) + "日" : ""}
        </option>
      ))}
    </>
  );
}
function Route({
  s,
  from,
  to,
  rest = false,
}: {
  s: Game;
  from: number;
  to: number;
  rest?: boolean;
}) {
  const days = travel(from, to);
  return (
    <div className="itinerary">
      <div>
        <strong>{s.cities[from].name}</strong>
        <span>{days} 日</span>
        <strong>{s.cities[to].name}</strong>
      </div>
      <small>
        {date(s.day + days)}抵达
        {rest ? " · 休整至" + date(s.day + days + 3) : ""}
      </small>
    </div>
  );
}
function Columns({ s, rows }: { s: Game; rows: Game["moves"] }) {
  return (
    <>
      {rows.map((m, i) => (
        <div className="column-line" key={i}>
          <b>
            {m.kind} ·{" "}
            {m.arrival > s.day
              ? "余 " + (m.arrival - s.day) + " 日"
              : "等候主力"}
          </b>
          <span>{moveLabel(s, m)}</span>
          <ArrivalList s={s} b={m} />
          {m.arrival > s.day && (
            <small>
              {date(m.arrival)}
              {m.kind === "休整" ? "恢复调遣" : "抵达"}
            </small>
          )}
        </div>
      ))}
    </>
  );
}
function GuardPolicy({ s, update }: Props) {
  const [input, setLimit] = useState(String(s.guardLimit)),
    [auto, toggle] = useState(s.autoGuard);
  const cap = Number(input),
    ok = /^\d+$/.test(input) && cap <= 999999999;
  const { total, room, reserved } = guardSlots(s, ok ? cap : s.guardLimit);
  const draft = guardDraft(s, ok ? cap : s.guardLimit);
  const away = total - s.regular - posted(s);
  return (
    <section className="guard-policy">
      <div className="guard-heading">
        <strong>禁军编制</strong>
        <span>
          {fmt(total)} / {fmt(s.guardLimit)} 人
        </span>
      </div>
      <div className="guard-fill">
        <i
          style={{
            width:
              (s.guardLimit
                ? Math.min(100, (100 * total) / s.guardLimit)
                : total
                  ? 100
                  : 0) + "%",
          }}
        />
      </div>
      <div className="guard-breakdown">
        <span>
          京师<b>{fmt(s.regular)}</b>
        </span>
        <span>
          外驻<b>{fmt(posted(s))}</b>
        </span>
        <span>
          出动<b>{fmt(away)}</b>
        </span>
      </div>
      {posts(s).length > 0 && (
        <div className="post-list">
          {posts(s).map((id) => (
            <span key={id}>
              {campName(s, id)} {fmt(strength(s, id))}
            </span>
          ))}
        </div>
      )}
      <details>
        <summary>
          设置编制上限 · 自动补员{s.autoGuard ? "已开启" : "已关闭"}
        </summary>
        <div className="guard-edit">
          <div className="field-action">
            <label htmlFor="guard-limit">编制上限</label>
            <input
              id="guard-limit"
              value={input}
              type="number"
              inputMode="numeric"
              min={0}
              max={999999999}
              onChange={(e) => setLimit(e.target.value)}
            />
            人
          </div>
          <small>
            {!ok
              ? "请输入 0 至 999,999,999 的整数"
              : total + reserved > cap
                ? "调低上限只暂停补员，现有兵力不裁减。"
                : "可补 " +
                  fmt(room) +
                  " 人" +
                  (reserved
                    ? "，另为调入驻军预留 " + fmt(reserved) + " 人"
                    : "") +
                  "。"}
          </small>
          <label className="guard-check">
            <input
              type="checkbox"
              checked={auto}
              onChange={(e) => toggle(e.target.checked)}
            />
            自动补员
          </label>
          <small>
            每旬从京师补入至多 800 人，满额花费 900
            贯。按实际人数扣钱和人口，不耗政令。欠饷、断粮、钱财不足或京师人口不足
            5,000 时暂停。
          </small>
          {auto && ok && (
            <div className="guard-forecast">
              {10 - (s.day % 10)} 日后按当时空额结算。
              {draft.reason
                ? "当前" + draft.reason + "。"
                : "预计补 " +
                  fmt(draft.count) +
                  " 人，耗 " +
                  fmt(draft.cost) +
                  " 贯。"}
            </div>
          )}
          <button
            className="wide teal"
            disabled={!ok || (s.guardLimit === cap && auto === s.autoGuard)}
            onClick={() =>
              update((g) => configureGuard(g, cap, auto), "禁军编制已保存")
            }
          >
            保存编制
          </button>
        </div>
      </details>
      {s.autoGuard && (
        <small>
          下次结算 · {date(s.day + 10 - (s.day % 10))} ·{" "}
          {guardDraft(s).reason || "每旬至多 800 人"}
        </small>
      )}
    </section>
  );
}
function Logistics({ s, update, city }: Props & { city: number }) {
  const ids = camps(s);
  const local = s.cities[city].owner === s.side ? city : CENTRAL;
  const [chosen, change] = useState(local > 0 ? local : CENTRAL);
  const sources = [CENTRAL, PERSONAL, ...posts(s), ...ids.slice(1)];
  const src = sources.includes(chosen) ? chosen : CENTRAL;
  const [dest, move] = useState(local > 0 ? CENTRAL : 1);
  const [amount, set] = useState(() =>
    String(Math.min(1000, strength(s, src))),
  );
  const [filter, search] = useState("");
  const destinations = ids.filter((i) =>
    isGuard(src)
      ? station(s, i) !== station(s, src) && (i === CENTRAL || i !== capital(s))
      : i !== src && !(i === CENTRAL && src === PERSONAL),
  );
  const to = destinations.includes(dest) ? dest : destinations[0];
  const n = Number(amount),
    max = strength(s, src),
    ok = Number.isSafeInteger(n) && n >= 1 && n <= max;
  const converting = to === CENTRAL && src >= 0;
  const full = converting && n > guardSlots(s).room;
  const targetName =
    to !== undefined && isGuard(src) && to >= 0
      ? campName(s, post(to))
      : to !== undefined
        ? campName(s, to)
        : "";
  const choices = [...ids, ...posts(s)]
    .filter((i) => campName(s, i).includes(filter.trim()))
    .sort((a, b) => strength(s, b) - strength(s, a));
  return (
    <>
      <MusterRoll s={s} />
      <GuardPolicy s={s} update={update} />
      <section className="station logistics">
        <b>
          {s.cities[capital(s)].name}留守 · 亲军 {fmt(s.personal)}　禁军{" "}
          {fmt(s.regular)}
        </b>
        <small>
          禁军调往各州保留军种和待遇，可从驻地出征。亲军调往地方仍改编为驻军。
        </small>
        <div>
          调出
          <select
            aria-label="调出军营"
            value={src}
            onChange={(e) => {
              change(+e.target.value);
              if (+e.target.value === to) move(src);
            }}
          >
            <CampOptions s={s} ids={sources} />
          </select>
        </div>
        <div>
          调入
          <select
            aria-label="调入军营"
            value={to}
            onChange={(e) => move(+e.target.value)}
          >
            <CampOptions s={s} ids={destinations} guardDest={isGuard(src)} />
          </select>
        </div>
        <div>
          人数
          <input
            aria-label="调防人数"
            type="number"
            inputMode="numeric"
            min="1"
            max={max}
            value={amount}
            onChange={(e) => set(e.target.value)}
          />
          <button onClick={() => set(String(Math.floor(max / 2)))}>半数</button>
          <button onClick={() => set(String(max))}>全部</button>
        </div>
        {to !== undefined && (
          <Route s={s} from={station(s, src)} to={station(s, to)} />
        )}
        <small>
          {to === undefined
            ? "暂无其他可驻防城池"
            : full
              ? "禁军仅余 " +
                fmt(guardSlots(s).room) +
                " 个空额，请调整上限或人数"
              : ok
                ? "原营留守 " +
                  fmt(max - n) +
                  " 人 · " +
                  (isGuard(src) ? "抵达后仍为" : "抵达后编入") +
                  targetName
                : max
                  ? "请输入 1 至 " + fmt(max) + " 人"
                  : "该营暂无可调兵力"}
        </small>
        <button
          className="wide teal"
          disabled={!ok || full || to === undefined}
          onClick={() =>
            (src !== PERSONAL ||
              confirm(
                "将 " +
                  fmt(n) +
                  " 名亲军改编为地方驻军？抵达后按驻军计战力和军饷。",
              )) &&
            update(
              (g) => transfer(g, src, to, n),
              "调防令已发，推进日期查看到达军报",
            )
          }
        >
          下令调防
        </button>
      </section>
      {s.moves.length > 0 && (
        <>
          <h4>调动与休整 · {s.moves.length} 路</h4>
          <Columns s={s} rows={s.moves} />
        </>
      )}
      <input
        type="search"
        className="camp-search"
        aria-label="搜索驻军"
        placeholder="查找军营，如洛阳、卫州"
        value={filter}
        onChange={(e) => search(e.target.value)}
      />
      {choices.map((i) => (
        <div className="field-action camp-row" key={i}>
          <span>
            {campName(s, i)}　<b>{fmt(strength(s, i))}</b>
          </span>
          <button
            onClick={(e) => {
              if (i === to) move(isPost(src) ? CENTRAL : src);
              change(i);
              e.currentTarget
                .closest(".content")
                ?.querySelector(".logistics")
                ?.scrollIntoView({ block: "start" });
            }}
          >
            调出
          </button>
          {!isPost(i) && (
            <button
              disabled={!destinations.includes(i)}
              onClick={(e) => {
                move(i);
                e.currentTarget
                  .closest(".content")
                  ?.querySelector(".logistics")
                  ?.scrollIntoView({ block: "start" });
              }}
            >
              {isGuard(src) && i >= 0 ? "驻此" : "调入"}
            </button>
          )}
        </div>
      ))}
      {!choices.length && <p>未找到己方军营。</p>}
    </>
  );
}
function Muster({
  s,
  target,
  aid,
  mode,
  submit,
  disabled = false,
}: {
  s: Game;
  target: number;
  aid?: Front;
  mode?: number;
  submit: (rows: Contingent[], timing: Timing) => void;
  disabled?: boolean;
}) {
  const ids = muster(s, target, 1);
  const [open, show] = useState(false),
    [query, search] = useState("");
  const first = ids.find((i) => strength(s, i) >= (aid ? 1 : 1000)) ?? ids[0];
  function draft(source: number) {
    const max = strength(s, source);
    return {
      source,
      value: String(
        aid
          ? Math.min(max, 1000)
          : Math.min(
              max,
              Math.max(1000, Math.min(8000, Math.floor(max / 200) * 100)),
            ),
      ),
    };
  }
  const [selected, pick] = useState(() => (ids.length ? [draft(first)] : []));
  const name = s.cities[target].name;
  const label = aid ? "增援" + name : "出征";
  const rows = selected.map(({ source, value }) => ({
    source,
    count: Number(value),
  }));
  const { total, counts, error, routes } = musterPlan(
    s,
    target,
    rows,
    aid ? 1 : 1000,
  );
  const [timing, setTiming] = useState<Timing>("会齐再战");
  const latest = Math.max(s.day, ...routes.map((r) => r.arrival));
  const earliest = Math.min(latest, ...routes.map((r) => r.arrival));
  const chooseTiming = !aid && earliest < latest;
  const early = chooseTiming && timing === "先到先战";
  const batches = new Map<number, number>();
  routes.forEach(({ arrival }, i) =>
    batches.set(arrival, (batches.get(arrival) ?? 0) + rows[i].count),
  );
  const opening = batches.get(earliest) ?? 0;
  const later = [...batches]
    .filter(([d]) => d > earliest)
    .sort(([a], [b]) => a - b);
  const active = new Set(rows.map((r) => r.source));
  const list = ids.filter(
    (i) =>
      campName(s, i).includes(query.trim()) ||
      (i === CENTRAL && "中央禁军".includes(query.trim())),
  );
  const toggle = (source: number) =>
    pick(
      active.has(source)
        ? selected.filter((r) => r.source !== source)
        : [...selected, draft(source)],
    );
  const send = (source: number, value: string) =>
    pick(
      selected.map((row) => (row.source === source ? { source, value } : row)),
    );
  if (!ids.length) return <small>暂无可调兵力</small>;
  return (
    <section className="muster">
      <div className="muster-head">
        <b>参战兵源 · {rows.length} 营</b>
        <button
          aria-expanded={open}
          onClick={() => {
            show(!open);
            search("");
          }}
        >
          {open ? "完成选择" : "＋ 添加兵源"}
        </button>
      </div>
      {open && (
        <div className="camp-list">
          <input
            className="camp-search"
            type="search"
            aria-label="查找兵源"
            placeholder="搜索城名、亲军或禁军"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <div>
            {list.map((i) => (
              <button
                key={i}
                aria-label={campName(s, i)}
                aria-pressed={active.has(i)}
                onClick={() => toggle(i)}
              >
                <span>{active.has(i) ? "✓" : "＋"}</span>
                <b>{campName(s, i)}</b>
                <span>{fmt(strength(s, i))} 人</span>
                <span>{travel(station(s, i), target)} 日</span>
              </button>
            ))}
            {!list.length && <small>未找到有可调兵力的军营。</small>}
          </div>
          <small>可连续选择多个军营，再点已选项可取消。</small>
        </div>
      )}
      {selected.map(({ source, value }) => {
        const max = strength(s, source),
          n = Number(value),
          ok = Number.isSafeInteger(n) && n >= 1 && n <= max;
        const days = travel(station(s, source), target);
        const title = campName(s, source);
        return (
          <section className="camp-draft" key={source}>
            <div className="draft-title">
              {selected.length === 1 ? (
                <select
                  aria-label={label + "兵源"}
                  value={source}
                  onChange={(e) => {
                    const i = +e.target.value;
                    pick([
                      {
                        source: i,
                        value: String(Math.min(strength(s, i), n || 1000)),
                      },
                    ]);
                  }}
                >
                  <CampOptions s={s} ids={ids} city={target} />
                </select>
              ) : (
                <>
                  <b>{title}</b>
                  <span>{days} 日抵达</span>
                </>
              )}
              <button
                aria-label={"移除" + title}
                onClick={() => toggle(source)}
              >
                ×
              </button>
            </div>
            <div className="draft-entry">
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max={max}
                aria-label={
                  selected.length === 1
                    ? aid
                      ? label + "人数"
                      : "出兵人数"
                    : title + "人数"
                }
                value={value}
                onChange={(e) => send(source, e.target.value)}
              />
              <span>/ {fmt(max)}</span>
              <button
                onClick={() =>
                  send(source, String(Math.max(1, Math.floor(max / 2))))
                }
              >
                半数
              </button>
              <button onClick={() => send(source, String(max))}>全部</button>
            </div>
            {!aid && selected.length === 1 && (
              <>
                <input
                  type="range"
                  aria-label="出兵数"
                  min="1"
                  max={max}
                  value={ok ? n : 1}
                  onChange={(e) => send(source, e.target.value)}
                />
                <div className="draft-extras">
                  <button
                    onClick={() =>
                      send(source, String(Math.max(1, Math.floor(max * 0.3))))
                    }
                  >
                    三成
                  </button>
                  <button
                    onClick={() =>
                      send(source, String(Math.max(1, Math.floor(max * 0.8))))
                    }
                  >
                    八成
                  </button>
                </div>
              </>
            )}
            <small>
              {ok
                ? "留守 " +
                  fmt(max - n) +
                  " 人 · " +
                  date(s.day + days).split("年")[1] +
                  "抵达"
                : "请输入 1 至 " + fmt(max) + " 之间的整数"}
            </small>
          </section>
        );
      })}
      {!error && chooseTiming && (
        <div className="timing">
          <b>进攻时机</b>
          <div className="tabs" role="group" aria-label="进攻时机">
            {timings.map((t) => (
              <button
                key={t}
                aria-pressed={t === timing}
                className={t === timing ? "teal" : ""}
                onClick={() => setTiming(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}
      {error ? (
        <div className="muster-warning">
          {rows.length ? error : "请点「添加兵源」选择军营"}
        </div>
      ) : (
        <div className="muster-total">
          <b>
            {early ? "先锋" : "合计"} {fmt(early ? opening : total)} 人 ·{" "}
            {date(early ? earliest : latest).split("年")[1]}
            {early ? "开战" : rows.length > 1 ? "会齐" : "抵达"}
          </b>
          {early &&
            later.map(([d, n]) => (
              <span className="wave-eta" key={d}>
                <span>
                  {mode === 3
                    ? date(d).split("年")[1]
                    : "开战 " + 2 * (d - earliest) + " 刻后"}
                </span>
                <span>＋ {fmt(n)} 人参战</span>
              </span>
            ))}
          <span className="muster-rating">
            {early ? "全军 " + fmt(total) + " 人 · " : ""}
            {formation(counts)}
          </span>
          {!early && rows.length > 1 && (
            <span>
              {earliest === latest
                ? "各营同日抵达" + name + "。"
                : aid
                  ? "各营先到待命，会齐后增援。"
                  : "先到的部队原地待命，" +
                    (mode === 3
                      ? "会齐次日一同进攻。"
                      : "会齐后一起进入战场。")}
            </span>
          )}
          {early && (
            <span className="timing-risk">先锋若败，未到的后军将折返。</span>
          )}
          {aid ? (
            <span>
              {aid.arrival > latest
                ? "援军先到，将等候主力。"
                : "战事提前结束，援军将折返。"}
            </span>
          ) : (
            <span>
              每刻最多耗粮 {Math.ceil(total / 185)} 石 ·{" "}
              {s.wars[s.cities[target].owner] ? "交战中" : "发兵即宣战"}
            </span>
          )}
        </div>
      )}
      {aid && s.grain < 300 && <small>增援需粮 300 石</small>}
      <button
        className={aid ? "wide teal" : "wide red"}
        disabled={disabled || !!error || s.grain < (aid ? 300 : 1200)}
        onClick={() => submit(rows, early ? "先到先战" : "会齐再战")}
      >
        {aid ? "增援 · 300 石" : "发兵 · 耗粮 1,200 石"}
      </button>
    </section>
  );
}
// Keep separate marches visible until arrival. After assembly, group
// repeated contributions by camp without changing the casualty ledger.
function breakdown(s: Game, b: Front | Move) {
  const units = "ours" in b ? remnants(b) : b.units;
  if (b.routes.length)
    return units.map((u, i) => ({
      name: campLabel(s, u),
      count: u.count,
      arrival: b.routes[i].arrival,
    }));
  const groups = new Map<string, number>();
  const add = (name: string, n: number) => {
    if (n) groups.set(name, (groups.get(name) ?? 0) + n);
  };
  for (const u of units) {
    add("亲军", u.personal);
    add(
      u.source === CENTRAL ? "中央禁军" : campName(s, u.source),
      u.count - u.personal,
    );
  }
  return Array.from(groups, ([name, count]) => ({ name, count, arrival: 0 }));
}
function ArrivalList({ s, b }: { s: Game; b: Front | Move }) {
  const rows = breakdown(s, b);
  if (rows.length < 2) return null;
  return (
    <div className="muster-list">
      {b.routes.length > 0 && (
        <strong>
          已到 {fmt(readyCount(s, b))} / {fmt(sum(rows.map((u) => u.count)))} 人
        </strong>
      )}
      {rows.map(({ name, count, arrival }, i) => (
        <div key={i}>
          <span>{name}</span>
          <b>{fmt(count)} 人</b>
          {arrival > 0 && (
            <span>
              {s.day >= arrival
                ? "已到待命"
                : "余 " + (arrival - s.day) + " 日"}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
function NewRoute({
  s,
  b,
  dest,
  rest,
}: {
  s: Game;
  b: Front;
  dest: number;
  rest: boolean;
}) {
  const routes = redirectPlan(s, b, dest);
  if (routes.length === 1)
    return (
      <Route s={s} from={routes[0].origin} to={station(s, dest)} rest={rest} />
    );
  const arrival = Math.max(...routes.map((r) => r.arrival));
  return (
    <div className="itinerary">
      <strong>各营就地改道 · {s.cities[station(s, dest)].name}</strong>
      <small>
        {date(arrival)}会齐{rest ? " · 休整至" + date(arrival + 3) : ""}
      </small>
    </div>
  );
}

function Orders({ s, b, update }: Props & { b: Front }) {
  const idle = generals(s, -1),
    c = s.cities[b.target];
  const [tab, show] = useState(0),
    [chosen, appoint] = useState(-1),
    [dest, move] = useState(CENTRAL),
    [other, switchTo] = useState(-1);
  const leader = idle.includes(chosen) ? chosen : (idle[0] ?? -1);
  const fronts = s.fronts.filter((f) => f !== b);
  const next = fronts.some((f) => f.target === other)
    ? other
    : fronts[0]?.target;
  const to = tab === 2 ? next : dest;
  return (
    <details>
      <summary>增援、换将、撤军或转援</summary>
      <div className="tabs">
        {["派援军", "撤军", "转援", "换将"].map((t, i) => (
          <button
            key={i}
            className={tab === i ? "teal" : ""}
            onClick={() => show(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {(tab === 0 || tab === 3) && (
        <>
          <div className="field-action">
            {tab === 0 ? "援将" : "接替"}
            <select
              aria-label={
                tab === 0 ? "增援" + c.name + "将领" : "接替" + c.name + "主将"
              }
              value={leader}
              onChange={(e) => appoint(+e.target.value)}
            >
              {!idle.length && <option value={-1}>暂无空闲将领</option>}
              {options(s, idle)}
            </select>
          </div>
          {tab === 3 ? (
            <button
              className="wide"
              disabled={leader < 0}
              onClick={() =>
                update(
                  (g) => command(g, b.target, "换将", leader),
                  "已更换主将",
                )
              }
            >
              交接兵权
            </button>
          ) : (
            <Muster
              key={
                s.moves.filter((m) => isAid(m) && m.target === b.target).length
              }
              s={s}
              target={b.target}
              aid={b}
              disabled={leader < 0}
              submit={(rows) =>
                update(
                  (g) => reinforce(g, b.target, leader, rows),
                  "援军已出发",
                )
              }
            />
          )}
        </>
      )}
      {(tab === 1 || tab === 2) &&
        (tab === 2 && !fronts.length ? (
          <small>暂无其他战场，先另派一路出征。</small>
        ) : (
          <>
            <div className="field-action">
              {tab === 1 ? "撤往" : "支援"}
              <select
                aria-label={tab === 1 ? "撤退目的地" : "转援战场"}
                value={to}
                onChange={(e) => (tab === 1 ? move : switchTo)(+e.target.value)}
              >
                {tab === 1 ? (
                  <CampOptions s={s} ids={camps(s)} />
                ) : (
                  fronts.map((f) => (
                    <option key={f.target} value={f.target}>
                      {s.cities[f.target].name} · {s.officers[f.leader].name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <NewRoute s={s} b={b} dest={to} rest={tab === 1} />
            <small>
              全军 {fmt(sum(b.ours) + pendingCount(b))} 人脱离{c.name}战场，
              {tab === 1
                ? to === CENTRAL
                  ? "休整三日，亲军与禁军归营，地方兵按空额补禁军，余留京师驻军。"
                  : "休整三日，禁军留驻并保留编制，其余编入当地驻军。"
                : "随原将领赶往新战场，抵达后会师。"}
            </small>
            <button
              className="wide red"
              onClick={() => {
                if (
                  confirm(
                    "放弃" +
                      c.name +
                      "战场，率余部前往" +
                      s.cities[station(s, to)].name +
                      "？",
                  )
                )
                  update(
                    (g) => redirect(g, b.target, to, tab === 2),
                    "军令已发，可在调防查看进度",
                  );
              }}
            >
              {tab === 1 ? "撤往后方" : "转援友军"}
            </button>
          </>
        ))}
    </details>
  );
}

export function Deployment({ s, update, city }: { city: number } & Props) {
  const c = s.cities[city],
    free = generals(s, -1);
  const [mode, order] = useState(free.length ? 3 : 0);
  const [leader, appoint] = useState(free[0] ?? (available(s, 0) ? 0 : -1));
  const [deputy, assist] = useState(-1);
  const officer = s.officers[leader];
  if (!officer) return <p>所有将领都在执行军令，请等候回营。</p>;
  function changeMode(i: number) {
    if (i === 3 && leader === 0) {
      appoint(free[0]);
      if (deputy === free[0]) assist(-1);
    }
    order(i);
  }
  return (
    <section className="mobilize">
      <div className="row">
        <b style={{ color: inks[c.owner] }}>
          {factions[c.owner]} · {c.name}
        </b>
        <span>
          守军 {fmt(c.guards)}　城防 {c.wall}
        </span>
      </div>
      <div className="tabs plan">
        {[3, 0, 1, 2].map((i) => (
          <button
            key={i}
            disabled={i === 3 && !free.length}
            aria-pressed={mode === i}
            className={mode === i ? "teal" : ""}
            onClick={() => changeMode(i)}
          >
            {i === 3 ? "分路出征" : modes[i]}
          </button>
        ))}
      </div>
      <small>
        {
          [
            "抵达后亲自下令。",
            "抵达后观战，可接管任一部。",
            "抵达后自动推演至本场结束。",
            "坐镇" + s.cities[s.hq].name + "，各路同时推进，随时调整军令。",
          ][mode]
        }
      </small>
      <div className="row">
        <label htmlFor="leader">主将</label>
        <select
          id="leader"
          value={leader}
          onChange={(e) => {
            const i = +e.target.value;
            appoint(i);
            if (deputy === i) assist(-1);
          }}
        >
          {options(s, generals(s, -1, mode !== 3))}
        </select>
      </div>
      <div className="row">
        <label htmlFor="deputy">副将</label>
        <select
          id="deputy"
          value={deputy}
          onChange={(e) => assist(+e.target.value)}
        >
          <option value={-1}>不设副将</option>
          {options(s, generals(s, leader))}
        </select>
      </div>
      <small>
        主将忠诚 {officer.loyal} ·{" "}
        {
          [
            "两翼迂回，中军突击",
            "全军强攻",
            "间歇固守",
            "侧翼牵制",
            "远射压制",
          ][officer.style]
        }
        。副将提高战力，出征中不可重复派遣。
      </small>
      <Muster
        s={s}
        target={city}
        mode={mode}
        submit={(rows, timing) =>
          update(
            (g) =>
              start(g, city, leader, rows, mode, false, deputy, JOINT, timing),
            officer.name + "已领兵，推进时间接收军报",
            true,
          )
        }
      />
    </section>
  );
}
function FrontCard({
  s,
  b,
  update,
  locate,
}: Pick<Navigate, "s" | "update" | "locate"> & { b: Front }) {
  const c = s.cities[b.target],
    groups = breakdown(s, b).length;
  return (
    <section className="front-card">
      <div className="front-title">
        <button onClick={() => locate(b.target)}>
          <MapPin size={16} />
          {c.name} · {factions[c.owner]}
        </button>
        <b>{stage(s, b)}</b>
      </div>
      <div className="front-name">
        {names(s, b)}
        <small>
          {b.timing === "先到先战"
            ? b.timing
            : groups > 1
              ? groups + " 营合兵"
              : s.cities[b.origin].name + "出发"}
          {b.arrival > s.day
            ? " · " +
              date(b.arrival).split("年")[1] +
              (b.pending.length
                ? "先锋抵达"
                : b.routes.length
                  ? "会齐"
                  : "抵达")
            : ""}
        </small>
      </div>
      <small className="muster-rating">{formation(battleCounts(s, b))}</small>
      <ArrivalList s={s} b={b} />
      {!!b.pending.length && (
        <div className="muster-list waves">
          <strong>后军在途 {fmt(pendingCount(b))} 人</strong>
          {b.pending.map((w, i) => (
            <div key={i}>
              <span>{campLabel(s, w.unit)}</span>
              <b>{fmt(w.unit.count)} 人</b>
              <span>余 {w.arrival - s.day - b.ahead} 日</span>
            </div>
          ))}
        </div>
      )}
      {!!b.support.length && (
        <small>
          援将 · {b.support.map((i) => s.officers[i].name).join("、")}
        </small>
      )}
      <Columns
        s={s}
        rows={s.moves.filter((m) => isAid(m) && m.target === b.target)}
      />
      <div className="combatants">
        <span>
          {b.pending.length ? (b.arrival > s.day ? "先锋" : "在战") : "我军"}{" "}
          <b>{fmt(sum(b.ours))}</b>
        </span>
        <span>
          士气 <b>{b.morale}</b>
        </span>
        <span>
          敌军{" "}
          <b>{fmt(sum(b.enemy) + (b.phase ? 0 : Math.ceil(b.foes * 0.45)))}</b>
        </span>
      </div>
      <div className="field-bar">
        <i style={{ width: (sum(b.ours) * 100) / b.start + "%" }} />
      </div>
      {b.direct ? (
        <small>抵达后 · {modes[b.mode]}</small>
      ) : (
        <>
          <div className="tabs">
            {stances.map((name, i) => (
              <button
                key={i}
                className={b.stance === i ? "teal" : ""}
                aria-pressed={b.stance === i}
                onClick={() =>
                  update(
                    (g) => command(g, b.target, "方略", i),
                    c.name + " · 已令" + name,
                  )
                }
              >
                {name}
              </button>
            ))}
          </div>
          <small>
            {
              [
                "主将自行选择战术。",
                "强攻城门，伤亡风险较高。",
                "降低伤亡，仍会交战。",
              ][b.stance]
            }{" "}
            已耗粮 {fmt(b.spent)} 石{b.phase ? " · 城门 " + fmt(b.wall) : ""}
          </small>
        </>
      )}
      <Orders s={s} b={b} update={update} />
    </section>
  );
}
export function Command({
  s,
  update,
  deploy,
  locate,
  city,
  initial,
  featured,
}: { city: number; initial: number; featured: number } & Navigate) {
  const [tab, show] = useState(initial),
    [filter, setFilter] = useState(-1);
  const possible = s.cities.flatMap((c, i) =>
    c.owner !== s.side && near(s, i) && !s.fronts.some((f) => f.target === i)
      ? [i]
      : [],
  );
  const targets = possible
    .filter((i) => filter === -1 || s.cities[i].owner === filter)
    .sort(
      (a, b) =>
        Number(!!reason(s, a)) - Number(!!reason(s, b)) ||
        s.cities[a].guards - s.cities[b].guards,
    );
  const [personal, regular, local] = rolls(s);
  const opponents = factions.filter((_, i) => s.wars[i]);
  return (
    <section className="command">
      <div className="high-command">
        <div>
          <strong>
            {s.side === 7 ? "御营" : "大营"} · {s.cities[s.hq].name}
          </strong>
          <span>全国 {fmt(totalArmy(s))}</span>
        </div>
        <div>
          <span>
            亲军 <b>{fmt(personal.total)}</b>
          </span>
          <span>
            禁军 <b>{fmt(regular.total)}</b>
          </span>
          <span>
            驻军 <b>{fmt(local.total)}</b>
          </span>
        </div>
        <div>
          <small>
            其中出动 {fmt(fieldArmy(s))} · 训练 {s.drill} · 军心 {s.trust} · 粮{" "}
            {fmt(s.grain)}
          </small>
        </div>
        <div>
          {opponents.length
            ? "交战 · " + opponents.join("、")
            : "尚未与其他势力交战"}
        </div>
      </div>
      <div className="tabs">
        {[
          "战局 " + s.fronts.length,
          "点兵",
          "军报" + (s.unread ? " " + s.unread : ""),
          "调防",
        ].map((t, i) => (
          <button
            className={tab === i ? "teal" : ""}
            key={i}
            onClick={() => {
              show(i);
              if (i === 2 && s.unread)
                update((g) => {
                  g.unread = 0;
                });
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 3 && <Logistics s={s} update={update} city={city} />}
      {tab === 0 && (
        <>
          {[...s.fronts]
            .sort(
              (a, b) =>
                Number(b.target === featured) - Number(a.target === featured),
            )
            .map((b) => (
              <FrontCard
                key={b.target}
                b={b}
                s={s}
                locate={locate}
                update={update}
              />
            ))}
          <button className="wide teal" onClick={() => show(1)}>
            <Swords size={16} />
            {s.fronts.length ? "另派一路" : "点兵出征"}
          </button>
          <Columns s={s} rows={s.moves.filter((m) => !isAid(m))} />
          <Position s={s} city={city} update={update} />
        </>
      )}
      {tab === 1 && (
        <>
          <div className="row">
            <span>相邻目标 · {targets.length} 城</span>
            <select
              aria-label="按势力点兵"
              value={filter}
              onChange={(e) => setFilter(+e.target.value)}
            >
              <option value={-1}>全部势力</option>
              {factions.map(
                (v, i) =>
                  possible.some((j) => s.cities[j].owner === i) && (
                    <option key={i} value={i}>
                      {v}
                      {s.wars[i] ? " · 交战中" : ""}
                    </option>
                  ),
              )}
            </select>
          </div>
          {targets.map((i) => (
            <button
              className="choice"
              key={i}
              disabled={!!reason(s, i)}
              onClick={() => deploy(i)}
            >
              {s.cities[i].name} · {factions[s.cities[i].owner]}
              <small>
                守军 {fmt(s.cities[i].guards)}　城防 {s.cities[i].wall}　
                {reason(s, i) || "可出征 →"}
              </small>
            </button>
          ))}
          {!targets.length && <p>暂时没有相邻目标。</p>}
        </>
      )}
      {tab === 2 && (
        <>
          <button className="wide teal" onClick={() => show(0)}>
            <ScrollText size={15} />
            调度各军
            <ChevronRight size={14} />
          </button>
          {!s.reports.length && (
            <p>
              暂时没有军报。分路出征后推进时间，抵达、交战和胜负会在这里呈报。
            </p>
          )}
          {s.reports.map((r, i) => (
            <p key={i} className="log">
              {r}
            </p>
          ))}
        </>
      )}
    </section>
  );
}
export function Diplomacy({ s, update }: Props) {
  return (
    <section className="relations">
      <p>
        可同时向多国宣战。议和耗费 1,800
        贯和一道政令，将撤回该国境内各军，停战六十日。
      </p>
      {realms(s)
        .filter((r) => !r.mine)
        .map((r) => {
          const peace = s.truce[r.id] > s.day;
          return (
            <div key={r.id} className="row">
              <div>
                <b style={{ color: inks[r.id] }}>
                  {r.name} · {r.cities.length} 城
                </b>
                <small>{r.relation}</small>
              </div>
              <div>
                {!s.wars[r.id] && !peace && (
                  <button
                    className="red"
                    aria-label={"向" + r.name + "宣战"}
                    onClick={() =>
                      update(
                        (g) => declareWar(g, r.id),
                        "已向" + r.name + "宣战",
                      )
                    }
                  >
                    宣战
                  </button>
                )}
                <button
                  disabled={peace}
                  aria-label={"与" + r.name + "议和"}
                  onClick={() => {
                    if (
                      !s.fronts.some(
                        (f) => s.cities[f.target].owner === r.id,
                      ) ||
                      confirm("议和将撤回进攻" + r.name + "的各路兵马，确定？")
                    )
                      update((g) => council(g, "和谈", r.id), "停战六十日");
                  }}
                >
                  {peace ? "停战中" : "议和"}
                </button>
              </div>
            </div>
          );
        })}
    </section>
  );
}
