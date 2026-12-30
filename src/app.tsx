import { mapFrame, mapCenter } from "./map-frame.ts";
import { UpdateButton } from "./update-button.tsx";
import { CenturyDesk, CenturyLink } from "./century-view.tsx";
import { mapDeployments, garrisonText } from "./recon.ts";
import { steppe } from "./liao.ts";
import { PolicyDesk } from "./policy-view.tsx";
import { startEmpire } from "./statecraft.ts";
import { nationalTasks } from "./overview.ts";
import { terrain, landNames } from "./arms.ts";
import { Scroll } from "lucide-react";
import { invitation, reviewCalls } from "./invitations.ts";
import { currentPetition, refreshPetition } from "./appointments.ts";
import { Mandates, AtlasOrders } from "./council-view.tsx";
import { CampaignDesk } from "./planning-view.tsx";
import { warnings as alertsFor, runSpan } from "./overview.ts";
import { MenuStack, useMenus } from "./navigation.tsx";
import { enemyLosses } from "./war.ts";
import { DuelOrders } from "./encounter-view.tsx";
import { assaultAfterDuel, titleOf } from "./encounter.ts";
import { GeneralStats, PowerLine } from "./ratings-view.tsx";
import { general } from "./ratings.ts";
import { EraLink, EraDesk } from "./era-view.tsx";
import { reign, dual } from "./era.ts";
import { RivalDesk } from "./doctrine-view.tsx";
import { staffFor } from "./doctrine.ts";
import { Overview } from "./overview-view.tsx";
import { Arsenal } from "./arsenal-view.tsx";
import { VassalDesk, VassalLink } from "./vassal-view.tsx";
import { SchismDesk, SchismLink } from "./schisms-view.tsx";
import { CourtsLink, ForeignDesk } from "./foreign-view.tsx";
import { realmName } from "./foreign.ts";
import { HistoryDesk, HistoryLink, Rolls } from "./annals-view.tsx";
import { reconcileHistory } from "./events.ts";
import { AuthorityLink, AuthorityDesk } from "./authority-view.tsx";
import { reconcileMarches } from "./provinces.ts";
import { pursue, pursuit } from "./maneuvers.ts";
import { SiegeDesk } from "./siege-view.tsx";
import { RevenueDesk } from "./revenue-view.tsx";
import { awaitingOrders } from "./blockade.ts";
import { RecoveryDesk, RecoveryLink } from "./recovery-view.tsx";
import { pendingTowns } from "./recovery.ts";
import { FiscalDesk } from "./fiscal-view.tsx";
import { PoliticsLink, Politics } from "./politics-view.tsx";
import { PatentLink, Patents } from "./patents-view.tsx";
import { rankOf, proposal, commands } from "./patents.ts";
import { Careers, CareerBrief } from "./careers-view.tsx";
import { inactive } from "./careers.ts";
import { Armory, Weather, BattleGround } from "./arms-view.tsx";
import { Theaters } from "./theater-view.tsx";
import { WatchLink, WatchDesk } from "./watch-view.tsx";
import { SpecialCouncil } from "./special-view.tsx";
import { gearNames } from "./supply.ts";
import { reconcileStory } from "./chronicle.ts";
import { Chronicle, StoryLink } from "./chronicle-view.tsx";
import { House, HouseLink } from "./house-view.tsx";
import { rulerBio } from "./dynasty.ts";
import { SpyDesk, SpyLink } from "./spy-desk.tsx";
import { Commerce } from "./commerce.tsx";
import { Audience, AudienceLinks } from "./audience.tsx";
import { due, reconcile } from "./deliberation.ts";
import { Court, CourtLink } from "./court-view.tsx";
import { Guide, guideVisible } from "./guide.tsx";
import { SharePanel } from "./sharing.tsx";
import { civilOffice } from "./civil.ts";
import { EnemyOrders } from "./incursion.tsx";
import { incoming, strengthOf } from "./invasions.ts";
import { difficulties } from "./opposition.ts";
import { Growth } from "./growth.tsx";
import { Treasury } from "./treasury.tsx";
import { type Deployment as MapForce } from "./deployments.ts";
import {
  ForceLayer,
  SituationList,
  SituationDetail,
  at,
  placeForces,
} from "./situation.tsx";
import { captor, defectorRealm } from "./captivity.ts";
import { people, posting } from "./people.ts";
import { courtSeat, seatTitle } from "./war.ts";
import { Diplomacy } from "./diplomacy.tsx";
import { pending } from "./war.ts";
import { unemployed, enemyLabel, rivalFor, domestic } from "./command.ts";
import { ZonePanel, RecruitmentPanel } from "./military.tsx";
import { district, depot, assigned, bases } from "./regions.ts";
import {
  danger,
  nextRank,
  ladders,
  review,
  type Promotion,
} from "./loyalty.ts";
import {
  ORDERS_PER_TEN_DAYS,
  organize,
  revoltPlan,
  available,
  imperialCommand,
} from "./game.ts";
import { Administration, CityTroops } from "./administration.tsx";
import {
  ReliefOrders,
  FieldCard,
  FrontCard,
  Command,
  Position,
  Deployment,
} from "./campaign.tsx";
import { useMemo, useState, useRef, useEffect, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Coins,
  Wheat,
  Swords,
  Landmark,
  ScrollText,
  UsersRound,
  Shield,
  Flag,
  Castle,
  BookOpen,
  Pause,
  Play,
  ChevronsRight,
  ChevronRight,
  ChevronDown,
  X,
  Plus,
  Minus,
  Focus,
  Search,
  Save,
  Menu,
  Map as MapIcon,
  ChartNoAxesColumn,
  Crown,
  UserRound,
  Handshake,
  Download,
  Upload,
  RotateCcw,
} from "lucide-react";
import {
  goal,
  near,
  founding as newCampaign,
  raidStrength,
  districtDefense,
  army,
  rations,
  fmt,
  power,
  held,
  formation,
  battleCounts,
  council,
  reason,
  choose,
  events,
  fieldArmy,
  defender,
  delegate,
  isFront,
  pendingCount,
  leaders,
  rolls,
  cityDefense,
  reliefStrength,
  capital,
  totalArmy,
  canContinue,
  continueCampaign,
  finish,
  closeBattle,
  tick,
  date,
  orders,
  styles,
  SAVE_VERSION,
  sum,
  clamp,
  type Game,
} from "./game.ts";
import {
  TerritoryMap,
  CitySearch,
  RealmProfile,
  RealmDirectory,
  districts,
} from "./atlas.tsx";
import { realms, inks } from "./realms.ts";
import { persistTurn, save, read, latest, type Slot } from "./store.ts";
import { decode, SaveError } from "./migration.ts";
function message(e: unknown) {
  return e instanceof SaveError
    ? e.message
    : "暂时无法读写存档，请检查设备存储空间";
}
function exportRaw(json: string, label: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([json], { type: "application/json" }),
  );
  link.download = "陈桥风云-" + label + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
async function parseFile(file: File) {
  if (file.size > 1000000) throw new SaveError("存档文件过大");
  return decode(await file.text());
}

const image = (name: string) => (
  <img draggable={false} src={assets[name]} alt="" />
);
declare const assets: Record<string, string>;
const lossRule = (s: Game) =>
  s.side
    ? "失去最后一城才会落败。将领起兵后可在朝堂派兵平叛。"
    : "失去最后一城即落败。在后周为臣时，朝廷猜忌满百会被解甲。";
const motto = (s: Game) =>
  s.extended
    ? "一统 · " + held(s).length + "/" + s.cities.length
    : s.path
      ? "问鼎 · " + held(s).length + "/" + goal(s.side)
      : s.day < 10 && !s.fronts.length && s.cities[4].owner !== s.side
        ? "整训三军，备战辽州"
        : "陈桥将变 · 第 " + (s.day + 1) + " / 181 日";
function Meter({
  label,
  n,
  red = false,
}: {
  label: string;
  n: number;
  red?: boolean;
}) {
  return (
    <div className="meter">
      <div>
        {label}
        <b>{n}</b>
      </div>
      <section>
        <div
          style={{ width: clamp(n) + "%", background: red ? "#ac4430" : "" }}
        />
      </section>
    </div>
  );
}
function Formation({
  ratio,
  enemy = false,
}: {
  ratio: number;
  enemy?: boolean;
}) {
  return (
    <svg className="formation" viewBox="0 0 52 46" aria-hidden="true">
      {Array.from({ length: Math.ceil(12 * ratio) }, (_, j) => {
        const x = 34 - Math.floor(j / 4) * 12,
          y = 3 + (j % 4) * 9;
        return (
          <g
            key={j}
            transform={"translate(" + x + "," + y + ")"}
            stroke="#322c24"
            strokeWidth="1"
          >
            <path d="M3 7 L9 -4" strokeWidth="1.3" />
            <path d="M8 -4 L11 -7 L10 -3" fill="#e9ddba" />
            <circle cx="0" cy="0" r="2.9" fill="#3c3b36" />
            <path d="M-4 -1 Q0 -7 4 -1Z" fill="#d7ae63" />
            <path
              d="M-2 2 L2 2 L4 8 H-4Z"
              fill={enemy ? "#a93121" : "#185650"}
            />
            <circle
              cx="2"
              cy="5"
              r="3"
              fill={enemy ? "#ce5940" : "#297574"}
              stroke="#ffdb93"
              strokeWidth=".9"
            />
          </g>
        );
      })}
    </svg>
  );
}
const levels = [1, 1.75, 3, 5, 8, 12];
// Prioritise the selected city, capitals and large settlements. Dots still
// locate the smaller towns that do not have room for their names at this scale.
function labels(
  s: Game,
  active: number,
  w: number,
  h: number,
  overview: boolean,
  capitals: Set<number>,
  obstacles: number[][] = [],
) {
  const result = new Set<number>();
  const boxes = [...obstacles];
  const priority = s.cities
    .map((_, i) => i)
    .sort(
      (a, b) =>
        Number(capitals.has(b)) - Number(capitals.has(a)) ||
        s.cities[b].pop - s.cities[a].pop,
    );
  for (const i of [active, ...priority]) {
    if (i < 0 || result.has(i)) continue;
    const c = s.cities[i],
      x = (districts[i].x * w) / 100,
      y = (districts[i].y * h) / 100;
    if (overview && i !== active) continue;
    const dx = Math.max(23, c.name.length * 8 + 5),
      dy = 20;
    if (
      boxes.some(
        ([u, v, a, b]) => Math.abs(x - u) < dx + a && Math.abs(y - v) < dy + b,
      )
    )
      continue;
    boxes.push([x, y, dx, dy]);
    result.add(i);
  }
  return result;
}
function Honors({
  manage,
  s,
  i,
  grant,
}: {
  s: Game;
  i: number;
  manage: () => void;
  grant: (kind: Promotion | "赏赐") => void;
}) {
  const o = s.officers[i],
    h = o.honors,
    r = review(o, s.day);
  const official = rankOf(s, o.id);
  const plan = revoltPlan(s, i);
  const kinds = ["封官", "加爵"] as const;
  const cap = kinds.every((k) => !nextRank(o, k).rank);
  const field =
    !plan && !available(s, i) && !assigned(s, i) && !civilOffice(s, o.id);
  return (
    <div className="honors">
      <div className="honor-line">
        <span>
          {official.ranks[h.office]} · {ladders.加爵.names[h.title]}
        </span>
        <span>{cap ? "官爵已满" : "待封战功 " + r.pending}</span>
      </div>
      {(official.seal >= 0 || official.city || official.salary > 0) && (
        <small>
          {commands[official.seal]?.name}{" "}
          {official.city && "食邑" + official.city} · 月俸 {official.salary} 两
        </small>
      )}
      {r.first >= 0 && (
        <small className="grievance">
          {r.due ? "久候未封" : dual(s, r.first) + "起"} · 每旬忠诚 −{r.penalty}
        </small>
      )}
      {r.risk > 0 && (
        <small className="grievance">
          {plan
            ? "或率 " +
              fmt(plan.force) +
              " 人据" +
              s.cities[plan.base].name +
              "起兵"
            : field
              ? "随军暂缓"
              : "可能投敌"}{" "}
          ·{" "}
          {field
            ? "驻定或归队后再判"
            : h.warned < 0
              ? "下旬先预警"
              : "下旬起有风险"}
          （当前每旬 {r.risk}%）
        </small>
      )}
      <details>
        <summary aria-label={o.name + "封赏"}>封官 · 加爵 · 赏赐</summary>
        <small>
          <b>
            {o.name} · 忠诚 {o.loyal} · 战功 {o.merit}
          </b>
          <br />
          政绩 {official.merit} · 每次消耗 1
          道政令。封官或加爵结清待封战功，赏赐只提高忠诚和军心。
        </small>
        {kinds.map((kind) => {
          const next = nextRank(o, kind),
            offer = proposal(s, o.id, kind);
          return (
            <div key={kind} className="honor-action">
              <div>
                {next.rank
                  ? offer.text
                  : "已至" +
                    (kind === "封官" ? official.ranks : next.names).at(-1)}
                {next.rank && (
                  <small>
                    需功绩 {next.required} · 忠诚 +{next.gain} · 月支 +
                    {offer.monthly} 两
                  </small>
                )}
              </div>
              {next.rank && (
                <button
                  aria-label={o.name + kind}
                  disabled={!!offer.error}
                  onClick={() => grant(kind)}
                >
                  {fmt(next.price)} 两
                </button>
              )}
            </div>
          );
        })}
        <div className="honor-action">
          <div>
            赏赐<small>忠诚 +12 · 军心 +2</small>
          </div>
          <button
            aria-label={o.name + "赏赐"}
            disabled={o.loyal >= 100}
            onClick={() => grant("赏赐")}
          >
            600 两
          </button>
        </div>
        <button className="wide" onClick={manage}>
          {o.name} · 官职与封爵
        </button>
      </details>
    </div>
  );
}

