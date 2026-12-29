import { report, band, garrisonText } from "./recon.ts";
import { StaffRequest, Vacancies } from "./appointments-view.tsx";
import { useSubpage } from "./navigation.tsx";
import { CampaignDesk } from "./planning-view.tsx";
import { ForwardPanel } from "./forward-view.tsx";
import { RivalLines, DuelOrders, HostInfo } from "./encounter-view.tsx";
import { forecast } from "./encounter.ts";
import {
  Ratings,
  GeneralStats,
  shortStats,
  OverviewForces,
  PowerLine,
} from "./ratings-view.tsx";
import { type StaffPlan } from "./ratings.ts";
import { dual } from "./era.ts";
import { ServiceRoll } from "./service-view.tsx";
import { profile } from "./service-roll.ts";
import { ArsenalLink } from "./arsenal-view.tsx";
import { warning } from "./patronage.ts";
import { realmName } from "./foreign.ts";
import { withheld } from "./authority.ts";
import { Maneuvers } from "./maneuver-view.tsx";
import { Compatibility } from "./careers-view.tsx";
import { ArmsLink, Recon, BattleGround, LegionKit } from "./arms-view.tsx";
import { tableFor, distribute, routeDays } from "./arms.ts";
import { TheaterLink } from "./theater-view.tsx";
import { WatchLink } from "./watch-view.tsx";
import { SpecialCouncil } from "./special-view.tsx";
import { Retirement } from "./retirement-view.tsx";
import {
  SupplyPreview,
  SupplyEntry,
  SupplyDesk,
  FieldStores,
} from "./supply-view.tsx";
import { issue, strengthAtFront } from "./supply.ts";
import { disrupted } from "./intel-state.ts";
import { incoming } from "./invasions.ts";
import { resumeSiege, repairUnderSiege } from "./game.ts";
import { EnemyOrders } from "./incursion.tsx";
import { difficulties, enemyRelief } from "./opposition.ts";
import {
  ORDERS_PER_TEN_DAYS,
  commandCandidates,
  districtDefense,
  readyForRelief,
  relieve,
  reorganize,
  supplement,
  reduceLegion,
  canReduce,
  imperialCommand,
  type CommandStaff,
} from "./game.ts";
import {
  goals,
  type Mandate,
  autoMuster,
  commissionMission,
  setMission,
  intervene,
  title as missionTitle,
  missionLoss,
} from "./strategy.ts";
import { council, rations } from "./game.ts";
import { unemployed, enemyLabel, rivalFor } from "./command.ts";
import { courtSeat, seatTitle, exits, sealForce } from "./war.ts";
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
import { useEffect, useState } from "react";
import { Flag, MapPin, ScrollText, ChevronRight } from "lucide-react";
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
        {o.name} · {shortStats(s, i)} · {styles[o.style]} 统{o.skill}
      </option>
    );
  });
}
export function Position({ s, update, city }: { city: number } & Props) {
  const [dest, move] = useState(s.cities[city].owner === s.side ? city : s.hq);
  if (imperialCommand(s))
    return (
      <section className="station">
        <b>
          {rulerTitle(s)} · {imperialCommand(s)}
        </b>
        <small>随军期间无法另行移驻。可在整编军团中改任其他主将。</small>
      </section>
    );
  return (
    <section className="station">
      <div>
        <b>
          <Flag size={16} /> {s.side === 7 ? "御驾" : "主帅"}坐镇 ·{" "}
          {s.cities[s.hq].name}
        </b>
        <small>
          {s.hq === 0 ? "开封大营" : "行营"} · 政令 {s.points}/
          {ORDERS_PER_TEN_DAYS}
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
        {dual(s, s.day + days)}抵达
        {rest ? " · 休整至" + dual(s, s.day + days + 3) : ""}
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
              {dual(s, m.arrival)}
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
            两。按实际人数扣减城防军，不扣人口和政令。欠饷、断粮、白银或合格兵源不足时暂停。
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
                  " 两。"}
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
          下次结算 · {dual(s, s.day + 10 - (s.day % 10))} ·{" "}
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
          dual(s, plan.last) +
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
      {preview.total > 0 && <small>预计{dual(s, preview.last)}全部到齐</small>}
    </section>
  );
}

