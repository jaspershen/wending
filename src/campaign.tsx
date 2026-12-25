import { enemyLabel, rivalFor } from "./command.ts";
import { courtSeat, seatTitle, exits } from "./war.ts";
import { bases, depot, district } from "./regions.ts";
import {
  roads,
  staffError,
  assemble,
  stagingSites,
  sortie,
  objectives,
  standDown,
  retain,
  retask,
  legionRoutes,
  appointLeader,
  replenishLegion,
  postLegion,
  fieldCounts,
  type Legion,
} from "./game.ts";
import { MusterRoll, CityTroops } from "./administration.tsx";
import { useState } from "react";
import { Flag, MapPin, Swords, ScrollText, ChevronRight } from "lucide-react";
import {
  PERSONAL,
  post,
  posted,
  royalPost,
  isRoyal,
  cityTroops,
  homeward,
  returningHome,
  returnHome,
  type RecallScope,
  corps,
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
  defendersLeft,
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
import { inks } from "./realms.ts";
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
  deploy: (i: number, rally?: boolean) => void;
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
  return [CENTRAL, ...bases(s)];
}
function posts(s: Game) {
  return s.cities.flatMap((c, i) => (c.imperial > 0 ? [post(i)] : []));
}
function royalPosts(s: Game) {
  return s.cities.flatMap((c, i) => (c.royal ? [royalPost(i)] : []));
}
function muster(s: Game, city: number, min: number) {
  const local = [...royalPosts(s), ...posts(s), ...camps(s)]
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
  transferSource,
}: {
  s: Game;
  ids: number[];
  city?: number;
  transferSource?: number;
}) {
  return (
    <>
      {ids.map((i) => (
        <option key={i} value={i}>
          {district(station(s, i), s).name.slice(0, -2) + " · "}
          {transferSource !== undefined && transferSource < 0
            ? s.cities[station(s, i)].name +
              (isRoyal(transferSource) ? "亲军" : "禁军") +
              " · " +
              fmt(cityTroops(s, station(s, i))[isRoyal(transferSource) ? 0 : 1])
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
export function GuardPolicy({ s, update }: Props) {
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
            每旬从全国城防军队中择优选拔至多 800 人入禁军，满额花费 900
            贯。按实际人数扣减城防军，不扣人口和政令。欠饷、断粮、钱财或合格兵源不足时暂停。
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
function RecallPanel({ s, update }: Props) {
  const [withdraw, setWithdraw] = useState(false);
  const seat = s.cities[capital(s)].name;
  const busy =
    !!s.fronts.length ||
    !!s.legions.length ||
    s.moves.some((m) => !returningHome(s, m));
  const field = withdraw && busy;
  const preview = homeward(s, "all", field);
  const dispatch = (scope: RecallScope) => {
    const plan = homeward(s, scope, field);
    if (!plan.total) return;
    const note = field
      ? "将解散全部野战军团并撤出 " +
        s.fronts.length +
        " 处战场，改派行军、增援及休整部队。"
      : "仅召回已驻扎的部队。";
    if (
      confirm(
        note +
          "共 " +
          fmt(plan.total) +
          " 人分 " +
          plan.columns.length +
          " 路归营，预计" +
          date(plan.last) +
          "到齐。确认下令？",
      )
    ) {
      update(
        (g) => returnHome(g, scope, field),
        "归营令已发，请推进日期查看军报",
      );
      setWithdraw(false);
    }
  };
  return (
    <section className="recall">
      <div className="guard-heading">
        <strong>归营令</strong>
        <span>可召回 {fmt(preview.total)} 人</span>
      </div>
      <small>
        皇家亲军、中央禁军返{seat}，城防军队各归原驻地。按当前所在位置计算行程。
      </small>
      {preview.blocked > 0 && (
        <small>原驻地失守，{fmt(preview.blocked)} 人暂留现地。</small>
      )}
      {busy && (
        <label className="guard-check">
          <input
            type="checkbox"
            checked={field}
            onChange={(e) => setWithdraw(e.target.checked)}
          />
          同时撤回野战军团和行军部队
        </label>
      )}
      {!field && (
        <div className="recall-types">
          {(["royal", "guard", "local"] as const).map((kind, i) => (
            <button
              key={kind}
              disabled={!preview.counts[i]}
              onClick={() => dispatch(kind)}
            >
              <b>{["亲军回京", "禁军回京", "城防军归营"][i]}</b>
              <span>{fmt(preview.counts[i])} 人</span>
            </button>
          ))}
        </div>
      )}
      {!field && preview.counts[0] > 0 && preview.counts[1] > 0 && (
        <button className="wide" onClick={() => dispatch("court")}>
          亲军与禁军一同回京 · {fmt(preview.counts[0] + preview.counts[1])} 人
        </button>
      )}
      {field && (
        <small className="caution">
          将解散所有军团，停止进攻，撤回各路将领和余部。已经按令归营的部队继续原行程。
        </small>
      )}
      <button
        className={"wide " + (field ? "red" : "teal")}
        disabled={!preview.total}
        onClick={() => dispatch("all")}
      >
        一键全军归营
      </button>
      {preview.total > 0 && <small>预计{date(preview.last)}全部到齐</small>}
    </section>
  );
}

function Logistics({ s, update, city }: Props & { city: number }) {
  const ids = camps(s);
  const local = s.cities[city].owner === s.side ? city : CENTRAL;
  const [chosen, change] = useState(local > 0 ? local : CENTRAL);
  const sources = [
    CENTRAL,
    PERSONAL,
    ...royalPosts(s),
    ...posts(s),
    ...ids.slice(1),
  ];
  const src = sources.includes(chosen) ? chosen : CENTRAL;
  const [dest, move] = useState(local > 0 ? capital(s) : 1);
  const [amount, set] = useState(() =>
    String(Math.min(1000, strength(s, src))),
  );
  const [filter, search] = useState("");
  const destinations = ids.filter((i) =>
    src < 0
      ? station(s, i) !== station(s, src) && (i === CENTRAL || i !== capital(s))
      : i !== src && i !== CENTRAL,
  );
  const to = destinations.includes(dest) ? dest : destinations[0];
  const n = Number(amount),
    max = strength(s, src),
    ok = Number.isSafeInteger(n) && n >= 1 && n <= max;

  const targetName =
    to === undefined
      ? ""
      : src < 0
        ? s.cities[station(s, to)].name + (isRoyal(src) ? "亲军" : "禁军")
        : campName(s, to);
  const choices = ids
    .slice(1)
    .filter(
      (i) =>
        (district(i, s).name + s.cities[i].name).includes(filter.trim()) ||
        corps.some(
          (type, k) =>
            type.name.includes(filter.trim()) && cityTroops(s, i)[k] > 0,
        ),
    )
    .sort(
      (a, b) =>
        Number(b === city) - Number(a === city) ||
        Number(a !== capital(s)) - Number(b !== capital(s)) ||
        Number(
          !s.cities[a].guests.length &&
            !s.cities[a].royal &&
            !s.cities[a].imperial,
        ) -
          Number(
            !s.cities[b].guests.length &&
              !s.cities[b].royal &&
              !s.cities[b].imperial,
          ),
    );
  return (
    <>
      <MusterRoll s={s} />
      <RecallPanel s={s} update={update} />
      <GuardPolicy s={s} update={update} />
      <section className="station logistics">
        <b>
          {s.cities[capital(s)].name}留守 · 亲军 {fmt(s.personal)}　禁军{" "}
          {fmt(s.regular)}
        </b>
        <small>调防保留军种。需晋升时请到「募兵」选拔。</small>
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
            <CampOptions s={s} ids={destinations} transferSource={src} />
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
            : ok
              ? "原营留守 " +
                fmt(max - n) +
                " 人 · " +
                (src < 0 ? "抵达后仍为" : "抵达后驻防") +
                targetName
              : max
                ? "请输入 1 至 " + fmt(max) + " 人"
                : "该营暂无可调兵力"}
        </small>
        <button
          className="wide teal"
          disabled={!ok || to === undefined}
          onClick={() =>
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
      <h4>各军区大营 · 点人数选调出兵源</h4>
      <input
        type="search"
        className="camp-search"
        aria-label="搜索驻军"
        placeholder="搜索军区、大营或军种"
        value={filter}
        onChange={(e) => search(e.target.value)}
      />
      <div className="camp-table">
        <div className="camp-head">
          <span>驻地</span>
          {corps.map((t) => (
            <span key={t.name}>{t.name}</span>
          ))}
        </div>
        {choices.map((i) => {
          const c = s.cities[i],
            seat = i === capital(s);
          const camps = [
            seat ? PERSONAL : royalPost(i),
            seat ? CENTRAL : post(i),
            i,
          ];
          const target = seat && src < 0 ? CENTRAL : i;
          return (
            <section key={c.id}>
              <div className="camp-line">
                <button
                  disabled={!destinations.includes(target)}
                  aria-label={"调入" + c.name}
                  onClick={(e) => {
                    move(target);
                    e.currentTarget
                      .closest(".content")
                      ?.querySelector(".logistics")
                      ?.scrollIntoView({ block: "start" });
                  }}
                >
                  {c.name}
                  <small>{district(i, s).name.slice(0, -2)}</small>
                </button>
                {cityTroops(s, i).map((n, k) => (
                  <button
                    key={k}
                    disabled={!n}
                    aria-label={"调出" + c.name + corps[k].name}
                    aria-pressed={src === camps[k]}
                    onClick={(e) => {
                      change(camps[k]);
                      set(String(Math.min(1000, n)));
                      e.currentTarget
                        .closest(".content")
                        ?.querySelector(".logistics")
                        ?.scrollIntoView({ block: "start" });
                    }}
                  >
                    {fmt(n)}
                  </button>
                ))}
              </div>
              {c.guests.length > 0 && (
                <small>
                  城防军队含
                  {c.guests
                    .map(
                      (g) =>
                        s.cities[g.home].name + "调来 " + fmt(g.count) + " 人",
                    )
                    .join("、")}
                </small>
              )}
            </section>
          );
        })}
      </div>
      {!choices.length && <p>未找到己方军营。</p>}
    </>
  );
}
function Muster({
  s,
  target,
  aid,
  rally,
  mode,
  submit,
  disabled = false,
}: {
  s: Game;
  target: number;
  aid?: Front;
  rally?: number;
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
  const chooseTiming = rally === undefined && !aid && earliest < latest;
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
      (district(station(s, i), s).name + campName(s, i)).includes(
        query.trim(),
      ) ||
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
            placeholder="搜索军区、大营或军种"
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
                <b>
                  {campName(s, i)}
                  <small>{district(station(s, i), s).name}</small>
                </b>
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
          {rally === undefined && !early && rows.length > 1 && (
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
          {rally !== undefined ? (
            <span>
              各部在{name}会齐待命，
              {s.wars[rally]
                ? "已与" + factions[rally] + "交战"
                : "组军即向" + factions[rally] + "宣战"}
              。集结不耗出击粮。
            </span>
          ) : aid ? (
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
        disabled={
          disabled ||
          !!error ||
          s.grain < (aid ? 300 : rally !== undefined ? 0 : 1200)
        }
        onClick={() => submit(rows, early ? "先到先战" : "会齐再战")}
      >
        {aid
          ? "增援 · 300 石"
          : rally !== undefined
            ? "组建军团 · 赴" + name + "集结"
            : "组军出击 · 耗粮 1,200 石"}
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
    add(isRoyal(u.source) ? campName(s, u.source) : "皇家亲军", u.personal);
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
    [dest, move] = useState(capital(s)),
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
            {b.banner && (
              <small className="caution">
                撤军保留军团。转援将解散本军团并入友军，须单独确认。要保留番号进攻其他州城，请用「整军改派」。
              </small>
            )}
            <div className="field-action">
              {tab === 1 ? "撤往" : "支援"}
              <select
                aria-label={tab === 1 ? "撤退目的地" : "转援战场"}
                value={to}
                onChange={(e) => (tab === 1 ? move : switchTo)(+e.target.value)}
              >
                {tab === 1 ? (
                  <CampOptions s={s} ids={camps(s).slice(1)} />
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
                ? "休整三日，三军保留编制和原驻地。"
                : "随原将领赶往新战场，抵达后会师。"}
            </small>
            <button
              className="wide red"
              onClick={() => {
                if (
                  confirm(
                    (tab === 2 && b.banner
                      ? "确认解散「" + b.banner.name + "」并入友军？"
                      : "") +
                      "放弃" +
                      c.name +
                      "战场，率余部前往" +
                      s.cities[station(s, to)].name +
                      "？",
                  )
                )
                  update(
                    (g) =>
                      redirect(
                        g,
                        b.target,
                        to,
                        tab === 2,
                        tab === 2 && !!b.banner,
                      ),
                    b.banner && tab === 1
                      ? "已下令整军撤退"
                      : "军令已发，可在调防查看进度",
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

export function Deployment({
  s,
  update,
  city,
  rally = false,
}: { city: number; rally?: boolean } & Props) {
  const c = s.cities[city],
    free = generals(s, -1);
  const [mode, order] = useState(free.length ? 3 : 0);
  const [leader, appoint] = useState(free[0] ?? (available(s, 0) ? 0 : -1));
  const [roles, assign] = useState<Record<number, string>>({}),
    [title, rename] = useState("第" + s.nextLegion + "军团"),
    [staging, stageAt] = useState(rally);
  const sites = stagingSites(s, c.owner).sort(
    (a, b) => travel(a, city) - travel(b, city),
  );
  const [site, chooseSite] = useState(sites[0]);
  const staff = {
    name: title,
    deputies: free.filter((i) => i !== leader && roles[i] === "副将"),
    generals: free.filter((i) => i !== leader && roles[i] === "随军"),
  };
  const staffIssue = staffError(s, leader, staff);
  const ready =
    s.fronts.some((b) => b.target === city) || rally
      ? []
      : s.legions.filter(
          (a) =>
            s.wars[c.owner] &&
            a.leader >= 0 &&
            a.ready <= s.day &&
            sum(fieldCounts(a)) >= 1000,
        );
  const veterans = ready.map((a) => (
    <button
      key={a.banner.id}
      className="choice"
      disabled={s.grain < 1200}
      onClick={() =>
        update(
          (g) => sortie(g, a.banner.id, city),
          a.banner.name + "已出发",
          true,
        )
      }
    >
      {a.banner.name} · 进攻{c.name}
      <small>
        从{s.cities[a.city].name}出发 · {fmt(sum(fieldCounts(a)))} 人 ·{" "}
        {travel(a.city, city)} 日 · 耗粮 1,200 石
      </small>
    </button>
  ));
  const officer = s.officers[leader];
  if (!officer)
    return (
      <>
        {veterans}
        <p>没有空闲将领可组建新军团。</p>
      </>
    );
  function changeMode(i: number) {
    if (i === 3 && leader === 0) {
      appoint(free[0]);
      assign({ ...roles, [free[0]]: "" });
    }
    order(i);
  }
  return (
    <section className="mobilize">
      <div className="row">
        <b style={{ color: inks[c.owner] }}>
          {factions[c.owner]} · {staging ? "前线" : c.name}
        </b>
        <span>
          {staging
            ? "集结后再选目标"
            : "守军 " + fmt(c.guards) + "　城防 " + c.wall}
        </span>
      </div>
      {!staging && (
        <small>预计守将 · {enemyLabel(s, rivalFor(s, c.owner, city))}</small>
      )}
      {!staging && city === courtSeat(s, c.owner) && (
        <div className="front-card court-news">
          <strong>
            {seatTitle(s, city)} · {factions[c.owner]}国主驻此
          </strong>
          <small>
            {exits(s, city).length
              ? "破城时参战余部至少 " +
                fmt(c.guards) +
                " 人方可截获国主。也可先夺取周边州府，切断退路。"
              : "退路已断，攻克此城即可俘获国主。"}
            俘君后敌国可能举国投降。
          </small>
        </div>
      )}
      {!!ready.length && (
        <>
          <strong>调遣前线军团</strong>
          {veterans}
          <strong>另组新军团</strong>
        </>
      )}
      <div className="tabs">
        <button
          disabled={!!reason(s, city)}
          className={!staging ? "teal" : ""}
          onClick={() => stageAt(false)}
        >
          直接攻取{c.name}
        </button>
        <button className={staging ? "teal" : ""} onClick={() => stageAt(true)}>
          先到前线集结
        </button>
      </div>
      {staging ? (
        <div className="field-action">
          集结地
          <select
            aria-label="集结地"
            value={site}
            onChange={(e) => chooseSite(+e.target.value)}
          >
            {sites.map((i) => (
              <option key={i} value={i}>
                {s.cities[i].name} · {district(i, s).name}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <>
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
        </>
      )}
      <div className="staff-picker">
        <div className="field-action">
          军团名
          <input
            aria-label="军团名"
            maxLength={16}
            value={title}
            onChange={(e) => rename(e.target.value)}
          />
        </div>
        <div className="field-action">
          <label htmlFor="leader">主将</label>
          <select
            id="leader"
            value={leader}
            onChange={(e) => {
              const v = +e.target.value;
              appoint(v);
              assign({ ...roles, [v]: "" });
            }}
          >
            {options(s, generals(s, -1, mode !== 3))}
          </select>
        </div>
        <details>
          <summary>
            任命副将 {staff.deputies.length}/3 · 随军将领{" "}
            {staff.generals.length} 人
          </summary>
          <small>
            副将与随军将领提高战力。军团归建前，诸将不能兼任其他军职。
          </small>
          {free
            .filter((i) => i !== leader)
            .map((i) => (
              <div className="staff-line" key={i}>
                <span>
                  {s.officers[i].name} <small>统 {s.officers[i].skill}</small>
                </span>
                {["副将", "随军"].map((role) => (
                  <button
                    key={role}
                    aria-label={s.officers[i].name + role}
                    className={roles[i] === role ? "teal" : ""}
                    aria-pressed={roles[i] === role}
                    disabled={
                      role === "副将" &&
                      roles[i] !== role &&
                      staff.deputies.length >= 3
                    }
                    onClick={() =>
                      assign({ ...roles, [i]: roles[i] === role ? "" : role })
                    }
                  >
                    {role}
                  </button>
                ))}
              </div>
            ))}
          {!free.some((i) => i !== leader) && <small>暂无空闲将领</small>}
        </details>
        {staff.deputies.length + staff.generals.length > 0 && (
          <small>
            {[...staff.deputies, ...staff.generals]
              .map((i) => s.officers[i].name + "（" + roles[i] + "）")
              .join("、")}
          </small>
        )}
      </div>
      {staffIssue && <small className="caution">{staffIssue}</small>}
      <small>
        胜后驻前线，可沿用原班人马继续进攻。议和或灭国后各部返回原军区。
      </small>
      <Muster
        s={s}
        target={staging ? site : city}
        mode={mode}
        rally={staging ? c.owner : undefined}
        disabled={!!staffIssue}
        submit={(rows, timing) =>
          update(
            (g) =>
              staging
                ? assemble(g, c.owner, site, leader, staff, rows)
                : start(
                    g,
                    city,
                    leader,
                    rows,
                    mode,
                    false,
                    staff.deputies[0] ?? -1,
                    JOINT,
                    timing,
                    staff,
                  ),
            title + (staging ? "正在集结" : "已出征") + "，推进时间接收军报",
            true,
          )
        }
      />
    </section>
  );
}
function Districts({
  s,
  city,
  locate,
  transfer,
  raise,
  zone,
}: {
  zone: (i: number) => void;
  s: Game;
  city: number;
  locate: (i: number) => void;
  transfer: (i: number) => void;
  raise: () => void;
}) {
  const [query, find] = useState("");
  const base = s.cities[city].owner === s.side ? depot(s, city) : capital(s);
  const list = bases(s).sort((a, b) => Number(b === base) - Number(a === base));
  return (
    <>
      <button className="wide teal" onClick={raise}>
        <Swords size={16} />
        组建野战军团
      </button>
      <button className="wide" onClick={() => zone(-1)}>
        ＋ 新设军区
      </button>
      <div className="district-caption">
        <strong>全国 {list.length} 个军区</strong>
        <small>点主副将一栏管理军区，可调整辖州、合并或撤销。</small>
      </div>
      <input
        type="search"
        className="camp-search"
        placeholder="查军区、大营或辖州"
        aria-label="查军区"
        value={query}
        onChange={(e) => find(e.target.value)}
      />
      {list.map((i) => {
        const r = district(i, s),
          members = r.cities.filter((j) => s.cities[j].owner === s.side);
        const names = members.map((j) => s.cities[j].name).join("、");
        if (!(r.name + names).includes(query.trim())) return null;
        const rivals = Array.from(
          new Set(
            members
              .flatMap((j) =>
                roads.flatMap(([a, b]) =>
                  a === j
                    ? [s.cities[b].owner]
                    : b === j
                      ? [s.cities[a].owner]
                      : [],
                ),
              )
              .filter((n) => n !== s.side),
          ),
        );
        return (
          <section className="sector" key={i}>
            <div className="sector-heading">
              <strong>{r.name}</strong>
              <span>
                {members.length} 州 · {fmt(sum(cityTroops(s, i)))} 人
              </span>
            </div>
            <div className="sector-place">
              <button onClick={() => locate(i)}>
                <MapPin size={14} />
                {s.cities[i].name}大营
              </button>
              <small>
                {rivals.length
                  ? "接壤 " + rivals.map((j) => factions[j]).join("、")
                  : "腹地"}
              </small>
            </div>
            <CityTroops s={s} id={i} />
            <button
              className="district-inspect"
              aria-label={"管理" + r.name}
              onClick={() => zone(i)}
            >
              主将 {s.officers[r.chief]?.name ?? "待任"}　副将{" "}
              {s.officers[r.deputy]?.name ?? "待任"}
              <ChevronRight size={16} />
            </button>
            <div className="sector-controls">
              <details>
                <summary>辖区州府</summary>
                <small>{names}</small>
              </details>
              <button onClick={() => transfer(i)}>军区调防</button>
            </div>
          </section>
        );
      })}
      {!list.some((i) =>
        (
          district(i, s).name +
          district(i, s)
            .cities.filter((j) => s.cities[j].owner === s.side)
            .map((j) => s.cities[j].name)
            .join("、")
        ).includes(query.trim()),
      ) && <small>未找到己方军区。</small>}
    </>
  );
}
function StaffList({ s, a }: { s: Game; a: Legion | Front }) {
  const deputies = a.banner!.deputies,
    extras = a.support.filter((i) => !deputies.includes(i));
  const names = (ids: number[]) =>
    ids.map((i) => s.officers[i].name).join("、");
  return (
    <div className="staff-list">
      <span>主将　{a.leader < 0 ? "空缺，待任命" : names([a.leader])}</span>
      {!!deputies.length && <span>副将　{names(deputies)}</span>}
      {!!extras.length && <span>随军　{names(extras)}</span>}
    </div>
  );
}
function Disband({
  a,
  update,
}: {
  a: Legion | Front;
  update: Props["update"];
}) {
  const b = a.banner!;
  return (
    <button
      className="wide"
      onClick={() => {
        if (
          confirm(
            "确认解散「" +
              b.name +
              "」？番号将撤销，余部按原军区分路归建。取消可保留军团。",
          )
        )
          update((g) => standDown(g, b.id), "已下令归建");
      }}
    >
      解散军团 · 归建
    </button>
  );
}
function Assignment({ s, a, update }: Props & { a: Legion | Front }) {
  const k = a.banner!;
  const [enemy, setEnemy] = useState(k.enemy),
    [dest, choose] = useState(-1),
    [mode, setMode] = useState(a.leader === 0 ? 0 : 3);
  const enemies = s.wars.flatMap((war, i) =>
    war && objectives(s, i).length ? [i] : [],
  );
  const war = enemies.includes(enemy) ? enemy : enemies[0];
  if (war === undefined)
    return <small>暂无可进攻的交战国州城。可保留军团，宣战后再改派。</small>;
  const eta = (i: number) =>
    Math.max(...legionRoutes(s, a, i).map((r) => r.arrival)) - s.day;
  const ids = objectives(s, war).sort((i, j) => eta(i) - eta(j) || i - j);
  const target = ids.includes(dest) ? dest : ids[0];
  const redirecting = "target" in a || war !== k.enemy || a.routes.length > 0;
  const label = redirecting ? "改派进攻" : k.battles ? "继续进攻" : "出击";
  return (
    <>
      <div className="field-action">
        战线
        <select
          aria-label={k.name + "改派战线"}
          value={war}
          onChange={(e) => {
            setEnemy(+e.target.value);
            choose(-1);
          }}
        >
          {enemies.map((id) => (
            <option key={id} value={id}>
              {factions[id]} · {objectives(s, id).length} 处可攻
            </option>
          ))}
        </select>
      </div>
      <div className="field-action">
        目标
        <select
          aria-label={k.name + "下一目标"}
          value={target}
          onChange={(e) => choose(+e.target.value)}
        >
          {ids.map((i) => (
            <option key={i} value={i}>
              {s.cities[i].name} · 守军 {fmt(s.cities[i].guards)} · {eta(i)} 日
            </option>
          ))}
        </select>
      </div>
      <div className="field-action">
        指挥
        <select
          aria-label={k.name + "指挥方式"}
          value={mode}
          onChange={(e) => setMode(+e.target.value)}
        >
          {[3, 0, 1, 2].map((m) => (
            <option key={m} value={m}>
              {m === 3 ? "分路出征" : modes[m]}
            </option>
          ))}
        </select>
      </div>
      {redirecting && (
        <small>
          保留原军团，按各部当前位置改道，预计{date(s.day + eta(target))}
          会齐进攻。
        </small>
      )}
      <button
        className="wide red"
        disabled={s.grain < 1200}
        onClick={() => {
          if (
            redirecting &&
            !confirm(
              k.name +
                ("target" in a
                  ? "将撤出" + s.cities[a.target].name + "战场，未到援军折返。"
                  : "将") +
                "保留建制，改派进攻" +
                factions[war] +
                "的" +
                s.cities[target].name +
                "，耗粮 1,200 石。确认下令？",
            )
          )
            return;
          update((g) => retask(g, k.id, target, mode), k.name + "已出发");
        }}
      >
        {label}
        {s.cities[target].name} · 耗粮 1,200 石
      </button>
    </>
  );
}
function StationOrders({ s, a, update }: Props & { a: Legion }) {
  const k = a.banner;
  const idle = generals(s, -1, true);
  const [leader, select] = useState(-1),
    [city, pick] = useState(-1),
    [camp, choose] = useState(JOINT),
    [amount, setAmount] = useState("1000");
  const candidates = s.cities
    .flatMap((c, i) => (i !== a.city && c.owner === s.side ? [i] : []))
    .sort((i, j) => travel(a.city, i) - travel(a.city, j));
  const dest = candidates.includes(city) ? city : candidates[0];
  const sources = muster(s, a.city, 1);
  const source = sources.includes(camp) ? camp : sources[0];
  const commander = idle.includes(leader) ? leader : idle[0];
  return (
    <>
      {a.leader < 0 &&
        (idle.length ? (
          <>
            <div className="field-action">
              接任
              <select
                aria-label={k.name + "接任主将"}
                value={commander}
                onChange={(e) => select(+e.target.value)}
              >
                {options(s, idle)}
              </select>
            </div>
            <button
              className="wide teal"
              onClick={() =>
                update((g) => appointLeader(g, k.id, commander), "已任命主将")
              }
            >
              任命主将
            </button>
          </>
        ) : (
          <small>暂无空闲将领。请先保留建制，腾出将领后再任命。</small>
        ))}
      {a.ready <= s.day && (
        <>
          {sources.length > 0 && (
            <details className="supply-order">
              <summary>从大营补兵</summary>
              <div className="field-action">
                调出
                <select
                  aria-label={k.name + "补兵军营"}
                  value={source}
                  onChange={(e) => choose(+e.target.value)}
                >
                  <CampOptions s={s} ids={sources} city={a.city} />
                </select>
              </div>
              <div className="field-action">
                人数
                <input
                  aria-label={k.name + "补兵人数"}
                  type="number"
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <button
                className="wide teal"
                onClick={() =>
                  update(
                    (g) => replenishLegion(g, k.id, source, Number(amount)),
                    "补兵军令已发",
                  )
                }
              >
                调兵补入军团
              </button>
            </details>
          )}
          {dest !== undefined && a.units.length > 0 && a.leader >= 0 && (
            <details className="supply-order">
              <summary>整军移驻己方州城</summary>
              <div className="field-action">
                移驻
                <select
                  aria-label={k.name + "移驻地"}
                  value={dest}
                  onChange={(e) => pick(+e.target.value)}
                >
                  {candidates.map((i) => (
                    <option key={i} value={i}>
                      {s.cities[i].name} · {travel(a.city, i)} 日
                    </option>
                  ))}
                </select>
              </div>
              <button
                className="wide teal"
                onClick={() =>
                  update((g) => postLegion(g, k.id, dest), "移驻军令已发")
                }
              >
                移驻{s.cities[dest].name}
              </button>
            </details>
          )}
        </>
      )}
    </>
  );
}

export function FieldCard({
  s,
  a,
  update,
  locate,
}: Pick<Navigate, "s" | "update" | "locate"> & { a: Legion }) {
  const k = a.banner;
  const waiting = a.ready > s.day,
    count = sum(fieldCounts(a));
  return (
    <section className="front-card field-party">
      <div className="sector-heading">
        <strong>{k.name}</strong>
        <span>
          {s.wars[k.enemy]
            ? factions[k.enemy] + "战线"
            : "原属" + factions[k.enemy] + "战线"}{" "}
          · {k.battles} 战 {k.victories} 胜
        </span>
      </div>
      {a.review && (
        <div className="order-request">
          <strong>{a.review}</strong>
          <small>
            番号、战绩与余兵已保留。未经确认不会解散。可先保留，日后从「军务 →
            军团」另下军令。
          </small>
          <button
            className="wide teal"
            onClick={() => update((g) => retain(g, k.id), "已保留" + k.name)}
          >
            保留建制
          </button>
        </div>
      )}
      <div className="front-title">
        {a.review ? (
          <strong>{s.cities[a.city].name}</strong>
        ) : (
          <button onClick={() => locate(a.city)}>
            <MapPin size={15} />
            {s.cities[a.city].name}
          </button>
        )}
        <b>
          {waiting
            ? (a.retreat ? "撤军中" : a.routes.length ? "集结中" : "休整中") +
              " · 余 " +
              (a.ready - s.day) +
              " 日"
            : "前线待命"}
        </b>
      </div>
      <StaffList s={s} a={a} />
      <div className="combatants">
        <span>
          兵力 <b>{fmt(count)}</b>
        </span>
        <span>
          士气 <b>{a.morale}</b>
        </span>
      </div>
      {count > 0 && <small>{formation(fieldCounts(a))}</small>}
      <details>
        <summary>原属军区与兵力</summary>
        {a.units.map((u, i) => (
          <small key={i}>
            {district(station(s, u.source), s).name} · {campLabel(s, u)}{" "}
            {fmt(u.count)} 人
            {a.routes[i]
              ? a.routes[i].arrival <= s.day
                ? " · 已到"
                : " · 余 " + (a.routes[i].arrival - s.day) + " 日"
              : ""}
          </small>
        ))}
      </details>
      {waiting && (
        <small>
          预计{date(a.ready)}
          {a.retreat
            ? "抵达后休整三日"
            : a.routes.length
              ? "集结完毕"
              : "结束休整"}
          。
        </small>
      )}
      <StationOrders s={s} a={a} update={update} />
      {count < 1000 ? (
        <small>兵力不足一千人，补兵后可再战。</small>
      ) : (
        a.leader >= 0 &&
        (!waiting || (a.routes.length > 0 && !a.retreat)) && (
          <Assignment s={s} a={a} update={update} />
        )
      )}
      <Disband a={a} update={update} />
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
      {b.banner && <StaffList s={s} a={b} />}
      <div className="front-name">
        {b.banner?.name ?? names(s, b)}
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
      <small>对阵 · {enemyLabel(s, b.rival)}</small>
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
      {!b.banner && !!b.support.length && (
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
          敌军 <b>{fmt(defendersLeft(b))}</b>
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
      {b.banner && (
        <details className="supply-order">
          <summary>整军改派 · 保留番号</summary>
          {sum(b.ours) + pendingCount(b) >= 1000 ? (
            <Assignment s={s} a={b} update={update} />
          ) : (
            <small>兵力不足千人，请先撤军补兵。</small>
          )}
        </details>
      )}
      <Orders s={s} b={b} update={update} />
      {b.banner && <Disband a={b} update={update} />}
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
  zone,
  enlist,
}: {
  city: number;
  initial: number;
  featured: number;
  zone: (i: number) => void;
  enlist: () => void;
} & Navigate) {
  const [base, setBase] = useState(
    s.cities[city].owner === s.side ? depot(s, city) : capital(s),
  );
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
            城防军 <b>{fmt(local.total)}</b>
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
      <div className="tabs military-tabs">
        {[
          "军团 " + (s.fronts.length + s.legions.length),
          "组军",
          "军报" + (s.unread ? " " + s.unread : ""),
          "调防",
          "军区",
          "募兵",
        ].map((t, i) => (
          <button
            className={tab === i ? "teal" : ""}
            key={i}
            onClick={() => {
              if (i === 5) {
                enlist();
                return;
              }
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
      {tab === 3 && <Logistics s={s} update={update} city={base} />}
      {tab === 4 && (
        <Districts
          s={s}
          city={city}
          locate={locate}
          transfer={(i) => {
            setBase(i);
            show(3);
          }}
          raise={() => show(1)}
          zone={zone}
        />
      )}
      {tab === 0 && (
        <>
          {s.legions.map((a) => (
            <FieldCard
              key={a.banner.id}
              s={s}
              a={a}
              locate={locate}
              update={update}
            />
          ))}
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
            组建野战军团
          </button>
          <Columns s={s} rows={s.moves.filter((m) => !isAid(m))} />
          <Position s={s} city={city} update={update} />
        </>
      )}
      {tab === 1 && (
        <>
          <small>
            选择敌国与进攻方向。可直接出击或先到己方边城集结。对同一敌国可组建多个军团。
          </small>
          <div className="row">
            <span>相邻目标 · {targets.length} 城</span>
            <select
              aria-label="选择交战势力"
              value={filter}
              onChange={(e) => setFilter(+e.target.value)}
            >
              <option value={-1}>全部势力</option>
              {factions.map(
                (v, i) =>
                  i !== s.side &&
                  stagingSites(s, i).length > 0 && (
                    <option key={i} value={i}>
                      {v}
                      {s.wars[i] ? " · 交战中" : ""}
                    </option>
                  ),
              )}
            </select>
          </div>
          {filter >= 0 && s.truce[filter] <= s.day && (
            <button
              className="wide teal"
              onClick={() =>
                deploy(
                  s.cities.findIndex(
                    (c, i) => c.owner === filter && near(s, i),
                  ),
                  true,
                )
              }
            >
              在{factions[filter]}前线组建军团
            </button>
          )}
          {targets.map((i) => (
            <button
              className="choice"
              key={i}
              disabled={
                !!reason(s, i) &&
                !s.legions.some(
                  (a) =>
                    s.wars[s.cities[i].owner] &&
                    a.leader >= 0 &&
                    a.ready <= s.day &&
                    sum(fieldCounts(a)) >= 1000,
                )
              }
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