function App({
  initial,
  notice,
  opening = false,
}: {
  initial: Game;
  notice: string;
  opening?: boolean;
}) {
  const [s, set] = useState(() => organize(structuredClone(initial))),
    [city, select] = useState(0),
    menus = useMenus(opening ? "黄袍加身" : ""),
    view = menus.view,
    [toast, tell] = useState(notice);
  const [zoom, scale] = useState(() => {
      try {
        const saved = localStorage.getItem("wd959-map");
        return saved === "districts" ? 3 : saved === "land" ? 1.75 : 1;
      } catch {
        return 1;
      }
    }),
    [step, days] = useState(10),
    [militaryTab, chooseTab] = useState(0),
    [featured, feature] = useState(-1);
  const [speed, run] = useState(initial.battle?.mode === 2 ? 20 : 0),
    [lane, pick] = useState(1),
    [officerTab, filter] = useState(0),
    [orderBy, sortOfficers] = useState(0),
    [officialName, focusOfficial] = useState(""),
    [careerId, readCareer] = useState(1),
    [panel, show] = useState(true);
  const roster = officerTab === 0;
  function listed(tab: number, i: number) {
    if (tab === 2)
      return defectorRealm(s, i) !== undefined && !unemployed(s, i);
    return tab === 0
      ? s.officers[i].hired && !inactive(s, i)
      : unemployed(s, i);
  }
  const [map, setMap] = useState(() => {
    try {
      const saved = localStorage.getItem("wd959-map");
      return saved === "land"
        ? "land"
        : saved === "districts"
          ? "districts"
          : "territory";
    } catch {
      return "territory";
    }
  });
  const defense = map === "districts";
  const [zoneKey, setKey] = useState(0),
    [recruitAt, setArea] = useState(-1);
  function zone(i: number) {
    tell("");
    if (i >= 0) select(i);
    setKey((n) => n + 1);
    open(i === -1 ? "新设军区" : "军区详情");
  }
  function enlist(i = -1) {
    tell("");
    setArea(i);
    open("军队招募");
  }
  const [country, setCountry] = useState(0);
  const all = useMemo(() => realms(s), [s]);
  const capitals = useMemo(
    () => new Set(all.map((r) => courtSeat(s, r.id))),
    [s, all],
  );
  function inspect(id: number) {
    setCountry(id);
    open("势力详情", id !== country);
  }
  function switchMap(mode: "districts" | "territory" | "land") {
    if (mode === "districts") {
      setForces(true);
      scale(Math.max(zoom, 3));
      requestAnimationFrame(() => center(city));
    }
    if (defense && mode !== "districts") {
      scale(1);
      show(true);
    }
    if (mode === "land" && (zoom === 1 || defense)) scale(1.75);
    setMap(mode);
    try {
      localStorage.setItem("wd959-map", mode);
    } catch {}
  }
  const [size, resize] = useState([0, 0]);
  const [cache, cached] = useState("正在准备离线资源…");
  const wrap = useRef<HTMLDivElement>(null),
    board = useRef<HTMLDivElement>(null),
    timer = useRef<number>(0);
  const c = s.cities[city],
    own = c.owner === s.side,
    b = s.battle,
    our = held(s);
  const [rivalId, setRivalId] = useState(-1);
  function rivals(id = -1) {
    setRivalId(id);
    open("敌情研判");
  }
  function military(tab: number, target = -1) {
    feature(target);
    tell("");
    if (tab === 2 && s.unread)
      update((g) => {
        g.unread = 0;
      });
    chooseTab(tab);
    open("军务");
  }
  const recent = s.conflicts.findIndex((w) => w.result && w.notice);
  const audience =
    recent >= 0
      ? recent
      : s.ending || s.event
        ? -1
        : s.conflicts.findIndex((w) => w.notice);
  const request = s.legions.find((a) => a.review);
  const busy = s.event || s.ending || b || audience >= 0 || !!request,
    scene = b
      ? "战场"
      : audience >= 0
        ? recent >= 0
          ? "战后总结"
          : "使臣入朝"
        : s.ending
          ? "终章"
          : s.event || (request ? "军团请旨" : view);
  const say = (x: string) => {
    tell(x);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => tell(""), 2600);
  };
  function update(f: (g: Game) => void | string, ok = "", close = false) {
    const g = structuredClone(s),
      msg = f(g);
    if (msg) {
      say(msg);
      return;
    }
    if ((!s.battle || s.battle.outcome) && g.battle && !g.battle.outcome) {
      pick(1);
      run([0, 1, 20][g.battle.mode]);
    }
    reconcile(g);
    reconcileStory(g);
    refreshPetition(g);
    reviewCalls(g);
    reconcileMarches(g);
    reconcileHistory(g);
    set(g);
    if (ok) say(ok);
    if (
      close &&
      g.annals.pending &&
      g.annals.pending.key !== s.annals.pending?.key &&
      !g.event &&
      !g.battle &&
      !g.ending &&
      !g.conflicts.some((w) => w.notice) &&
      !g.legions.some((l) => l.review)
    )
      open("国史");
    else if (
      close &&
      g.chronicle.pending &&
      g.chronicle.pending.day !== s.chronicle.pending?.day &&
      !g.event &&
      !g.ending &&
      !g.battle &&
      !g.conflicts.some((w) => w.notice) &&
      !g.legions.some((l) => l.review)
    )
      open("天下纪事");
    else if (
      close &&
      !busy &&
      !g.event &&
      !g.battle &&
      !g.ending &&
      menus.parents.at(-1)?.scene === "皇帝御览台"
    )
      menus.back();
    else if (
      (close && scene !== "皇帝御览台") ||
      g.event ||
      g.ending ||
      g.battle ||
      (close &&
        scene === "皇帝御览台" &&
        (g.conflicts.some((w) => w.notice) || g.legions.some((a) => a.review)))
    )
      open("");
  }
  const { width, height } = mapFrame(size[0], size[1], zoom);
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
    moved: boolean;
  } | null>(null);
  const locations = districts;
  const [showForces, setForces] = useState(true);
  const [chosenForce, setChosenForce] = useState<MapForce>();
  const tactical = defense || (zoom >= 3 && showForces);
  const showRows = !b && (tactical || scene === "兵势" || scene === "兵力部署");
  const rows = useMemo(
    () => (showRows ? mapDeployments(s) : []),
    [s, showRows],
  );
  const theaterTown = chosenForce?.target ?? city;
  const layout = useMemo(
    () =>
      tactical && !b
        ? placeForces(
            s,
            rows,
            width,
            height,
            panel || defense ? city : -1,
            capitals,
          )
        : null,
    [tactical, b, s, rows, width, height, panel, defense, city, capitals],
  );
  function showDeployment(d: MapForce) {
    select(d.target);
    setChosenForce(d);
    open("兵力部署");
  }
  function inspectDeployment(i: number) {
    const row = rows.find(
      (d) =>
        d.kind === "驻军" && d.target === i && d.owner === s.cities[i].owner,
    );
    if (row) showDeployment(row);
  }
  function jumpToForce(d: MapForce) {
    const point = at(s.day, d);
    setForces(true);
    open("");
    select(d.target);
    const next = Math.max(zoom, 5);
    if (next !== zoom) {
      keepCenter.current = [point.x / 100, point.y / 100];
      scale(next);
    } else {
      const el = wrap.current;
      if (el)
        el.scrollTo(
          (width * point.x) / 100 - el.clientWidth / 2,
          (height * point.y) / 100 - el.clientHeight / 2,
        );
    }
  }
  const named = useMemo(
    () =>
      labels(
        s,
        panel ? city : -1,
        width,
        height,
        zoom === 1,
        capitals,
        layout?.boxes,
      ),
    [s, panel, city, width, height, zoom, capitals, layout],
  );
  const keepCenter = useRef<[number, number] | null>(null);
  const panCenter = useRef<[number, number] | null>(null);
  const previousSize = useRef(size);
  function changeZoom(next: number) {
    const el = wrap.current;
    if (el && (zoom > 1 || !panel))
      keepCenter.current = [
        mapCenter(el.scrollLeft, el.clientWidth, width),
        mapCenter(el.scrollTop, el.clientHeight, height),
      ];
    scale(next);
  }
  function locate(i: number) {
    open("");
    scale(Math.max(zoom, 5));
    focus(i);
  }
  function center(i: number) {
    const el = wrap.current,
      node = board.current;
    if (!el || !node) return;
    const p = locations[i];
    el.scrollTo({
      left: (p.x * node.offsetWidth) / 100 - el.clientWidth / 2,
      top: (p.y * node.offsetHeight) / 100 - el.clientHeight / 2,
    });
  }
  function focus(i: number) {
    select(i);
    show(true);
    requestAnimationFrame(() => center(i));
  }
  const [courtTab, chooseCourt] = useState(0),
    [guideHint, hint] = useState(guideVisible),
    [lesson, setLesson] = useState(0);
  const [hallTab, chooseHall] = useState(0),
    [paperId, setPaperId] = useState(0),
    [pickedCorps, chooseCorps] = useState(0);
  const [overviewTab, changeOverviewTab] = useState(0);
  const stationed = s.legions.find((a) => a.banner.id === pickedCorps);
  const engaged = s.fronts.find((f) => f.banner?.id === pickedCorps);
  function dispatchUnit(id: number) {
    chooseCorps(id);
    open("军团调度");
  }
  const [warFocus, focusWar] = useState(-1);
  const [policyPage, setPolicyPage] = useState(0);
  const [chapter, readChapter] = useState(0);
  function century(page = 0) {
    readChapter(page);
    open("经略天下");
  }
  function visit(route: string, id = -1) {
    switch (route) {
      case "联军和谈":
      case "巡按地方":
      case "盛世考课":
        setPolicyPage(route === "联军和谈" ? 0 : route === "巡按地方" ? 3 : 5);
        return open("国策");
      case "战争预算":
        focusWar(id);
        return open("战役筹划");
      case "市集购粮":
        return finance(2);
      case "补任中枢":
        return hall(0);
      case "早朝":
        return hall(1);
      case "奏折":
        return hall(0, id);
      case "组军":
        return military(1);
      case "军区换将":
      case "军区":
        return military(4);
      case "军务":
        return military(0);
      case "军报":
        return military(2);
      case "军队招募":
        return enlist();
      case "来袭":
        return military(0, id);
      case "调度": {
        const key = s.fronts.find((f) => f.target === id)?.banner?.id;
        return key ? dispatchUnit(key) : military(0, id);
      }
      case "密报":
        return spies(-1, true);
      case "州政":
        return court(3);
      case "宗室":
        return household(true);
      case "文官与朝廷":
        return court();
      case "邀盟":
        return open("外交");
      case "使节":
        if (s.embassy.unread)
          update((g) => {
            g.embassy.unread = 0;
          });
        return open("使节来报");
      default:
        open(route);
    }
  }
  useEffect(() => {
    if (busy && view) menus.close();
    if (!scene || busy) changeOverviewTab(0);
  }, [scene, busy, view]);
  const pendingPapers = due(s);
  const urgentCount = pendingPapers.filter((p) => p.urgent).length;
  const [spy, selectSpy] = useState({ enemy: -1, reports: false, preset: "" });
  function spies(enemy = -1, reports = false, preset = "") {
    selectSpy({ enemy, reports, preset });
    if (reports && s.intel.unread)
      update((g) => {
        g.intel.unread = 0;
      });
    open("情报与间谍");
  }
  const [houseRecords, readHouse] = useState(false);
  function household(records = false) {
    readHouse(records);
    if (records && s.house.unread)
      update((g) => {
        g.house.unread = 0;
      });
    open("皇室与继承");
  }
  function hall(i: number, id = 0) {
    setPaperId(id);
    chooseHall(i);
    open("奏折与早朝");
  }
  function patents(name = "") {
    focusOfficial(name);
    open("官职与封爵");
  }
  function court(tab = 0) {
    chooseCourt(tab);
    open("文官与朝廷");
    if (tab === 3 && s.civil.unread)
      update((g) => {
        g.civil.unread = 0;
      });
  }
  const [treasury, showTreasury] = useState({ tab: 0, city: -1 });
  const [newTown, setNewTown] = useState("");
  function recoverTown(id = "") {
    setNewTown(id);
    open("战后治理");
  }
  function finance(tab: number, city = -1) {
    showTreasury({ tab, city });
    open(tab >= 4 ? "商贸与民生" : tab === 3 ? "发展经济" : "府库");
  }
  function jump(v: string) {
    if (v === "国策")
      setPolicyPage(s.policies?.empire ? 5 : map === "land" ? 1 : 0);
    if (v === "军务")
      return military(
        s.invasions.length ||
          s.fronts.length ||
          s.legions.length ||
          s.moves.length
          ? 0
          : 4,
      );
    if (v === "内政" && !own && our.length) focus(s.cities.indexOf(our[0]));
    open(v);
  }
  const [rally, setRally] = useState(false);
  // Restore only navigation parameters. Money, orders and other game changes persist.
  function open(next: string, changed = false) {
    menus.enter(
      next,
      () => {
        select(city);
        setCountry(country);
        setKey(zoneKey);
        setArea(recruitAt);
        feature(featured);
        chooseTab(militaryTab);
        chooseCourt(courtTab);
        chooseHall(hallTab);
        setPaperId(paperId);
        chooseCorps(pickedCorps);
        selectSpy(spy);
        readHouse(houseRecords);
        showTreasury(treasury);
        setNewTown(newTown);
        setRally(rally);
        setRivalId(rivalId);
        filter(officerTab);
        sortOfficers(orderBy);
        readCareer(careerId);
        focusOfficial(officialName);
        setChosenForce(chosenForce);
        focusWar(warFocus);
        setLesson(lesson);
        readChapter(chapter);
      },
      !!busy || next === "黄袍加身",
      changed,
    );
  }
  function deploy(id: number, stage = false) {
    const no = reason(s, id);
    if (
      no &&
      !stage &&
      !s.legions.some(
        (a) =>
          s.wars[s.cities[id].owner] &&
          a.leader >= 0 &&
          sum(a.units.map((u) => u.count)) >= 1000 &&
          a.ready <= s.day &&
          near(s, id) &&
          !s.fronts.some((b) => b.target === id),
      )
    ) {
      say(no);
      return;
    }
    setRally(stage);
    focus(id);
    tell("");
    open("出征");
  }
  function restart() {
    load(newCampaign(s.difficulty));
    tell("");
    setLesson(0);
    open("黄袍加身");
  }
  function load(g: Game) {
    set(organize(g));
    run(g.battle?.mode === 2 ? 20 : 0);
    open("");
    focus(0);
    say("已载入 " + dual(g));
  }
  const failed = (e: unknown) => say(message(e));
  const [writeFailed, setWriteFailed] = useState(false);
  const [archives, setArchives] = useState<
    { slot: Slot; json: string; version: number }[]
  >([]);
  const [manualError, manualWarning] = useState("");
  const [backupDates, remember] = useState<
    { slot: Slot; when: string; path: string }[]
  >([]);
  useEffect(() => {
    if (!s.ending) return;
    let live = true;
    Promise.all(
      (["checkpoint", "manual"] as const).map(async (slot) => {
        const record = await read(slot).catch(() => null);
        const g = record?.game;
        return g && !g.ending ? [{ slot, when: dual(g), path: g.path }] : [];
      }),
    ).then((rows) => {
      if (live) remember(rows.flat());
    });
    return () => {
      live = false;
    };
  }, [s.ending]);
  async function restore(slot: Slot) {
    try {
      const g = (await read(slot))?.game;
      if (!g || g.ending) {
        say("没有可继续的进度");
        return;
      }
      if (confirm("回到" + dual(g) + "？将替换当前自动档，手动档不变。"))
        load(g);
    } catch (e) {
      failed(e);
    }
  }
  useEffect(() => {
    read("manual").catch((e) => manualWarning(message(e)));
    Promise.all(
      (["auto", "manual", "update"] as const).map(async (slot) => {
        const backup = await latest(
          slot,
          slot === "update" ? SAVE_VERSION : SAVE_VERSION - 1,
        );
        return backup ? [{ slot, ...backup }] : [];
      }),
    )
      .then((items) => setArchives(items.flat()))
      .catch(failed);
  }, []);

  useLayoutEffect(() => {
    // Keep a playable position before a blocking event or battle. A loss
    // may be saved in the auto slot, but never replaces this checkpoint.
    if (s !== initial)
      persistTurn(s)
        .then(() => setWriteFailed(false))
        .catch((e) => {
          setWriteFailed(true);
          failed(e);
        });
  }, [s]);
  useEffect(() => {
    offlineStatus.then(cached);
    const observe = new ResizeObserver(() => {
      if (wrap.current)
        resize([wrap.current.clientWidth, wrap.current.clientHeight]);
    });
    observe.observe(wrap.current!);
    return () => observe.disconnect();
  }, []);
  useLayoutEffect(() => {
    const resized = previousSize.current !== size;
    previousSize.current = size;
    const p =
        keepCenter.current ??
        (resized && !panel && zoom > 1 ? panCenter.current : null),
      el = wrap.current;
    panCenter.current = null;
    if (p && el) {
      el.scrollTo(
        p[0] * width - el.clientWidth / 2,
        p[1] * height - el.clientHeight / 2,
      );
      keepCenter.current = null;
    } else center(city);
  }, [zoom, size, panel, map]);
  useEffect(() => {
    if (!toast) return;
    let t = setTimeout(() => tell(""), 3000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!b || b.outcome || !speed || document.hidden) return;
    const t = setTimeout(
      () => {
        const g = structuredClone(s);
        for (let i = 0; i < (speed === 20 ? 150 : 1) && !g.battle!.outcome; i++)
          tick(g);
        if (
          g.battle!.outcome ||
          g.battle!.phase !== b.phase ||
          (!g.battle!.wall && b.wall)
        )
          run(0);
        set(g);
      },
      speed === 20 ? 80 : 1050 / speed,
    );
    return () => clearTimeout(t);
  }, [s, speed]);
  useEffect(() => {
    const pause = () => {
      if (document.hidden) run(0);
    };
    document.addEventListener("visibilitychange", pause);

    return () => {
      document.removeEventListener("visibilitychange", pause);
    };
  }, []);
  async function upload(file?: File) {
    if (!file) return;
    try {
      const g = await parseFile(file);
      if (confirm("导入 " + dual(g) + " 的存档并替换当前进度？")) load(g);
    } catch (e) {
      failed(e);
    }
  }
  function download() {
    exportRaw(JSON.stringify(s), dual(s));
  }
  async function saveManual() {
    try {
      if (manualError) {
        const original = await latest("manual");
        if (!original) throw new SaveError("未能读取原手动档，请重新打开游戏");
        exportRaw(original.json, "未能载入的手动档");
        if (
          !confirm("原手动存档无法读取。请确认已导出备份，是否用当前进度替换？")
        )
          return;
      }
      await save(s, "manual");
      manualWarning("");
      say("已手动保存");
    } catch (e) {
      failed(e);
    }
  }
  const alertCount = useMemo(
    () =>
      alertsFor(s).length +
      Number(!!currentPetition(s)) +
      nationalTasks(s).length +
      Number(!!invitation(s)) +
      urgentCount +
      s.conflicts.filter((w) => !w.result && w.budget?.hold).length +
      (s.courtBook?.grants.filter((a) => a.ask).length ?? 0),
    [s, urgentCount],
  );
  const metrics = [
    [Coins, "白银", s.money],
    [Wheat, "粮草", s.grain],
    [Swords, "兵力", totalArmy(s)],
    [Crown, "声望", s.glory],
    [ScrollText, "政令", s.points],
  ] as const;
  const nav = [
    [ScrollText, "奏报"],
    [Landmark, "内政"],
    [Swords, "军务"],
    [UsersRound, "将领"],
    [Crown, "朝堂"],
    [Handshake, "外交"],
    [Scroll, "国策"],
  ] as const;
  const title =
    scene === "军务" && militaryTab === 6
      ? "战争后勤"
      : scene === "出征"
        ? "出征 · " + c.name
        : scene === "地方治理"
          ? "内政"
          : scene;
  const stepText = step === 1 ? "一日" : step === 10 ? "一旬" : "一月";
  const short = (i: number) =>
    ["周", "汉", "辽", "唐", "蜀", "越", "荆", "宋", "赵", "南", "武"][
      s.cities[i].owner
    ] ?? "军";
  const targetFront = s.fronts.find((f) => f.target === city);
  const atRisk = !s.side && s.fear >= 75;
  const rebels = s.cities.flatMap((c, id) => (domestic(c.owner) ? [id] : []));
  const insurgents = rebels.filter((id) => s.wars[s.cities[id].owner]);
  const uneasy = s.officers
    .flatMap((o, i) =>
      i && o.hired && !inactive(s, i) && !captor(s, i) && o.loyal <= danger
        ? [i]
        : [],
    )
    .sort((a, b) => s.officers[a].loyal - s.officers[b].loyal);
  const alert = insurgents.length
    ? "平叛 · " + insurgents.length + " 城"
    : uneasy.length
      ? "将心不稳 · " + uneasy.length + " 人"
      : "";
  const assault = incoming(s);
  const defeat = ["奉诏解甲", "山河破碎"].includes(s.ending);
  return (
    <main>
      <header inert={!!scene}>
        <div className="identity">
          {s.house.gen === 1 ? image("zhao") : <Crown className="house-seal" />}
          <span>
            <strong>{s.officers[0].name}</strong>
            <small>
              {realmName(s, s.side)} ·{" "}
              {s.side === 0 ? "殿前都点检" : s.side === 7 ? "皇帝" : "节度使"}
            </small>
          </span>
        </div>
        <div className="resources">
          {metrics.map(([Icon, name, n]) => (
            <button
              key={name}
              className={
                name === "粮草" && s.grain < 8 * rations(s)
                  ? name + " short-grain"
                  : name
              }
              onClick={() =>
                name === "声望"
                  ? open("朝堂")
                  : name === "政令"
                    ? jump("内政")
                    : name === "兵力"
                      ? jump("军务")
                      : finance(name === "粮草" ? 2 : 0)
              }
            >
              <Icon />
              <span>
                <small>
                  {name === "粮草" && s.grain < 8 * rations(s)
                    ? "缺粮"
                    : name === "白银"
                      ? "白银（两）"
                      : name}
                </small>
                <strong>
                  {n >= 1000000 ? (
                    <>
                      <span className="full-amount">{fmt(n)}</span>
                      <span className="small-amount" aria-label={fmt(n)}>
                        {n >= 100000000
                          ? Math.floor(n / 10000000) / 10 + "亿"
                          : Math.floor(n / 10000) + "万"}
                      </span>
                    </>
                  ) : (
                    fmt(n)
                  )}
                  {name === "政令" ? "/" + ORDERS_PER_TEN_DAYS : ""}
                </strong>
              </span>
            </button>
          ))}
        </div>
        <button aria-label="菜单" onClick={() => open("菜单")}>
          <Menu />
        </button>
      </header>
      <div
        inert={!!scene}
        className={
          "map political " + (defense ? "defense" : panel ? "withPanel" : "")
        }
      >
        <div
          className="viewport"
          ref={wrap}
          onScroll={(e) => {
            const el = e.currentTarget;
            if (
              zoom > 1 &&
              el.clientWidth === size[0] &&
              el.clientHeight === size[1]
            ) {
              panCenter.current = [
                mapCenter(el.scrollLeft, size[0], width),
                mapCenter(el.scrollTop, size[1], height),
              ];
            }
          }}
          onPointerDown={(e) => {
            drag.current = null;
            if (e.pointerType !== "mouse" || e.button !== 0) return;
            drag.current = {
              x: e.clientX,
              y: e.clientY,
              left: e.currentTarget.scrollLeft,
              top: e.currentTarget.scrollTop,
              moved: false,
            };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || e.buttons !== 1) return;
            const dx = e.clientX - d.x,
              dy = e.clientY - d.y;
            if (!d.moved && Math.hypot(dx, dy) < 5) return;
            d.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.scrollTo(d.left - dx, d.top - dy);
          }}
          onClickCapture={(e) => {
            if (drag.current?.moved && e.detail) {
              e.stopPropagation();
              drag.current = null;
            }
          }}
        >
          <div
            className="board"
            style={{
              width,
              height,
            }}
          >
            <div className="layer" ref={board}>
              <TerritoryMap
                s={s}
                land={map === "land"}
                relief={assets.relief}
                detail={zoom > 1}
                pick={defense ? inspectDeployment : focus}
                all={all}
                inspect={inspect}
                selected={panel || defense ? city : -1}
                defense={defense}
                marked={layout?.marked}
              />
              {layout && (
                <ForceLayer
                  supply={(i) => military(6, i)}
                  layout={layout}
                  s={s}
                  select={showDeployment}
                  selected={panel || defense ? city : -1}
                />
              )}
              {!layout &&
                !imperialCommand(s) &&
                (s.hq !== 0 || s.fronts.length > 0) && (
                  <button
                    className="hq-pin"
                    aria-label={"坐镇" + s.cities[s.hq].name}
                    style={{
                      left: locations[s.hq].x + "%",
                      top: locations[s.hq].y + "%",
                    }}
                    onClick={() => open("朝堂")}
                  >
                    <Crown size={15} />
                  </button>
                )}
              {!layout &&
                Array.from(new Set(s.legions.map((a) => a.city))).map((i) => (
                  <button
                    key={"a" + i}
                    className="march-pin camp-pin"
                    aria-label={s.cities[i].name + "野战军团"}
                    style={{
                      left: locations[i].x + "%",
                      top: locations[i].y + "%",
                    }}
                    onClick={() => military(0)}
                  >
                    <Flag size={15} />
                  </button>
                ))}
              {!layout &&
                s.fronts.map((f) => (
                  <button
                    className="march-pin"
                    key={"f" + f.target}
                    aria-label={s.cities[f.target].name + "军情"}
                    style={{
                      left: locations[f.target].x + "%",
                      top: locations[f.target].y + "%",
                    }}
                    onClick={() => military(0, f.target)}
                  >
                    <Swords size={15} />
                  </button>
                ))}
              {s.cities.map((t, i) =>
                defense &&
                (zoom < 3 || layout?.marked.has(i)) ? null : !named.has(i) ||
                  layout?.marked.has(i) ? (
                  <button
                    className={
                      "pin dot " +
                      (capitals.has(i) ? "important " : "") +
                      (zoom === 1 ? "far" : "")
                    }
                    key={i}
                    aria-label={t.name}
                    style={{
                      left: locations[i].x + "%",
                      top: locations[i].y + "%",
                      color: inks[t.owner],
                    }}
                    onClick={() => (defense ? inspectDeployment(i) : locate(i))}
                  />
                ) : (
                  <button
                    key={i}
                    aria-label={t.name}
                    className={
                      "pin place " +
                      (capitals.has(i) ? "capital " : "") +
                      (i === city && panel ? "current" : "")
                    }
                    onClick={() => (defense ? inspectDeployment(i) : focus(i))}
                    style={{
                      left: locations[i].x + "%",
                      top: locations[i].y + "%",
                    }}
                  >
                    <i
                      className="city-marker"
                      style={{ background: inks[t.owner] }}
                    ></i>
                    <b style={{ color: inks[t.owner] }}>
                      {t.name}
                      {map === "land" && zoom >= 5
                        ? "·" + landNames[terrain(i)]
                        : ""}
                    </b>
                  </button>
                ),
              )}
            </div>
          </div>
        </div>
        {atRisk ? (
          <button className="objective risk-alert" onClick={() => open("朝堂")}>
            猜忌 {s.fear}/100 · 朝堂
          </button>
        ) : alert ? (
          <button className="objective risk-alert" onClick={() => open("朝堂")}>
            <Swords size={15} />
            {alert}
            <ChevronRight size={15} />
          </button>
        ) : !defense && alertCount > urgentCount ? (
          <button
            className="objective risk-alert"
            onClick={() => {
              changeOverviewTab(0);
              open("皇帝御览台");
            }}
          >
            <ScrollText size={16} />
            {s.invasions.length ? "军情与待办" : "要务待裁"} · {alertCount}
            <ChevronRight size={15} />
          </button>
        ) : !defense && urgentCount ? (
          <button className="objective risk-alert" onClick={() => hall(0)}>
            <ScrollText size={16} />
            急奏待批 · {urgentCount}
          </button>
        ) : !defense && s.annals.pending ? (
          <button className="objective" onClick={() => open("国史")}>
            <BookOpen size={16} />
            {s.annals.pending.key} · 待裁定
          </button>
        ) : !defense && s.chronicle.pending ? (
          <button className="objective" onClick={() => open("天下纪事")}>
            <BookOpen size={16} />
            {s.chronicle.pending.kind} · 待裁定
          </button>
        ) : !defense && s.politics.petition ? (
          <button className="objective" onClick={() => open("朝廷派系")}>
            <ScrollText size={16} />
            {s.politics.petition.target}案 ·{" "}
            {s.politics.petition.notified
              ? "查毕待裁"
              : s.politics.petition.due
                ? "查证中"
                : "弹章待审"}
          </button>
        ) : !defense && s.civil.unread ? (
          <button className="objective" onClick={() => court(3)}>
            <ScrollText size={16} />
            州政月报 · {s.civil.unread}
          </button>
        ) : !defense && pendingPapers.length ? (
          <button className="objective" onClick={() => hall(0)}>
            <ScrollText size={16} />
            奏折待批 · {pendingPapers.length}
          </button>
        ) : !defense &&
          s.authority.enabled &&
          !s.authority.policy &&
          (!guideHint || s.day !== s.startDay) ? (
          <button className="objective" onClick={() => open("削藩与集权")}>
            朝堂 · 议定开国战略
          </button>
        ) : !defense && guideHint && s.day === s.startDay ? (
          <button className="objective" onClick={() => open("新手引导")}>
            <BookOpen size={16} />
            新手引导
          </button>
        ) : defense ? (
          <button className="objective" onClick={() => military(4)}>
            <Flag size={16} />
            军区管理 · {bases(s).length}
            <ChevronRight size={15} />
          </button>
        ) : (
          <button className="objective" onClick={() => open("局势")}>
            <Flag size={16} />
            {motto(s)}
            <ChevronRight size={15} />
          </button>
        )}
        {(s.invasions.length > 0 ||
          s.unread > 0 ||
          s.fronts.length + s.legions.length > 0 ||
          s.moves.length > 0) && (
          <button
            className={
              "courier " + (s.unread || s.invasions.length ? "urgent" : "")
            }
            onClick={() =>
              !s.invasions.length &&
              s.desk.unread > 0 &&
              s.unread &&
              s.reports[0]?.includes("　督战")
                ? open("御前督战")
                : military(s.unread ? 2 : 0)
            }
          >
            {s.unread ? <ScrollText size={16} /> : <Swords size={16} />}
            <b>
              {s.invasions.length
                ? s.invasions.length + " 路来袭"
                : s.unread
                  ? "军报 " + s.unread
                  : s.fronts.length +
                    s.legions.length +
                    s.moves.length +
                    " 路在外"}
            </b>
            <span>
              {s.invasions.length
                ? s.invasions.map((a) => s.cities[a.target].name).join("、") +
                  " · " +
                  (s.invasions.some((r) => r.siege)
                    ? "守城中"
                    : Math.max(0, s.invasions[0].arrival - s.day) + " 日后")
                : s.unread
                  ? s.reports[0].split("　").slice(1).join("　")
                  : imperialCommand(s)
                    ? "亲征 · " + imperialCommand(s)
                    : s.cities[s.hq].name + "坐镇 · 京师留守 " + fmt(army(s))}
            </span>
            <ChevronRight size={15} />
          </button>
        )}
        <div className="map-tools">
          <div role="group" aria-label="选择地图">
            <button
              onClick={() => switchMap("territory")}
              aria-pressed={map === "territory"}
            >
              <MapIcon />
              疆域
            </button>
            <button
              aria-pressed={defense}
              onClick={() => switchMap("districts")}
            >
              <Shield />
              军队部署
            </button>
            <button
              aria-pressed={map === "land"}
              onClick={() => switchMap("land")}
            >
              地势
            </button>
          </div>
          <button className="all-realms" onClick={() => open("天下势力")}>
            <ChartNoAxesColumn />
            势力
          </button>
        </div>
        {defense && (
          <div className="zone-tools">
            <button onClick={() => century(0)}>边防预案 ›</button>
          </div>
        )}
        {map === "land" ? (
          <div className="map-note relief-key">
            {landNames.map((n, i) => (
              <span key={i}>{n}</span>
            ))}
          </div>
        ) : layout ? (
          <div className="map-note battle-key">
            {zoom}×<i className="home" />
            我军
            <i className="foe" />
            敌军
            {s.congress?.meetings.some(
              (j) => j.status === "行军" || j.status === "驻营",
            ) && (
              <>
                <i className="ally" />
                盟军
              </>
            )}
            <i className="foreign" />
            他国
          </div>
        ) : (
          <small className="map-note">
            {defense
              ? "点州城查看部署"
              : zoom === 1
                ? "周末州府 · " + s.cities.length + " 城"
                : zoom + "× · 点城查看"}
          </small>
        )}
        <div className="zoom">
          <button
            aria-label="放大"
            disabled={zoom === levels.at(-1)}
            onClick={() => changeZoom(levels[levels.indexOf(zoom) + 1])}
          >
            <Plus />
          </button>
          <button
            aria-label="缩小"
            disabled={zoom <= 1}
            onClick={() => changeZoom(levels[levels.indexOf(zoom) - 1])}
          >
            <Minus />
          </button>
          <button
            aria-label="定位"
            onClick={() => {
              scale(defense ? 3 : 1);
              focus(city);
            }}
          >
            <Focus />
          </button>
          <button className="lookup" onClick={() => open("天下检索")}>
            <Search />
            搜索
          </button>
          <button
            className="forces-key"
            aria-label="兵势"
            data-active={!!layout}
            onClick={() => open("兵势")}
          >
            <Flag size={16} />
            兵势
          </button>
        </div>
        {panel && !defense && (
          <aside>
            <div className="townTitle">
              <button
                className="seal"
                aria-label={realmName(s, c.owner) + "详情"}
                onClick={() => inspect(c.owner)}
                style={{ background: inks[c.owner] }}
              >
                {short(city)}
              </button>
              <div className="town-name">
                <h2>{c.name}</h2>
                <small className={capitals.has(city) ? "seat-badge" : ""}>
                  <span>{realmName(s, c.owner)} · </span>
                  {capitals.has(city)
                    ? seatTitle(s, city)
                    : c.owner === 2 && c.name === "幽州"
                      ? "南京"
                      : c.owner === 2 && c.name === "辽阳府"
                        ? "东京"
                        : steppe(city)
                          ? "部族牧地"
                          : c.cap
                            ? "重镇"
                            : "州城"}
                </small>
              </div>
              <button className="map-order" onClick={() => open("军令与驿路")}>
                军令
              </button>
              <button aria-label="收起" onClick={() => show(false)}>
                <X size={18} />
              </button>
            </div>
            <div
              className="panorama"
              style={{ backgroundImage: "url(" + assets.map + ")" }}
            >
              {image(c.cap ? "capital" : "town")}
            </div>
            <div className="stats">
              {(
                [
                  [UsersRound, "人口", c.pop],
                  [
                    Shield,
                    own ? district(city, s).name + "大营" : "守军",
                    own
                      ? cityDefense(s, depot(s, city)) +
                        (depot(s, city) === capital(s) ? army(s) : 0)
                      : garrisonText(s, city, true),
                  ],
                  [Castle, "城防", c.wall],
                  [UserRound, "流民", c.refugees],
                ] as const
              ).map(([Icon, n, v]) => (
                <div key={n}>
                  <Icon />
                  {n}
                  <b>{typeof v === "string" ? v : fmt(v)}</b>
                </div>
              ))}
            </div>
            <Weather id={city} day={s.day} />
            {own ? (
              <CityTroops s={s} id={depot(s, city)} />
            ) : (
              <button
                className="wide map-scout"
                onClick={() => spies(c.owner, false, c.id)}
              >
                刺探{c.name}军情
              </button>
            )}
            {own && city !== depot(s, city) && !!(c.imperial || c.royal) && (
              <button className="outpost" onClick={() => military(3)}>
                {c.name}前哨 · 亲军 {fmt(c.royal)}　禁军 {fmt(c.imperial)} ›
              </button>
            )}
            <Meter label="民心" n={c.love} />

            <div className="actions">
              {own ? (
                <>
                  <button onClick={() => open("地方治理")}>
                    <Landmark />
                    治理
                  </button>
                  <button onClick={() => zone(city)}>辖区</button>
                  <button className="teal" onClick={() => military(1)}>
                    <Swords />
                    出征
                  </button>
                </>
              ) : (
                <>
                  <button onClick={() => open("外交")}>外交</button>
                  {targetFront ? (
                    <button className="red" onClick={() => military(0, city)}>
                      调度
                    </button>
                  ) : (
                    <button className="red" onClick={() => deploy(city)}>
                      攻取{c.name}
                    </button>
                  )}
                </>
              )}
            </div>
          </aside>
        )}
      </div>
      <footer inert={!!scene}>
        <nav>
          {nav.map(([Icon, n]) => (
            <button key={n} onClick={() => jump(n)}>
              <Icon />
              {n}
              {((n === "国策" && nationalTasks(s).length > 0) ||
                (n === "军务" && s.unread > 0) ||
                (n === "朝堂" &&
                  (atRisk ||
                    s.house.unread > 0 ||
                    !!s.calendar.petition ||
                    !!s.politics.petition ||
                    s.civil.unread > 0 ||
                    pendingPapers.length > 0 ||
                    s.counsel.meeting)) ||
                (n === "奏报" &&
                  (s.desk.unread > 0 ||
                    s.annals.pending ||
                    s.chronicle.pending ||
                    s.intel.unread > 0 ||
                    s.house.unread > 0 ||
                    !!s.calendar.petition ||
                    !!s.politics.petition ||
                    s.civil.unread > 0 ||
                    pendingPapers.length > 0)) ||
                (n === "外交" &&
                  (!!invitation(s) ||
                    s.embassy.unread > 0 ||
                    s.intel.unread > 0 ||
                    s.conflicts.some((w) => w.envoy || pending(w))))) && <i />}
            </button>
          ))}
        </nav>
        <button
          className="date ov-entry"
          aria-label="皇帝御览台"
          onClick={() => {
            if (alertCount) changeOverviewTab(0);
            open("皇帝御览台");
          }}
        >
          <small>
            <Crown size={14} />
            {s.calendar.petition ? "请议改元" : alertCount ? "待裁" : "御览台"}
            {alertCount > 0 && <i>{alertCount}</i>} <ChevronRight size={13} />
          </small>
          <strong>{date(s.day)}</strong>
          <span className="era-current">{reign(s)}</span>
        </button>
        <div className="next">
          <button
            onClick={() => {
              tell("");
              update(
                (g) => {
                  const msg = runSpan(g, step);
                  if (msg) say(msg);
                },
                "",
                true,
              );
            }}
          >
            推进{stepText}
            <ChevronsRight />
          </button>
          <button aria-label="选择天数" onClick={() => open("推进时间")}>
            <ChevronDown />
          </button>
        </div>
      </footer>
      {scene && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className={"overlay " + (b ? "combat" : "")}
          onClick={(e) => {
            if (!busy && e.target === e.currentTarget) open("");
          }}
        >
          <MenuStack
            nav={menus}
            locked={!!busy}
            combat={!!b}
            close={menus.close}
            title={title}
            styleName={
              b
                ? "war"
                : scene === "皇帝御览台"
                  ? "ov-modal"
                  : scene.includes("势力") || scene === "天下检索"
                    ? "realm-modal"
                    : ""
            }
          >
            <div
              className="content"
              key={
                scene === "势力详情"
                  ? country
                  : scene +
                    audience +
                    (s.event === "边关急报" ? "/" + s.ambush : "")
              }
            >
              {scene === "经略天下" && (
                <CenturyDesk
                  s={s}
                  city={city}
                  update={update}
                  locate={locate}
                  spy={(i) => spies(s.cities[i].owner, false, s.cities[i].id)}
                  military={military}
                  district={zone}
                  rival={rivals}
                  initial={chapter}
                  go={readChapter}
                />
              )}
              {scene === "国策" && (
                <CenturyLink
                  s={s}
                  open={() => century(s.century?.crisis ? 6 : 0)}
                />
              )}
              {scene === "国策" && (
                <PolicyDesk
                  s={s}
                  update={update}
                  city={city}
                  initial={policyPage}
                />
              )}
              {scene === "皇帝御览台" && (
                <Overview
                  s={s}
                  update={update}
                  visit={visit}
                  tab={overviewTab}
                  setTab={changeOverviewTab}
                />
              )}
              {scene === "战役筹划" && (
                <CampaignDesk
                  s={s}
                  update={update}
                  selected={warFocus}
                  enlist={() => enlist()}
                />
              )}
              {scene === "中枢授权" && (
                <Mandates
                  s={s}
                  update={update}
                  appoint={() => court()}
                  orders={() => open("战区与会战")}
                />
              )}
              {scene === "军令与驿路" && (
                <AtlasOrders
                  s={s}
                  update={update}
                  city={city}
                  defend={() => military(0, city)}
                  locate={locate}
                />
              )}
              {scene === "军团调度" && (
                <section className="command">
                  {stationed ? (
                    <FieldCard
                      s={s}
                      a={stationed}
                      key={pickedCorps}
                      update={update}
                      locate={locate}
                    />
                  ) : engaged ? (
                    <FrontCard
                      s={s}
                      b={engaged}
                      key={pickedCorps}
                      update={update}
                      locate={locate}
                      supply={() => military(6, engaged.target)}
                    />
                  ) : (
                    <p>部队已调动，请查看最新部署。</p>
                  )}
                  <button className="wide" onClick={() => military(0)}>
                    查看各路军团
                  </button>
                </section>
              )}
              {scene === "兵势" && (
                <SituationList
                  s={s}
                  rows={rows}
                  enabled={!!layout}
                  jump={jumpToForce}
                  toggle={() => {
                    if (defense) switchMap("territory");
                    setForces(!layout);
                    if (!layout && zoom < 3) changeZoom(3);
                    open("");
                  }}
                />
              )}
              {scene === "兵力部署" && (
                <SituationDetail
                  s={s}
                  rows={rows}
                  target={theaterTown}
                  picked={chosenForce}
                  scout={() =>
                    spies(
                      s.cities[theaterTown].owner,
                      false,
                      s.cities[theaterTown].id,
                    )
                  }
                  jump={jumpToForce}
                  locate={locate}
                  command={() => military(0, theaterTown)}
                  dispatchUnit={dispatchUnit}
                  zone={() => zone(theaterTown)}
                  inspect={() => inspect(s.cities[theaterTown].owner)}
                />
              )}
              {scene === "军队招募" && (
                <RecruitmentPanel s={s} city={recruitAt} update={update} />
              )}
              {(scene === "军区详情" || scene === "新设军区") && (
                <ZonePanel
                  key={zoneKey}
                  s={s}
                  city={city}
                  update={update}
                  creating={scene === "新设军区"}
                  select={zone}
                  back={
                    menus.parents.at(-1)?.scene === "军务"
                      ? undefined
                      : () => military(4)
                  }
                  cancel={menus.back}
                  locate={locate}
                  move={() => military(3)}
                  enlist={() => enlist(depot(s, city))}
                />
              )}
              {scene === "天下检索" && (
                <CitySearch
                  s={s}
                  locate={locate}
                  personnel={(i) => {
                    readCareer(i);
                    open("将录与交游");
                  }}
                  dispatch={dispatchUnit}
                  realm={inspect}
                />
              )}
              {scene === "附庸与纳土" && (
                <VassalDesk
                  s={s}
                  initial={country}
                  locate={locate}
                  update={update}
                />
              )}
              {scene === "内战与干涉" && (
                <SchismDesk
                  s={s}
                  initial={country}
                  inspect={inspect}
                  deploy={deploy}
                  locate={locate}
                  update={update}
                />
              )}
              {scene === "列国朝廷" && (
                <ForeignDesk
                  s={s}
                  initial={country}
                  inspect={inspect}
                  update={update}
                />
              )}
              {scene === "天下势力" && (
                <RealmDirectory s={s} all={all} inspect={inspect} />
              )}
              {scene === "议定年号" && <EraDesk s={s} update={update} />}
              {scene === "国史" && (
                <>
                  <HistoryDesk s={s} open={open} update={update} />
                </>
              )}
              {scene === "天下纪事" && (
                <Chronicle
                  s={s}
                  update={update}
                  court={() => court(1)}
                  generals={() => {
                    filter(0);
                    open("将领");
                  }}
                  back={menus.back}
                />
              )}
              {scene === "皇室与继承" && (
                <House s={s} records={houseRecords} update={update} />
              )}
              {scene === "情报与间谍" && (
                <SpyDesk
                  s={s}
                  initial={spy.enemy}
                  preset={spy.preset}
                  reports={spy.reports}
                  update={update}
                />
              )}
              {scene === "势力详情" && (
                <>
                  {country !== s.side && (
                    <SpyLink s={s} open={() => spies(country)} />
                  )}
                  <VassalLink
                    s={s}
                    id={country}
                    open={() => open("附庸与纳土")}
                  />
                  <SchismLink
                    s={s}
                    id={country}
                    open={() => open("内战与干涉")}
                  />
                  <CourtsLink
                    s={s}
                    id={country}
                    open={() => open("列国朝廷")}
                  />
                  {staffFor(s, country) &&
                    s.cities.some((c) => c.owner === country) && (
                      <button
                        className="wide watch-link"
                        onClick={() => rivals(country)}
                      >
                        <b>敌情研判</b>
                        <span>主力与军备 ›</span>
                      </button>
                    )}
                  <RealmProfile
                    s={s}
                    info={all.find((r) => r.id === country)!}
                    back={
                      menus.parents.at(-1)?.scene === "天下势力"
                        ? undefined
                        : () => open("天下势力")
                    }
                    inspect={inspect}
                    locate={locate}
                  />
                </>
              )}
              {scene === "朝廷派系" && (
                <Politics s={s} update={update} official={patents} />
              )}
              {scene === "奏折与早朝" && (
                <>
                  <Audience
                    s={s}
                    update={update}
                    initial={hallTab}
                    selectedId={paperId}
                    court={() => court(1)}
                  />
                </>
              )}
              {scene === "文官与朝廷" && (
                <>
                  <Court s={s} initial={courtTab} city={city} update={update} />
                </>
              )}
              {scene === "新手引导" && (
                <Guide
                  s={s}
                  i={lesson}
                  set={setLesson}
                  go={(v) =>
                    v === "购粮"
                      ? finance(2)
                      : v === "组军"
                        ? military(1)
                        : v === "文官与朝廷"
                          ? court()
                          : jump(v)
                  }
                  finish={() => {
                    hint(false);
                    setLesson(0);
                    open("");
                  }}
                />
              )}
              {scene === "分享游戏" && <SharePanel s={s} />}
              {scene === "战绩分享" && <SharePanel s={s} record />}
              {scene === "黄袍加身" && (
                <section className="accession">
                  <div
                    className="accession-scene"
                    style={{
                      backgroundImage:
                        "linear-gradient(90deg, #142f2cf5 10%, #142f2c91 68%, #142f2c33), url(" +
                        assets.capital +
                        "),url(" +
                        assets.map +
                        ")",
                    }}
                  >
                    <div>
                      <span>公元 960 年 · 建隆元年正月</span>
                      <h3>大宋立国</h3>
                      <strong>赵匡胤 · 皇帝</strong>
                    </div>
                    {image("zhao")}
                  </div>
                  <p>
                    陈桥驿外，诸将为你披上黄袍，军中山呼万岁。你领兵回到开封，受禅即位，定国号为宋。
                  </p>
                  <div className="accession-roll">
                    <span>
                      京师 <b>开封</b>
                    </span>
                    <span>
                      辖州 <b>{our.length}</b>
                    </span>
                    <span>
                      三军 <b>{fmt(totalArmy(s))}</b>
                    </span>
                  </div>
                  <p>
                    李筠据潞州，李重进镇寿州。到「朝堂 →
                    削藩与集权」召集战略会议，定下开国大计。
                  </p>
                  <button className="wide teal" onClick={() => open("")}>
                    开始理政
                  </button>
                  <button className="wide" onClick={() => open("新手引导")}>
                    新手引导
                  </button>
                </section>
              )}
              {scene === "局势" && (
                <>
                  <h3>问鼎 · 五代十国</h3>
                  <p>
                    {s.side === 7
                      ? "陈桥驿诸军拥立赵匡胤。大宋定都开封，天下尚未一统。"
                      : s.path
                        ? "陈桥之变已定，天下诸国仍各据一方。"
                        : "显德六年，世宗新丧，幼主临朝。你手握禁军，进退之间都牵动天下。"}
                  </p>
                  <h4>第一章　陈桥风云</h4>
                  <p>
                    {s.path
                      ? s.startDay
                        ? "现辖 " + our.length + " 州。"
                        : "你已选择「" + s.path + "」。"
                      : "距陈桥之变还有 " +
                        (180 - s.day) +
                        " 日。军权达到 68 可接受拥立，也可选择忠于后周或拥兵自立。"}
                    {s.extended
                      ? "继续征战，领有全部州城即可一统天下。"
                      : s.path
                        ? "领有 " +
                          goal(s.side) +
                          " 城达成首个目标，之后可继续征战。"
                        : "忠周或建宋需领有 " +
                          goal(0) +
                          " 城，自立需领有 " +
                          goal(8) +
                          " 城。"}
                    没有年限。{lossRule(s)}
                  </p>
                  <Meter n={power(s)} label="军权" />
                  {s.side ? (
                    <Meter n={s.glory} label="声望" />
                  ) : (
                    <Meter n={s.fear} label="朝廷猜忌" red />
                  )}
                  <div className="row">
                    掌控城池{" "}
                    <b>
                      {our.length} / {s.cities.length}
                    </b>
                    战胜 <b>{s.wins} 场</b>
                  </div>
                  <button className="wide teal" onClick={() => open("玩法")}>
                    查看玩法
                  </button>
                </>
              )}
              {scene === "玩法" && (
                <>
                  <button
                    className="wide teal"
                    onClick={() => open("新手引导")}
                  >
                    新手引导
                  </button>
                  <h3>菜单与返回</h3>
                  <p>
                    左上角「返回」回到上一层，右上角「×」直接回到地图。电脑上也可按
                    Esc
                    逐层返回。平级标签可直接切换。遇到必须裁决的军报、战斗或朝廷大事，请先处理。
                  </p>
                  <h3>新政与军令</h3>
                  <p>
                    点地图「搜索」查州、将领、势力与军团。选州点「军令」移驻多军、出击或设驿。点日期查看分级待办，选择倍速、日期或停表目标。朝堂可设中枢授权，宗室安排后宫教养，国史看帝王考评与战场复盘。将录的交游页可以保举同僚。国家财政与战役筹划显示钱粮预估。
                  </p>
                  <h3>经略天下</h3>
                  <p>
                    从「国策」顶部进入。边防按军区颁诏，舆图查看民情、粮道与疆域回放。密探成功后可在边防常驻。户籍页可建渡口、边墙。列国页可定三年方略。人才页授业派任，世家页可联姻、赏田或清丈，王朝页试行新法和处理危机。旧档可自选启用。
                  </p>
                  <h3>国策与地势</h3>
                  <p>
                    底栏「国策」处理联军、州建、起居、巡按、军改及统一后的盛世考课。切到「地势」可查看江河、山地、关隘与道路，点选我州后进入国策即可营建和移民。
                  </p>
                  <h3>皇帝御览台</h3>
                  <p>
                    点底部日期查看急务、军情和国势，点齿轮调整四个常用入口与连续推进的停表条件。常奏可勾选合批，先核对合计钱粮和政令。国势按月末记录，保留最近十二期。点地图军标后可按番号调度军团。
                  </p>
                  <h3>奏折与早朝</h3>
                  <p>
                    点「朝堂」或「奏报」查看待批奏折。中枢空缺时可以一次补齐。每旬择要呈折，粮危和敌袭可加急。照准消耗一道政令，留中十日再呈，驳回不耗政令。批复前核对钱粮与成效。
                  </p>
                  <p>
                    「召集早朝」可选择议题与至少两位大臣，也可将奏折交付廷议。点选群臣所陈的一案，再采纳或退朝。中途离开可继续朝议。朝议与批复记录可在批录中查阅。
                  </p>
                  <h3>削藩与中央集权</h3>
                  <p>
                    朝堂可查各镇控制、忠诚、戒备和留税，召集战略会议。迟调的城防军须提前五日征调，拒命者可先安抚。削藩过急可能引起诸镇连兵。旧宋档在朝堂确认名单后启用。
                  </p>
                  <h3>朝廷派系与权力斗争</h3>
                  <p>
                    在「朝堂 →
                    朝廷派系」查看各派动向。实职、官爵、兵权、亲友与任期影响权势。特别会议可展开各派表态，修改主将后重新听议。每月初一可能出现弹章，也可指定人物听取异议。立案后可查证、调和、驳回或处罚，三十日未决自动存案。权势高不等同于谋反，不会直接导致失败。
                  </p>
                  <h3>议定年号</h3>
                  <p>
                    在「朝堂 →
                    改元」可随时议定年号。群臣在立国满月、岁首或新君即位后会请改元。可选臣议、另定年号，或驳回奏请。以颁诏当年为元年。
                  </p>
                  <h3>敌情研判</h3>
                  <p>
                    从「军务」或各国「势力详情」查阅主力历练、整补和军备。标准、困难下列国按邻军、地形和驻防选取进攻方向。斥候可以破解偷袭和伏兵，强攻宜断粮，多国协同可逐路击退或议和分化。
                  </p>
                  <h3>军团机动与野战</h3>
                  <p>
                    来袭预警期间进入「军务 →
                    军团机动」。斥候能核实敌情，密探刺探军情也能识破虚报。可派待命军团或从多个军营调兵。各营会齐后沿敌军来路截击，野战没有城墙掩护。伏击、佯动与断粮可能被识破。得胜后可追击，失利时仍可回城固守。进攻时可在战争后勤设定围期，部署围点打援。
                  </p>
                  <h3>战役筹划与补员</h3>
                  <p>
                    在「军务 →
                    战役筹划」选定目标。召集群臣后可以改令，最后确认才会宣战。增派的军团共用对该国的战争预算。军报请示时，可按请示填入额度，核对后批准恢复。暂停会停止自动运粮，前线交战仍会继续。
                  </p>
                  <p>
                    在「军团档案」设置编制和补员比例。低于阈值的军团在交战期间驻定后，会从附近调集同类兵员。勾选准用降卒后，军团会优先收编本战经验至少
                    25 的降卒，填补城防军空缺。
                  </p>
                  <h3>围城与驰援</h3>
                  <p>
                    边关急报可闭城固守，每三日再报。军务中可提前改令。守城会额外耗粮，缺粮时城防加速下降。坚固耗尽则陷落，敌军会因粮尽、士气低落、伤亡过半、强援将至或回救大营撤围。援军按路程列出，点军营可换主将、改人数。先锋到达前城池仍受攻，首战失利可再调兵。
                  </p>
                  <h3>开源筹粮</h3>
                  <p>
                    点顶部「白银」进入府库，再选「开源筹粮」。每年可招租官铺一次，即刻收取租银。盐茶、军屯、边市免本，可一键开办。官营矿冶、官舟揽运、官营织造和官田招佃需兴业经费。月初自动入库。战事会影响边市、矿区和商路。急需现银可预售盐引或平粜余粮。
                  </p>
                  <h3>战后治理与民族融合</h3>
                  <p>
                    新得州府先行因俗而治。到「内政 →
                    战后治理」安置流民、修复市廛，或通过互市通译和合办乡学推动交融。可在「统筹」按原属势力批量下令，州政预算不足时暂停收费项目。交融达
                    40 可共立乡约，旧部声势达 75
                    应尽快赈济、减税。天下一统后仍有新附州府，可以继续治理至四海安宁。
                  </p>
                  <h3>国家财政与年度预算</h3>
                  <p>
                    点顶部「白银」或「内政 →
                    府库收支」，选择「国家财政」。可给州政、兴业、募兵和购粮分别定全年限额。每年元旦结算，沿用上年限额，重新累计支出。军饷、官俸和到期债务照常支付。借债救急须留意到期日，封存款需手动启用。可按月购粮，或让储备粮自动补足当日缺口。
                  </p>
                  <h3>官职与封爵</h3>
                  <p>
                    从「朝堂 →
                    官职与封爵」进入，也可在将领本人的封赏栏办理。战功与政绩合计，依次升官加爵。文官履职按月记功。军印只强化本人领军的相应战场。受爵后可选一州为食邑，按实缴州税分成，不转移州政与兵权。月初收税发饷后支付官俸和食邑，领俸不足会损及忠诚。
                  </p>
                  <h3>将录与交游</h3>
                  <p>
                    在「将领」中点将录，查看各国将领的专长、性格、师承和近事。战斗增长历练，同阵结交或结怨。在成长页可选课进修十日，提升专长与历练。师徒每十日均空闲且无伤时传授主修。可赐宴、调解、准许结义或延医治伤。致仕后仍可从将录起复，已辞世者只留生平。
                  </p>
                  <h3>将领与军团战力</h3>
                  <p>
                    将领可按攻防、鼓舞、忠诚或年龄排序。年龄随游戏时间增长，战力影响杀伤，防守影响伤亡，鼓舞影响士气。于「军务
                    → 军团」查看诸军兵力与战力明细，编军、换将时可预估结果。
                  </p>
                  <p>
                    军团战斗力按基准城防军人数折算，防守另列。三军比例、将领、士气、训练和老兵经验共同决定攻势。先到先战只计本阵。侦察核实后可估算来袭敌军战斗力，已计难度、将领、士气与当地兵种适应性，未计伏兵与联军等临战加成。
                  </p>
                  <h3>军团决战</h3>
                  <p>
                    大宋在标准及更高难度组军时，邻国可抽兵列阵。在军务中查看敌营，选军团邀战。直接出击也会先迎战可用的敌军主力。交锋前可选方略。击溃主力后有
                    30 日整补期，可趁机另行攻城。若未接战，敌军也可能反攻。
                  </p>
                  <h3>常备军团</h3>
                  <p>
                    进入「军务 → 组军 →
                    组建常备军」，在任一己方州城和平集结。展开「军团档案」核定编制、登记赐号和装备补给，查看历任主将及逐场战史。每点经验提高
                    1% 进攻。驻营可操练至 45 点，实战可到 100
                    点。新兵拉低平均经验。军器战后随军，解编时余装归库。
                  </p>
                  <h3>军器监</h3>
                  <p>
                    进入「军务 →
                    军器监」研制精甲、强弩、云梯和战马技术。造械可排三单，工坊越多交付越快。辽、北汉、后蜀的马市遇战关闭，可改从京畿官牧调购。配发令决定各兵种接战时领用多少，重点战场可以提前领取。未用精良装备的部队保持原有战力。
                  </p>
                  <h3>兵种与天时</h3>
                  <p>
                    军务中按军阶设置七兵种，合计须为
                    100%。军团可单独配兵。各州每五天更新天气，雨雪阻行，弓弩受潮，骑兵在山地受限。战场兵势显示当前修正，军阶战力另计。已出征部队沿用出征时的编制。
                  </p>
                  <h3>战区与会战</h3>
                  <p>
                    在军务中选择接壤国家，主力主将兼任大元帅。合兵会战可等各路到齐，或让先锋先战；分路进击可同时攻取多州。援军抵达才分享营粮、分担折损、截击敌援。预备军可临时调入。守备边境不宣战，接敌时亲选援军。暂停只停止新调遣，撤销保留各军。
                  </p>
                  <h3>御前督战</h3>
                  <p>
                    在「军务 →
                    御前督战」查看各路进攻。新到督报也会列入奏报。开启全军或单路督报，定时听报，折损、士气或营粮触及警戒线时暂停推进。每次告急可召集特别会议，核对援兵、粮队和撤退路线后再下令。停报不改变军令。军令与督报页可回看最近六十条记录。
                  </p>
                  <h3>特别会议</h3>
                  <p>
                    从朝堂或外交选定议题，也可在出征、边关急报、天下纪事与议和时临时召集。先看各方代价，再采纳、修改或全部驳回。尚未任命的职位由参议列席。调兵时可以改选自己领军，需逐营点兵或加派副将时可散会后自行安排。
                  </p>
                  <h3>裁军与使节</h3>
                  <p>
                    「军务 →
                    调防」和府库可以遣散部分留守士兵或待命军团士兵，确认前可查节省的钱粮。在外交的使节页可结盟、招为附庸、邀战、离间或索款。使节在途时战局可能变化。
                  </p>
                  <h3>文官与朝廷</h3>
                  <p>
                    在「朝堂 →
                    文官与朝廷」先看拟任人选，在国策页核定方针和经费。每月初一收税发饷后，知州按经费轮办，月报列出施政收支和政绩。中枢可任免五位大臣，州府页可查知州或为一州另定方针。任文职者须先免职才能领兵。
                  </p>
                  <p>
                    右上角可切换「疆域」和「军区」。放大至 3
                    倍可查看兵力，点军标查部署。左下「兵势」可定位各路部队、开关兵力和路线。实线为已走路程，虚线为余程，红色虚线是敌军来袭方向。点击国号、彩色领土或「势力」可查各国军情、君主和将领小传。点「查城」可按州名、别称或势力定位。用＋放大后拖动地图，点州城选中。点准星返回全图。
                  </p>
                  <h3>国史与大事</h3>
                  <p>
                    在「朝堂 →
                    国史」查看历代大事，待批史事也会列入奏报。建宋后的大事由当时局势决定，三十日内可裁定或先去调兵。编年页可导出帝王纪，人物页可寻访贤才、查阅列国继位。
                  </p>
                  <h3>天下纪事</h3>
                  <p>
                    从「朝堂 →
                    天下纪事」看人物、灾情与时局。点选方案核对得失，再按「裁定」。可暂缓三十日，逾期按第三案办理。延揽的文官可以任职，救灾拨款可能引出后续。故事及数值均为本局推演。
                  </p>
                  <h3>皇室与继承</h3>
                  <p>
                    从「朝堂 →
                    皇室与继承」教养子嗣、确立继承人。陈桥之后可以主动传位。年满
                    45
                    岁体力开始随季节下降，寿终时由指定子嗣接任，未立嗣则由长子接任。纪事与结课消息也可从「奏报」查看。
                  </p>
                  <h3>情报与间谍</h3>
                  <p>
                    在「外交 →
                    情报与间谍」派遣密探，亦可从势力详情进入。先刺探可提高后续胜算。用反间计离间君臣，再尝试策反敌将。交战时可先破坏目标州粮道，再出兵。密报送达会暂停时间，从「奏报
                    → 密报」查看。
                  </p>
                  <h3>发展经济</h3>
                  <p>
                    在「发展经济 →
                    商贸与民生」选择起点和终点，开通商路。商税与州税分别结算。进入「百业」可扶持一州产业。迁徙默认暂停，开放后可从「奏报
                    → 商贸月报」查看百姓去向。
                  </p>
                  <p>
                    从「内政 →
                    发展经济」疏通漕运、劝课农桑。优先给税基大的州建市集，再建工坊。水利促进人口和富裕度增长，港口可开埠通商。建宋后可开放夜市。各项加成按原税基相加，仍按各州税令上缴。一个州同时只能建一项，失守期间停工。月初当天竣工也能赶上收税。
                  </p>
                  <h3>中央施政与三军</h3>
                  <p>
                    从「内政 →
                    各州赋税」设置每州常例上缴比例，每月初一按人口和富裕度结算。临时减半、免征、加征只生效一次。点顶部粮草购粮，国库不再自动产粮。屯田可提高当地富裕度。安置流民、屯田或修城可选择全国、边境或腹地。可以一次办理多城，先核对名单和钱粮，再花一道政令。地图上的「治理」保留单城操作。整训全军只需一次。
                  </p>
                  <p>
                    皇家亲军、中央禁军、城防军队战力依次为
                    500%、300%、100%，军饷依次为每万人每日 12、6、2
                    两。点白银查看府库收支。合兵后按实际人数加权，亲军还影响军权。
                  </p>
                  <h3>划区与选兵</h3>
                  <p>
                    新局十三军区自动配齐主副将。军务的「军区」可补空缺。每月视军情择一件大臣荐将或将领请调上呈，在御览台准奏、另选或驳回。地图切到「军队部署」，点州城或军标查看我军实数和他国军报。边哨估报邻州，腹地需派密探。点本州军区名查看辖州与将领。可设立、合并、撤销军区，也可调整辖区或任免主副将。辖区遇袭时军区将领领兵迎战。军务里的「募兵」可从百姓招募城防军，从城防军中选拔禁军，再从禁军中选拔亲军。训练越高，每旬可入选的比例越大。
                  </p>
                  <h3>攻取京师</h3>
                  <p>
                    从「势力」点国名，查看京师或行都。标准与困难下，破城余部须能封锁退路，否则敌君将迁往行都。先攻占周边州府可降低所需兵力。俘君后仍须占领足够州城、压制敌方余兵，并保持胜多败少。外交页面可查具体条件。休闲保留原规则。议和会送还国主，灭国后可安置故主或准其归隐。
                  </p>
                  <h3>附庸与纳土</h3>
                  <p>
                    建宋后从「外交 → 使节 →
                    附庸与纳土」招抚列国。可减贡、赐金、互市兴学，归心达到 55
                    后派禁军协防。驻军抵达满三十日、归心达 70、融合达 45
                    可接掌兵权。再过三十日，归心达 85、融合达 75、声望达
                    50，局势安定时可接纳国土。守军可还乡或留编城防。重贡可能激起离叛，约满前六十日可续约。
                  </p>
                  <h3>内战与干涉</h3>
                  <p>
                    建宋后从「外交 → 列国 →
                    内战与干涉」查看分裂与叛乱。每个原属国家可分裂一次。可以观望、联络宗室、送交钱粮与军备、扶立附庸、派军夺都或主持和谈。资助只可选一边。内战各方按月收税耗粮，钱粮不足削弱战力。叛军得到外援时可截断。开封陷落后只要尚有州城可继续抵抗。
                  </p>
                  <h3>列国朝廷</h3>
                  <p>
                    建宋后，进入「外交 → 列国 →
                    列国朝廷」，或在势力详情点「查看朝廷」。每月初一宗室、文臣和武将争权。可派使扶植一派，也可在三十日危机期内扶保国主。武将兵变成功会改国号，军队、疆域、俘虏、条约与战事由新朝继承。朝局影响使节、议和与出兵。推演结果载入国史。
                  </p>
                  <h3>列国形势</h3>
                  <p>
                    交战国可主动邀盟，盟友也可求援。在御览台或「外交」查阅国书，二十日内决定只结盟、参战或谢绝。联名邀盟会与两国分别签约。宣战后仍由你调兵，议和也须分别商谈。
                  </p>
                  <p>
                    每月初，其他国家会自主结盟、宣战、攻守和议和。盟约有效 180
                    日，盟友可增援守城。议和后各守现境，停战 90
                    日。攻克最后一州即吞并该国。到「外交 →
                    列国」查看战损与条约，点国名查军情，点州名定位。列国间的战事不消耗我方政令。
                  </p>
                  <h3>条约与战俘</h3>
                  <p>
                    在「外交」向交战国遣使求和，议定赔款、割地和停战期限。对方来使可以还价或拒绝。重创敌国可接受投降，攻取最后一州则直接灭国。结束后从「外交
                    →
                    战史」复查收支与损失。敌将统率影响战斗。大捷可俘获领兵敌将，交战期间即可在「外交
                    →
                    俘虏」招降或释放。招降看原主忠诚、你的声望和战局，失败后等十日再试。降将忠诚
                    55，可任军区主副将或领军出征。释放者本战不再领兵。战时即可按战力分批处理士卒，改编入驻营军团保留经验，补入军区按普通州兵重新编练。
                  </p>
                  <h3>论功封赏</h3>
                  <p>
                    大捷后主将、副将与随军将领各记一功。待封战功积至三点后，满三十日仍未晋升，每旬扣忠诚。到「将领
                    → 麾下」封官或加爵可消除不满。升到最高官爵后不再因战功受罚。
                  </p>
                  <p>
                    忠诚降至 30
                    或更低会有军报，预警一旬后才可能起兵或投敌。外地军区主将可率六成城防军据城起兵。建宋或自立后，军区副将也可带走三成，外地驻定的军团主将可带走本军团六成城防军。起兵需统领至少两千城防军。亲军、禁军与余部撤回。行军、交战时暂缓判定。
                  </p>
                  <p>
                    建宋或自立后只计声望，不再受朝廷猜忌影响。点舆图「平叛」或进入「朝堂」，选叛城派兵。收复叛军全部城池后，可在「外交
                    → 俘虏」处置叛将。
                  </p>
                  <h3>营救被俘将领</h3>
                  <p>
                    败退时，伤亡越重、士气越低，我方将领越容易被俘。主动撤军可避开此风险。主将被俘时由副将或随军将领接任，无人接任则保留番号，等待任命。到「外交
                    →
                    俘虏」遣使谈判、支付赎金或用同一国的俘将换回。也可在议和时要求放还全部我方将领。若敌国投降或覆灭，在押诸将自动获救。
                  </p>
                  <p>
                    敌国会在俘将被扣押十日后劝降，遭拒后每二十日再试。敌君声望越高、将领忠诚和我方声望越低、被扣押越久，越容易投敌。停战未获释仍有风险。投敌后会领兵对抗我军，须重新俘获才能招降。
                  </p>
                  <h3>整编与亲征</h3>
                  <p>
                    从「军务 →
                    军团」展开「整编军团」，可换主将、任免副将和随军将领，分营调入或调出兵力。建宋后选择「御驾亲征」，由在位皇帝亲任主将。亲征期间不能另行坐镇或领第二军，改任其他主将后可回朝。
                  </p>
                  <h3>战争后勤</h3>
                  <p>
                    出征拨粮中 200
                    石用于筹备，其余为随军战粮。全国日粮照常扣除。进「军务 →
                    战争后勤」调粮，京仓自动运粮预留三日口粮。州城遇袭或失守会截断通路，可改走军区急运。断粮每刻士气减
                    7、战力降低
                    35%。单场战斗每两刻粮队走一日，点「调度」可回军务。
                  </p>
                  <p>
                    接战前可围城 3、6 或 9
                    日，配合密探破坏粮道削弱守军。围城每日消耗两刻战粮。攻门可造投石车或盾车，缴费后仅供本战。
                  </p>
                  <h3>军团自主作战</h3>
                  <p>
                    在「军务 → 组军 →
                    下达战略任务」选敌国、目标与主将。输入总兵力后点「自动配兵」，核对出兵数后下令。推进时间，主将会在各部会齐后择城进攻，按旬或按月奏报。请留足军粮。
                  </p>
                  <p>
                    「军务 →
                    军团」可改令、暂停后续出击或接管本战。接管后点「调度」返回分路，再点「恢复自主」。败退或缺粮时，整编补给后可恢复任务。议和与受降请到外交裁决。
                  </p>
                  <h3>坐镇与分路出征</h3>
                  <p>
                    在「朝堂」选择己方城池坐镇，或留在开封。「外交」可同时向多国宣战，直接发兵也会宣战。在「军务
                    →
                    组军」选择敌国与目标，选择直接出击或先赴边城集结。任命一名主将、最多三名副将及随军将领。点「添加兵源」多选各军区的三军，为每营填写人数。各营合计至少一千人，行程不同时，可选「会齐再战」等全军集结，或「先到先战」让先锋抵达即战，后军分批加入。单场战斗每两刻后军行进一日。战斗提前结束，未到的各营会折返。选「分路出征」可以同时指挥多个战场。再选另一城发兵，推进时间即可同时作战。
                  </p>
                  <p>
                    「军务 → 调防 →
                    前沿部署」会按来袭、预警、敌营和交战情报推荐方向。也可指定最多三处战场，先选中地图州城，再点「选用地图州城」。攻敌时集结于邻近己州，守境时直抵受威胁州，围城时先在外围驻扎。按路程就近抽调，保留军种，抵达后可组军或驰援。调防不会自动宣战。
                  </p>
                  <p>
                    点顶部「兵力」或「军务 →
                    调防」查看全国兵力。各军区共用大营，点州城查看所属军区兵力。军团胜后留驻前线，在「军团」中选择下一目标继续作战。议和、受降或灭国后军团请旨，可保留建制、整军改派或确认解散。选择其他交战国的战线即可跨国作战，军团也能移驻己方州城或从大营补兵。调防页「归营令」可让两军返回京师，让城防军队返回原驻地。默认仅召回已驻扎部队，勾选同时撤回前线将中止所有进攻。展开「设置编制上限」设置全国上限和自动补员。开启后每旬从城防军队选拔至多
                    800
                    人，在途、在战和外驻禁军都占编制。调令发出即扣兵，按两地距离行军，抵达后才可再调。各模式都要推进日期，亲指、观战和委任抵达后进入单场战斗。
                  </p>
                  <p>
                    军报抵达会暂停推进。进「军务 →
                    军团」派另一名将领从多个军营合兵增援，或让整路人马撤往己方城池休整三日、转援另一战场。援军抵达后与主力会师。单场战斗点「调度」转为分路作战，再下达军令。边关急报可从「自选援军」多营选兵，任命主副将与随军将领，或派就绪军团整团驰援。先到先战，行程每差一日，晚两刻参战。撤军保留建制，转援并入友军须确认解散。要换战场并保留番号，请选「整军改派」。
                  </p>
                  <h3>敌军与联军</h3>
                  <p>
                    敌国提前十日从相连州城抽兵，任命将领，集中攻打薄弱边城。普通来袭按难度最多一、二、三路。天下威胁达到
                    60 后，反宋联盟可再增一路。会盟后有二十日可在「外交 → 列国 →
                    合纵连横」劝退或离间各国。点「军务 →
                    军报」看各路主副将、兵源和目标。分别议和可拆散联军，攻下出发地能迫使该路撤回。
                  </p>
                  <p>
                    同日遇袭可为各城分别下令固守或驰援，援军到达后再逐场指挥。已出动的将领和军队不能重复使用。若先攻下敌国全部城池，在外敌军也计入降卒。
                  </p>
                  <h3>战争难度 · {difficulties[s.difficulty].name}</h3>
                  <p>
                    在「菜单」切换难度。标准、困难下，邻城可分别抽调四成、五成守军，每城至少留八百人。每战最多增援六千、一万人。交锋时才调兵，已被我军进攻的城池无法出援。可先攻邻城，牵制敌军。
                  </p>
                  <p>
                    敌将统率影响反击。京师、行都守军反击额外增强四分之一。城门未破时，标准、困难分别只能展开六千五百、五千人的攻势。每路来袭兵力上限分别为休闲的两倍、三倍，受敌国可调兵力限制。
                  </p>
                  <h3>先打一场辽州之战</h3>
                  <p>
                    ① 在「内政」整训三军、安置流民。每旬补满{" "}
                    {ORDERS_PER_TEN_DAYS} 道政令，每月按 30 天推演。
                  </p>
                  <p>
                    ② 在「军务 → 组军」选择辽州，先查看敌方援军。标准难度可先带
                    12,000
                    禁军出征。在「疆域」图放大后可查看所选州的相邻路线。攻下前沿城市才能继续推进。
                  </p>
                  <p>
                    ③ 亲指时先选一翼，再下令，点击 ▶
                    开战。两翼迂回，中军突击。攻城时两翼齐射，中路破门，城破后冲车队自动转突击。也可随时全权委任。
                  </p>
                  <p>
                    ④ 每次出征按人数拨粮，至少 1,200 石，余粮归仓。攻占一城可得
                    1,500 两、2,600
                    石。兵越多耗粮越快，粮尽会逃兵。点顶部资源查钱粮收支。
                  </p>
                  <p>
                    ⑤ 推进时间会在要事发生时暂停。
                    {s.path
                      ? "领有 " +
                        goal(s.side) +
                        " 城达成首个目标，之后可继续统一天下。"
                      : "第 181 日陈桥抉择后，忠周或建宋领有 " +
                        goal(0) +
                        " 城、自立领有 " +
                        goal(8) +
                        " 城获胜。"}
                    {lossRule(s)}
                  </p>
                  <button className="wide teal" onClick={() => military(1)}>
                    点兵出征
                  </button>
                </>
              )}
              {scene === "推进时间" && (
                <button
                  className="wide teal"
                  onClick={() => open("皇帝御览台")}
                >
                  御览台 · 连续推进与停表设置
                </button>
              )}
              {scene === "推进时间" &&
                [1, 10, 30].map((n, i) => (
                  <button
                    className="choice"
                    key={i}
                    onClick={() => {
                      days(n);
                      open("");
                    }}
                  >
                    每次推进{["一日", "一旬", "一月"][i]}（{n} 天）
                    {n === step ? " ✓" : ""}
                  </button>
                ))}
              {scene === "敌情研判" && (
                <RivalDesk
                  s={s}
                  initial={rivalId}
                  update={update}
                  defend={(i) => military(0, i)}
                  spy={(i) => spies(i)}
                />
              )}
              {scene === "军器监" && <Arsenal s={s} update={update} />}
              {scene === "兵种与天时" && (
                <Armory s={s} city={city} update={update} />
              )}
              {scene === "战区与会战" && (
                <Theaters
                  s={s}
                  update={update}
                  watch={() => open("御前督战")}
                />
              )}
              {scene === "御前督战" && (
                <WatchDesk
                  s={s}
                  update={update}
                  locate={locate}
                  raise={() => military(1)}
                  go={(id) => military(0, id)}
                />
              )}
              {scene === "奏报" && (
                <>
                  {(pendingPapers.length > 0 || s.counsel.meeting) && (
                    <AudienceLinks s={s} open={hall} />
                  )}
                  {s.calendar.petition && <EraLink s={s} open={open} />}
                  {s.annals.pending && <HistoryLink s={s} open={open} />}
                  {s.chronicle.pending && (
                    <StoryLink s={s} open={() => open("天下纪事")} />
                  )}
                  {s.desk.unread > 0 && (
                    <WatchLink s={s} open={() => open("御前督战")} />
                  )}
                  {s.intel.reports.length > 0 && (
                    <SpyLink s={s} reports open={() => spies(-1, true)} />
                  )}
                  {s.house.news.length > 0 && (
                    <HouseLink s={s} records open={() => household(true)} />
                  )}

                  {s.economy.reports.length > 0 && (
                    <button
                      className="choice court-link"
                      onClick={() => finance(5)}
                    >
                      <ScrollText />
                      商贸月报
                      <small>
                        {dual(s, s.economy.reports[0].day)} ·
                        商税、产业与人口去向
                      </small>
                    </button>
                  )}
                  {(s.civil.budget > 0 || s.civil.reports.length > 0) && (
                    <button
                      className="choice court-link"
                      onClick={() => court(3)}
                    >
                      <ScrollText />
                      州政月报
                      {s.civil.unread ? " · 未读 " + s.civil.unread : ""}
                      <small>
                        {s.civil.reports[0]?.title ?? "每月初一由宰相呈报"}
                      </small>
                    </button>
                  )}
                  <h3>近日纪要</h3>
                  {s.log.map((l, i) => (
                    <p className="log" key={i}>
                      {l}
                    </p>
                  ))}
                </>
              )}
              {scene === "商贸与民生" && (
                <Commerce
                  s={s}
                  local={treasury.city}
                  report={treasury.tab === 5}
                  back={(i) => finance(3, i)}
                  update={update}
                />
              )}
              {scene === "发展经济" && (
                <Growth
                  trade={() => finance(4, treasury.city)}
                  s={s}
                  local={treasury.city}
                  update={update}
                />
              )}
              {scene === "战后治理" && (
                <RecoveryDesk
                  s={s}
                  update={update}
                  initial={newTown}
                  locate={locate}
                  tax={(i) => finance(1, i)}
                  court={() => court(2)}
                />
              )}
              {scene === "开源筹粮" && (
                <RevenueDesk s={s} update={update} buy={() => finance(2)} />
              )}
              {scene === "国家财政" && <FiscalDesk s={s} update={update} />}
              {scene === "府库" && (
                <Treasury
                  revenue={() => open("开源筹粮")}
                  budget={() => open("国家财政")}
                  s={s}
                  growth={() => finance(3)}
                  initial={treasury.tab}
                  local={treasury.city}
                  update={update}
                />
              )}
              {(scene === "内政" || scene === "地方治理") && (
                <>
                  <RecoveryLink
                    s={s}
                    open={() => recoverTown(scene === "地方治理" ? c.id : "")}
                  />
                  <Administration
                    s={s}
                    city={city}
                    startLocal={scene === "地方治理"}
                    finance={finance}
                    enlist={(local) => enlist(local ? depot(s, city) : -1)}
                    focus={focus}
                    update={update}
                  />
                </>
              )}
              {scene === "军团请旨" && request && (
                <section className="command">
                  <FieldCard
                    key={request.banner.id}
                    a={request}
                    s={s}
                    update={update}
                    locate={locate}
                  />
                </section>
              )}
              {scene === "军务" && (
                <Command
                  rivals={() => rivals()}
                  arsenal={() => open("军器监")}
                  armory={() => open("兵种与天时")}
                  theaters={() => open("战区与会战")}
                  watch={() => open("御前督战")}
                  s={s}
                  update={update}
                  locate={locate}
                  deploy={deploy}
                  city={city}
                  initial={militaryTab}
                  featured={featured}
                  zone={zone}
                  enlist={() => enlist()}
                />
              )}
              {scene === "出征" && (
                <>
                  {" "}
                  {!rally && (
                    <SpecialCouncil
                      key={city}
                      s={s}
                      update={update}
                      target={city}
                    />
                  )}
                  <Deployment s={s} city={city} update={update} rally={rally} />
                </>
              )}
              {scene === "官职与封爵" && (
                <Patents
                  s={s}
                  initial={officialName}
                  update={update}
                  court={() => court(1)}
                />
              )}
              {scene === "将录与交游" && (
                <Careers s={s} initial={careerId} update={update} />
              )}
              {scene === "将领" && (
                <>
                  <div className="tabs">
                    {["麾下", "在野", "投敌"].map((t, i) => (
                      <button
                        key={i}
                        className={officerTab === i ? "teal" : ""}
                        onClick={() => filter(i)}
                      >
                        {t} ·{" "}
                        {s.officers.filter((_, id) => listed(i, id)).length}
                      </button>
                    ))}
                  </div>
                  <button
                    className="wide watch-link"
                    onClick={() => {
                      readCareer(1);
                      open("将录与交游");
                    }}
                  >
                    <UsersRound size={16} />
                    <b>将录与交游</b>
                    <span>成长 · 师承 · 履历</span>
                  </button>

                  <p>
                    声望 {s.glory}　白银 {fmt(s.money)} 两　政令 {s.points}/
                    {ORDERS_PER_TEN_DAYS}
                  </p>
                  {roster && (
                    <small>
                      待封战功满 3 后，逾 30 日未晋升会降低忠诚。忠诚 ≤ 30
                      时，留意投敌或自立的军报。
                    </small>
                  )}
                  {officerTab === 2 && (
                    <small>
                      投敌或自立的将领可能领兵来袭。平定自立势力或再次俘获后，可到「外交
                      → 俘虏」重新招降。
                    </small>
                  )}
                  {officerTab === 1 && (
                    <small>
                      在他国任职的将领可在「势力」查看。战胜后，前往「外交 →
                      俘虏」招降。
                    </small>
                  )}
                  <label className="general-sort">
                    将领排序
                    <select
                      value={orderBy}
                      onChange={(e) => sortOfficers(+e.target.value)}
                    >
                      {[
                        "原有次序",
                        "战力最高",
                        "防守最高",
                        "鼓舞最高",
                        "忠诚最低",
                        "年龄最小",
                        "年龄最大",
                        "统率最高",
                      ].map((name, k) => (
                        <option key={k} value={k}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {s.officers
                    .flatMap((o, i) => {
                      if (!listed(officerTab, i)) return [];
                      const g = general(s, i);
                      return [
                        {
                          o,
                          i,
                          score: [
                            -i,
                            g.attack,
                            g.defense,
                            g.inspiration,
                            -g.loyal,
                            -g.age,
                            g.age,
                            g.command,
                          ][orderBy],
                          age: g.age,
                        },
                      ];
                    })
                    .sort((a, b) => b.score - a.score)
                    .map(({ o, i, age }) => (
                      <div className="row" key={i}>
                        <div
                          className="officer-entry"
                          style={
                            roster && !captor(s, i)
                              ? { width: "100%" }
                              : undefined
                          }
                        >
                          <b>{o.name}</b>　{age} 岁 · {styles[o.style]} · 统率{" "}
                          {o.skill}
                          <GeneralStats s={s} i={i} />
                          <small>
                            {captor(s, i) && <b>{posting(s, i)} · </b>}
                            {civilOffice(s, o.id) &&
                              civilOffice(s, o.id) + " · "}
                            {assigned(s, i) &&
                              assigned(s, i)!.name +
                                (assigned(s, i)!.chief === i
                                  ? "主将"
                                  : "副将") +
                                " · "}
                            {s.legions
                              .filter((a) => leaders(a).includes(i))
                              .map((a) => a.banner.name + " · ")}
                            {s.fronts
                              .filter((f) => leaders(f).includes(i))
                              .map(
                                (f) => s.cities[f.target].name + "出征中 · ",
                              )}
                            {s.moves
                              .filter((m) => m.officers.includes(i))
                              .map((m) => m.kind + "中 · ")}
                            {officerTab === 2 ? (
                              <b>
                                {realmName(s, defectorRealm(s, i)!)} ·{" "}
                                {posting(s, i)}
                              </b>
                            ) : roster ? (
                              "战功 " + o.merit
                            ) : (
                              "需声望 " + (o.skill - 28)
                            )}
                          </small>
                          {i > 0 && (
                            <CareerBrief
                              s={s}
                              i={i}
                              open={() => {
                                readCareer(i);
                                open("将录与交游");
                              }}
                            />
                          )}
                          <details className="officer-bio">
                            <summary aria-label={o.name + "小传"}>
                              人物小传
                            </summary>
                            <p>{people[o.name]?.[1] ?? rulerBio(s)}</p>
                          </details>
                          {roster && i > 0 && !captor(s, i) && (
                            <Honors
                              manage={() => patents(s.officers[i].id)}
                              s={s}
                              i={i}
                              grant={(kind) =>
                                update(
                                  (g) => council(g, kind, i),
                                  o.name + kind + "成功",
                                )
                              }
                            />
                          )}
                        </div>
                        {officerTab === 2 ? (
                          s.cities.some(
                            (c) => c.owner === defectorRealm(s, i),
                          ) ? (
                            <button
                              onClick={() => inspect(defectorRealm(s, i)!)}
                            >
                              查势力
                            </button>
                          ) : null
                        ) : captor(s, i) ? (
                          <button onClick={() => open("营救将领")}>
                            去营救
                          </button>
                        ) : (
                          !roster && (
                            <button
                              onClick={() =>
                                update((g) => council(g, "招揽", i), "招揽成功")
                              }
                            >
                              招揽 1500
                            </button>
                          )
                        )}
                      </div>
                    ))}
                </>
              )}
              {scene === "削藩与集权" && (
                <AuthorityDesk
                  s={s}
                  open={open}
                  update={update}
                  muster={() => military(1)}
                />
              )}
              {scene === "朝堂" && (
                <>
                  <EraLink s={s} open={open} />
                  <div className="bio">
                    {s.house.gen === 1 ? (
                      image("zhao")
                    ) : (
                      <Crown className="house-seal" />
                    )}
                    <div>
                      <h3>{s.officers[0].name}</h3>
                      <p>
                        {s.house.gen > 1
                          ? "赵氏第 " + s.house.gen + " 代"
                          : s.path || "后周 · 殿前都点检"}
                      </p>
                    </div>
                  </div>
                  <HistoryLink s={s} open={open} />
                  <AuthorityLink s={s} open={open} />
                  <PoliticsLink s={s} open={() => open("朝廷派系")} />

                  <SpecialCouncil s={s} update={update} />
                  <AudienceLinks s={s} open={hall} />
                  <StoryLink s={s} open={() => open("天下纪事")} />
                  <HouseLink s={s} open={() => household()} />
                  <CourtLink s={s} open={() => court()} />
                  <button
                    className="wide watch-link"
                    onClick={() => open("中枢授权")}
                  >
                    中枢授权{" "}
                    <span>
                      {s.courtBook?.grants.filter((a) => a.enabled).length ?? 0}{" "}
                      职代办 ›
                    </span>
                  </button>
                  <PatentLink s={s} open={() => patents()} />
                  <Position s={s} city={city} update={update} />

                  <div className="row">
                    亲军 {fmt(rolls(s)[0].total)}　禁军 {fmt(rolls(s)[1].total)}
                    {"　"}
                    全军出动 {fmt(fieldArmy(s))}
                  </div>
                  <Meter label="声望" n={s.glory} />
                  <Meter label="军心" n={s.trust} />
                  <Meter label="军权" n={power(s)} />
                  {!s.side && <Meter label="朝廷猜忌" n={s.fear} red />}
                  {rebels.length > 0 && (
                    <section className="enemy-orders">
                      <div className="attack-title">
                        <b>平叛军务</b>
                        <span>叛军占据 {rebels.length} 城</span>
                      </div>
                      {rebels.map((id) => {
                        const town = s.cities[id];
                        const front = s.fronts.some((f) => f.target === id);
                        const truce = s.truce[town.owner] - s.day;
                        return (
                          <div className="enemy-corps" key={id}>
                            <div>
                              <b>
                                {town.name} · {realmName(s, town.owner)}
                              </b>
                              <strong>守军 {fmt(town.guards)}</strong>
                            </div>
                            <div>
                              <button onClick={() => locate(id)}>定位</button>
                              {front ? (
                                <button
                                  className="teal"
                                  onClick={() => military(0, id)}
                                >
                                  调度援军
                                </button>
                              ) : truce > 0 ? (
                                <small>停战余 {truce} 日</small>
                              ) : !near(s, id) ? (
                                <small>需先占领相邻城池</small>
                              ) : (
                                <button
                                  className="red"
                                  onClick={() => deploy(id)}
                                >
                                  出兵平叛 · {town.name}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      <small>
                        攻下叛军最后一城后，可到「外交 → 俘虏」处置叛将。
                      </small>
                    </section>
                  )}
                  {uneasy.length > 0 && (
                    <section className="enemy-orders">
                      <div className="attack-title">
                        <b>将心不稳</b>
                        <span>忠诚 ≤ {danger}</span>
                      </div>
                      {uneasy.map((i) => (
                        <div key={i}>
                          <b>
                            {s.officers[i].name} · 忠诚 {s.officers[i].loyal}
                          </b>
                          <Honors
                            manage={() => patents(s.officers[i].id)}
                            s={s}
                            i={i}
                            grant={(kind) =>
                              update(
                                (g) => council(g, kind, i),
                                s.officers[i].name + kind + "成功",
                              )
                            }
                          />
                        </div>
                      ))}
                    </section>
                  )}
                  <p>
                    军心、声望、亲军和忠诚至少 75 的将领决定军权。
                    {!s.path ? "陈桥接受拥立需军权 68。" : ""}
                  </p>
                  {s.side ? (
                    <p>
                      大捷声望 +8，最高 100。忠诚降至 30
                      或更低的将领，预警一旬后可能起兵或投敌。可封官、加爵或赏赐安抚。
                    </p>
                  ) : (
                    <>
                      <p className={atRisk ? "caution" : ""}>
                        为臣时每月初朝廷猜忌 −2。大捷声望 +8、猜忌 +7，败退猜忌
                        +9，弃城 +12。猜忌满百将奉诏解甲。
                      </p>
                      <button
                        className="wide teal"
                        onClick={() =>
                          update((g) => council(g, "上表"), "猜忌消退")
                        }
                      >
                        上表述职 · 猜忌 −14（1,200 两，1 政令）
                      </button>
                    </>
                  )}
                </>
              )}
              {(scene === "外交" ||
                scene === "使节来报" ||
                scene === "营救将领" ||
                scene === "战后总结" ||
                scene === "使臣入朝") && (
                <Diplomacy
                  envoys={scene === "使节来报"}
                  vassals={() => {
                    setCountry(0);
                    open("附庸与纳土");
                  }}
                  schisms={() => {
                    setCountry(0);
                    open("内战与干涉");
                  }}
                  courts={() => {
                    setCountry(0);
                    open("列国朝廷");
                  }}
                  recover={recoverTown}
                  spies={() => spies()}
                  locate={locate}
                  inspect={inspect}
                  captives={scene === "营救将领"}
                  s={s}
                  update={update}
                  notice={audience}
                />
              )}
              {scene === "菜单" && (
                <>
                  <h3>问鼎 · 五代十国</h3>
                  <UpdateButton game={s} cache={cache} />
                  <div className="tabs">
                    <button className="teal" onClick={() => open("分享游戏")}>
                      分享游戏
                    </button>
                    <button onClick={() => open("战绩分享")}>战绩分享</button>
                  </div>
                  <button className="choice" onClick={() => open("新手引导")}>
                    <BookOpen />
                    新手引导
                  </button>
                  <section className="challenge">
                    <div className="row">
                      <b>战争难度</b>
                      <small>随存档保存</small>
                    </div>
                    <div className="tabs" role="group" aria-label="战争难度">
                      {difficulties.map((rule, i) => (
                        <button
                          key={i}
                          className={s.difficulty === i ? "teal" : ""}
                          aria-pressed={s.difficulty === i}
                          onClick={() =>
                            update((g) => {
                              g.difficulty = i;
                            })
                          }
                        >
                          {rule.name}
                        </button>
                      ))}
                    </div>
                    <small>{difficulties[s.difficulty].description}</small>
                    <small>
                      下次组军出征时生效，双方已出发的部队沿用原难度。
                    </small>
                  </section>
                  <button className="choice" onClick={() => open("玩法")}>
                    <BookOpen /> 游玩指南
                  </button>
                  <button className="choice" onClick={saveManual}>
                    <Save /> 手动保存
                  </button>
                  <button
                    className="choice"
                    onClick={() =>
                      read("manual")
                        .then((record) => {
                          const g = record?.game;
                          if (!g) say("尚无手动存档");
                          else if (
                            confirm(
                              "读取 " + dual(g) + " 的手动存档，替换当前进度？",
                            )
                          )
                            load(g);
                        })
                        .catch(failed)
                    }
                  >
                    <RotateCcw /> 读取手动存档
                  </button>
                  {manualError && (
                    <p role="alert">手动档受保护 · {manualError}</p>
                  )}
                  {archives.map(({ slot, json, version }) => (
                    <button
                      key={slot}
                      className="choice"
                      onClick={() =>
                        exportRaw(
                          json,
                          "升级前" +
                            (slot === "auto"
                              ? "自动"
                              : slot === "update"
                                ? "进度备份"
                                : "手动") +
                            "档-v" +
                            version,
                        )
                      }
                    >
                      <Download />{" "}
                      {slot === "update"
                        ? "导出最近更新前进度"
                        : "导出升级前" +
                          (slot === "auto" ? "自动" : "手动") +
                          "档"}
                    </button>
                  ))}
                  <button className="choice" onClick={download}>
                    <Download /> 导出存档
                  </button>
                  <label className="choice">
                    <Upload /> 导入存档
                    <input
                      hidden
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) => {
                        upload(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <button
                    className="choice"
                    onClick={() => {
                      if (
                        confirm(
                          "从 960 年陈桥黄袍加身重新开始？将替换自动档和事发前进度，保留手动存档。",
                        )
                      )
                        restart();
                    }}
                  >
                    重新开始
                  </button>
                  <p>
                    新局从 960
                    年赵匡胤黄袍加身开始。自动进度仅保存在当前浏览器。请定期导出备份。人物能力、政区与事件为游戏化设定。
                  </p>
                </>
              )}
              {scene === s.event && s.event && (
                <>
                  <h4>
                    {dual(s)}　军权 {power(s)}　
                    {s.side ? "声望 " + s.glory : "猜忌 " + s.fear}
                  </h4>
                  {assault && s.event === "边关急报" && (
                    <EnemyOrders
                      s={s}
                      pick={(target) =>
                        update((g) => {
                          const r = g.invasions.find(
                            (a) => a.target === target,
                          );
                          if (r && awaitingOrders(g, r)) {
                            g.ambush = r.target;
                            g.raidOwner = r.owner;
                          }
                        })
                      }
                    />
                  )}
                  <p>
                    {s.event === "边关急报"
                      ? s.cities[s.ambush].name +
                        "烽火骤起，" +
                        (realmName(s, s.raidOwner) || "敌") +
                        "军 " +
                        fmt(
                          assault
                            ? strengthOf(assault)
                            : raidStrength(s.day, s.difficulty),
                        ) +
                        " 人来袭！领兵者为" +
                        enemyLabel(
                          s,
                          assault?.leader ?? rivalFor(s, s.raidOwner, s.ambush),
                        ) +
                        "。" +
                        district(s.ambush, s).name +
                        "可调 " +
                        fmt(reliefStrength(s)) +
                        "，京师合兵 " +
                        fmt(army(s)) +
                        " 人，府库余 " +
                        fmt(s.money) +
                        " 两。"
                      : events[s.event][0]}
                  </p>
                  {s.event === "边关急报" && assault && (
                    <SiegeDesk
                      key={s.ambush}
                      s={s}
                      r={assault}
                      update={update}
                    />
                  )}
                  <SpecialCouncil
                    key={s.event + s.ambush}
                    s={s}
                    update={update}
                  />
                  {s.event === "边关急报" && (
                    <ReliefOrders s={s} update={update} />
                  )}
                  {s.event === "陈桥驿变" &&
                    (s.fronts.length + s.legions.length > 0 ||
                      s.moves.length > 0) && (
                      <p>建宋或自立后停止原进攻，军团保留建制并请旨。</p>
                    )}
                  {events[s.event].slice(1).map((v, i) => (
                    <button
                      className="choice"
                      key={i}
                      disabled={
                        (s.event === "边关急报" &&
                          ((i === 0 && defender(s) < 0) ||
                            (i === 3 && districtDefense(s).leader < 0) ||
                            (i === 3 && reliefStrength(s) < 1000) ||
                            (i === 0 && army(s) < 1000) ||
                            (i === 1 &&
                              (s.money < 1800 || !!assault?.siege)))) ||
                        (s.event === "河朔流民" && !i && s.grain < 2000) ||
                        (s.event === "诸将夜宴" && !i && s.money < 1500) ||
                        (s.event === "陈桥驿变" && i === 1 && power(s) < 68)
                      }
                      onClick={() => {
                        run(0);
                        pick(1);
                        update((g) => choose(g, i));
                      }}
                    >
                      {assault?.siege && s.event === "边关急报" && i === 1
                        ? "围城中无法临募"
                        : v.split("｜")[0]}
                      <small>
                        {s.side && s.event === "边关急报" && i === 2
                          ? "失去该城，守军撤往友军驻地"
                          : s.event === "边关急报" && i === 1 && assault?.siege
                            ? "请抢修或调兵驰援"
                            : v.split("｜")[1]}
                      </small>
                    </button>
                  ))}
                </>
              )}
              {scene === "终章" && (
                <>
                  <h3>{s.ending}</h3>
                  <p>
                    {dual(s)} · {s.path || "陈桥风云"}　领有 {our.length}{" "}
                    城，获胜 {s.wins} 场。
                  </p>
                  <p>
                    {s.ending === "山河破碎"
                      ? "最后一城失陷，已无立足之地。"
                      : s.ending === "奉诏解甲"
                        ? "朝廷猜忌" +
                          "达到 100，昔日权柄尽失。朝堂中可用一道政令和 1,200 两降低 14 点猜忌。"
                        : !our.length
                          ? "最后一城失陷。"
                          : s.ending === "四海安宁"
                            ? "山河一统，各族安居。新附州府已全部转入常治。"
                            : "中原大局已定，此卷至此落笔。"}
                  </p>
                  <details className="end-share">
                    <summary>导出帝王纪</summary>
                    <section className="watch-desk history-desk">
                      <Rolls s={s} />
                    </section>
                  </details>
                  <details className="end-share">
                    <summary>战绩分享</summary>
                    <SharePanel s={s} record />
                  </details>
                  {defeat && (
                    <>
                      <p>
                        本局没有年份限制。
                        {backupDates.length
                          ? "选择一份进度继续。"
                          : "这台设备上未找到可恢复的事发前进度或手动档。"}
                      </p>
                      {backupDates.map((item) => (
                        <button
                          className="choice"
                          key={item.slot}
                          onClick={() => restore(item.slot)}
                        >
                          {item.slot === "manual"
                            ? "读取手动存档"
                            : "回到事发前"}
                          <small>
                            {item.when} · {item.path || "陈桥风云"}
                          </small>
                        </button>
                      ))}
                    </>
                  )}
                  {s.log.slice(0, 4).map((l, i) => (
                    <p className="log" key={i}>
                      {l}
                    </p>
                  ))}
                  {(s.ending === "四海安宁" ||
                    (s.ending === "天下一统" && !pendingTowns(s).length)) && (
                    <button
                      className="wide teal"
                      onClick={() =>
                        update(startEmpire, "已开启盛世考课", true)
                      }
                    >
                      继续治国 · 盛世考课
                    </button>
                  )}
                  {canContinue(s) && (
                    <button
                      className="wide red"
                      onClick={() =>
                        update(
                          continueCampaign,
                          s.ending === "天下一统"
                            ? "继续治理新附州府"
                            : "诸军继续征战",
                          true,
                        )
                      }
                    >
                      {s.ending === "天下一统"
                        ? "继续治国 · 待治 " + pendingTowns(s).length + " 州"
                        : "继续征战 · 一统天下"}
                    </button>
                  )}
                  <div className="tabs">
                    <button onClick={download}>导出存档</button>
                    <button
                      className="teal"
                      onClick={() => {
                        if (
                          confirm(
                            "确定从 960 年黄袍加身重新开始？会替换自动档和事发前进度，保留手动存档。",
                          )
                        )
                          restart();
                      }}
                    >
                      重开 · 960年
                    </button>
                  </div>
                </>
              )}
              {b && (
                <>
                  <div className={"warTop" + (b.sortie ? " field-top" : "")}>
                    <h2>
                      {s.cities[b.target].name} ·{" "}
                      {b.clash
                        ? "军团决战"
                        : b.sortie
                          ? "野战 · " + b.sortie.tactic
                          : b.defense
                            ? "驰援"
                            : b.phase
                              ? "攻城"
                              : "野战"}
                    </h2>
                    <span>
                      {b.leader === 0 && s.side === 7
                        ? "御驾亲征"
                        : s.officers[b.leader].name}
                      {b.deputy >= 0 ? " · " + s.officers[b.deputy].name : ""}
                      {" · "}
                      {b.duration} 刻
                    </span>
                  </div>
                  {b.outcome ? (
                    <div className="report">
                      <h3>{b.outcome}</h3>
                      {b.clash &&
                        (() => {
                          const { loss, prisoners, returned } = enemyLosses(
                            b,
                            b.outcome === "大捷",
                          );
                          return (
                            <p>
                              {titleOf(b.clash.owner)} · 折损 {fmt(loss)}{" "}
                              人，俘获 {fmt(prisoners)} 人，余部 {fmt(returned)}{" "}
                              人
                            </p>
                          );
                        })()}
                      {b.assault && (
                        <p>
                          {realmName(s, b.assault.owner)} ·{" "}
                          {s.cities[b.assault.origin].name}行营　另有{" "}
                          {s.defenses.length} 路待战
                        </p>
                      )}
                      {b.rival && (
                        <strong>
                          {b.outcome === "大捷" ? "俘获敌将" : "敌方主将"} ·{" "}
                          {b.rival}
                        </strong>
                      )}
                      <p>
                        {b.clash
                          ? (b.outcome === "大捷"
                              ? "敌军主力溃退，至少整补 30 日。可乘胜攻城或收兵。"
                              : "我军退却，敌军余部仍可能反攻。") +
                            "此战未改变城池归属。"
                          : b.sortie
                            ? b.outcome === "大捷"
                              ? "敌军溃退，城外截击得胜。"
                              : "野战撤回，城池未失。敌军仍有可能进抵城下。"
                            : b.outcome === "大捷"
                              ? b.defense
                                ? "援军击溃来敌，城池得保。"
                                : "城池归附，缴获 1,500 两与 2,600 石。"
                              : b.defense
                                ? b.assault?.siege
                                  ? sum(b.enemy) < 1000
                                    ? "援军退却，敌军余部不足千人，撤围。"
                                    : "援军退却，城池仍在我军手中。坚固剩 " +
                                      b.assault.siege.fort +
                                      "，可继续固守或另派援军。"
                                  : "援军退却，城池失守。"
                                : b.morale <= 0
                                  ? "士气崩溃，全军退却。"
                                  : "战线收缩，余部撤回。"}
                      </p>
                      <div className="row">
                        {isFront(b) && b.combined ? "主攻" : "参战"}{" "}
                        {fmt(b.start)}　折损 {fmt(b.start - sum(b.ours))}
                        {"　"}
                        余部 {fmt(sum(b.ours))}
                      </div>
                      <div className="row">
                        {isFront(b) && !!b.jointStart && (
                          <div>
                            协同 {fmt(b.jointStart)}　折损{" "}
                            {fmt(b.jointStart - (b.jointLeft ?? 0))}　余部{" "}
                            {fmt(b.jointLeft ?? 0)}
                          </div>
                        )}
                        敌军参战 {fmt(b.foes)}　耗粮 {fmt(b.spent)} 石
                      </div>
                      <p>
                        军心 {s.trust}　声望 {s.glory}
                        {!s.side && "　猜忌 " + s.fear}
                      </p>
                      {b.sortie &&
                        b.outcome === "大捷" &&
                        !s.ending &&
                        (b.sortie.pursued ? (
                          <p>已追俘 {fmt(b.sortie.pursued)} 人。</p>
                        ) : pursuit(b).take > 0 ? (
                          <button
                            className="wide teal"
                            disabled={s.grain < pursuit(b).cost}
                            onClick={() => update(pursue, "追击得手")}
                          >
                            追击残军 · 耗 {fmt(pursuit(b).cost)} 石 · 可俘{" "}
                            {fmt(pursuit(b).take)} 人
                          </button>
                        ) : null)}
                      {b.clash && b.outcome === "大捷" && !s.ending && (
                        <button
                          className="wide teal"
                          onClick={() => {
                            focus(b.target);
                            update(
                              assaultAfterDuel,
                              "已下令进军，推进时间攻城",
                              true,
                            );
                          }}
                        >
                          乘胜攻城 · {s.cities[b.target].name}
                        </button>
                      )}
                      <button
                        className="wide red"
                        onClick={() => {
                          focus(b.target);
                          update(closeBattle);
                        }}
                      >
                        {s.ending
                          ? "查看终章"
                          : s.defenses.length
                            ? "下一战 · " + s.cities[s.defenses[0].target].name
                            : b.sortie
                              ? "回到舆图 · 查看军情"
                              : b.assault?.siege &&
                                  b.outcome !== "大捷" &&
                                  sum(b.enemy) >= 1000
                                ? "再议守城"
                                : "回到舆图 · 结算至多 " +
                                  (3 + Math.ceil(b.duration / 5)) +
                                  " 日"}
                      </button>
                      {b.notes.map((n, i) => (
                        <p key={i} className="log">
                          {n}
                        </p>
                      ))}
                    </div>
                  ) : (
                    <>
                      <DuelOrders s={s} b={b} update={update} />
                      {!b.clash && (
                        <small>
                          敌将 · {enemyLabel(s, b.rival)} ·{" "}
                          {difficulties[b.difficulty ?? 0].name}
                        </small>
                      )}
                      {b.assault && (
                        <small>
                          {realmName(s, b.assault.owner)} ·{" "}
                          {s.cities[b.assault.origin].name}行营
                          {b.assault.deputy && " · 副将 " + b.assault.deputy}
                        </small>
                      )}
                      <small>
                        {formation(battleCounts(s, b))} ·{" "}
                        <PowerLine s={s} a={b} />
                      </small>
                      {isFront(b) && b.support.length > 0 && (
                        <small>
                          参战将领 ·{" "}
                          {b.support.map((i) => s.officers[i].name).join("、")}
                        </small>
                      )}
                      {isFront(b) && b.pending.length > 0 && (
                        <small className="wave-clock">
                          后军在途 {fmt(pendingCount(b))} 人 · 下一批{" "}
                          {2 * (b.pending[0].arrival - s.day - b.ahead) -
                            (b.duration % 2)}{" "}
                          刻后参战
                        </small>
                      )}
                      {isFront(b) && b.train && (
                        <small className="wave-clock">
                          {gearNames[b.train.gear]} · 营粮 {fmt(b.train.stock)}{" "}
                          石{b.train.hungry ? " · 断粮，战力 −35%" : ""}
                          {b.train.convoy
                            ? " · 运粮余 " +
                              (b.train.convoy.left * 2 - (b.duration % 2)) +
                              " 刻"
                            : ""}
                        </small>
                      )}
                      {isFront(b) && !!b.allied && (
                        <small className="wave-clock">
                          合围 · 主攻 {fmt(sum(b.ours))} 人　协同{" "}
                          {fmt(b.allied)} 人
                        </small>
                      )}
                      <BattleGround s={s} b={b} compact />
                      <div className="forces">
                        <b>
                          我军{" "}
                          {fmt(
                            sum(b.ours) + (isFront(b) ? (b.allied ?? 0) : 0),
                          )}{" "}
                          · 士气 {Math.max(0, b.morale)}
                        </b>
                        <span>
                          {b.phase ? "城门 " + b.wall : "粮 " + fmt(s.grain)}
                        </span>
                        <b>敌军 {fmt(sum(b.enemy))}</b>
                      </div>
                      <div
                        className="field"
                        style={{
                          backgroundImage:
                            "linear-gradient(#f3e6bf50,#e1cda150),url(" +
                            assets.map +
                            ")",
                        }}
                      >
                        {b.phase === 1 && b.wall > 0 && (
                          <div className="wall">{image("capital")}</div>
                        )}
                        {["左翼", "中军", "右翼"].map((n, i) => (
                          <div
                            key={n}
                            className={
                              "front " +
                              (lane === i ? "selected " : "") +
                              (speed ? "moving" : "")
                            }
                            onClick={() => pick(i)}
                          >
                            <button
                              style={{ left: 2 + b.line[i] * 0.205 + "%" }}
                              className="unit"
                            >
                              <Formation
                                ratio={
                                  b.ours[i] /
                                  (b.start * (i === 1 ? 0.46 : 0.27))
                                }
                              />
                              <Flag size={16} />
                              {n} {b.ours[i]}
                              <small>
                                {
                                  orders[
                                    b.mode === 1 && !b.order[i]
                                      ? b.auto[i]
                                      : b.order[i]
                                  ]
                                }
                              </small>
                            </button>
                            {b.line[i] > 55 &&
                            b.ours[i] > 0 &&
                            b.enemy[i] > 0 ? (
                              <Swords className="clash" />
                            ) : null}
                            <div
                              style={{
                                right:
                                  2 +
                                  b.line[i] * (b.phase ? 0.12 : 0.205) +
                                  "%",
                              }}
                              className="unit foe"
                            >
                              <Formation
                                ratio={Math.min(
                                  1,
                                  b.enemy[i] /
                                    (b.foes *
                                      (b.clash || b.defense
                                        ? 1
                                        : b.phase
                                          ? 0.45
                                          : 0.55) *
                                      (i === 1 ? 0.46 : 0.27)),
                                )}
                                enemy
                              />
                              {b.enemy[i] ? "敌 " + b.enemy[i] : "溃散"}
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="dispatch">{b.notes[0]}</div>
                      <div className="tabs commands">
                        {orders.map((v, i) => (
                          <button
                            key={i}
                            className={b.order[lane] === i ? "teal" : ""}
                            disabled={i === 5 && (!b.phase || !b.wall)}
                            onClick={() =>
                              update((g) => {
                                g.battle!.order[lane] = i;
                              })
                            }
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                      <div className="tabs controls">
                        <button
                          className="red"
                          onClick={() => run(speed ? 0 : 1)}
                        >
                          {speed ? <Pause /> : <Play />}
                          {speed ? "暂停" : "开战"}
                        </button>
                        {[1, 2, 5].map((i) => (
                          <button
                            key={i}
                            className={speed === i ? "teal" : ""}
                            onClick={() => run(i)}
                          >
                            {i}×
                          </button>
                        ))}
                        <button
                          onClick={() =>
                            update((g) => {
                              g.battle!.mode = b.mode === 1 ? 0 : 1;
                              g.battle!.order =
                                b.mode === 1 ? [...b.auto] : [0, 0, 0];
                            })
                          }
                        >
                          {b.mode === 1 ? "接管" : "观战"}
                        </button>
                        <button
                          onClick={() => {
                            update((g) => {
                              g.battle!.mode = 2;
                            });
                            run(20);
                          }}
                        >
                          委任
                        </button>
                        <button
                          onClick={() => {
                            run(0);
                            if (isFront(b) && !b.defense) {
                              update(delegate);
                              feature(b.target);
                              chooseTab(0);
                              open("军务");
                              return;
                            }
                            if (
                              confirm(
                                b.sortie
                                  ? "撤回截击部队，敌军可能继续向城池进军。确定撤军？"
                                  : b.assault?.siege
                                    ? "撤回本路援军，城防坚固将损失 12 点，守军仍可坚守。确定撤军？"
                                    : "撤兵将放弃本次作战，守城时会失去该城。确定？",
                              )
                            )
                              update((g) => finish(g, "撤军"));
                          }}
                        >
                          {isFront(b) && !b.defense ? "调度" : "撤军"}
                        </button>
                      </div>
                      <small>
                        {b.mode === 1
                          ? "观战中，可干预。"
                          : ["左翼", "中军", "右翼"][lane] +
                            " · " +
                            [
                              "均衡交战",
                              "强攻，伤亡高",
                              "降低双方伤亡",
                              "适合两翼包抄",
                              "远射压制守军",
                              "冲车撞击城门",
                            ][b.order[lane]] +
                            "。"}
                        {speed ? "推演中" : "已暂停，点开战继续。"}
                      </small>
                    </>
                  )}
                </>
              )}
            </div>
          </MenuStack>
        </div>
      )}
      {writeFailed && !toast && (
        <div className="toast" role="alert">
          自动保存失败，请导出进度
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </main>
  );
}

// Never start a writable new game after a failed load. Keep the exact original
// available to the player, even if the current build cannot parse it.
function Recovery({ error }: { error: unknown }) {
  const [warning, warn] = useState(message(error));
  const [original, setOriginal] = useState<string | null>(null);
  const [choices, setChoices] = useState<{ label: string; game: Game }[]>([]);
  useEffect(() => {
    async function inspect() {
      const auto = await latest("auto");
      setOriginal(auto?.json ?? null);
      for (const [label, slot, from] of [
        ["手动存档", "manual", SAVE_VERSION],
        ["更新前进度", "update", SAVE_VERSION],
        ["升级前自动档", "auto", SAVE_VERSION - 1],
        ["升级前手动档", "manual", SAVE_VERSION - 1],
      ] as const) {
        const prev = await latest(slot, from);
        if (prev) {
          try {
            const game = decode(prev.json);
            setChoices((arr) => [...arr, { label, game }]);
          } catch {}
        }
      }
    }
    inspect().catch((e) => warn(message(e)));
  }, []);
  async function replace(game: Game, opening = false) {
    if (original === null) {
      warn("无法读取原档，请重新打开后再试");
      return;
    }
    if (
      !confirm(
        "请先导出原档备份。确认替换自动档并载入 " + dual(game) + " 的进度？",
      )
    )
      return;
    try {
      await save(game);
      root.render(
        <App
          initial={game}
          notice={opening ? "" : "已载入进度"}
          opening={opening}
        />,
      );
    } catch (e) {
      warn(message(e));
    }
  }
  return (
    <main>
      <div className="overlay">
        <article>
          <div className="content">
            <h3>自动存档未能载入</h3>
            <UpdateButton />
            <p role="alert">{warning}。原档已保留，游戏已暂停写入。</p>
            <button className="choice" onClick={() => location.reload()}>
              重新加载
            </button>
            {original !== null && (
              <>
                <button
                  className="choice"
                  onClick={() => exportRaw(original, "原始自动档")}
                >
                  导出原档
                </button>
                {choices.map(({ game, label }) => (
                  <button
                    className="choice"
                    key={label}
                    onClick={() => replace(game)}
                  >
                    恢复{label} · {dual(game)}
                  </button>
                ))}
                <label className="choice">
                  导入备份
                  <input
                    type="file"
                    hidden
                    accept=".json,application/json"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file)
                        parseFile(file)
                          .then(replace)
                          .catch((err) => warn(message(err)));
                    }}
                  />
                </label>
                <button
                  className="choice"
                  onClick={() => replace(newCampaign(), true)}
                >
                  放弃自动档并重新开始
                </button>
              </>
            )}
          </div>
        </article>
      </div>
    </main>
  );
}
// Check for an update even on the recovery screen, where a newer reader may be needed.
const offlineStatus =
  location.protocol === "file:"
    ? Promise.resolve("单文件离线版")
    : !("serviceWorker" in navigator)
      ? Promise.resolve("当前环境无法离线缓存")
      : navigator.serviceWorker
          .register("./sw.js", { updateViaCache: "none" })
          .then(() => navigator.serviceWorker.ready)
          .then(() => "离线缓存就绪")
          .catch(() => "离线缓存失败，请联网刷新");
const root = createRoot(document.getElementById("root")!);
async function boot() {
  const url = new URL(location.href);
  const justUpdated =
    url.searchParams.get("build") ===
    document.querySelector<HTMLMetaElement>('meta[name="wending-build"]')
      ?.content;
  if (justUpdated) {
    url.searchParams.delete("build");
    try {
      history.replaceState(history.state, "", url);
    } catch {}
  }

  try {
    const result = await read();
    root.render(
      <App
        initial={result?.game ?? newCampaign()}
        opening={!result}
        notice={
          result?.upgraded
            ? "已升级存档，原档已保留"
            : justUpdated && result
              ? "游戏已更新，已恢复进度"
              : ""
        }
      />,
    );
  } catch (error) {
    root.render(<Recovery error={error} />);
  }
}
boot();