function Logistics({ s, update, city }: Props & { city: number }) {
  const depots = camps(s);
  const ids = [
    ...depots,
    ...s.cities.flatMap((c, i) =>
      c.owner === s.side && !depots.includes(i) && (c.royal || c.imperial)
        ? [i]
        : [],
    ),
  ];
  const local = s.cities[city].owner === s.side ? city : CENTRAL;
  const [chosen, change] = useState(local > 0 ? local : CENTRAL);
  const sources = [
    CENTRAL,
    PERSONAL,
    ...royalPosts(s),
    ...posts(s),
    ...depots.slice(1),
  ];
  const src = sources.includes(chosen) ? chosen : CENTRAL;
  const [dest, move] = useState(local > 0 ? capital(s) : 1);
  const [amount, set] = useState(() =>
    String(Math.min(1000, strength(s, src))),
  );
  const [filter, search] = useState("");
  const destinations = (src < 0 ? ids : depots).filter((i) =>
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
      <h4>大营与前哨 · 点人数选调出兵源</h4>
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
              {withheld(s, i) && (
                <small>
                  {c.name}城防军 · {withheld(s, i)}
                </small>
              )}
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
                  <small>
                    {depots.includes(i)
                      ? district(i, s).name.slice(0, -2)
                      : "前哨"}
                  </small>
                </button>
                {cityTroops(s, i).map((n, k) => (
                  <button
                    key={k}
                    disabled={!n || !!withheld(s, camps[k])}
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
type FieldUnit = Legion | Front;
const rulerTitle = (s: Game) => (s.side === 7 ? "御驾亲征" : "亲自领军");
function useStaff(s: Game, a?: FieldUnit, defense = false) {
  const choices = commandCandidates(s, a, defense);
  const initial = a?.leader ?? (defense ? districtDefense(s).leader : -1);
  const [selected, pick] = useState(
    choices.includes(initial)
      ? initial
      : (choices.find((i) => i !== 0) ?? choices[0] ?? -1),
  );
  const leader = choices.includes(selected) ? selected : -1;
  const [draft, set] = useState<CommandStaff>(() => ({
    deputies: a?.banner?.deputies ?? [],
    generals: a?.support.filter((i) => !a.banner?.deputies.includes(i)) ?? [],
  }));
  const staff: CommandStaff = {
    deputies: draft.deputies.filter(
      (i) => i !== leader && choices.includes(i) && i > 0,
    ),
    generals: draft.generals.filter(
      (i) => i !== leader && choices.includes(i) && i > 0,
    ),
  };
  return { leader, choices, staff, pick, set };
}
function StaffControls({
  s,
  value,
  label,
}: {
  s: Game;
  value: ReturnType<typeof useStaff>;
  label: string;
}) {
  const { leader, staff, choices, pick, set } = value;
  function role(id: number, key: keyof CommandStaff) {
    const after = {
      deputies: staff.deputies.filter((i) => i !== id),
      generals: staff.generals.filter((i) => i !== id),
    };
    if (!staff[key].includes(id)) after[key].push(id);
    set(after);
  }
  function change(id: number) {
    pick(id);
    set({
      deputies: staff.deputies.filter((i) => i !== id),
      generals: staff.generals.filter((i) => i !== id),
    });
  }
  const list = (ids: number[]) =>
    ids.map((i) => s.officers[i].name).join("、") || "未任命";
  return (
    <section className="staff-picker">
      <Compatibility
        s={s}
        team={[leader, ...staff.deputies, ...staff.generals]}
      />
      <div className="field-action">
        主将
        <select
          aria-label={label + "主将"}
          value={leader}
          onChange={(e) => change(+e.target.value)}
        >
          {leader < 0 && <option value={-1}>请选择主将</option>}
          {options(s, choices)}
        </select>
      </div>
      <GeneralStats s={s} i={leader} />
      {choices.includes(0) ? (
        <button
          className={"wide " + (leader === 0 ? "teal" : "")}
          aria-pressed={leader === 0}
          onClick={() => change(0)}
        >
          {rulerTitle(s)} · {s.officers[0].name}
        </button>
      ) : (
        <small>
          {s.officers[0].name}
          {imperialCommand(s)
            ? "已随" + imperialCommand(s) + "出动"
            : "暂不可调"}
          ，不能同时领两军。
        </small>
      )}
      <details className="officer-orders">
        <summary>
          任命副将 {staff.deputies.length}/3 · 随军将领 {staff.generals.length}{" "}
          人
        </summary>
        <small>可按任命顺序接掌兵权。再点已选职务即可卸任。</small>
        {choices
          .filter((i) => i !== leader && i !== 0)
          .map((i) => (
            <div className="staff-line" key={i}>
              <span>
                {s.officers[i].name} <small>{shortStats(s, i)}</small>
              </span>
              {(["deputies", "generals"] as const).map((key) => {
                const active = staff[key].includes(i),
                  name = key === "deputies" ? "副将" : "随军";
                return (
                  <button
                    key={key}
                    className={active ? "teal" : ""}
                    aria-label={label + s.officers[i].name + name}
                    aria-pressed={active}
                    disabled={
                      !active &&
                      key === "deputies" &&
                      staff.deputies.length >= 3
                    }
                    onClick={() => role(i, key)}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          ))}
      </details>
      <small>
        副将　{list(staff.deputies)}
        <br />
        随军　{list(staff.generals)}
      </small>
    </section>
  );
}
function ReliefDraft({ s, a, update }: Props & { a?: Legion }) {
  const v = useStaff(s, a, true);
  const [mode, choose] = useState(0);
  const apply = (rows: Contingent[]) =>
    update(
      (g) => relieve(g, v.leader, v.staff, mode, rows, a?.banner.id),
      "",
      true,
    );
  return (
    <>
      {a ? (
        <div className="ledger">
          <div>
            {s.cities[a.city].name} · {a.banner.name}
            <b>{fmt(sum(fieldCounts(a)))} 人</b>
          </div>
          <small>
            {formation(fieldCounts(a))}。
            {incoming(s)
              ? "预计 " +
                (a.city === s.ambush
                  ? "本城即战"
                  : travel(a.city, s.ambush) + " 日抵达") +
                "。"
              : ""}
            整团赴援，战后保留番号及余部。
          </small>
        </div>
      ) : (
        <small>
          可调空闲将领和本军区主副将。最近的部队先迎战，其余每远一日，晚两刻参战。战后余部按原营归建。
        </small>
      )}
      {a && (
        <Recon
          s={s}
          id={s.ambush}
          row={distribute(fieldCounts(a), tableFor(s, a.banner.kit))}
          defense
          enemy={s.raidOwner}
        />
      )}
      <StaffControls s={s} value={v} label="救援" />
      {a && (
        <Ratings
          s={s}
          a={a}
          staff={{ leader: v.leader, ...v.staff }}
          title="驰援预估"
        />
      )}
      <div className="tabs plan">
        {modes.map((m, i) => (
          <button
            key={i}
            className={mode === i ? "teal" : ""}
            aria-pressed={mode === i}
            onClick={() => choose(i)}
          >
            {m}
          </button>
        ))}
      </div>
      {v.leader < 0 && (
        <strong className="caution">
          没有可用主将，请改选军团或其他守城方案。
        </strong>
      )}
      {a ? (
        <button
          className="wide red"
          disabled={v.leader < 0}
          onClick={() => apply([])}
        >
          整团驰援{s.cities[s.ambush].name}
        </button>
      ) : (
        <Muster
          s={s}
          target={s.ambush}
          variant="relief"
          planStaff={{ leader: v.leader, ...v.staff }}
          mode={mode}
          disabled={v.leader < 0}
          submit={apply}
        />
      )}
    </>
  );
}
export function ReliefOrders({ s, update }: Props) {
  const [open, toggle] = useState(false);
  const [key, choose] = useState(-1);
  const a = s.legions.find((g) => g.banner.id === key);
  return (
    <div className="relief-orders">
      <button
        className="wide teal"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        {open ? "收起救援安排" : "自选援军 · 点将调兵"}
      </button>
      {open && (
        <div className="mobilize">
          <div className="field-action">
            调兵
            <select
              aria-label="救援部队"
              value={key}
              onChange={(e) => choose(+e.target.value)}
            >
              <option value={-1}>从各营选兵</option>
              {s.legions.map((g) => (
                <option
                  key={g.banner.id}
                  value={g.banner.id}
                  disabled={!readyForRelief(s, g)}
                >
                  {g.banner.name} · {fmt(sum(fieldCounts(g)))} 人
                  {readyForRelief(s, g) ? "" : " · 未就绪"}
                </option>
              ))}
            </select>
          </div>
          <ReliefDraft s={s} a={a} key={key} update={update} />
        </div>
      )}
    </div>
  );
}
function RosterEditor({ s, a, update }: Props & { a: FieldUnit }) {
  const k = a.banner!,
    v = useStaff(s, a);
  const changed =
    a.leader !== v.leader ||
    v.staff.deputies.join() !== k.deputies.join() ||
    v.staff.generals.join() !==
      a.support.filter((i) => !k.deputies.includes(i)).join();
  return (
    <>
      <StaffControls s={s} label={k.name + "整编"} value={v} />
      <Ratings
        s={s}
        a={a}
        staff={{ leader: v.leader, ...v.staff }}
        title="整编预估"
      />
      <small>
        {v.leader === 0
          ? "亲征期间由你担任主将，不能同时坐镇后方或领另一军。"
          : "未列入新阵容的原将领会卸任待命。"}
        番号、战绩和士气保留。
      </small>
      <button
        className="wide teal"
        disabled={v.leader < 0 || !changed}
        onClick={() =>
          update(
            (g) => reorganize(g, k.id, v.leader, v.staff),
            "将领任命已更新",
          )
        }
      >
        确认任命
      </button>
    </>
  );
}
function ReleaseRows({ s, a, update }: Props & { a: FieldUnit }) {
  const units = "target" in a ? remnants(a) : a.units;
  const [draft, set] = useState(() => units.map(() => "0"));
  const amounts = draft.map(Number);
  const total = sum(amounts),
    left = sum(units.map((u) => u.count)) - total;
  const bad = units.some(
    (u, i) =>
      !Number.isSafeInteger(amounts[i]) ||
      amounts[i] < 0 ||
      amounts[i] > u.count,
  );
  return (
    <>
      <small>
        按营填写调出人数，余部留在军团。调出的兵马按行程返回原营，不改变军种。
      </small>
      {units.map((u, i) => (
        <div key={i} className="detach-row">
          <span>
            {campLabel(s, u)} · {fmt(u.count)} 人
          </span>
          <div className="field-action">
            调出
            <input
              type="number"
              inputMode="numeric"
              aria-label={a.banner!.name + "调出" + (i + 1)}
              min={0}
              max={u.count}
              value={draft[i]}
              onChange={(e) =>
                set(draft.map((n, j) => (i === j ? e.target.value : n)))
              }
            />
            <button
              onClick={() =>
                set(
                  draft.map((n, j) =>
                    i === j ? String(Math.floor(u.count / 2)) : n,
                  ),
                )
              }
            >
              半数
            </button>
            <button
              onClick={() =>
                set(draft.map((n, j) => (i === j ? String(u.count) : n)))
              }
            >
              全部
            </button>
          </div>
        </div>
      ))}
      {bad ? (
        <strong className="caution">请核对各营人数</strong>
      ) : (
        <small>
          调出 {fmt(total)} 人，留军 {fmt(left)} 人。
          {"target" in a
            ? "前线需留至少 1,000 人。"
            : "至少留 1 人，解散需另行确认。"}
        </small>
      )}
      <button
        className="wide red"
        disabled={bad || !total || left < ("target" in a ? 1000 : 1)}
        onClick={() => {
          if (
            confirm(
              "从" +
                a.banner!.name +
                "调出 " +
                fmt(total) +
                " 人分路归营？将保留军团建制。",
            )
          )
            update(
              (g) => reduceLegion(g, a.banner!.id, amounts),
              "调出部队已启程",
            );
        }}
      >
        下令调出
      </button>
    </>
  );
}
function EditLegion({ s, a, update }: Props & { a: FieldUnit }) {
  const [open, show] = useState(false),
    [tab, select] = useState(0);
  const front = "target" in a;
  const k = a.banner!;
  return (
    <section className="edit-legion">
      <button
        className="wide teal"
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        {open ? "收起整编" : "整编军团 · 将领与兵力"}
      </button>
      {open && (
        <>
          <div className="tabs">
            {["任免将领", "调入兵力", "调出兵力"].map((name, i) => (
              <button
                key={i}
                className={tab === i ? "teal" : ""}
                onClick={() => select(i)}
              >
                {name}
              </button>
            ))}
          </div>
          {tab === 0 && (
            <RosterEditor
              s={s}
              a={a}
              update={update}
              key={[k.id, a.leader, a.support, k.deputies].join("/")}
            />
          )}
          {tab === 1 &&
            (!front && a.ready > s.day ? (
              <small>集结或休整结束后可调入新兵。</small>
            ) : (
              <Muster
                key={k.id + "-" + s.moves.length}
                s={s}
                target={front ? a.target : a.city}
                variant={front ? "front" : "station"}
                submit={(rows) =>
                  update((g) => supplement(g, k.id, rows), "调入军令已发")
                }
              />
            ))}
          {tab === 2 &&
            (!canReduce(s, a) ? (
              <small>请待各部会齐并结束休整再调出兵力。</small>
            ) : !a.units.length ? (
              <small>暂无兵力可调。</small>
            ) : (
              <ReleaseRows
                key={k.id + "-" + s.moves.length}
                s={s}
                a={a}
                update={update}
              />
            ))}
        </>
      )}
    </section>
  );
}

function Muster({
  s,
  target,
  aid,
  planStaff,
  variant,
  rally,
  strategic = false,
  mode,
  submit,
  disabled = false,
}: {
  s: Game;
  target: number;
  aid?: Front;
  planStaff?: StaffPlan;
  variant?: "relief" | "station" | "front";
  rally?: number;
  strategic?: boolean;
  mode?: number;
  submit: (rows: Contingent[], timing: Timing) => void;
  disabled?: boolean;
}) {
  const relief = variant === "relief",
    supply = variant === "station" || variant === "front";
  const ids = muster(s, target, 1);
  if (relief) {
    const local = depot(s, target);
    ids.sort(
      (a, b) =>
        Number(station(s, b) === target) - Number(station(s, a) === target) ||
        travel(station(s, a), target) - travel(station(s, b), target) ||
        Number(b === local) - Number(a === local),
    );
  }
  const [open, show] = useState(false),
    [query, search] = useState("");
  const first =
    ids.find((i) => strength(s, i) >= (aid || supply ? 1 : 1000)) ?? ids[0];
  function draft(source: number) {
    const max = strength(s, source);
    return {
      source,
      value: String(
        aid || supply
          ? Math.min(max, 1000)
          : Math.min(
              max,
              Math.max(1000, Math.min(8000, Math.floor(max / 200) * 100)),
            ),
      ),
    };
  }
  const [amount, write] = useState("100000");
  const fill = (n: number) =>
    autoMuster(s, target, n).map(({ source, count }) => ({
      source,
      value: String(count),
    }));
  const [selected, pick] = useState(() =>
    strategic ? fill(100000) : ids.length ? [draft(first)] : [],
  );
  const name = s.cities[target].name;
  const label = relief
    ? "救援"
    : supply
      ? "调入"
      : aid
        ? "增援" + name
        : "出征";
  const rows = selected.map(({ source, value }) => ({
    source,
    count: Number(value),
  }));
  const { total, counts, error, routes } = musterPlan(
    s,
    target,
    rows,
    aid || supply ? 1 : 1000,
    relief && !!incoming(s),
  );
  const expense =
    aid || variant === "front"
      ? 300
      : variant || rally !== undefined
        ? 0
        : issue(total);
  const [timing, setTiming] = useState<Timing>("会齐再战");
  const latest = Math.max(s.day, ...routes.map((r) => r.arrival));
  const earliest = Math.min(latest, ...routes.map((r) => r.arrival));
  const chooseTiming =
    !variant && rally === undefined && !aid && earliest < latest;
  const early = relief
    ? earliest < latest
    : chooseTiming && timing === "先到先战";
  const batches = new Map<number, number>();
  routes.forEach(({ arrival }, i) =>
    batches.set(arrival, (batches.get(arrival) ?? 0) + rows[i].count),
  );
  const opening = batches.get(earliest) ?? 0;
  const firstCounts =
    early && !error
      ? musterPlan(
          s,
          target,
          rows.filter((_, i) => routes[i]?.arrival === earliest),
          1,
        ).counts
      : counts;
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
      {s.authority.marches.length > 0 && (
        <small>
          藩镇城防军仅列听调与奉调兵源。迟调或拒命时，请到「朝堂 →
          削藩与集权」征调或安抚。
        </small>
      )}
      {strategic && (
        <>
          <div className="field-action">
            计划兵力
            <input
              aria-label="计划兵力"
              inputMode="numeric"
              value={amount}
              onChange={(e) => {
                write(e.target.value);
                pick([]);
              }}
            />
            <button onClick={() => pick(fill(Number(amount)))}>自动配兵</button>
          </div>
          <small>优先禁军，再调附近城防军，最后调亲军。可逐营调整。</small>
          {!rows.length && (
            <small className="caution">
              {fill(Number(amount)).length
                ? "点击自动配兵确认人数。"
                : "请填至少一千人，且不超过可用兵力。"}
            </small>
          )}
        </>
      )}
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
                <span>
                  {(musterPlan(
                    s,
                    target,
                    [{ source: i, count: strength(s, i) }],
                    1,
                    relief && !!incoming(s),
                  ).routes[0]?.arrival ?? s.day) - s.day}{" "}
                  日
                </span>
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
        const days =
          (musterPlan(
            s,
            target,
            [{ source, count: ok ? n : max }],
            1,
            relief && !!incoming(s),
          ).routes[0]?.arrival ?? s.day) - s.day;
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
                  <span>
                    {relief ? "路程 " + days + " 日" : days + " 日抵达"}
                  </span>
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
                  (relief
                    ? s.day + days === earliest
                      ? "首批迎敌"
                      : "开战 " + 2 * (s.day + days - earliest) + " 刻后加入"
                    : date(s.day + days).split("年")[1] + "抵达")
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
            {relief
              ? incoming(s)
                ? dual(s, earliest) + " 先锋抵达"
                : "首批迎敌"
              : date(early ? earliest : latest).split("年")[1] +
                (early ? "开战" : rows.length > 1 ? "会齐" : "抵达")}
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
          {planStaff && planStaff.leader >= 0 && (
            <Ratings
              s={s}
              counts={firstCounts}
              staff={planStaff}
              title={early ? "先锋预估" : "成军预估"}
            />
          )}
          {(!variant || relief) && rally === undefined && !aid && !error && (
            <Recon
              s={s}
              id={target}
              row={distribute(firstCounts, s.arms)}
              day={
                relief
                  ? incoming(s)
                    ? earliest
                    : s.day
                  : early
                    ? earliest
                    : latest
              }
              defense={relief}
              enemy={relief ? s.raidOwner : s.cities[target].owner}
            />
          )}
          {!variant && rally === undefined && !early && rows.length > 1 && (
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
          {relief ? (
            <span>
              守城免出击粮，交战每刻最多耗粮 {Math.ceil(total / 185)} 石。
            </span>
          ) : supply ? (
            <span>
              {variant === "front"
                ? "会齐后加入战场，战事提前结束则折返。"
                : "各营按行程赴驻地会师，保留原有兵种。"}
            </span>
          ) : rally !== undefined ? (
            <span>
              各部在{name}会齐{strategic ? "后自主作战" : "待命"}，
              {rally === -1
                ? "不向任何势力宣战"
                : s.wars[rally]
                  ? "已与" + realmName(s, rally) + "交战"
                  : "组军即向" + realmName(s, rally) + "宣战"}
              。
              {strategic
                ? "预计全国每日耗粮 " +
                  fmt(Math.ceil(rations(s) + counts[2] / 96)) +
                  " 石，首次出击另拨 " +
                  fmt(issue(total)) +
                  " 石，按实际余兵调整。"
                : "集结不耗出击粮。"}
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
      {expense >= 1200 && total > 0 && !error && (
        <SupplyPreview s={s} target={target} total={total} counts={counts} />
      )}
      {expense > 300 && s.grain < expense && (
        <small>出征粮不足，请先购粮</small>
      )}
      {expense === 300 && s.grain < 300 && <small>增援需粮 300 石</small>}
      <button
        className={aid ? "wide teal" : "wide red"}
        disabled={disabled || !!error || s.grain < expense}
        onClick={() => submit(rows, early ? "先到先战" : "会齐再战")}
      >
        {strategic
          ? "下达军令 · " + fmt(total) + " 人"
          : relief
            ? "驰援" + name + " · " + fmt(total) + " 人"
            : supply
              ? variant === "front"
                ? "前线补兵 · 300 石"
                : "下令调入"
              : aid
                ? "增援 · 300 石"
                : rally !== undefined
                  ? "组建军团 · 赴" + name + "集结"
                  : (forecast(s, s.cities[target].owner, target)
                      ? "出阵决战 · 拨粮 "
                      : "组军出击 · 拨粮 ") +
                    fmt(expense) +
                    " 石"}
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
        {dual(s, arrival)}会齐{rest ? " · 休整至" + dual(s, arrival + 3) : ""}
      </small>
    </div>
  );
}

function Orders({ s, b, update }: Props & { b: Front }) {
  const c = s.cities[b.target];
  const [tab, show] = useState(0),
    [chosen, appoint] = useState(-1),
    [dest, move] = useState(capital(s)),
    [other, switchTo] = useState(-1);
  const idle = generals(s, -1, tab === 3);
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

function ScoutReport({ s, city }: { s: Game; city: number }) {
  const { total, sources } = enemyRelief(s, city);
  const c = s.cities[city];
  const seat = courtSeat(s, c.owner) === city;
  const cut = disrupted(s, city);
  const intel = report(s, city);
  if (!intel.exact)
    return (
      <div className="scout-report">
        <b>
          {intel.source} · 守军 {garrisonText(s, city)}
        </b>
        <small>
          {intel.unknown || intel.stale
            ? "敌情未明"
            : "预计迎战 " + band(c.guards + total) + " 人"}
          。刺探本州可查守将与援军来源。
          {seat ? "国主驻此，守军反击增强 25%。" : ""}
          {cut ? "粮道已断，反击减弱 20%。" : ""}
        </small>
      </div>
    );
  if (!s.difficulty)
    return (
      <small>
        {warning(s, c.owner)}休闲 · 敌城独守
        {cut ? " · 粮道已断，反击减弱 20%" : ""}
      </small>
    );
  return (
    <div className="scout-report">
      {warning(s, c.owner) && <b>{warning(s, c.owner)}</b>}
      {cut && (
        <small>粮道已断 · {dual(s, cut.until)}前援军减半，反击减弱 20%</small>
      )}
      <div className="row">
        <b>{difficulties[s.difficulty].name} · 敌情</b>
        <strong>预计迎战 {fmt(c.guards + total)} 人</strong>
      </div>
      <small>
        {total
          ? "守军 " + fmt(c.guards) + " 人，邻城可援 " + fmt(total) + " 人。"
          : "预计无邻城援军。"}
        {seat ? "此地为国主驻地，守军反击增强 25%。" : ""}
      </small>
      {total > 0 && (
        <details>
          <summary>查看援军来源 · {sources.length} 城</summary>
          {sources.map((r) => (
            <div key={r.city} className="row">
              <span>{s.cities[r.city].name}</span>
              <b>{fmt(r.count)} 人</b>
            </div>
          ))}
          <small>交锋前围攻邻城，可阻止该城出援。实际兵力以交锋时为准。</small>
        </details>
      )}
    </div>
  );
}
export function Deployment({
  s,
  update,
  city,
  rally = false,
  peace = false,
  strategic = false,
}: {
  city: number;
  rally?: boolean;
  peace?: boolean;
  strategic?: boolean;
} & Props) {
  const c = s.cities[city],
    free = generals(s, -1);
  const [mode, order] = useState(free.length ? 3 : 0);
  const candidates = strategic
    ? s.officers.flatMap((_, i) => (unemployed(s, i) ? [i] : []))
    : [];
  const [spec, setSpec] = useState<Mandate>(defaultOrder);
  const [leader, appoint] = useState(
    free[0] ?? (strategic ? (candidates[0] ?? -1) : available(s, 0) ? 0 : -1),
  );
  const [roles, assign] = useState<Record<number, string>>({}),
    [title, rename] = useState("第" + s.nextLegion + "军团"),
    [staging, stageAt] = useState(rally);
  const seat = strategic ? courtSeat(s, c.owner) : -1;
  const dest = seat < 0 ? city : seat;
  const sites = peace
    ? s.cities
        .flatMap((v, i) => (v.owner === s.side ? [i] : []))
        .sort((a, b) => Number(b === city) - Number(a === city))
    : stagingSites(s, c.owner).sort(
        (a, b) => travel(a, dest) - travel(b, dest),
      );
  const [site, chooseSite] = useState(sites[0]);
  const staff = {
    name: title,
    deputies: free.filter((i) => i !== leader && roles[i] === "副将"),
    generals: free.filter((i) => i !== leader && roles[i] === "随军"),
  };
  const staffIssue = staffError(s, leader, staff);
  const host = peace
    ? undefined
    : forecast(
        s,
        c.owner,
        staging
          ? objectives(s, c.owner).sort(
              (a, b) => travel(site, a) - travel(site, b),
            )[0]
          : city,
      );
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
      disabled={s.grain < issue(sum(fieldCounts(a)))}
      onClick={() =>
        update(
          (g) => sortie(g, a.banner.id, city, a.leader === 0 ? 0 : 3),
          a.banner.name + "已出发",
          true,
        )
      }
    >
      {a.banner.name} · 进攻{c.name}
      <small>
        从{s.cities[a.city].name}出发 · {fmt(sum(fieldCounts(a)))} 人 ·{" "}
        {routeDays(s, a, city)} 日 · 拨粮 {fmt(issue(sum(fieldCounts(a))))} 石
        <br />
        士气 {a.morale} · <PowerLine s={s} a={a} />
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
  return (
    <section className="mobilize">
      <div className="row">
        <b style={{ color: inks[c.owner] }}>
          {realmName(s, c.owner)} ·{" "}
          {peace ? "常备军" : staging ? "前线" : c.name}
        </b>
        <span>
          {staging
            ? strategic
              ? "会齐后自主出击"
              : "集结后再选目标"
            : "守军 " + garrisonText(s, city) + "　城防 " + c.wall}
        </span>
      </div>
      {!staging && !host && report(s, city).exact && (
        <small>预计守将 · {enemyLabel(s, rivalFor(s, c.owner, city))}</small>
      )}
      {host && (
        <>
          <HostInfo s={s} h={host} preview />
          <small>
            {staging
              ? "集结后可在军务中向敌军邀战。"
              : "将先与主力决战，野战获胜不会占领城池。"}
          </small>
        </>
      )}
      {!staging && <Recon s={s} id={city} />}
      {!staging && !host && <ScoutReport s={s} city={city} />}
      {!staging && !host && city === courtSeat(s, c.owner) && (
        <div className="front-card court-news">
          <strong>
            {seatTitle(s, city)} · {realmName(s, c.owner)}国主驻此
          </strong>
          <small>
            {exits(s, city).length
              ? !report(s, city).exact
                ? "刺探此州可估算截获国主所需兵力。也可先切断退路。"
                : "破城时参战余部至少 " +
                  fmt(
                    sealForce(s, city, c.guards + enemyRelief(s, city).total),
                  ) +
                  " 人方可截获国主（按预计守军计算）。也可先夺取周边州府，切断退路。"
              : "退路已断，攻克此城即可俘获国主。"}
            标准与困难下，俘君后仍须削弱敌军、夺取州城，才能迫降。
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
      {peace ? (
        <small>
          可在任一己方州城集结。组军不宣战，驻定后可从军团档案核编、赐号、调拨装备。
        </small>
      ) : strategic ? (
        <StrategyConfig spec={spec} change={setSpec} />
      ) : (
        <div className="tabs">
          <button
            disabled={!!reason(s, city)}
            className={!staging ? "teal" : ""}
            onClick={() => stageAt(false)}
          >
            直接攻取{c.name}
          </button>
          <button
            className={staging ? "teal" : ""}
            onClick={() => stageAt(true)}
          >
            先到前线集结
          </button>
        </div>
      )}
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
                disabled={i === 3 && (!free.length || leader === 0)}
                aria-pressed={mode === i}
                className={mode === i ? "teal" : ""}
                onClick={() => order(i)}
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
                (imperialCommand(s)
                  ? "正随" + imperialCommand(s) + "亲征"
                  : "坐镇" + s.cities[s.hq].name) +
                  "，各路同时推进，随时调整军令。",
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
              if (v === 0) order(0);
              assign({ ...roles, [v]: "" });
            }}
          >
            {options(s, strategic ? free : generals(s, -1, true))}
            {strategic && candidates.length > 0 && (
              <optgroup label="在野 · 可招揽">
                {options(s, candidates)}
              </optgroup>
            )}
          </select>
        </div>
        <GeneralStats s={s} i={leader} />
        {strategic && !officer.hired && (
          <button
            className="wide teal"
            onClick={() =>
              update((g) => council(g, "招揽", leader), officer.name + "已来投")
            }
          >
            招揽{officer.name} · 1,500 两
          </button>
        )}
        {!strategic && available(s, 0) && (
          <button
            className={"wide " + (leader === 0 ? "teal" : "")}
            aria-pressed={leader === 0}
            onClick={() => {
              appoint(0);
              order(0);
            }}
          >
            {rulerTitle(s)} · {s.officers[0].name}
          </button>
        )}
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
                  {s.officers[i].name} <small>{shortStats(s, i)}</small>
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
      <Compatibility
        s={s}
        team={[leader, ...staff.deputies, ...staff.generals]}
      />
      {staffIssue && <small className="caution">{staffIssue}</small>}
      <small>
        {peace
          ? "从现有大营调兵，集结后驻守所选州城，未奉旨不会解散。"
          : "胜后留驻前线。议和或灭国后请旨，未经确认不会解散。"}
      </small>
      <Muster
        s={s}
        key={strategic ? site : "manual"}
        planStaff={{ leader, ...staff }}
        strategic={strategic}
        target={staging ? site : city}
        mode={mode}
        rally={peace ? -1 : staging ? c.owner : undefined}
        disabled={!!staffIssue}
        submit={(rows, timing) =>
          update(
            (g) =>
              strategic
                ? commissionMission(g, c.owner, site, leader, staff, rows, spec)
                : staging
                  ? assemble(
                      g,
                      peace ? -1 : c.owner,
                      site,
                      leader,
                      staff,
                      rows,
                      peace,
                    )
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
  update,
  query,
  find,
  s,
  city,
  locate,
  transfer,
  zone,
}: {
  update: Props["update"];
  query: string;
  find: (value: string) => void;
  zone: (i: number) => void;
  s: Game;
  city: number;
  locate: (i: number) => void;
  transfer: (i: number) => void;
}) {
  const base = s.cities[city].owner === s.side ? depot(s, city) : capital(s);
  const list = bases(s).sort((a, b) => Number(b === base) - Number(a === base));
  return (
    <>
      <Vacancies s={s} update={update} />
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
                  ? "接壤 " + rivals.map((j) => realmName(s, j)).join("、")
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
      <span>
        主将　
        {a.leader === 0
          ? rulerTitle(s) + " · " + s.officers[0].name
          : a.leader < 0
            ? "空缺，待任命"
            : names([a.leader])}
      </span>
      {!!deputies.length && <span>副将　{names(deputies)}</span>}
      {!!extras.length && <span>随军　{names(extras)}</span>}
      <Compatibility s={s} team={[a.leader, a.deputy, ...a.support]} />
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
              "」？番号及战史将撤销，余装归库，余部按原军区分路归建。取消可保留军团。",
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
  const rival = forecast(s, war, target);
  const needed = issue(
    "target" in a ? strengthAtFront(a) : sum(fieldCounts(a)),
  );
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
              {realmName(s, id)} · {objectives(s, id).length} 处可攻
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
              {s.cities[i].name} · 守军 {garrisonText(s, i)} · {eta(i)} 日
            </option>
          ))}
        </select>
      </div>
      <Recon
        s={s}
        id={target}
        day={s.day + eta(target)}
        row={distribute(
          "city" in a ? fieldCounts(a) : battleCounts(s, a),
          tableFor(s, k.kit),
        )}
      />
      {rival ? (
        <>
          <HostInfo s={s} h={rival} preview />
          <small>先在城外决战，胜后可继续攻城。</small>
        </>
      ) : (
        <ScoutReport s={s} city={target} />
      )}
      <div className="field-action">
        指挥
        <select
          aria-label={k.name + "指挥方式"}
          value={mode}
          onChange={(e) => setMode(+e.target.value)}
        >
          {[3, 0, 1, 2].map((m) => (
            <option key={m} value={m} disabled={m === 3 && a.leader === 0}>
              {m === 3 ? "分路出征" : modes[m]}
            </option>
          ))}
        </select>
      </div>
      {redirecting && (
        <small>
          保留原军团，按各部当前位置改道，预计{dual(s, s.day + eta(target))}
          会齐进攻。
        </small>
      )}
      <button
        className="wide red"
        disabled={s.grain < needed}
        onClick={() => {
          if (
            redirecting &&
            !confirm(
              k.name +
                ("target" in a
                  ? "将撤出" + s.cities[a.target].name + "战场，未到援军折返。"
                  : "将") +
                "保留建制，改派进攻" +
                realmName(s, war) +
                "的" +
                s.cities[target].name +
                "，拨粮 " +
                fmt(needed) +
                " 石。确认下令？",
            )
          )
            return;
          update((g) => retask(g, k.id, target, mode), k.name + "已出发");
        }}
      >
        {label}
        {s.cities[target].name} · 拨粮 {fmt(needed)} 石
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
  const gap = profile(s, a).target - sum(fieldCounts(a));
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
              {gap > 0 && (
                <button
                  className="wide"
                  onClick={() =>
                    setAmount(String(Math.min(gap, strength(s, source))))
                  }
                >
                  按缺额填入 · {fmt(Math.min(gap, strength(s, source)))} 人
                </button>
              )}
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
  if (a.wing)
    return (
      <section className="front-card">
        <strong>
          {k.name} · {a.wing.target}会战
        </strong>
        <p>
          {s.officers[a.leader].name} · {fmt(count)} 人 ·{" "}
          {a.wing.joined ? "已合围" : "还有 " + (a.ready - s.day) + " 日抵达"}
        </p>
        <ServiceRoll s={s} a={a} update={update} />
        <Ratings s={s} a={a} />
        <small>{formation(fieldCounts(a))}</small>
        <small>随主攻军团同进退，可在战区查看军报。</small>
      </section>
    );
  return (
    <section className="front-card field-party">
      <div className="sector-heading">
        <strong>{k.name}</strong>
        <span>
          {k.enemy === -1
            ? "常备军"
            : s.wars[k.enemy]
              ? realmName(s, k.enemy) + "战线"
              : "原属" + realmName(s, k.enemy) + "战线"}{" "}
          · {k.battles} 战 {k.victories} 胜
        </span>
      </div>
      <ServiceRoll key={k.id} s={s} a={a} update={update} />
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
            : k.enemy === -1
              ? "驻地待命"
              : "前线待命"}
        </b>
      </div>
      <StaffList s={s} a={a} />
      <Ratings s={s} a={a} />
      {count > 0 && (
        <>
          <small>{formation(fieldCounts(a))}</small>
          <LegionKit s={s} a={a} update={update} />
        </>
      )}
      <MissionOrders s={s} update={update} a={a} />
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
          预计{dual(s, a.ready)}
          {a.retreat
            ? "抵达后休整三日"
            : a.routes.length
              ? "集结完毕"
              : "结束休整"}
          。
        </small>
      )}
      <EditLegion s={s} a={a} update={update} />
      <StationOrders s={s} a={a} update={update} />
      {count < 1000 ? (
        <small>兵力不足一千人，补兵后可再战。</small>
      ) : (
        a.leader >= 0 &&
        (!waiting || (a.routes.length > 0 && !a.retreat)) && (
          <Assignment key={a.leader} s={s} a={a} update={update} />
        )
      )}
      <Disband a={a} update={update} />
    </section>
  );
}

export function FrontCard({
  supply,
  s,
  b,
  update,
  locate,
}: Pick<Navigate, "s" | "update" | "locate"> & {
  b: Front;
  supply: () => void;
}) {
  const c = s.cities[b.target],
    groups = breakdown(s, b).length;
  return (
    <section className="front-card" id={"watch-target-" + b.target}>
      <div className="front-title">
        <button onClick={() => locate(b.target)}>
          <MapPin size={16} />
          {c.name} · {realmName(s, c.owner)}
        </button>
        <b>{stage(s, b)}</b>
      </div>
      {!!b.allied && <small>另有协同军团 {fmt(b.allied)} 人参战</small>}
      <DuelOrders s={s} b={b} update={update} />
      <FieldStores b={b} open={supply} />
      {b.banner && (
        <ServiceRoll key={b.banner.id} s={s} a={b} update={update} />
      )}{" "}
      {b.banner && <StaffList s={s} a={b} />}
      {b.banner && <MissionOrders s={s} update={update} a={b} />}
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
      <BattleGround s={s} b={b} compact />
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
      <Ratings
        s={s}
        a={b}
        title={b.pending.length ? "先锋" : b.allied ? "主攻" : undefined}
      />
      <small>
        敌军 {fmt(defendersLeft(b))} 人 · 士气 {Math.max(0, b.will)}
      </small>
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
            <Assignment key={b.leader} s={s} a={b} update={update} />
          ) : (
            <small>兵力不足千人，请先撤军补兵。</small>
          )}
        </details>
      )}
      {b.banner && <EditLegion s={s} a={b} update={update} />}
      <Orders s={s} b={b} update={update} />
      {b.banner && <Disband a={b} update={update} />}
    </section>
  );
}
export function Command({
  rivals,
  arsenal,
  armory,
  theaters,
  watch,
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
  rivals: () => void;
  arsenal: () => void;
  armory: () => void;
  theaters: () => void;
  watch: () => void;
  zone: (i: number) => void;
  enlist: () => void;
} & Navigate) {
  const [base, setBase] = useState(
    s.cities[city].owner === s.side ? depot(s, city) : capital(s),
  );
  const [focus, focusOn] = useState(featured);
  const [query, find] = useState("");
  const [supplyFrom, rememberTab] = useState(0);
  const [tab, show] = useState(initial),
    [filter, setFilter] = useState(-1),
    [planning, planWar] = useState(false),
    [task, draftTask] = useState(false),
    [peace, form] = useState(false);
  useEffect(() => {
    if (featured >= 0 && initial === 0)
      (
        document.getElementById("road-" + featured) ??
        document.getElementById("raid-" + featured) ??
        document.getElementById("watch-target-" + featured)
      )?.scrollIntoView({ block: "start" });
  }, [featured, initial]);
  useSubpage(
    peace
      ? "组建常备军"
      : planning
        ? "战役筹划"
        : task
          ? "下达战略任务"
          : tab === 6 && initial !== 6
            ? "战争后勤"
            : "",
    () => {
      if (peace) form(false);
      else if (planning) planWar(false);
      else if (task) draftTask(false);
      else show(supplyFrom);
    },
  );
  if (tab === 6) return <SupplyDesk s={s} update={update} focus={focus} />;
  if (peace)
    return <Deployment s={s} update={update} city={capital(s)} rally peace />;
  if (planning)
    return (
      <CampaignDesk s={s} update={update} selected={filter} enlist={enlist} />
    );
  if (task) return <NewTask s={s} update={update} selected={filter} />;
  const possible = s.cities.flatMap((c, i) =>
    c.owner !== s.side && near(s, i) && !s.fronts.some((f) => f.target === i)
      ? [i]
      : [],
  );
  const targets = possible
    .filter((i) => filter === -1 || s.cities[i].owner === filter)
    .sort((a, b) => Number(!!reason(s, a)) - Number(!!reason(s, b)) || a - b);
  const [personal, regular, local] = rolls(s);
  const opponents = factions.filter((_, i) => s.wars[i]);
  return (
    <section className="command">
      <div className="high-command">
        <div>
          <strong>
            {imperialCommand(s)
              ? rulerTitle(s) + " · " + imperialCommand(s)
              : (s.side === 7 ? "御营" : "大营") + " · " + s.cities[s.hq].name}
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
      {s.regional &&
        (tab === 0 ||
          tab === 1 ||
          tab === 4 ||
          s.conflicts.some((w) => !w.result && w.budget?.hold)) && (
          <button className="wide teal" onClick={() => planWar(true)}>
            战役筹划 ·{" "}
            {s.conflicts.some((w) => !w.result && w.budget?.hold)
              ? "有待复核军令"
              : "战争预算"}
          </button>
        )}
      <div className="tabs military-tabs">
        {[
          "军团 " +
            (s.fronts.length +
              s.legions.length +
              s.rescues.length +
              s.defenses.length),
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
      {tab === 3 && <ForwardPanel s={s} city={city} update={update} />}
      {tab === 0 && (
        <>
          <OverviewForces s={s} />
          <RivalLines s={s} update={update} locate={locate} />
        </>
      )}
      {tab === 0 && (
        <>
          <Maneuvers s={s} update={update} />
          {!!s.invasions.length && <SpecialCouncil s={s} update={update} />}
          <EnemyOrders
            s={s}
            locate={locate}
            resume={(i) => update((g) => resumeSiege(g, i))}
            repair={(i) => update((g) => repairUnderSiege(g, i), "已抢修城垣")}
          />
        </>
      )}
      {tab === 4 && <StaffRequest s={s} update={update} />}
      {(tab === 0 || tab === 1 || tab === 4) && (
        <div className="military-tools" aria-label="军务分项">
          <button className="wide watch-link" onClick={rivals}>
            <b>敌情研判</b>
            <span>
              {s.invasions.length
                ? s.invasions.length + " 路来袭"
                : "主力与军备"}
            </span>
          </button>
          <TheaterLink s={s} open={theaters} />
          <WatchLink s={s} open={watch} />
          <SupplyEntry
            s={s}
            active={false}
            open={() => {
              rememberTab(tab);
              show(6);
            }}
          />
          <ArsenalLink s={s} open={arsenal} />
          <ArmsLink open={armory} />
        </div>
      )}
      {tab === 3 && <Retirement s={s} update={update} />}
      {tab === 3 && <Logistics s={s} update={update} city={base} />}
      {tab === 4 && (
        <Districts
          update={update}
          query={query}
          find={find}
          s={s}
          city={city}
          locate={locate}
          transfer={(i) => {
            setBase(i);
            show(3);
          }}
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
                supply={() => {
                  rememberTab(tab);
                  focusOn(b.target);
                  show(6);
                }}
                key={b.target}
                b={b}
                s={s}
                locate={locate}
                update={update}
              />
            ))}

          <Columns s={s} rows={s.moves.filter((m) => !isAid(m))} />
        </>
      )}
      {tab === 1 && (
        <>
          <button className="wide teal" onClick={() => form(true)}>
            组建常备军 · 不宣战
          </button>
          <button className="wide teal" onClick={() => draftTask(true)}>
            <ScrollText size={16} />
            下达战略任务
          </button>
          <small>
            只定目标与兵力，由主将连续作战、定期奏报。也可按下方方式逐城出击。
          </small>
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
              在{realmName(s, filter)}前线组建军团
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
              {s.cities[i].name} · {realmName(s, s.cities[i].owner)}
              <small>
                守军 {garrisonText(s, i)}　城防 {s.cities[i].wall}　
                {reason(s, i) || "可出征 →"}
              </small>
            </button>
          ))}
          {!targets.length && <p>暂时没有相邻目标。</p>}
        </>
      )}
      {tab === 2 && (
        <>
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

const defaultOrder: Mandate = { goal: "攻灭", days: 360, interval: 10 };
function StrategyConfig({
  spec,
  change,
}: {
  spec: Mandate;
  change: (v: Mandate) => void;
}) {
  return (
    <div className="strategy-config">
      <div className="tabs" role="group" aria-label="战略任务">
        {goals.map((goal) => (
          <button
            key={goal}
            className={spec.goal === goal ? "teal" : ""}
            aria-pressed={spec.goal === goal}
            onClick={() => change({ ...spec, goal })}
          >
            {goal}
          </button>
        ))}
      </div>
      <div className="field-action">
        <select
          aria-label="任务期限"
          value={spec.days}
          onChange={(e) => change({ ...spec, days: +e.target.value })}
        >
          {[90, 180, 360, 0].map((n) => (
            <option key={n} value={n}>
              {n ? "限 " + n + " 日" : "不限时日"}
            </option>
          ))}
        </select>
        <select
          aria-label="奏报间隔"
          value={spec.interval}
          onChange={(e) => change({ ...spec, interval: +e.target.value })}
        >
          <option value={10}>每旬奏报</option>
          <option value={30}>每月奏报</option>
        </select>
      </div>
      <small>
        {spec.goal === "攻灭"
          ? "主将择路攻城，直至灭国或受降。议和、受降由你裁决。"
          : spec.goal === "夺都"
            ? "优先攻取敌国京师或行都，得手后驻守。"
            : "主将择机攻取三州，达成后原地待命。"}
        粮草不足或战败会暂停请示。
      </small>
    </div>
  );
}
function NewTask({ s, update, selected }: Props & { selected: number }) {
  const ids = factions.flatMap((_, i) =>
    i !== s.side && s.truce[i] <= s.day && stagingSites(s, i).length ? [i] : [],
  );
  const [enemy, select] = useState(
    ids.includes(selected) ? selected : ids.includes(3) ? 3 : ids[0],
  );
  const city = s.cities.findIndex((c, i) => c.owner === enemy && near(s, i));
  return (
    <section className="command">
      {city < 0 ? (
        <p>暂无可进军的邻国。停战期满后可再下令。</p>
      ) : (
        <>
          <div className="field-action">
            目标势力
            <select
              aria-label="战略目标"
              value={enemy}
              onChange={(e) => select(+e.target.value)}
            >
              {ids.map((i) => (
                <option key={i} value={i}>
                  {realmName(s, i)} ·{" "}
                  {s.cities.filter((c) => c.owner === i).length} 州
                  {s.wars[i] ? " · 交战中" : " · 将宣战"}
                </option>
              ))}
            </select>
          </div>
          <Deployment
            key={enemy}
            s={s}
            update={update}
            city={city}
            rally
            strategic
          />
        </>
      )}
    </section>
  );
}
function MissionOrders({ s, update, a }: Props & { a: Front | Legion }) {
  const k = a.banner!,
    m = k.mission,
    front = "target" in a;
  const enemies = factions.flatMap((_, i) =>
    s.wars[i] && (!front || i === k.enemy) ? [i] : [],
  );
  const [spec, change] = useState<Mandate>(m ?? defaultOrder),
    [chosen, select] = useState(k.enemy);
  const enemy = enemies.includes(chosen) ? chosen : enemies[0];
  const open = m && (m.status === "执行中" || m.status === "暂停");
  const canIssue =
    a.leader > 0 && (front ? !a.defense : !a.review) && enemies.length > 0;
  if (!m && !canIssue) return null;
  return (
    <div className="mission-orders">
      {m && (
        <>
          <div className="row">
            <strong>{missionTitle(s, k.enemy, m)}</strong>
            <b>{m.status}</b>
          </div>
          <small>
            已取 {m.won} 州 · 折损 {fmt(missionLoss(a, m))} 人
            {open && m.days
              ? " · 余 " + Math.max(0, m.since + m.days - s.day) + " 日"
              : ""}
          </small>
          {open ? (
            <small>{m.note}</small>
          ) : (
            <small>{m.note.split("。")[0]}。</small>
          )}
          {open && (
            <>
              {m.status === "执行中" && (
                <small>下次奏报 · {dual(s, m.next)}　军务 → 军报</small>
              )}
              <div className="order-buttons">
                {m.status === "执行中" ? (
                  <button
                    onClick={() => update((g) => intervene(g, k.id, "暂停"))}
                  >
                    暂停任务
                  </button>
                ) : (
                  <button
                    className="teal"
                    onClick={() => update((g) => intervene(g, k.id, "恢复"))}
                  >
                    恢复自主
                  </button>
                )}
                {front && !a.direct && (
                  <button
                    className="teal"
                    onClick={() =>
                      update(
                        (g) => intervene(g, k.id, "接管"),
                        a.arrival > s.day ? "抵达后由你指挥" : "",
                      )
                    }
                  >
                    接管本战
                  </button>
                )}
                <button
                  onClick={() => update((g) => intervene(g, k.id, "撤令"))}
                >
                  撤销军令
                </button>
              </div>
              {front && (
                <small>
                  暂停或撤令仅停止后续出击。要立即撤离，请下令撤军。
                </small>
              )}
            </>
          )}
        </>
      )}
      {canIssue && (
        <details>
          <summary>{open ? "更改" : "下达"}战略任务</summary>
          {!front && (
            <div className="field-action">
              交战势力
              <select
                aria-label="改派目标"
                value={enemy}
                onChange={(e) => select(+e.target.value)}
              >
                {enemies.map((i) => (
                  <option key={i} value={i}>
                    {realmName(s, i)}
                  </option>
                ))}
              </select>
            </div>
          )}
          <StrategyConfig spec={spec} change={change} />
          {open && (
            <small>新军令将重新计算期限和战果，军团原有战绩保留。</small>
          )}
          <button
            className="wide teal"
            onClick={(e) => {
              e.currentTarget.closest("details")!.open = false;
              update((g) => setMission(g, k.id, spec, enemy), "军令已下达");
            }}
          >
            命{s.officers[a.leader].name}
            {missionTitle(s, enemy, spec)}
          </button>
        </details>
      )}
    </div>
  );
}
