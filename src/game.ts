import { cycle, census, recordDraft, reviewGoals } from "./realm-cycle.ts";
import { seedPeople } from "./realm-life.ts";
import { beginCentury, edictActive, recordBorders } from "./century.ts";
import { type Century, validCentury } from "./century.ts";
import { answerAlarm, patrol, networkDay, priorityOf } from "./border-watch.ts";
import { setOpening960 } from "./scenario960.ts";
import { liaoSites, northStart } from "./liao.ts";
import {
  type Statecraft,
  validPolicies,
  policyDay,
  militaryBonus,
  reformDone,
  marchDays,
} from "./statecraft.ts";
import {
  type Congress,
  validCongress,
  councilDay,
  campaignSupport,
  jointDay,
} from "./coalition.ts";
import { reviewCalls, sendCalls } from "./invitations.ts";
import { priorOfficers } from "./frontier.ts";
import {
  type StaffPetition,
  postOpening,
  staffDay,
  validStaffPetition,
  refreshPetition,
} from "./appointments.ts";
import {
  type CourtBook,
  governingDay,
  sound,
  battleReview,
} from "./council.ts";
import { type Policy, validPolicy, refillDay } from "./replacement.ts";
import { permit, charge, reviewBudgets, fromCapital } from "./war-budget.ts";
import { registerCaptives, takeBatch } from "./prisoners.ts";
import { exerciseDay } from "./exercise.ts";
import {
  type Host,
  type DuelOrder,
  momentum,
  mobilizeRival,
  meet,
  titleOf,
  settleHost,
  engagedHost,
  validHosts,
  reconcileCamps,
  counterattack,
} from "./encounter.ts";
import {
  readiness,
  forceRatings,
  enemyRatings,
  invasionSpirit,
} from "./ratings.ts";
import { calendar, validCalendar, petitionDay, dual } from "./era.ts";
import {
  realmsOfFrontier,
  frontierSlots,
  oldFactions,
  oldOfficers,
  frontier as outerRealm,
  sites,
  oldTowns,
} from "./frontier.ts";
import {
  newRivals,
  validRivals,
  rivalMonth,
  recordCommand,
  countered,
} from "./doctrine.ts";
import { newSurvey, closeMonth, validSurvey } from "./overview.ts";
import {
  type Roll,
  profile as corpsProfile,
  attackBonus,
  enlistRoll,
  validRoll,
  commander,
  recruits,
  replenishGear,
  experience,
  releaseGear,
  fitted,
} from "./service-roll.ts";
import {
  newArsenal,
  arsenalDay,
  provision as equipArmy,
  returnKit,
  bonus as kitBonus,
  validLoad,
  validArsenal,
  manifest,
} from "./arsenal.ts";
import {
  newLeague,
  leagueDay,
  reviewLeague,
  validLeague,
  changeThreat,
} from "./league.ts";
import { patron, excuse } from "./patronage.ts";
import { abroad } from "./vassal-state.ts";
import { schismDay, reconcileSplits } from "./schisms.ts";
import { breakawayNames, newSchisms, validSchisms } from "./schism-state.ts";
import { newForeign, validForeign } from "./foreign-state.ts";
import { foreignDay, monarch, realmName } from "./foreign.ts";
import { newAnnals, record as inscribe, validAnnals } from "./annals.ts";
import {
  historyDay,
  reconcileHistory,
  foreignAftermath,
  scholarFlight,
} from "./events.ts";
import {
  newAuthority,
  validAuthority,
  sealError,
  strategyBonus,
  withheld,
  marchFor,
} from "./authority.ts";
import { establish, reconcileMarches, authorityDay } from "./provinces.ts";
import {
  type Sortie,
  type Tactic,
  newMarch,
  brief,
  fieldPlan,
  engage,
  marchDay,
} from "./maneuvers.ts";
import { newRevenue, collectRevenue, validRevenue } from "./revenue.ts";
import {
  shelter,
  siegeDay,
  survivors,
  awaitingOrders,
  rescueFor,
  validRescue,
} from "./blockade.ts";
import {
  newRecovery,
  acquire,
  pruneTowns,
  levies,
  recoveryTurn,
  indexOfTown,
  pendingTowns,
  validRecovery,
  news as recoveryNews,
} from "./recovery.ts";
import {
  newFiscal,
  validFiscal,
  beginYear,
  cash,
  room,
  ceilingError,
  fiscalYear,
} from "./accounts.ts";
import { settleBonds, manageGrain } from "./fiscal.ts";
import { newPolitics, validPolitics, politicsDay } from "./politics.ts";
import {
  newPatents,
  issuePatent,
  auditPatents,
  settleStipends,
  validPatents,
} from "./patents.ts";
import {
  newCareers,
  formationStaff,
  file as careerFile,
  validCareers,
  careerDay,
  afterAction,
  fieldBonus,
  remember,
  inactive,
} from "./careers.ts";
import {
  type Outfit,
  newArms,
  validTable,
  validKit,
  outfit,
  effects,
  deployed,
  routeDays,
  meal,
  setForage,
  sky,
  pace,
  distribute,
} from "./arms.ts";
import {
  member,
  pause as pauseTheater,
  type Wing,
  newTheaters,
  validTheaters,
  runTheaters,
  rendezvous,
  releaseWings,
  wingDamage,
  flank,
  endWarPlan,
} from "./theaters.ts";
import {
  type Watch,
  newDesk,
  beginWatch,
  endWatch,
  inspectFronts,
  validDesk,
  validWatch,
} from "./watch.ts";
import {
  newEmbassy,
  validEmbassy,
  prunePacts,
  embassyTurn,
} from "./embassy.ts";
import {
  issue,
  provision,
  supplyDay,
  returnStores,
  strengthAtFront,
  besieging,
  blockade,
  feed,
  validTrain,
  siegeCut,
  type Train,
} from "./supply.ts";
import {
  newChronicle,
  chronicleTurn,
  validChronicle,
  reconcileStory,
} from "./chronicle.ts";
import { newHouse, houseTurn, validHouse } from "./dynasty.ts";
import { newIntel, validIntel } from "./intel-state.ts";
import { processIntel } from "./intelligence.ts";
import { newEconomy, validEconomy, settleTrade } from "./economy.ts";
import {
  newCounsel,
  validCounsel,
  submitPapers,
  reconcile,
} from "./deliberation.ts";
import {
  vacantCourt,
  civilOffice,
  validCivil,
  purge,
  governance,
} from "./civil.ts";
import {
  type Mission,
  missionLoss,
  validMission,
  stopMission,
  runMissions,
  sendBriefs,
} from "./strategy.ts";
import {
  dispatchTitle,
  newWorld,
  pruneWorld,
  validWorld,
  worldTurn,
} from "./world.ts";
import {
  type Invasion,
  strengthOf,
  corpsName,
  incoming,
  mobilize,
  withdrawEnemy,
  validInvasions,
} from "./invasions.ts";
import {
  difficulties,
  validDifficulty,
  normalDifficulty,
  enemyRelief,
  opposition,
} from "./opposition.ts";
import {
  build,
  progress,
  projects,
  reforms,
  hasWater,
  vacantWorks,
  vacantReforms,
  validReforms,
  validWorks,
  type Construction,
} from "./works.ts";
import {
  taxOrders,
  defaultRate,
  collectTax,
  daysToTax,
  taxError,
  grainError,
  grainPrice,
  type TaxOrder,
} from "./finance.ts";
import {
  honors,
  validHonors,
  pendingMerit,
  threshold,
  danger,
  review,
} from "./loyalty.ts";
import {
  captor,
  defectionChance,
  prestige,
  approachInterval,
  rulerHeld,
  rejoin,
  defectorRealm,
  heldBy,
  ransom,
  recruitChance,
  talkChance,
  loseOfficer,
  offers,
} from "./captivity.ts";
import {
  roster,
  domestic,
  rebelLeaders,
  rebelBase,
  rebelRealm,
  capture,
  nativeRealm,
  rivalFor,
  service,
  unemployed,
} from "./command.ts";
import {
  needsRuling,
  courtPressure,
  courtSeat,
  detained,
  leverage,
  ongoing,
  recordBattle,
  remaining,
  termsError,
  territory,
  theater,
  validRecords,
  type Conflict,
  type Terms,
} from "./war.ts";
import { roads, seats } from "./prefectures.ts";
import {
  bases,
  depot,
  district,
  distance,
  assigned,
  regions,
  type Zone,
} from "./regions.ts";
export { roads };
export const factions = [
  "后周",
  "北汉",
  "辽",
  "南唐",
  "后蜀",
  "吴越",
  "荆南",
  "大宋",
  "赵氏",
  "南汉",
  "武平",
  ...rebelLeaders.map((n) => n + "军"),
  ...breakawayNames.slice(0, 16),
  ...frontierSlots(
    realmsOfFrontier.map((r) => r.name),
    roster.slice(oldOfficers).map((n) => n + "军"),
    breakawayNames.slice(16),
  ),
];
export function rebelColor(i: number, light: boolean) {
  const rgb = [0, 2, 4].map((j) =>
    Math.round((light ? 172 : 85) + 44 * Math.cos(i * 2.4 + j)),
  );
  return "#" + rgb.map((n) => n.toString(16).padStart(2, "0")).join("");
}
export const colors = [
  "#21615d",
  "#963d29",
  "#60374a",
  "#425581",
  "#8b5e20",
  "#477129",
  "#75466b",
  "#9e3323",
  "#09546b",
  "#98501f",
  "#317282",
  ...[...rebelLeaders, ...breakawayNames.slice(0, 16)].map((_, i) =>
    rebelColor(i, false),
  ),
  ...Array.from(
    { length: factions.length - oldFactions },
    (_, i) => outerRealm(i + oldFactions)?.ink ?? rebelColor(i + 53, false),
  ),
];
// Preserve the initial balance and coordinates of the original fifteen cities.
const original = [
  [49, 51, 180000, 8500],
  [31, 49, 94000, 5100],
  [34, 29, 52000, 3800],
  [26, 15, 87000, 6100],
  [47, 16, 33000, 2800],
  [69, 12, 91000, 7200],
  [60, 32, 72000, 3600],
  [86, 29, 57000, 3300],
  [75, 52, 61000, 4100],
  [60, 70, 40000, 3200],
  [73, 82, 142000, 6800],
  [90, 71, 103000, 5700],
  [31, 85, 54000, 3400],
  [40, 69, 66000, 3100],
  [10, 61, 52000, 4700],
];
const centers = new Set(
  "开封 太原 幽州 临潢府 辽阳府 金陵 杭州 江陵 成都 广州 朗州".split(" "),
);
const major = new Set(
  "京兆 河中 镇州 扬州 秦州 凤翔 洪州 泉州 鄂州 润州 苏州 越州 福州 潭州 桂州 成都 广州 朗州 梓州 渝州 云州".split(
    " ",
  ),
);
export const links = seats.map((_, i) =>
  roads.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : [])),
);
export function goal(side: number) {
  return side === 8 ? 12 : seats.filter(([, owner]) => owner === 0).length + 4;
}
export const styles = ["善战", "勇进", "稳健", "奇袭", "谋略"];
export const clamp = (x: number, lo = 0, hi = 100) =>
  Math.max(lo, Math.min(x, hi));
export const fmt = (n: number) => n.toLocaleString("en-US");
export function date(d: number) {
  const m = Math.floor(d / 30) + 6;
  return (
    959 +
    Math.floor(m / 12) +
    "年" +
    ((m % 12) + 1) +
    "月" +
    ((d % 30) + 1) +
    "日"
  );
}
export const orders = ["迎击", "突击", "固守", "迂回", "齐射", "破门"];
export const modes = ["亲自指挥", "观战干预", "全权委任"];
export type Battle = {
  clash?: Host;
  duelOrder?: DuelOrder;
  sortie?: Sortie;
  arms?: Outfit;
  assault?: Invasion;
  difficulty?: number;
  rival: string;
  target: number;
  leader: number;
  deputy: number;
  defense: boolean;
  garrison?: boolean;
  defenseBase?: number;
  mode: number;
  phase: number;
  tick: number;
  wall: number;
  maxWall: number;
  ours: number[];
  enemy: number[];
  start: number;
  foes: number;
  morale: number;
  will: number;
  order: number[];
  auto: number[];
  line: number[];
  duration: number;
  notes: string[];
  outcome: string;
  spent: number;
};
// -1 through -3 select capital troops. Lower IDs select provincial imperial posts. On the road both imperial
// formations retain their exact personal count in the V5 unit ledger.
export const PERSONAL = -2;
export const JOINT = -3;
export const CENTRAL = -1;
// Keep city IDs for garrisons and order destinations. A post is a distinct
// muster source at the same position. Only source IDs use this encoding.
export const post = (city: number) => -4 - city;
// Preserve V9 post IDs. Royal detachments occupy a separate range.
const ROYAL_BASE = -10000;
export const royalPost = (city: number) => ROYAL_BASE - city;
export const isRoyal = (source: number) =>
  source === PERSONAL || source <= ROYAL_BASE;
export const postCity = (source: number) =>
  (isRoyal(source) ? ROYAL_BASE : -4) - source;
export const isPost = (source: number) => source < JOINT;
export const isGuard = (source: number) =>
  source === CENTRAL || (isPost(source) && !isRoyal(source));
// Guests are a subset of the city's garrison, never additional soldiers.
// Native men are implicit. A unit retains these origins even after redeployment.
type Guest = { home: number; count: number };
type Unit = {
  source: number;
  count: number;
  personal: number;
  guests?: Guest[];
};
export type Contingent = { source: number; count: number };
type Route = { origin: number; arrival: number };
export type Move = {
  forward?: true;
  kind: "调防" | "增援" | "转援" | "撤军" | "休整" | "回营";
  origin: number;
  target: number;
  departed: number;
  arrival: number;
  officers: number[];
  units: Unit[];
  routes: Route[];
};
export const timings = ["会齐再战", "先到先战"] as const;
export type Timing = (typeof timings)[number];
type Wave = Route & { unit: Unit };
export type Front = Battle & {
  allied?: number;
  combined?: boolean;
  jointStart?: number;
  jointLeft?: number;
  tookCapital?: boolean;
  watch?: Watch;
  train?: Train;
  reliefDeputies?: number[];
  banner?: Banner;
  timing: Timing;
  pending: Wave[];
  // Days already marched during tactical combat while the world was paused.
  ahead: number;
  origin: number;
  departed: number;
  arrival: number;
  units: Unit[];
  routes: Route[];
  support: number[];
  direct: boolean;
  stance: number;
};
export function isFront(b: Battle): b is Front {
  return "units" in b;
}
export const stances = ["稳进", "强攻", "固守"];
export const SAVE_VERSION = 72;
// Day zero remains July 959 for historical saves. Day 180 opens the next game year.
export const SONG_START = 180;
export const ORDERS_PER_TEN_DAYS = 100;
export function fresh() {
  return {
    version: SAVE_VERSION,
    ...({} as {
      staffPetition?: StaffPetition;
      policies?: Statecraft;
      century?: Century;
      congress?: Congress;
    }),
    ...({} as { courtBook?: CourtBook }),
    authority: newAuthority(),
    annals: newAnnals(),
    foreign: newForeign(),
    schisms: newSchisms(),
    league: newLeague(),
    arsenal: newArsenal(),
    survey: newSurvey(),
    calendar: calendar(),
    rivals: newRivals(),
    careers: newCareers(),
    patents: newPatents(),
    politics: newPolitics(),
    fiscal: newFiscal(),
    recovery: newRecovery(),
    revenue: newRevenue(),
    rescues: [] as Front[],
    arms: newArms(),
    world: newWorld(),
    civil: vacantCourt(),
    counsel: newCounsel(),
    economy: newEconomy(),
    intel: newIntel(),
    house: newHouse(),
    chronicle: newChronicle(),
    embassy: newEmbassy(),
    desk: newDesk(),
    theaters: newTheaters(),
    difficulty: 0,
    conflicts: [] as Conflict[],
    scaled: false,
    eliteUsed: [0, 0],
    zones: [] as Zone[],
    regional: false,
    legions: [] as Legion[],
    nextLegion: 1,
    startDay: 0,
    day: 0,
    side: 0,
    path: "",
    money: 12500,
    taxDay: -1,
    taxGain: 0,
    reforms: vacantReforms(),
    taxTotal: 0,
    arrears: 0,
    grain: 36000,
    personal: 2200,
    regular: 30000,
    guardLimit: 50000,
    autoGuard: false,
    drill: 65,
    glory: 52,
    trust: 58,
    fear: 28,
    points: ORDERS_PER_TEN_DAYS,
    truce: factions.map(() => 0),
    raidOwner: -1,
    hq: 0,
    extended: false,
    wars: factions.map(() => false),
    fronts: [] as Front[],
    moves: [] as Move[],
    reports: [] as string[],
    unread: 0,
    nextRaid: 43,
    invasions: [] as Invasion[],
    defenses: [] as Front[],
    ambush: -1,
    story: 0,
    event: "",
    ending: "",
    wins: 0,
    cities: seats.map(([name, owner, lon, lat], i) => {
      const cap = centers.has(name) || outerRealm(owner)?.seat === name;
      const seed = Array.from(name).reduce(
        (n, v) => n * 31 + v.charCodeAt(0),
        owner,
      );
      const site = liaoSites[i - northStart];
      const [x, y, pop, guards] = original[i] ?? [
        Math.round(((lon - 100) * 100) / 24),
        Math.round(((43 - lat) * 100) / 26),
        (cap ? 95 : major.has(name) ? 50 : 12) + (seed % 24),
        (cap ? 56 : major.has(name) ? 32 : 11) + (seed % 13),
      ];
      return {
        id: name,
        name,
        x: i < oldTowns ? x : Math.round((sites[i - oldTowns][5] + 390) / 13.5),
        y: i < oldTowns ? y : Math.round(sites[i - oldTowns][6] / 10.4),
        owner,
        pop: site ? site[5] * 1000 : original[i] ? pop : pop * 1000,
        wealth: cap
          ? 95
          : major.has(name) || pop >= 50000
            ? 80
            : 40 + (seed % 31),
        rate: defaultRate,
        works: vacantWorks(),
        taxOrder: "照常" as TaxOrder,
        lastTax: -1,
        ...({} as { outpost?: true }),
        imperial: 0,
        royal: 0,
        guests: [] as Guest[],
        guards: site ? site[6] : original[i] ? guards : guards * 100,
        cap,
        refugees: i === 0 ? 3200 : 600 + (i % 15) * 100,
        love: 70 - (i % 5) * 4,
        wall: cap ? 85 : 52 + (i % 4) * 6,
      };
    }),
    officers: roster.map((name, i) => ({
      id: name,
      name,
      skill:
        i >= priorOfficers
          ? 69 + ((i * 11) % 19)
          : [96, 90, 88, 80, 70, 91][i] || 72 + ((i * 7) % 21),
      style: i % 5,
      loyal:
        i >= priorOfficers
          ? 64 + ((i * 13) % 27)
          : i === 0
            ? 100
            : i < 8
              ? 82 - i * 3
              : 28 + ((i * 7) % 28),
      hired: i < 8,
      merit: 0,
      honors: honors(),
    })),
    battle: null as Battle | null,
    log: [
      "【开封】北汉边军蠢动。可先整训禁军，再取辽州。",
      "【显德六年】幼主新立，你以殿前都点检之职统军。安顿流民，稳住军心。",
    ],
  };
}
export type Game = ReturnType<typeof fresh>;
export type Staff = { name: string; deputies: number[]; generals: number[] };
type Banner = {
  refill?: Policy;
  roll?: Roll;
  kit?: number;
  mission?: Mission;
  id: number;
  name: string;
  enemy: number;
  deputies: number[];
  battles: number;
  victories: number;
};
export type Legion = {
  wing?: Wing;
  review: string;
  retreat: boolean;
  banner: Banner;
  leader: number;
  deputy: number;
  support: number[];
  units: Unit[];
  city: number;
  ready: number;
  morale: number;
  departed: number;
  routes: Route[];
};
// The base scenario and V1–V10 snapshots store local garrisons. Convert them
// at campaign entry, and consolidate new levies and returning units on check().
export function organize(s: Game) {
  s.regional = true;
  if (!s.zones.length) s.zones = structuredClone(regions);
  // Preserve the exact formation of an old garrison fight until it resolves.
  if (s.battle?.garrison && !s.battle.outcome) return s;
  // Garrison levies share a depot. Imperial detachments hold the exact
  // province named in their orders until reassigned, recalled or displaced.
  for (const [id, c] of s.cities.entries()) {
    if (c.owner !== s.side) continue;
    const base = depot(s, id);
    if (base === id) delete c.outpost;
    if (base !== id) {
      if (!c.outpost) {
        if (base === capital(s)) {
          s.personal += c.royal;
          s.regular += c.imperial;
        } else {
          s.cities[base].royal += c.royal;
          s.cities[base].imperial += c.imperial;
        }
        c.royal = c.imperial = 0;
      }
      if (c.guards)
        settleLocal(s, base, {
          source: id,
          count: c.guards,
          personal: 0,
          guests: c.guests,
        });
      c.guards = 0;
      c.guests = [];
    }
  }
  for (const base of bases(s)) {
    const c = s.cities[base],
      rows = c.guests;
    if (!rows.length) continue;
    c.guests = [];
    for (const g of rows) {
      const home = depot(s, g.home);
      if (home === base) continue;
      const i = home < 0 ? g.home : home,
        prior = c.guests.find((r) => r.home === i);
      if (prior) prior.count += g.count;
      else c.guests.push({ home: i, count: g.count });
    }
  }
  return s;
}
// The old scenario is also used to reconstruct pre-district saves. Only a
// genuinely new campaign receives the larger establishment and revenue scale.
// The original scenario is also used to exercise saves from before the accession.
export function zhouCampaign(
  difficulty = normalDifficulty,
  seed = Math.floor(Math.random() * 4294967296),
) {
  const s = fresh();
  s.world = newWorld(seed);
  s.difficulty = difficulty;
  // Scenario ratings. Migrated campaigns keep their existing loyalties.
  const loyalties: Record<string, number> = {
    杨业: 92,
    郭无为: 59,
    萧思温: 78,
    耶律休哥: 88,
    林仁肇: 91,
    卢绛: 76,
    王昭远: 75,
    赵崇韬: 83,
    沈承礼: 77,
    孙承祐: 89,
    梁延嗣: 68,
    孙光宪: 58,
    潘崇彻: 73,
    龚澄枢: 81,
    张文表: 46,
    李观象: 67,
  };
  for (const o of s.officers) o.loyal = loyalties[o.id] ?? o.loyal;
  s.scaled = true;
  s.personal = 30000;
  s.regular = 50000;
  const local = localArmy(s);
  let allotted = 0,
    base = 0;
  for (const c of held(s)) {
    base += c.guards;
    const target = Math.round((base * 200000) / local);
    c.guards = target - allotted;
    allotted = target;
  }
  return organize(s);
}

export function founding(difficulty = normalDifficulty, seed?: number) {
  const s = newCampaign(difficulty, seed);
  initCentury(s);
  return s;
}
export function initCentury(s: Game) {
  const e = beginCentury(s);
  if (e) return e;
  seedPeople(s);
  reviewGoals(s);
  return "";
}
export function newCampaign(difficulty = normalDifficulty, seed?: number) {
  const s = zhouCampaign(difficulty, seed);
  // Establish a new realm directly. Playing the old coup would remove troops
  // according to the loyalty accumulated in a six-month prologue.
  s.money = 25000;
  s.startDay = s.day = s.house.since = SONG_START;
  s.nextRaid += s.startDay;
  s.story = 3;
  s.side = 7;
  s.calendar = calendar(7, s.day);
  s.path = "黄袍加身";
  s.fear = 0;
  for (const c of s.cities) if (c.owner === 0) c.owner = s.side;
  setOpening960(s);
  establish(s, true);
  postOpening(s);
  s.annals.since = s.day;
  inscribe(
    s,
    "朝政",
    "陈桥诸军拥立赵匡胤。帝即位于开封，建国号宋，领一百一十九处州府据点，十三军区主副将均已就任。",
  );
  s.log = [
    "【开封】大宋立国，定都开封。府库有白银 25,000 两。点顶部白银，在开源筹粮中招租官铺、开办边市。",
    "【陈桥驿】诸军拥立赵匡胤，黄袍加身。",
  ];
  check(s);
  return s;
}
export type ZoneOrder = {
  id: number;
  name: string;
  hub: number;
  cities: number[];
  giveTo: number;
  chief: number;
  deputy: number;
};
// In-flight forces retain their city identifiers. A reassigned base brings
// its reserve with it. Ordinary towns carry no separate garrison.
export function zonePlan(s: Game, order: ZoneOrder) {
  const { id, hub, chief, deputy, giveTo } = order;
  const old = s.zones.find((z) => z.id === id);
  const name = order.name.trim().replace(/军区$/, "").trim() + "军区";
  const own = (i: number) =>
    Number.isInteger(i) && s.cities[i]?.owner === s.side;
  const selected = new Set(order.cities);
  const dropped = old?.cities.filter((i) => own(i) && !selected.has(i)) ?? [];
  const target = s.zones.find(
    (z) => z.id === giveTo && z !== old && z.cities.some(own),
  );
  const next = id === -1 ? Math.max(...s.zones.map((z) => z.id)) + 1 : id;
  let error = "";
  if (!s.regional || s.battle || s.event || s.ending)
    error = "请先处理当前事务";
  else if (id !== -1 && !old?.cities.some(own)) error = "军区不可用";
  else if (
    name.length < 3 ||
    name.length > 10 ||
    s.zones.some((z) => z !== old && z.name === name)
  )
    error = "请使用不重复的 1 至 8 字区名";
  else if (
    !selected.size ||
    selected.size !== order.cities.length ||
    !order.cities.every(own)
  )
    error = "至少选择一个己方州府";
  else if (!selected.has(hub) || !own(hub)) error = "请选择辖区内的大营";
  else if (selected.has(capital(s)) && hub !== capital(s))
    error = "京师所在军区须以京师为大营";
  else if (dropped.length && !target) error = "请选择划出州府的接收军区";
  else if (
    old &&
    ((old.chief > 0 && old.chief !== chief && committed(s, old.chief)) ||
      (old.deputy > 0 && old.deputy !== deputy && committed(s, old.deputy)))
  )
    error = "将领正在迎敌，请待战事结束后换将";
  else if (deputy !== -1 && (chief === -1 || chief === deputy))
    error = "请先任命主将，主副将须为不同的人";
  else if (
    [chief, deputy].some(
      (i) =>
        i !== -1 &&
        (!Number.isInteger(i) ||
          i <= 0 ||
          !s.officers[i]?.hired ||
          (!available(s, i) && (!old || assigned(s, i) !== old))),
    )
  )
    error = "请任命空闲的麾下将领";
  const zones: Zone[] = [];
  const absorbed: string[] = [];
  for (const z of s.zones) {
    if (z === old) continue;
    const towns = z.cities.filter((i) => !selected.has(i));
    if (z === target) towns.push(...dropped);
    const held = towns.filter(own);
    if (!held.length && z.cities.some(own)) absorbed.push(z.name);
    if (!towns.length) continue;
    zones.push({
      ...z,
      cities: towns,
      hub: towns.includes(capital(s))
        ? capital(s)
        : towns.includes(z.hub)
          ? z.hub
          : (held[0] ?? towns[0]),
      chief: held.length ? z.chief : -1,
      deputy: held.length ? z.deputy : -1,
    });
  }
  const zone = {
    id: next,
    name,
    hub,
    chief,
    deputy,
    cities: [...selected, ...(old?.cities.filter((i) => !own(i)) ?? [])],
  };
  zones.push(zone);
  zones.sort((a, b) => a.id - b.id);
  return {
    zones,
    zone,
    dropped,
    absorbed,
    error: error || sealError(s, zones),
  };
}
// A court partition keeps the original general, depot and visiting companies intact.
export function divideMarch(s: Game, z: Zone, ids: number[]) {
  const base = depot(s, z.hub),
    name = s.cities[ids[0]]?.name + "直辖军区";
  if (
    !s.zones.includes(z) ||
    !marchFor(s, base) ||
    !ids.length ||
    new Set(ids).size !== ids.length ||
    ids.some(
      (i) =>
        i === base ||
        i === z.hub ||
        !z.cities.includes(i) ||
        s.cities[i].owner !== s.side,
    )
  )
    return "辖区已变";
  if (s.zones.some((other) => other.name === name)) return "请先更改重名军区";
  const id = Math.max(...s.zones.map((x) => x.id)) + 1;
  const n = Math.floor(s.cities[base].guards / 3);
  const u = n ? draw(s, base, n) : null;
  s.zones = [
    ...s.zones.map((old) =>
      old === z
        ? { ...z, cities: z.cities.filter((i) => !ids.includes(i)) }
        : old,
    ),
    { id, name, hub: ids[0], cities: ids, chief: -1, deputy: -1 },
  ];
  if (u) {
    u.source = ids[0];
    settleLocal(s, ids[0], u);
  }
  organize(s);
  return "";
}
export function issueZone(s: Game, order: ZoneOrder) {
  const p = zonePlan(s, order);
  if (p.error) return p.error;
  s.zones = p.zones;
  organize(s);
  refreshPetition(s);
  log(
    s,
    p.zone.name +
      " · 大营设于" +
      s.cities[p.zone.hub].name +
      "，统辖 " +
      order.cities.length +
      " 州，主将" +
      (s.officers[order.chief]?.name ?? "暂缺") +
      "，副将" +
      (s.officers[order.deputy]?.name ?? "暂缺") +
      "。",
  );
  return "";
}
// Disband entire districts while retaining one assignment for every map
// cell. A lost prefecture follows the default recipient if later retaken.
export type Reform = {
  retire: number[];
  target: number;
  split: { city: number; to: number }[];
};
export function reformPlan(s: Game, order: Reform) {
  const own = (i: number) => s.cities[i].owner === s.side;
  const active = new Set(bases(s).map((i) => district(i, s).id));
  const removed = new Set(order.retire);
  const recipients = new Set([...active].filter((id) => !removed.has(id)));
  const moves = new Map(order.split.map(({ city, to }) => [city, to]));
  const empty = {
    zones: [] as Zone[],
    released: [] as number[],
    affected: [] as Zone[],
    destinations: [] as {
      zone: Zone;
      base: number;
      incoming: number[];
      troops: number[];
    }[],
  };
  if (!s.regional || s.battle || s.event || s.ending)
    return { ...empty, error: "请先处理当前事务" };
  if (active.size <= 1) return { ...empty, error: "须保留至少一个军区" };
  if (!removed.size) return { ...empty, error: "请选择要并入的军区" };
  if (
    removed.size !== order.retire.length ||
    order.retire.some((id) => !active.has(id))
  )
    return { ...empty, error: "待撤军区不可用" };
  if (!recipients.has(order.target))
    return { ...empty, error: "请选择保留的接收军区" };
  if (
    moves.size !== order.split.length ||
    order.split.some(
      ({ city, to }) =>
        !Number.isInteger(city) ||
        !s.cities[city] ||
        !own(city) ||
        !removed.has(district(city, s).id) ||
        !recipients.has(to),
    )
  )
    return { ...empty, error: "请检查各州的接收军区" };
  const affected = s.zones.filter((z) => removed.has(z.id));
  const released = affected
    .flatMap((z) => [z.chief, z.deputy])
    .filter((n) => n >= 0);
  const transfers = affected.flatMap((z) => z.cities);
  const zones = s.zones
    .filter((z) => !removed.has(z.id))
    .map((z) => {
      const incoming = transfers.filter(
        (i) => (moves.get(i) ?? order.target) === z.id,
      );
      if (!incoming.length) return z;
      const cities = [...z.cities, ...incoming];
      return {
        ...z,
        cities,
        hub: cities.includes(capital(s)) ? capital(s) : z.hub,
      };
    });
  const next = { ...s, zones };
  const destinations = zones.flatMap((zone) => {
    const incoming = zone.cities.filter((i) => own(i) && transfers.includes(i));
    if (!incoming.length) return [];
    const base = depot(next, incoming[0]);
    const troops = [0, 0, 0];
    for (const i of zone.cities.filter(own))
      if (!s.cities[i].outpost || i === base)
        cityTroops(s, i).forEach((n, k) => (troops[k] += n));
    return [{ zone, base, incoming, troops }];
  });
  return {
    zones,
    released,
    affected,
    destinations,
    error: sealError(s, zones),
  };
}
export function reform(s: Game, order: Reform) {
  const p = reformPlan(s, order);
  if (p.error) return p.error;
  s.zones = p.zones;
  organize(s);
  refreshPetition(s);
  log(
    s,
    "撤销" +
      p.affected.map((z) => z.name).join("、") +
      "。" +
      p.destinations
        .map(
          (d) =>
            d.zone.name +
            "接管 " +
            d.incoming.length +
            " 州，大营设于" +
            s.cities[d.base].name,
        )
        .join("。") +
      "。" +
      (p.released.length
        ? p.released.map((i) => s.officers[i].name).join("、") + "卸任。"
        : ""),
  );
  return "";
}

function committed(s: Game, i: number) {
  return [...s.defenses, ...s.rescues].some((f) => leaders(f).includes(i));
}
export function districtDefense(s: Game) {
  const z = district(s.ambush, s);
  return {
    leader: z?.chief >= 0 && !committed(s, z.chief) ? z.chief : defender(s),
    deputy: z && !committed(s, z.deputy) ? z.deputy : -1,
  };
}

export const fieldCounts = (a: Legion) => {
  const counts = [0, 0, 0];
  for (const u of a.units) addUnit(counts, u);
  return counts;
};
export function staffError(s: Game, leader: number, staff: Staff) {
  const officers = [leader, ...staff.deputies, ...staff.generals];
  if (!staff.name.trim() || staff.name.trim().length > 16)
    return "军团名须为 1 至 16 字";
  if (
    [...active(s), ...s.legions].some(
      (f) => f.banner?.name === staff.name.trim(),
    )
  )
    return "军团名称已使用";
  if (staff.deputies.length > 3) return "最多任命三位副将";
  if (
    new Set(officers).size !== officers.length ||
    officers.some(
      (i, k) => !Number.isInteger(i) || (k > 0 && i === 0) || !available(s, i),
    )
  )
    return "请选择不同的空闲将领";
  return "";
}
function commission(
  s: Game,
  enemy: number,
  staff: Staff,
  leader: number,
  total: number,
): Banner {
  return {
    id: s.nextLegion++,
    roll: enlistRoll(s.day, total, s.officers[leader].name),
    name: staff.name.trim(),
    enemy,
    deputies: [...staff.deputies],
    battles: 0,
    victories: 0,
  };
}
export function stagingSites(s: Game, enemy: number) {
  return s.cities.flatMap((c, i) =>
    c.owner === s.side && links[i].some((j) => s.cities[j].owner === enemy)
      ? [i]
      : [],
  );
}
export function assemble(
  s: Game,
  enemy: number,
  city: number,
  leader: number,
  staff: Staff,
  rows: Contingent[],
  guard = false,
) {
  if (
    !s.regional ||
    s.battle ||
    s.ending ||
    s.event ||
    enemy === s.side ||
    (guard && enemy === -1
      ? s.cities[city]?.owner !== s.side
      : !stagingSites(s, enemy).includes(city))
  )
    return "请选择与敌国相邻的己方州城";
  const plan = musterPlan(s, city, rows);
  const err = plan.error || staffError(s, leader, staff);
  if (err) return err;
  const denial = permit(s, enemy, {
    men: plan.total,
    guard: fromCapital(s, rows),
  });
  if (denial) return denial;
  if (!guard && !s.wars[enemy]) {
    const no = declareWar(s, enemy);
    if (no) return no;
  }
  const banner = commission(s, enemy, staff, leader, plan.total);
  const ready = Math.max(...plan.routes.map((r) => r.arrival));
  s.legions.push({
    review: "",
    retreat: false,
    banner,
    city,
    leader,
    deputy: staff.deputies[0] ?? -1,
    support: [...staff.deputies.slice(1), ...staff.generals],
    units: rows.map((r) => draw(s, r.source, r.count)),
    ready,
    departed: s.day,
    routes: plan.routes,
    morale: readiness(s, { leader, ...staff }, plan.counts).spirit,
  });
  report(
    s,
    banner.name +
      " · " +
      fmt(plan.total) +
      " 人赴" +
      s.cities[city].name +
      "，预计" +
      date(ready) +
      "会齐。",
  );
  mobilizeRival(s, enemy, city);
  return "";
}
export function objectives(s: Game, enemy: number) {
  return s.cities.flatMap((c, i) =>
    c.owner === enemy && near(s, i) && !s.fronts.some((f) => f.target === i)
      ? [i]
      : [],
  );
}
export function sortie(s: Game, key: number, id: number, mode = 3) {
  const a = s.legions.find((x) => x.banner.id === key);
  if (
    !a ||
    s.event ||
    s.ending ||
    s.battle ||
    !!a.wing ||
    s.day < a.ready ||
    a.leader < 0 ||
    !s.wars[s.cities[id]?.owner] ||
    !objectives(s, s.cities[id].owner).includes(id)
  )
    return "军团或目标不可用";
  if (sum(fieldCounts(a)) < 1000) return "余部不足千人，请先补兵";
  if (s.grain < 1200) return "粮草不足";
  return start(
    s,
    id,
    a.leader,
    [],
    mode,
    false,
    a.deputy,
    JOINT,
    "会齐再战",
    undefined,
    a,
  );
}
// The banner, staff and survivors stay together until the player's disband order.
// A hostile camp can never be used as a peacetime staging point.
function fallbackCity(s: Game, from: number) {
  return s.cities.reduce(
    (best, c, i) =>
      c.owner === s.side && (best < 0 || travel(from, i) < travel(from, best))
        ? i
        : best,
    capital(s),
  );
}
function askOrders(s: Game, a: Legion, why: string) {
  stopMission(s, a, why, "终止");
  const reasons = a.review ? a.review + "，" + why : why;
  a.review = reasons.length <= 90 ? reasons : why;
  report(
    s,
    a.banner.name +
      " · " +
      why +
      "，保留建制，余 " +
      fmt(sum(fieldCounts(a))) +
      " 人。请决定留驻、改派或解散。",
  );
}
function relocateLegion(
  s: Game,
  a: Legion,
  city: number,
  origins: number[],
  retreat = false,
) {
  a.city = city;
  a.departed = s.day;
  a.routes = a.units.map((_, i) => {
    const origin = origins[i] ?? origins[0];
    return { origin, arrival: s.day + travel(origin, city) };
  });
  a.ready = a.routes.reduce((n, r) => Math.max(n, r.arrival), s.day);
  a.retreat = retreat && !!a.routes.length;
}
function detachFormation(s: Game, b: Front) {
  const a: Legion = {
    banner: b.banner!,
    units: expedition(b),
    city: fallbackCity(s, b.target),
    leader: b.leader,
    deputy: b.deputy,
    support: b.support,
    morale: b.morale,
    ready: s.day,
    departed: s.day,
    routes: [],
    review: "",
    retreat: false,
  };
  disengage(s, b);
  detach(s, b);
  s.legions.push(a);
  return a;
}
function pullBack(s: Game, b: Front, city: number, rest: boolean) {
  const origins = redirectPlan(s, b, city).map((r) => r.origin);
  const a = detachFormation(s, b);
  if (a.banner.mission) {
    a.banner.mission.losses = missionLoss(b, a.banner.mission);
    a.banner.mission.priorLoss = 0;
  }
  relocateLegion(s, a, city, origins, rest);
  report(
    s,
    a.banner.name +
      "整军撤往" +
      s.cities[city].name +
      "，预计" +
      date(a.ready) +
      "抵达。" +
      (rest ? "抵达后休整三日。" : ""),
  );
  return a;
}
export function retain(s: Game, key: number) {
  const a = s.legions.find((x) => x.banner.id === key);
  if (!a?.review) return "军令已处理";
  a.review = "";
  log(
    s,
    a.banner.name +
      "奉命保留建制，" +
      (a.routes.length ? "按原令前往" : "在") +
      s.cities[a.city].name +
      "待命。",
  );
  return "";
}
export function appointLeader(s: Game, key: number, id: number) {
  const a = s.legions.find((x) => x.banner.id === key);
  if (!a || a.leader !== -1 || !available(s, id)) return "请选择空闲将领接任";
  commander(s, a, id);
  a.leader = id;
  log(s, s.officers[id].name + "接掌" + a.banner.name + "。");
  return "";
}
export function postLegion(s: Game, key: number, city: number) {
  const a = s.legions.find((x) => x.banner.id === key);
  if (
    !a ||
    s.battle ||
    s.event ||
    s.ending ||
    a.wing ||
    a.ready > s.day ||
    city === a.city ||
    s.cities[city]?.owner !== s.side
  )
    return "请选其他己方州城";
  if (a.leader < 0 || !a.units.length) return "请先任命主将并补兵";
  stopMission(s, a, "奉旨移驻");
  relocateLegion(s, a, city, [a.city]);
  a.review = "";
  report(
    s,
    a.banner.name +
      "奉命移驻" +
      s.cities[city].name +
      "，预计" +
      date(a.ready) +
      "抵达。",
  );
  return "";
}
export function replenishLegion(
  s: Game,
  key: number,
  source: number,
  count: number,
) {
  return supplement(s, key, [{ source, count }]);
}
export function supplement(
  s: Game,
  key: number,
  rows: Contingent[],
  automatic = false,
) {
  const a = [...s.legions, ...s.fronts].find((f) => f.banner?.id === key);
  if (
    !a?.banner ||
    s.battle ||
    s.event ||
    s.ending ||
    ("city" in a && (a.wing || a.ready > s.day))
  )
    return "请待军团就绪";
  const dest = "city" in a ? a.city : a.target;
  const { routes, total, error } = musterPlan(s, dest, rows, 1);
  if (error) return error;
  if (rows.some((r) => r.source === JOINT)) return "请分别选择亲军和禁军";
  const order = {
    men: total,
    guard: fromCapital(s, rows),
    grain: "target" in a ? 300 : 0,
  };
  const denial = permit(s, a.banner.enemy, order);
  if (denial) return denial;
  if ("target" in a) {
    if (s.grain < 300) return "前线补兵需粮 300 石";
    charge(s, a.banner.enemy, order);
    s.grain -= 300;
    send(
      s,
      "增援",
      routes[0].origin,
      dest,
      rows.map((r) => draw(s, r.source, r.count)),
      [],
      routes,
    );
    return "";
  }
  a.routes = [
    ...a.units.map(() => ({ origin: a.city, arrival: s.day })),
    ...routes,
  ];
  recruits(s, a, total);
  a.units.push(...rows.map((r) => draw(s, r.source, r.count)));
  a.departed = s.day;
  a.ready = Math.max(...routes.map((r) => r.arrival));
  if (!automatic)
    report(
      s,
      a.banner.name +
        "补入 " +
        fmt(total) +
        " 人，预计" +
        date(a.ready) +
        "会齐。",
    );
  return "";
}
// Split an existing contingent without changing the total of either its troop
// grades or the cities to which its temporarily stationed defenders belong.
function divideUnit(u: Unit, count: number) {
  const personal = Math.round((u.personal * count) / u.count);
  const guests = share(u.guests ?? [], u.count, count);
  const rest = (u.guests ?? [])
    .map((g) => ({
      ...g,
      count: g.count - (guests.find((r) => r.home === g.home)?.count ?? 0),
    }))
    .filter((g) => g.count > 0);
  const out: Unit = {
    source: u.source,
    count,
    personal,
    ...(guests.length ? { guests } : {}),
  };
  const remain: Unit = {
    source: u.source,
    count: u.count - count,
    personal: u.personal - personal,
    ...(rest.length ? { guests: rest } : {}),
  };
  return { out, remain };
}
export function canReduce(s: Game, a: Legion | Front) {
  return "target" in a
    ? a.arrival <= s.day && !a.pending.length && !a.routes.length
    : !a.wing && a.ready <= s.day;
}
export function reduceLegion(s: Game, key: number, amounts: number[]) {
  const a = [...s.legions, ...s.fronts].find((f) => f.banner?.id === key);
  if (!a?.banner || s.battle || s.event || s.ending || !canReduce(s, a))
    return "请待各部会齐并结束休整";
  const units = "target" in a ? remnants(a) : a.units;
  if (
    amounts.length !== units.length ||
    units.some(
      (u, i) =>
        !Number.isSafeInteger(amounts[i]) ||
        amounts[i] < 0 ||
        amounts[i] > u.count,
    )
  )
    return "请核对调出人数";
  const n = sum(amounts);
  const left = sum(units.map((u) => u.count)) - n;
  if (!n || left < ("target" in a ? 1000 : 1))
    return "请保留军团兵力，前线至少留一千人";
  const parts = units.map((u, i) => divideUnit(u, amounts[i]));
  a.units = parts.map((p) => p.remain).filter((u) => u.count);
  if ("target" in a) {
    // The men released are not casualties and no casualties can be reversed.
    const lanes = share(
      a.ours.map((count, home) => ({ home, count })),
      left + n,
      left,
    );
    a.ours = a.ours.map((_, i) => lanes.find((g) => g.home === i)?.count ?? 0);
    a.start -= n;
  }
  demobilize(
    s,
    a.banner.name + "调出",
    parts.map((p) => p.out).filter((u) => u.count),
    ["city" in a ? a.city : a.target],
    [],
  );
  return "";
}
export function legionRoutes(s: Game, a: Legion | Front, id: number) {
  if ("target" in a) return redirectPlan(s, a, id);
  return fieldPositions(s, a).map((origin) => ({
    origin,
    arrival:
      s.day +
      (!a.routes.length
        ? marchDays(s, origin, id, routeDays(s, a, id))
        : travel(origin, id)),
  }));
}
export function retask(s: Game, key: number, id: number, mode = 3) {
  const theater = member(s, key);
  if (theater && theater.enemy !== s.cities[id]?.owner)
    return "请先撤销原战区，再跨国改派";
  if (!s.cities[id] || s.truce[s.cities[id].owner] > s.day) return "目标不可用";
  const b = s.fronts.find((f) => f.banner?.id === key);
  if (!b) {
    const a = s.legions.find((x) => x.banner.id === key);
    if (!a?.routes.length || a.retreat) return sortie(s, key, id, mode);
    if (s.event || s.ending) return "请先处理当前事务";
    const routes = legionRoutes(s, a, id);
    if (routes.some((r) => r.origin === id))
      return "部队已在该城附近，请先会合";
    return start(
      s,
      id,
      a.leader,
      [],
      mode,
      false,
      a.deputy,
      JOINT,
      "会齐再战",
      undefined,
      a,
      routes,
    );
  }
  const enemy = s.cities[id]?.owner;
  if (
    s.battle ||
    s.ending ||
    s.event ||
    !s.wars[enemy] ||
    !objectives(s, enemy).includes(id) ||
    ![0, 1, 2, 3].includes(mode) ||
    s.grain < issue(strengthAtFront(b)) ||
    sum(b.ours) + pendingCount(b) < 1000
  )
    return "请选可进攻的交战国州城，并备足兵力与出征粮";
  const routes = redirectPlan(s, b, id);
  if (routes.some((r) => r.origin === id))
    return "部队已在该城附近，请先撤往己方驻地";
  const denial = permit(s, enemy, {
    grain: issue(strengthAtFront(b)),
    men: s.cities[b.target].owner === enemy ? 0 : strengthAtFront(b),
  });
  if (denial) return denial;
  const a = detachFormation(s, b);
  return start(
    s,
    id,
    a.leader,
    [],
    mode,
    false,
    a.deputy,
    JOINT,
    "会齐再战",
    undefined,
    a,
    routes,
  );
}

function fieldPositions(s: Game, a: Legion) {
  return a.routes.length
    ? a.routes.map((r) =>
        position(s, { ...r, departed: a.departed, target: a.city }),
      )
    : [a.city];
}
// Keep only a single copy of every unit, either in a front, at the staging
// point, or on the road. The staff accompanies the last column home.
function demobilize(
  s: Game,
  name: string,
  units: Unit[],
  origins: number[],
  staff: number[],
) {
  if (!units.length) {
    report(s, name + "已奉旨解散。");
    return;
  }
  const rows = units.map((u, i) => {
    const base = u.source === CENTRAL ? -1 : depot(s, station(s, u.source));
    const target =
      base >= 0 && s.cities[base].owner === s.side ? base : CENTRAL;
    const origin = origins[i] ?? origins[0];
    return {
      origin,
      target,
      u,
      arrival: s.day + travel(origin, station(s, target)),
    };
  });
  const last = rows.reduce((a, b) => (a.arrival >= b.arrival ? a : b));
  for (const r of rows)
    send(s, "回营", r.origin, r.target, [r.u], r === last ? staff : []);
  report(
    s,
    name +
      " · " +
      fmt(sum(units.map((u) => u.count))) +
      " 人分路返回原军区，预计" +
      date(last.arrival) +
      "归建。",
  );
}
export function standDown(s: Game, key: number) {
  if (s.battle && !s.battle.outcome) return "请先结束当前战斗";
  const a = s.legions.find((x) => x.banner.id === key);
  if (a?.wing) return "会战期间不能解散协同军团";
  if (member(s, key)) return "请先撤销战区，再解散所辖军团";
  if (a) {
    s.legions.splice(s.legions.indexOf(a), 1);
    releaseGear(s, a.banner);
    demobilize(s, a.banner.name, a.units, fieldPositions(s, a), leaders(a));
    return "";
  }
  const f = s.fronts.find((b) => b.banner?.id === key);
  if (!f) return "军团已归建";
  disengage(s, f);
  releaseGear(s, f.banner!);
  detach(s, f);
  demobilize(
    s,
    f.banner!.name,
    expedition(f),
    redirectPlan(s, f, capital(s)).map((r) => r.origin),
    leaders(f),
  );
  return "";
}
function remainingCommand(s: Game, b: Legion | Front) {
  const remainingStaff = leaders(b).filter(
    (i) => s.officers[i].hired && !captor(s, i),
  );
  const leader = remainingStaff[0] ?? -1;
  const deputies = b.banner!.deputies.filter(
    (i) => i !== leader && remainingStaff.includes(i),
  );
  const deputy = deputies[0] ?? -1;
  return {
    leader,
    deputy,
    deputies,
    support: remainingStaff.filter((i) => i !== leader && i !== deputy),
  };
}
function keepLegion(s: Game, b: Front, win: boolean, tookSeat: boolean) {
  const banner = b.banner!;
  const units = remnants(b);
  const city =
    win && b.clash
      ? fallbackCity(s, b.target)
      : win
        ? b.target
        : s.cities[b.origin].owner === s.side
          ? b.origin
          : (stagingSites(s, banner.enemy)[0] ?? capital(s));
  if (city < 0) return;
  const { leader, deputy, deputies, support } = remainingCommand(s, b);
  commander(s, b, leader);
  const ready = s.day + (win ? 0 : 3);
  s.legions.push({
    review: "",
    retreat: false,
    banner: {
      ...banner,
      deputies,
      battles: banner.battles + 1,
      victories: banner.victories + Number(win),
    },
    city,
    units,
    leader,
    deputy,
    support,
    ready,
    morale: clamp(b.morale + (win ? 10 : 0), 35),
    departed: s.day,
    routes: [],
  });
  const stationed = s.legions.at(-1)!;
  if (banner.mission && !b.defense) {
    const m = (stationed.banner.mission = { ...banner.mission });
    if (m.status === "执行中" || m.status === "暂停") {
      m.losses = missionLoss(b, m);
      m.priorLoss = 0;
      if (win && b.clash) {
        m.note = "野战击溃敌军，准备攻城。";
      } else if (win) {
        m.won++;
        m.gains = [...m.gains, s.cities[b.target].name].slice(-30);
        if (
          (m.goal === "夺都" && tookSeat) ||
          (m.goal === "连取三州" && m.won >= 3)
        )
          stopMission(s, stationed, "已攻克" + s.cities[b.target].name, "完成");
        else if (m.status === "执行中")
          m.note = "已攻克" + s.cities[b.target].name + "，准备再战。";
      } else
        stopMission(
          s,
          stationed,
          leader !== b.leader ? "主将被俘，请重新整编" : "本战未克，请整军再战",
        );
    }
  }
  if (!units.length || leader < 0)
    askOrders(
      s,
      s.legions[s.legions.length - 1],
      !units.length ? "兵力耗尽" : "主将被俘",
    );
}

export const army = (s: Game) => s.personal + s.regular;
export const capital = (s: Game) =>
  s.cities[0].owner === s.side
    ? 0
    : s.cities.findIndex((c) => c.owner === s.side);
export const station = (s: Game, source: number) =>
  isPost(source) ? postCity(source) : source < 0 ? capital(s) : source;
export const strength = (s: Game, source: number) =>
  isPost(source)
    ? s.cities[postCity(source)]?.owner === s.side
      ? isRoyal(source)
        ? s.cities[postCity(source)].royal
        : s.cities[postCity(source)].imperial
      : 0
    : source === PERSONAL
      ? s.personal
      : source === CENTRAL
        ? s.regular
        : source === JOINT
          ? army(s)
          : s.cities[source]?.owner === s.side
            ? withheld(s, source)
              ? 0
              : s.cities[source].guards
            : 0;
export const campName = (s: Game, i: number) =>
  isPost(i)
    ? s.cities[postCity(i)].name + (isRoyal(i) ? "亲军" : "禁军")
    : i < 0
      ? (s.cities[capital(s)]?.name ?? "行营") +
        (i === PERSONAL ? "亲军" : i === CENTRAL ? "禁军" : "合兵")
      : s.cities[i].name + "城防军队";
export const postedRoyal = (s: Game) =>
  s.cities.reduce((n, c) => n + c.royal, 0);
// The city ledger is settled at the end of a battle. During a siege count
// the surviving field army plus the reserve still behind the walls.
export const defendersLeft = (b: Battle) =>
  sum(b.enemy) +
  (b.phase || b.defense || b.clash ? 0 : Math.ceil(b.foes * 0.45));
export function guardsAt(s: Game, id: number) {
  const fight =
    s.fronts.find((f) => f.target === id) ??
    (s.battle?.target === id && !s.battle.defense && !s.battle.outcome
      ? s.battle
      : undefined);
  return fight && !fight.clash ? defendersLeft(fight) : s.cities[id].guards;
}
export function cityTroops(s: Game, id: number) {
  const c = s.cities[id];
  const seat = id === capital(s);
  return [
    c.royal + (seat ? s.personal : 0),
    c.imperial + (seat ? s.regular : 0),
    guardsAt(s, id),
  ];
}
export const posted = (s: Game) => s.cities.reduce((n, c) => n + c.imperial, 0);
export const cityDefense = (s: Game, id: number) =>
  s.cities[id].guards + s.cities[id].imperial + s.cities[id].royal;
export const localArmy = (s: Game) => held(s).reduce((n, c) => n + c.guards, 0);
export const moveCount = (m: Move) => sum(m.units.map((u) => u.count));
const active = (s: Game) =>
  s.battle && isFront(s.battle) && !s.battle.outcome
    ? [...s.fronts, ...s.rescues, ...s.defenses, s.battle]
    : [...s.fronts, ...s.rescues, ...s.defenses];
export const pendingCount = (b: Front) =>
  sum(b.pending.map((w) => w.unit.count));
const expedition = (b: Front) => [
  ...remnants(b),
  ...b.pending.map((w) => w.unit),
];
export const fieldArmy = (s: Game) =>
  abroad(s) +
  active(s).reduce((n, b) => n + sum(b.ours) + pendingCount(b), 0) +
  sum(s.moves.map(moveCount)) +
  sum(s.legions.map((a) => sum(fieldCounts(a))));
export const totalArmy = (s: Game) =>
  army(s) + posted(s) + postedRoyal(s) + localArmy(s) + fieldArmy(s);
export const held = (s: Game) => s.cities.filter((c) => c.owner === s.side);
// Rates in 两 per 10,000 soldiers per day. Power is relative to a garrison.
export const corps = [
  { name: "皇家亲军", power: 500, pay: 12, levy: 400, cost: 1200 },
  { name: "中央禁军", power: 300, pay: 6, levy: 800, cost: 900 },
  { name: "城防军队", power: 100, pay: 2, levy: 1000, cost: 600 },
] as const;
export function addUnit(counts: number[], u: Unit) {
  counts[0] += u.personal;
  counts[isGuard(u.source) ? 1 : 2] += u.count - u.personal;
}
export function rolls(s: Game) {
  const home = [
      s.personal + postedRoyal(s),
      s.regular + posted(s),
      localArmy(s),
    ],
    away = [0, abroad(s), 0];
  for (const f of active(s)) for (const u of expedition(f)) addUnit(away, u);
  for (const m of [...s.moves, ...s.legions])
    for (const u of m.units) addUnit(away, u);
  return home.map((n, i) => ({
    ...corps[i],
    home: n,
    away: away[i],
    total: n + away[i],
  }));
}
// Local soldiers already ordered into the capital reserve have first claim
// on vacancies. Imperial troops on the road are already counted by rolls().
export function guardSlots(s: Game, limit = s.guardLimit) {
  const total = rolls(s)[1].total;
  const reserved = sum(
    s.moves
      .filter((m) => m.target === CENTRAL && m.kind !== "回营")
      .map((m) =>
        sum(m.units.filter((u) => u.source >= 0).map((u) => u.count)),
      ),
  );
  return { total, reserved, room: Math.max(0, limit - total - reserved) };
}
export function configureGuard(s: Game, limit: number, auto: boolean) {
  if (
    !Number.isSafeInteger(limit) ||
    limit < 0 ||
    limit > 999999999 ||
    typeof auto !== "boolean"
  )
    return "请输入 0 至 999,999,999 的整数";
  s.guardLimit = limit;
  s.autoGuard = auto;
  log(
    s,
    "禁军编制 " +
      fmt(limit) +
      " 人，自动补员已" +
      (auto ? "开启" : "关闭") +
      "。",
  );
  return "";
}
const guardCost = (n: number) => Math.ceil((n * corps[1].cost) / corps[1].levy);
export type Recruitment = { tier: number; area: number; count: number };
// Eligibility is measured against the national standing force, not a UI
// selection. Changing areas or dividing an order cannot refresh the quota.
export function selection(s: Game, tier: number, area = -1) {
  const rows = bases(s).flatMap((base) => {
    const zone = district(base, s);
    if (tier === 2)
      return zone.cities
        .filter((i) => s.cities[i].owner === s.side)
        .map((i) => ({
          base,
          id: i,
          pool: s.century
            ? census(s, i).levy
            : Math.max(0, s.cities[i].pop - 5000),
        }));
    if (tier === 0)
      return (s.regional ? zone.cities : [base])
        .filter((i) => s.cities[i].owner === s.side)
        .map((i) => {
          const id = i === capital(s) ? CENTRAL : post(i);
          return { base, id, pool: strength(s, id) };
        });
    return [{ base, id: base, pool: strength(s, base) }];
  });
  const used = s.eliteUsed[tier] ?? 0;
  const ratio =
    tier === 0 ? Math.floor(s.drill / 10) + 4 : Math.floor(s.drill / 5) + 7;
  const national = sum(rows.map((r) => r.pool));
  const quota =
    tier === 2
      ? Math.min(
          national,
          Math.max(0, (edictActive(s)?.cap ?? Infinity) - totalArmy(s)),
        )
      : Math.max(0, Math.floor(((national + used) * ratio) / 100) - used);
  const sources = rows
    .filter((r) => r.pool && (area === -1 || r.base === area))
    .sort((a, b) => b.pool - a.pool);
  const pool = sum(sources.map((r) => r.pool));
  return { sources, ratio, pool, quota, eligible: Math.min(pool, quota) };
}
function takeRecruits(s: Game, tier: number, area: number, n: number) {
  const { sources, pool } = selection(s, tier, area);
  let total = 0,
    taken = 0;
  for (const r of sources) {
    total += r.pool;
    const k = Math.round((total * n) / pool) - taken;
    if (!k) continue;
    taken += k;
    if (tier === 2) {
      recordDraft(s, r.id, k);
      s.cities[r.id].pop -= k;
      s.cities[r.base].guards += k;
    } else draw(s, r.id, k);
  }
  if (tier === 0) s.personal += n;
  if (tier === 1) s.regular += n;
  if (tier < 2) s.eliteUsed[tier] += n;
}
export function recruitPlan(s: Game, order: Recruitment) {
  const { tier, area, count } = order;
  const group = corps[tier] ?? corps[2];
  const source = selection(s, tier, area);
  const slots = tier === 1 ? guardSlots(s).room : Infinity;
  const budget = Math.floor(
    (Math.min(s.money, room(s, "募兵")) * group.levy) / group.cost,
  );
  const max = Math.min(source.eligible, slots, budget);
  const cost = Math.ceil((count * group.cost) / group.levy);
  let error = "";
  if (!s.regional || s.battle || s.event || s.ending)
    error = "请先处理当前事务";
  else if (
    ![0, 1, 2].includes(tier) ||
    (area !== -1 && !bases(s).includes(area))
  )
    error = "兵源无效";
  else if (!s.points) error = "本旬政令已用尽";
  else if (!slots) error = "禁军已满编，请先选拔亲军或调整禁军上限";
  else if (!source.pool) error = "该范围没有可用兵源";
  else if (!source.eligible) error = "本旬选拔名额已用尽，推进至下一旬再试";
  else if (!Number.isSafeInteger(count) || count < 1)
    error = "请输入正整数人数";
  else if (count > source.eligible) error = "超过本旬可招人数";
  else if (count > slots) error = "禁军余缺不足";
  else if (count > budget)
    error = ceilingError(s, "募兵", cost) || "府库白银不足";
  const wage = Math.ceil(
    sum(
      rolls(s).map(
        (g, i) =>
          g.pay *
          (g.total + (i === tier ? count : i === tier + 1 ? -count : 0)),
      ),
    ) / 10000,
  );
  return { ...source, max, cost, error, wage };
}
export function recruit(s: Game, order: Recruitment) {
  const p = recruitPlan(s, order);
  if (p.error) return p.error;
  const { tier, count, area } = order;
  takeRecruits(s, tier, area, count);
  s.points--;
  cash(s, "募兵", p.cost);
  log(
    s,
    (area === -1 ? "全国" : district(area, s).name) +
      " · 自" +
      (corps[tier + 1]?.name ?? "百姓") +
      "中" +
      (tier === 2 ? "招募" : "选拔") +
      corps[tier].name +
      " " +
      fmt(count) +
      " 人，耗银 " +
      fmt(p.cost) +
      " 两。",
  );
  return "";
}

export function guardDraft(s: Game, limit = s.guardLimit) {
  const { room } = guardSlots(s, limit);
  const city = s.cities[capital(s)];
  const count = Math.min(
      room,
      corps[1].levy,
      s.regional ? selection(s, 1).eligible : Infinity,
    ),
    cost = guardCost(count);
  const reason = !room
    ? "暂无空额"
    : s.arrears
      ? "尚有欠饷"
      : !s.grain
        ? "军粮耗尽"
        : !count
          ? "本旬暂无符合条件的城防军"
          : !city || (!s.regional && city.pop < 5000)
            ? "京师人口不足五千"
            : s.money < cost
              ? "府库不足"
              : ceilingError(s, "募兵", cost);
  return { count, cost, reason };
}
function replenish(s: Game) {
  const { count, cost, reason } = guardDraft(s);
  if (!count) return;
  if (reason) {
    log(s, "禁军本旬暂停补员，" + reason + "。");
    return;
  }
  if (s.regional) takeRecruits(s, 1, -1, count);
  else {
    s.cities[capital(s)].pop -= count;
    s.regular += count;
  }
  cash(s, "募兵", cost);
  log(s, "禁军自动补员 " + fmt(count) + " 人入京，耗银 " + fmt(cost) + " 两。");
}
export function payroll(s: Game, additional = 0, tier = 2) {
  return Math.ceil(
    sum(
      rolls(s).map(
        (row, i) => (row.total + (i === tier ? additional : 0)) * row.pay,
      ),
    ) / 10000,
  );
}
function settlePay(s: Game) {
  const due = s.arrears + payroll(s);
  const paid = Math.min(s.money, due);
  cash(s, "军饷", paid);
  const prior = s.arrears;
  s.arrears = due - paid;
  if (s.arrears) {
    if (!prior || s.day % 10 === 0) {
      s.trust -= 3;
      report(
        s,
        "府库欠饷 " +
          fmt(s.arrears) +
          " 两，军心 −3。下月税款入库后优先补发。可在「军务」遣散部分军队。",
      );
    }
  } else if (prior) report(s, "历欠军饷已补齐。");
}
export function musterCounts(s: Game, source: number, n: number) {
  const p = isRoyal(source)
    ? n
    : source === JOINT
      ? Math.round((n * s.personal) / Math.max(1, army(s)))
      : 0;
  return [p, source < 0 ? n - p : 0, source < 0 ? 0 : n];
}
export function battleCounts(s: Game, b: Battle) {
  if (b.garrison) {
    const n = sum(b.ours),
      base = b.defenseBase ?? b.target,
      c = s.cities[base],
      ratio = n / Math.max(1, cityDefense(s, base));
    const royal = Math.round(c.royal * ratio),
      both = Math.round((c.royal + c.imperial) * ratio);
    return [royal, both - royal, n - both];
  }
  if (!isFront(b)) return musterCounts(s, JOINT, sum(b.ours));
  const counts = [0, 0, 0];
  for (const u of remnants(b)) addUnit(counts, u);
  return counts;
}
export function combatRating(counts: number[]) {
  return (
    sum(counts.map((n, i) => n * corps[i].power)) / Math.max(1, sum(counts))
  );
}
export function formation(counts: number[]) {
  return (
    counts
      .map((n, i) => (n ? corps[i].name + " " + fmt(n) : ""))
      .filter(Boolean)
      .join(" · ") +
    "　兵种倍率 " +
    Math.round(combatRating(counts)) +
    "%"
  );
}
export function develop(s: Game, order: Construction) {
  const error = build(s, order);
  if (error) return error;
  const proj = (order.kind === "reform" ? reforms : projects)[order.index];
  const count = order.kind === "reform" ? 1 : order.ids.length;
  const place =
    order.kind === "reform"
      ? "全国"
      : count === 1
        ? s.cities[order.ids[0]].name
        : count + " 州";
  log(
    s,
    place +
      " · " +
      proj.name +
      "，支出 " +
      fmt(count * proj.cost) +
      " 两，预计" +
      date(s.day + proj.days) +
      "完成。",
  );
  return "";
}
export function setTax(s: Game, id: number, rate: number, order: TaxOrder) {
  const error = taxError(s, id, rate, order);
  if (error) return error;
  const c = s.cities[id];
  c.rate = rate;
  c.taxOrder = order;
  log(
    s,
    c.name +
      " · 常例上缴 " +
      rate +
      "%，" +
      date(s.day + daysToTax(s)) +
      " " +
      (order === "照常" ? "照常征收" : order) +
      "。",
  );
  return "";
}
export function buyGrain(s: Game, cost: number) {
  const error = grainError(s, cost);
  if (error) return error;
  cash(s, "购粮", cost);
  s.grain += cost * grainPrice;
  log(
    s,
    "购粮 · 支出 " +
      fmt(cost) +
      " 两，入仓 " +
      fmt(cost * grainPrice) +
      " 石。",
  );
  return "";
}
// Garrison subsistence is local. Only the reserve and mobilised troops draw from the treasury.
export const rations = (s: Game, change = 0) =>
  Math.ceil(
    (army(s) + posted(s) + postedRoyal(s) + fieldArmy(s) + change) / 96,
  );
export const food = (s: Game) => -rations(s);
export const power = (s: Game) =>
  clamp(
    Math.round(
      s.trust * 0.4 +
        s.glory * 0.28 +
        (s.personal +
          postedRoyal(s) +
          sum(active(s).map((b) => sum(expedition(b).map((u) => u.personal)))) +
          sum(
            [...s.moves, ...s.legions].map((m) =>
              sum(m.units.map((u) => u.personal)),
            ),
          )) /
          (s.scaled ? 2800 : 210) +
        s.officers.filter(
          (o, i) =>
            o.hired && !inactive(s, i) && !captor(s, i) && o.loyal >= 75,
        ).length *
          3,
    ),
  );
export function log(s: Game, msg: string) {
  s.log.unshift(dual(s) + "　" + msg);
  s.log.length = Math.min(90, s.log.length);
}
export function near(s: Game, id: number) {
  return links[id].some((j) => s.cities[j].owner === s.side);
}
function attacker(s: Game, id: number) {
  if (s.raidOwner >= 0) return s.raidOwner;
  return links[id]
    .map((j) => s.cities[j].owner)
    .find((owner) => owner !== s.side && s.truce[owner] <= s.day);
}
export function assignLegacyRivals(s: Game) {
  const battles = s.battle ? [s.battle, ...s.fronts] : s.fronts;
  for (const b of battles)
    if (!b.outcome) {
      const enemy = b.defense
        ? attacker(s, b.target)
        : s.cities[b.target].owner;
      if (enemy !== undefined) b.rival = rivalFor(s, enemy, b.target);
    }
}
export function reason(s: Game, id: number) {
  let c = s.cities[id];
  if (c.owner === s.side) return "己方城池";
  if (s.fronts.some((f) => f.target === id))
    return "已有军队出征，可在军务中增援";
  if (!near(s, id)) return "需先占领相邻城池";
  if (s.truce[c.owner] > s.day) return "停战期内";
  if (army(s) + posted(s) + postedRoyal(s) + localArmy(s) < 1000)
    return "各营合计不足一千人";
  if (s.grain < 1200) return "粮草不足";
  return "";
}
export function check(s: Game) {
  recordBorders(s);
  pruneTowns(s);
  if (s.policies)
    s.policies.sites = s.policies.sites.filter(
      (x) => s.cities[x.city]?.owner === s.side,
    );
  purge(s);
  auditPatents(s);
  reconcile(s);
  s.trust = clamp(s.trust);
  s.fear = s.side === 0 ? clamp(s.fear) : 0;
  s.glory = clamp(s.glory);
  s.drill = clamp(s.drill, 20);
  // If a post falls, return its survivors to the current capital. Also
  // merge a provincial post when that city becomes the new capital.
  const seat = capital(s);
  s.cities.forEach((c, i) => {
    if (c.owner !== s.side) {
      delete c.outpost;
      c.guests = [];
      c.taxOrder = "照常";
      c.rate = defaultRate;
    }
    if (c.royal && (c.owner !== s.side || i === seat)) {
      log(s, c.name + "皇家亲军 " + fmt(c.royal) + " 人归入京师。");
      s.personal += c.royal;
      c.royal = 0;
    }
    if (c.imperial && (c.owner !== s.side || i === seat)) {
      log(s, c.name + "驻防禁军 " + fmt(c.imperial) + " 人归入京师。");
      s.regular += c.imperial;
      c.imperial = 0;
    }
  });
  const owners = new Set(s.cities.map((c) => c.owner));
  pruneWorld(s, owners);
  prunePacts(s);
  reconcileSplits(s);
  s.wars.forEach((war, i) => {
    if (!war) return;
    if (i === s.side) {
      s.wars[i] = false;
      return;
    }
    const w = theater(s, i);
    if (!owners.has(i)) {
      const annexed = s.world.news.some(
        (e) => e.day === s.day && e.kind === "吞并" && e.b === i,
      );
      conclude(s, w, annexed ? "他国吞并" : "攻灭");
    } else if (!owners.has(s.side)) conclude(s, w, "失国");
  });
  if (s.regional) {
    for (const z of s.zones) {
      if (!z.cities.some((i) => s.cities[i].owner === s.side))
        z.chief = z.deputy = -1;
      if (!s.officers[z.deputy]?.hired || captor(s, z.deputy)) z.deputy = -1;
      if (!s.officers[z.chief]?.hired || captor(s, z.chief)) {
        z.chief = z.deputy;
        z.deputy = -1;
      }
    }
    organize(s);
    reconcileMarches(s);
    if (seat >= 0)
      for (const a of s.legions) {
        if (a.wing || s.cities[a.city].owner === s.side) continue;
        const lost = s.cities[a.city].name;
        relocateLegion(s, a, fallbackCity(s, a.city), fieldPositions(s, a));
        askOrders(s, a, lost + "失守，转往" + s.cities[a.city].name);
      }
  }
  if (s.cities[s.hq].owner !== s.side && owners.has(s.side)) {
    s.hq = s.cities.findIndex((c) => c.owner === s.side);
    report(s, "驻地变更，移驻" + s.cities[s.hq].name + "。");
  }
  for (const r of [...s.invasions]) {
    if (
      s.cities[r.origin].owner === r.owner &&
      s.cities[r.target].owner === s.side &&
      s.wars[r.owner] &&
      s.truce[r.owner] <= s.day
    )
      continue;
    cancelRescue(s, r);
    s.invasions.splice(s.invasions.indexOf(r), 1);
    withdrawEnemy(s, r);
    report(
      s,
      realmName(s, r.owner) + corpsName(s, r) + "进军路线中断，撤回余部。",
    );
  }
  reconcileCamps(s);
  reviewLeague(s);
  councilDay(s);
  reviewCalls(s);
  reconcileStory(s);
  reconcileHistory(s);
  if (!held(s).length) s.ending = "山河破碎";
  else if (s.side === 0 && s.fear >= 100) s.ending = "奉诏解甲";
  else if (s.policies?.empire) s.ending = "";
  else if (s.extended && held(s).length === s.cities.length)
    s.ending = !s.recovery.peace
      ? "天下一统"
      : pendingTowns(s).length
        ? ""
        : "四海安宁";
  else if (!s.extended && s.path && held(s).length >= goal(s.side))
    s.ending =
      s.side === 0 ? "周室中兴" : s.side === 7 ? "黄袍定鼎" : "一方霸主";
  if (s.ending) s.event = "";
}
export function canContinue(s: Game) {
  if (s.ending === "天下一统")
    return !s.recovery.peace && pendingTowns(s).length > 0;
  return (
    ["周室中兴", "黄袍定鼎", "一方霸主"].includes(s.ending) &&
    held(s).length < s.cities.length
  );
}
export function continueCampaign(s: Game) {
  if (!canContinue(s)) return "无法继续征战";
  if (s.ending === "天下一统") {
    s.ending = "";
    s.recovery.peace = true;
    s.extended = true;
    log(s, "山河一统，转入休养生息。所有新附州府转常治后可达成四海安宁。");
    return "";
  }
  s.ending = "";
  s.extended = true;
  log(s, "诸军奉命继续征战，目标一统天下。");
  return "";
}
export function losses(s: Game, n: number) {
  const p = Math.min(
    s.personal,
    Math.round((n * s.personal) / Math.max(1, army(s))),
  );
  s.personal -= p;
  s.regular = Math.max(0, s.regular - (n - p));
}
function leaveService(s: Game, id: number, employer = -1) {
  // Close former commissions. An officer changing sides can be taken again.
  for (const war of s.conflicts)
    if (!war.result) {
      const past = war.generals.find((g) => g.id === id && g.action === "收编");
      if (past) past.action = "转投";
    }
  const o = s.officers[id];
  remember(s, id, employer >= 0 ? "转投" + realmName(s, employer) : "离开本朝");
  o.hired = false;
  o.loyal = 55;
  o.honors = {
    ...honors(o.merit),
    employer,
    departures: o.honors.departures + Number(employer >= 0),
  };
}
function noticeMerit(s: Game, i: number) {
  const o = s.officers[i];
  if (i <= 0 || o.honors.waiting >= 0 || pendingMerit(o) < threshold) return;
  o.honors.waiting = s.day;
  report(
    s,
    o.name +
      "已积战功 " +
      pendingMerit(o) +
      "，请在「将领 → 麾下」封官或加爵。" +
      date(review(o, s.day).first) +
      "起，久候不封将降低忠诚。",
  );
}
// The preview and the actual revolt draw from the same command. Imperial
// troops never join it. Marching or fighting units cannot change sides.
export function revoltPlan(s: Game, i: number) {
  if (i <= 0 || !s.officers[i]?.hired || captor(s, i)) return;
  const z = assigned(s, i);
  const legion = s.side
    ? s.legions.find(
        (a) =>
          !a.wing &&
          a.leader === i &&
          a.ready <= s.day &&
          !a.routes.length &&
          !a.retreat,
      )
    : undefined;
  if (!legion && (!z || (!s.side && z.chief !== i))) return;
  const base = legion ? legion.city : depot(s, z!.hub);
  if (base < 0 || s.cities[base].owner !== s.side || base === capital(s))
    return;
  const local = legion
    ? sum(legion.units.map((u) => (u.source >= 0 ? u.count : 0)))
    : s.cities[base].guards;
  if (local < 2000) return;
  const force = Math.floor(local * (z?.deputy === i ? 0.3 : 0.6));
  return { base, force, legion };
}
export function riseAgainstCourt(s: Game, i: number) {
  if (!revoltPlan(s, i) || committed(s, i)) return false;
  depart(s, i);
  return true;
}
function depart(s: Game, i: number) {
  const o = s.officers[i],
    plan = revoltPlan(s, i);
  if (plan) {
    const { base, force, legion } = plan;
    if (marchFor(s, base)?.lord === o.id) s.authority.crisis = true;
    const enemy = rebelRealm(i),
      city = s.cities[base];
    leaveService(s, i, enemy);
    if (legion) {
      const { deputies, ...command } = remainingCommand(s, legion);
      legion.banner.deputies = deputies;
      commander(s, legion, command.leader);
      Object.assign(legion, command);
      // A reinforced corps can have multiple entries from the same depot.
      const rows = legion.units.map((u, home) => ({
        home,
        count: u.source >= 0 ? u.count : 0,
      }));
      const portions = share(rows, sum(rows.map((r) => r.count)), force);
      const amounts = new Map(portions.map((g) => [g.home, g.count]));
      legion.units = legion.units
        .map((u, k) => divideUnit(u, amounts.get(k) ?? 0).remain)
        .filter((u) => u.count);
    } else {
      city.guests = share(city.guests, city.guards, city.guards - force);
      city.guards -= force;
    }
    loseCity(s, base, force, enemy);
    s.truce[enemy] = 0;
    declareWar(s, enemy);
    report(
      s,
      o.name +
        "率城防军 " +
        fmt(force) +
        " 人据" +
        city.name +
        "起兵反叛，余部转往友军驻地。请到「朝堂」调兵平叛。",
    );
  } else {
    // Prefer enemies at war, then the more prestigious of the surviving courts.
    const courts = Array.from(new Set(s.cities.map((c) => c.owner)))
      .filter(
        (id) =>
          id !== s.side &&
          (id < rebelBase || outerRealm(id)) &&
          s.truce[id] <= s.day &&
          !rulerHeld(s, id),
      )
      .sort(
        (a, b) =>
          Number(s.wars[b]) - Number(s.wars[a]) ||
          prestige(s, b) - prestige(s, a),
      );
    if (!courts.length) return;
    leaveService(s, i, courts[0]);
    report(
      s,
      o.name +
        "因忠诚低落，主动投奔" +
        factions[courts[0]] +
        "，日后可能领军来袭。",
    );
  }
  check(s);
}
function reviewLoyalty(s: Game, random: () => number) {
  for (const [i, o] of s.officers.entries()) {
    if (!i || !o.hired || inactive(s, i) || captor(s, i)) continue;
    noticeMerit(s, i);
    const h = o.honors,
      r = review(o, s.day);
    if (o.loyal > danger) h.warned = -1;
    if (r.due) {
      o.loyal = clamp(o.loyal - r.penalty);
      const msg =
        o.name + "久候未封，忠诚 −" + r.penalty + "，现为 " + o.loyal + "。";
      if (s.day === r.first) report(s, msg);
      else log(s, msg);
    }
    if (o.loyal > danger || committed(s, i)) continue;
    if (h.warned < 0) {
      h.warned = s.day;
      const base = revoltPlan(s, i)?.base ?? -1;
      const deferred =
        !available(s, i) &&
        !assigned(s, i) &&
        !civilOffice(s, s.officers[i].id);
      report(
        s,
        o.name +
          "忠诚仅 " +
          o.loyal +
          "，" +
          (base >= 0
            ? "可能据" + s.cities[base].name + "起兵"
            : deferred
              ? "随军期间暂缓判定，驻定或归队后可能生变"
              : "有投敌之险") +
          "。请在下一旬前封赏安抚。",
      );
      continue;
    }
    // Never pull staff out of a live formation or an order in transit.
    if (
      s.day - h.warned < 10 ||
      (!available(s, i) &&
        !assigned(s, i) &&
        !civilOffice(s, s.officers[i].id) &&
        !revoltPlan(s, i))
    )
      continue;
    if (random() * 100 < review(o, s.day).risk) depart(s, i);
  }
}

function approachCaptives(s: Game, random: () => number) {
  for (const w of s.conflicts) {
    for (const p of w.captives) {
      if (p.method || p.offerDay > s.day || rulerHeld(s, w.enemy)) continue;
      const o = s.officers[p.id];
      const court = realmName(s, w.enemy) + "国主" + monarch(s, w.enemy);
      if (random() * 100 >= defectionChance(s, w.enemy, p)) {
        p.offerDay = s.day + approachInterval;
        report(
          s,
          o.name +
            "拒绝了" +
            court +
            "的劝降，仍在押。下次劝降在" +
            date(p.offerDay) +
            "。",
        );
        continue;
      }
      leaveService(s, p.id);
      p.method = "投敌";
      remember(s, p.id, "降于" + realmName(s, w.enemy));
      p.offerDay = s.day;

      report(
        s,
        o.name +
          "接受了" +
          court +
          "的劝降，已改投" +
          realmName(s, w.enemy) +
          "，可能领军来袭。",
      );
    }
  }
}
// Reconnaissance and the actual raid use the same frontier priorities.
// Re-evaluate at contact so a truce or a change in ownership takes effect.
export const raidStrength = (day: number, level: number) =>
  Math.min(9200, 3400 + day * 8) * difficulties[level].raid;
export function raidRoute(s: Game, day: number) {
  const border = roads
    .flatMap(([a, b]) => [
      [a, b],
      [b, a],
    ])
    .filter(
      ([a, b]) =>
        s.cities[a].owner === s.side &&
        s.cities[b].owner !== s.side &&
        s.truce[s.cities[b].owner] <= day,
    );
  border.sort(
    ([a, u], [b, v]) =>
      Number(s.wars[s.cities[v].owner]) - Number(s.wars[s.cities[u].owner]) ||
      cityDefense(s, depot(s, a)) - cityDefense(s, depot(s, b)),
  );

  const pair = border[0];
  if (!pair) return;
  const [target, origin] = pair;
  return { target, origin, owner: s.cities[origin].owner };
}
function cancelRescue(s: Game, r: Invasion) {
  const f = rescueFor(s, r);
  if (!f) return;
  s.rescues.splice(s.rescues.indexOf(f), 1);
  if (f.banner) {
    const city = s.cities[f.origin].owner === s.side ? f.origin : capital(s);
    if (city >= 0) {
      const a: Legion = {
        banner: f.banner,
        city,
        leader: f.leader,
        deputy: f.deputy,
        support: f.support,
        units: f.units,
        ready: s.day + 2,
        morale: f.morale,
        departed: s.day,
        retreat: false,
        routes: [],
        review: "",
      };
      s.legions.push(a);
      askOrders(s, a, "驰援途中战局已变，回驻待命");
    }
  } else returnUnits(s, [...f.units, ...f.pending.map((w) => w.unit)]);
  report(s, s.cities[r.target].name + "援军撤回，兵将归建。");
}
export function intercept(
  s: Game,
  target: number,
  t: Tactic,
  leader: number,
  rows: Contingent[],
  key?: number,
) {
  const r = s.invasions.find((x) => x.target === target);
  if (!r) return "敌军已撤";
  const plan = fieldPlan(s, r, t, rows, key);
  if (plan.error) return plan.error;
  const a = s.legions.find((x) => x.banner.id === key);
  if (a ? leader !== a.leader : !available(s, leader)) return "主将不可用";
  const units = a ? a.units : rows.map((u) => draw(s, u.source, u.count));
  if (a) {
    s.legions.splice(s.legions.indexOf(a), 1);
    delete a.banner.mission;
  }
  const f: Front = {
    ...makeBattle(
      s,
      target,
      leader,
      a?.deputy ?? -1,
      plan.count,
      0,
      true,
      strengthOf(r),
    ),
    rival: r.leader,
    difficulty: r.difficulty,
    arms: outfit(s, r.owner, a?.banner.kit),
    stance: 0,
    departed: s.day,
    arrival: plan.met,
    origin: plan.origins[0],
    routes: [],
    pending: [],
    units,
    direct: true,
    ahead: 0,
    timing: "先到先战",
    support: a?.support ?? [],
    ...(a ? { banner: a.banner, morale: a.morale } : { reliefDeputies: [] }),
    sortie: {
      tactic: t,
      origins: plan.origins,
      met: plan.met,
      bonus: 0,
      pursued: 0,
    },
  };
  if (!a) f.morale = forceRatings(s, f).spirit;
  setForage(s, f);
  s.grain -= plan.cost;
  theater(s, r.owner).spent += plan.cost;
  s.rescues.push(f);
  report(
    s,
    s.officers[leader].name +
      "率 " +
      fmt(plan.count) +
      " 人" +
      t +
      "，耗粮 " +
      fmt(plan.cost) +
      " 石，预计" +
      date(plan.met) +
      "在" +
      s.cities[target].name +
      "城外交锋。",
  );
  return "";
}
export function recallSortie(s: Game, target: number) {
  const r = s.invasions.find((x) => x.target === target);
  if (!r || !rescueFor(s, r)?.sortie || s.event || s.battle || s.ending)
    return "军情已变";
  cancelRescue(s, r);
  return "";
}
export function resumeSiege(s: Game, id: number) {
  const r = s.invasions.find((a) => a.target === id);
  if (!r?.siege || s.battle || s.ending || s.event || rescueFor(s, r))
    return "当前不能改令";
  s.ambush = id;
  s.raidOwner = r.owner;
  s.event = "边关急报";
  return "";
}
function repairWall(s: Game, r: Invasion, h: NonNullable<Invasion["siege"]>) {
  if (h.fort >= 100) return "城防完好，无需抢修";
  if (s.money < 300 || s.grain < 300) return "抢修需 300 两和 300 石";
  if (h.repaired >= 0 && s.day - h.repaired < 3) return "每三日可抢修一次";
  cash(s, "军需", 300);
  s.grain -= 300;
  const w = theater(s, r.owner);
  w.expense += 300;
  w.spent += 300;
  const c = s.cities[r.target];
  h.repaired = s.day;
  h.fort = Math.min(100, h.fort + 18);
  c.wall = clamp(c.wall + 6);
  return "";
}
export function repairUnderSiege(s: Game, target: number) {
  const r = s.invasions.find((x) => x.target === target);
  if (!r?.siege || s.event || s.battle || s.ending || !rescueFor(s, r))
    return "当前无法抢修";
  const error = repairWall(s, r, r.siege);
  if (!error)
    log(
      s,
      s.cities[target].name +
        "抢修城垣，坚固 " +
        r.siege.fort +
        "，援军仍在途中。",
    );
  return error;
}
export function holdCity(s: Game, repair = false) {
  const r = incoming(s);
  if (!r || s.event !== "边关急报" || s.battle || s.ending || rescueFor(s, r))
    return "当前不能固守";
  const h = r.siege ?? shelter(s, r),
    c = s.cities[r.target];
  if (repair) {
    const error = repairWall(s, r, h);
    if (error) return error;
  }
  r.siege = h;
  h.review = s.day + 3;
  log(
    s,
    c.name + (repair ? "抢修城垣，" : "闭城固守，") + date(h.review) + "再报。",
  );
  s.event = "";
  openRaid(s);
  return "";
}
function runSieges(s: Game) {
  for (const r of [...s.invasions]) {
    if (!s.invasions.includes(r)) continue;
    const reason = marchDay(s, r);
    if (!reason && !r.siege) continue;
    const result = reason ? "解围" : siegeDay(s, r),
      f = rescueFor(s, r);
    if (!result) {
      if (f) {
        f.foes = strengthOf(r);
        f.enemy = split(f.foes);
      }
      continue;
    }
    if (r.siege) recordCommand(s, r.owner, result === "陷落", r);
    const w = theater(s, r.owner),
      c = s.cities[r.target];
    cancelRescue(s, r);
    s.invasions.splice(s.invasions.indexOf(r), 1);
    if (result === "陷落") {
      territory(w, r.target, false);
      w.defeats++;
      loseCity(s, r.target, strengthOf(r), r.owner);
      report(
        s,
        c.name +
          "城防耗尽，" +
          realmName(s, r.owner) +
          "攻入城中，守军撤往后方。",
      );
    } else {
      withdrawEnemy(s, r);
      if (r.siege) {
        w.wins++;
        s.wins++;
        s.glory = clamp(s.glory + 3);
      }
      report(
        s,
        c.name +
          "方面，敌军" +
          reason +
          (r.siege ? "撤围，声望 +3。" : "，撤回本营。"),
      );
    }
    check(s);
  }
}
function openRaid(s: Game) {
  for (const f of [...s.rescues]) {
    if (f.arrival > s.day) continue;
    const attack = s.invasions.find((x) => x.target === f.target)!;
    s.invasions.splice(s.invasions.indexOf(attack), 1);
    s.rescues.splice(s.rescues.indexOf(f), 1);
    f.departed = f.arrival = s.day;
    f.assault = attack;
    if (f.sortie) {
      engage(s, f, attack);
      s.defenses.push(f);
      continue;
    }
    f.wall = f.maxWall = s.cities[f.target].wall * 16;
    if (attack.march) f.will = attack.march.will;
    joinWaves(s, f);
    s.defenses.push(f);
    report(
      s,
      s.officers[f.leader].name +
        "率援军抵达" +
        s.cities[f.target].name +
        "，内外夹击。",
    );
  }
  const r = s.invasions
    .filter((a) => awaitingOrders(s, a))
    .sort((a, b) => priorityOf(s, b) - priorityOf(s, a))[0];
  if (!r) {
    if (s.defenses.length) {
      openDefense(s);
      return true;
    }
    return false;
  }
  s.raidOwner = r.owner;
  s.ambush = r.target;
  s.event = "边关急报";
  answerAlarm(s);
  return true;
}
function openDefense(s: Game) {
  const f = s.defenses.shift();
  if (!f) return;
  s.event = "";
  s.ambush = f.target;
  s.raidOwner = f.assault!.owner;
  s.battle = f;
}
// Allocate all fronts before showing the first tactical screen. Time is
// frozen until the last battle of this coordinated attack has been handled.
function commitResponse(s: Game, r: Invasion, f?: Front) {
  s.invasions.splice(s.invasions.indexOf(r), 1);
  if (f) s.defenses.push(f);
  s.event = "";
  if (!f) check(s);
  if (!s.ending && !openRaid(s)) openDefense(s);
}
// V0.26 could end after abandoning one city in the middle of a wave.
// Resume the unhandled orders without repeating the losses or the battle.
export function resumeCourt(s: Game) {
  if (!s.side) return;
  s.fear = 0;
  if (s.ending !== "众叛亲离") return;
  s.ending = held(s).length ? "" : "山河破碎";
  if (s.ending) return;
  if (!s.battle && !s.event && !openRaid(s)) openDefense(s);
  report(s, "旧档已接续。朝廷猜忌不再适用，可在朝堂查看将领忠诚与叛军。");
}
function dispatchEnemy(s: Game) {
  const arrival = s.nextRaid;
  s.nextRaid += 50;
  const orders = mobilize(s, arrival, raidStrength(arrival, s.difficulty));
  sendEnemy(s, orders);
}
function sendEnemy(s: Game, orders: Invasion[]) {
  if (!orders.length) return;
  const arrival = orders[0].arrival;
  if (s.authority.crisis) {
    if (orders.some((r) => r.owner === 1))
      report(s, "北汉乘藩镇动荡进兵，请速整北防。");
    s.authority.crisis = false;
  }
  s.invasions.push(...orders);
  const partners = [...new Set(orders.map((r) => r.owner))];
  for (const i of partners) if (!s.wars[i]) declareWar(s, i, false);
  for (const r of orders) {
    r.march = newMarch(r, s.world.seed, s.day);
    r.march.will = invasionSpirit(s, r);
    const intel = brief(s, r);
    report(
      s,
      realmName(s, r.owner) +
        corpsName(s, r) +
        " · " +
        intel.leader +
        "率约 " +
        intel.range +
        " 人进攻" +
        s.cities[r.target].name +
        "。",
    );
  }
  const msg =
    partners.map((i) => realmName(s, i)).join("、") +
    (partners.length > 1 ? "联军" : "") +
    "分 " +
    orders.length +
    " 路进军，" +
    date(arrival) +
    "同日攻打" +
    orders.map((r) => s.cities[r.target].name).join("、") +
    "。";
  report(s, msg);
  log(s, msg);
}
export function advance(
  s: Game,
  days: number,
  random: () => number = Math.random,
  pauseForStory = false,
) {
  for (let i = 0; i < days && !s.event && !s.ending && !s.battle; i++) {
    if (s.rescues.some((f) => f.arrival <= s.day) && openRaid(s)) break;
    const embassyPrior = s.embassy.news[0],
      housePrior = s.house.news[0],
      intelPrior = s.intel.reports[0],
      prior = s.reports[0],
      civilPrior = s.civil.reports[0];
    if (!s.fiscal.current) beginYear(s);
    closeMonth(s);
    s.day++;
    networkDay(s);
    arsenalDay(s);
    rivalMonth(s);
    petitionDay(s);
    replenishGear(s);
    if (beginYear(s))
      log(
        s,
        fiscalYear(s.day) - 1 + "年决算已入册，年度额度重置，沿用原预算。",
      );
    houseTurn(s);
    careerDay(s);
    exerciseDay(s);
    const completed = progress(s);
    if (completed.length) log(s, "兴业 · " + completed.join("，") + "。");
    settleTrade(s);
    const rates = levies(s);
    collectTax(s);
    policyDay(s);
    cycle(s);
    collectRevenue(s);
    settlePay(s);
    settleStipends(s);
    settleBonds(s);
    governance(s);
    const rising = recoveryTurn(s, rates);
    if (rising) {
      const i = indexOfTown(rising),
        c = s.cities[i],
        enemy = rising.former;
      const force = Math.min(c.pop, 1800 + Math.floor(c.pop / 50));
      c.pop -= force;
      loseCity(s, i, force, enemy);
      if (!s.wars[enemy]) declareWar(s, enemy, false);
      territory(theater(s, enemy), i, false);
      recoveryNews(
        s,
        realmName(s, enemy) +
          "旧部聚众 " +
          fmt(force) +
          " 人占据" +
          c.name +
          "。请调军收复。",
        true,
      );
      check(s);
    }
    politicsDay(s);
    const daily = rations(s);
    manageGrain(s, daily);
    runSieges(s);
    const before = s.grain;
    s.grain -= daily;
    if (daily && before > daily * 7 && s.grain <= daily * 7)
      report(
        s,
        "军粮仅够七日左右，点顶部「缺粮」购粮，或到「军务」遣散部分军队。",
      );
    if (s.grain < 0) {
      s.grain = 0;
      losses(s, Math.ceil(army(s) * 0.012));
      s.trust--;
      if (s.day % 5 === 0)
        log(s, "断粮，士卒逃散。可到「内政」购粮或到「军务」遣散部分军队。");
    }
    if (s.day % 10 === 0) {
      s.points = ORDERS_PER_TEN_DAYS;
      s.eliteUsed = [0, 0];
      s.cities.forEach((c) => {
        if (c.owner !== s.side) {
          if (!s.century && !s.fronts.some((b) => s.cities[b.target] === c))
            c.guards = Math.max(c.guards, Math.min(9500, c.guards + 65));
        } else {
          if (!s.century) {
            c.refugees += 100;
            c.pop += Math.floor(c.love * 2) + (hasWater(c) ? 180 : 0);
          }
          c.wall = clamp(c.wall + 1);
        }
      });
    }
    if (s.autoGuard && s.day % 10 === 0) replenish(s);
    for (const a of s.legions) {
      if (a.wing) continue;
      if (!a.routes.length && a.morale < 100) {
        const { spirit } = forceRatings(s, a);
        a.morale = clamp(a.morale + (spirit >= 88 ? 4 : spirit >= 75 ? 3 : 2));
      }
      if (a.ready === s.day) {
        a.routes = [];
        if (a.retreat) {
          a.retreat = false;
          a.ready = s.day + 3;
          report(
            s,
            a.banner.name + "已撤至" + s.cities[a.city].name + "，休整三日。",
          );
        } else if (a.banner.mission?.status === "执行中")
          log(s, a.banner.name + "已在" + s.cities[a.city].name + "会齐。");
        else
          report(
            s,
            a.banner.name + " · 已在" + s.cities[a.city].name + "待命。",
          );
      }
    }
    approachCaptives(s, random);
    if (s.day % 10 === 0) reviewLoyalty(s, random);
    authorityDay(s, random);
    if (s.regional) {
      foreignDay(s);
      schismDay(s);
    }
    if (s.regional && !s.ending && s.day % 30 === 0) {
      worldTurn(s);
      for (const e of s.world.news) {
        if (e.day !== s.day) break;
        if (["吞并", "结盟", "宣战", "议和"].includes(e.kind))
          inscribe(
            s,
            "列国",
            realmName(s, e.a) + e.kind + realmName(s, e.b) + "。",
          );
        if (["称臣", "脱藩", "续封", "纳土"].includes(e.kind)) {
          const msg = dispatchTitle(s, e) + "。";
          inscribe(s, "列国", msg);
          log(s, "列国 · " + msg);
        }
        if (e.kind === "吞并" || e.kind === "纳土") {
          if (e.kind === "吞并") foreignAftermath(s, e.b, e.a);
          report(
            s,
            realmName(s, e.a) +
              (e.kind === "纳土" ? "和平接收" : "吞并") +
              realmName(s, e.b) +
              "，详见「外交 → 列国」。",
          );
          // A previous treaty may have left our officers in foreign custody.
          if (!s.wars[e.b])
            for (const p of heldBy(s, e.b)) {
              p.method = "获救";
              report(s, s.officers[p.id].name + "获释归队，可重新任命。");
            }
        } else if (["结盟", "宣战", "议和"].includes(e.kind))
          log(
            s,
            "列国 · " +
              realmName(s, e.a) +
              "与" +
              realmName(s, e.b) +
              (e.kind === "宣战" ? "开战" : e.kind) +
              "。",
          );
      }
      check(s);
    }
    embassyTurn(s);
    sendCalls(s);
    processIntel(s);
    if (!s.ending) {
      jointDay(s);
      governingDay(s);
      staffDay(s);
      reviewBudgets(s);
      refillDay(s);
      runTheaters(s);
      runMissions(s);
    }
    rendezvous(s);
    march(s);
    inspectFronts(s);
    sendBriefs(s);
    leagueDay(s, (orders) => sendEnemy(s, orders));
    const raid = counterattack(s);
    if (raid) {
      sendEnemy(s, [raid.r]);
      raid.r.march!.will = raid.will;
      report(
        s,
        titleOf(raid.r.owner) +
          "主动出击，进逼" +
          s.cities[raid.r.target].name +
          "。可调军团截击。",
      );
    }
    // Coalition offensives replace the ordinary raid during the alliance.
    if (s.league.members.length && s.nextRaid - 10 <= s.day)
      s.nextRaid = s.day + 50;
    if (
      s.regional &&
      !s.ending &&
      s.day === s.nextRaid - 10 &&
      !s.invasions.length
    )
      dispatchEnemy(s);
    patrol(s);
    if (s.day % 30 === 0) {
      if (!s.side) s.fear -= 2;
      log(
        s,
        "月报 · 领有 " +
          held(s).length +
          " 城，统兵 " +
          fmt(totalArmy(s)) +
          "，各州上缴 " +
          fmt(s.taxTotal) +
          " 两" +
          (s.taxGain ? "（含兴业增收 " + fmt(s.taxGain) + " 两）" : "") +
          (s.patents.paid
            ? "，官俸与食邑实付 " + fmt(s.patents.paid) + " 两"
            : "") +
          "，日耗军粮 " +
          fmt(rations(s)) +
          " 石。",
      );
    }
    check(s);
    if (!s.ending && !s.battle) submitPapers(s);
    if (s.ending || s.battle) break;
    for (const w of s.conflicts) if (!w.result) approach(s, w);
    if (!s.path && s.day >= SONG_START) s.event = "陈桥驿变";
    else if (s.story < 3 && s.day >= [10, 65, 125][s.story])
      s.event = ["河朔流民", "禁中密诏", "诸将夜宴"][s.story++];
    else if (openRaid(s)) break;
    // A legacy campaign may already be inside its ten-day warning period.
    else if (s.day >= s.nextRaid && !s.invasions.length) {
      s.nextRaid = s.day + 50;
      const raid = raidRoute(s, s.day);
      if (raid) {
        s.ambush = raid.target;
        s.raidOwner = raid.owner;
        s.wars[s.raidOwner] = true;
        theater(s, s.raidOwner);
        s.event = "边关急报";
      }
    }
    const newReport = historyDay(s);
    if ((chronicleTurn(s) || newReport) && pauseForStory) break;
    if (
      embassyPrior !== s.embassy.news[0] ||
      housePrior !== s.house.news[0] ||
      intelPrior !== s.intel.reports[0] ||
      prior !== s.reports[0] ||
      civilPrior !== s.civil.reports[0]
    )
      break;
  }
}
export const policies = [
  ["安置流民", "耗粮 1,000 石，安置至多 1,200 人，民心 +8"],
  ["开垦屯田", "耗银 600 两，富裕度 +5，民心 +2"],
  ["各州赋税", "每月初一按州上缴"],
  ["招募军队", "从百姓中募兵，逐级择优选拔"],
  ["整训三军", "全军统一整训，耗粮 900 石，训练 +9，军心 +3"],
  ["修筑城防", "耗银 800 两，城防 +15，城防军队 +500，人口 −500"],
] as const;
export type Order = {
  kind: number;
  tier: number;
  scope: "全国" | "边境" | "腹地" | number;
  limit: number;
};
export function frontier(s: Game, i: number) {
  return links[i].some((j) => s.cities[j].owner !== s.side);
}
// Preview and execution use the same eligibility, prioritisation and budget.
export function plan(s: Game, order: Order) {
  const { kind: k, tier, scope, limit } = order;
  const group = corps[tier] ?? corps[1];
  const money = [0, -600, 0, -group.cost, 0, -800][k] ?? 0;
  const grain = [-1000, 0, 0, 0, -900, 0][k] ?? 0;
  const single = typeof scope === "number";
  const possible = s.cities.flatMap((c, i) => {
    if (c.owner !== s.side) return [];
    if (
      single
        ? i !== scope
        : scope !== "全国" && frontier(s, i) !== (scope === "边境")
    )
      return [];
    return [i];
  });
  const eligible = possible.filter((i) => {
    const c = s.cities[i];
    if (k === 0) return c.refugees > 0;
    if (k === 1) return c.wealth < 100 || c.love < 100;
    if (k === 2) return false;
    if (k === 5 && s.century) return census(s, i).levy >= 500;
    if (k === 3 || k === 5) return c.pop >= 5000;
    if (k === 4) return s.drill < 100 || s.trust < 100;
    return true;
  });
  function priority(i: number) {
    const c = s.cities[i];
    return [
      c.refugees,
      100 - c.wealth,
      0,
      tier === 2 ? -s.cities[depot(s, i)].guards : c.pop,
      0,
      100 - c.wall,
    ][k];
  }
  eligible.sort((a, b) => priority(b) - priority(a));
  const imperial = k === 3 && tier === 1;
  const slots = imperial ? guardSlots(s).room : Infinity;
  // A final short levy is allowed only to fill the last vacancies.
  const funds = Math.min(
    s.money,
    k === 3 ? room(s, "募兵") : k === 1 || k === 5 ? room(s, "兴业") : Infinity,
  );
  const budget = imperial
    ? Math.min(
        Math.ceil(slots / group.levy),
        guardCost(slots) <= funds ? Infinity : Math.floor(funds / group.cost),
      )
    : Infinity;
  const max = Math.min(
    budget,
    k === 5 && edictActive(s)
      ? Math.max(0, Math.floor((edictActive(s)!.cap - totalArmy(s)) / 500))
      : Infinity,
    k === 4 ? 1 : eligible.length,
    !imperial && money < 0 ? Math.floor(funds / -money) : Infinity,
    grain < 0 ? Math.floor(s.grain / -grain) : Infinity,
    eligible.length,
  );
  const ids = eligible.slice(
    0,
    Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, max) : 0,
  );
  const n = ids.length;
  const gain =
    k === 0 ? sum(ids.map((i) => Math.min(s.cities[i].refugees, 1200))) : 0;
  const recruits =
    k === 3 ? Math.min(slots, n * group.levy) : k === 5 ? n * 500 : 0;
  const fear = !s.side && k === 3 ? 3 * Math.ceil(n / 5) : 0;
  const drill = k === 3 ? -4 * Math.ceil(n / 5) : k === 4 ? 9 : 0;
  const glory = k === 0 ? 3 * Math.ceil(n / 5) : 0;
  let error = "";
  if (
    !Number.isSafeInteger(k) ||
    !policies[k] ||
    !Number.isSafeInteger(tier) ||
    !corps[tier] ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    (!single && !["全国", "边境", "腹地"].includes(scope))
  )
    error = "政令无效";
  else if (k === 2) error = "请在各州赋税中设定上缴比例";
  else if (k === 3 && s.regional) error = "请前往军队招募";
  else if (s.event || s.battle || s.ending) error = "请先处理当前事务";
  else if (!s.points) error = "本旬政令已用尽，推进到下旬恢复";
  else if (!possible.length)
    error = single ? "此地不归你管辖" : "此范围内没有己方城池";
  else if (!eligible.length)
    error = [
      "暂无流民可安置",
      "富裕度和民心已满",
      "",
      "人丁不足",
      "训练和军心已满",
      "人丁不足",
    ][k];
  else if (!slots) error = "禁军已满编，可在军务 → 调防调整上限";
  else if (!n)
    error = funds < s.money ? "年度预算不足，请到国家财政追加额度" : "钱粮不足";
  else if (!single && s.fear + fear >= 100)
    error = "猜忌将升至一百，请减少城数或先上表";
  return {
    ids,
    eligible: eligible.length,
    possible: possible.length,
    max,
    money: imperial ? -guardCost(recruits) : money * n,
    grain: grain * n,
    gain,
    recruits,
    drill,
    fear,
    glory,
    error,
  };
}
export function enact(s: Game, order: Order) {
  const p = plan(s, order);
  if (p.error) return p.error;
  const { kind: k, tier } = order;
  cash(s, k === 3 ? "募兵" : "兴业", -p.money);
  s.grain += p.grain;
  s.points--;
  s.drill += p.drill;
  s.fear += p.fear;
  s.glory += p.glory;
  if (k === 4) s.trust += 3;
  let remaining = p.recruits;
  for (const id of p.ids) {
    const c = s.cities[id];
    if (k === 0) {
      const n = Math.min(1200, c.refugees);
      c.pop += n;
      c.refugees -= n;
      c.love += 8;
    }
    if (k === 1) {
      c.love += 2;
      c.wealth = clamp(c.wealth + 5);
    }
    if (k === 3) {
      const n = Math.min(remaining, corps[tier].levy);
      remaining -= n;
      c.pop -= n;
      if (tier === 0) s.personal += n;
      else if (tier === 1) s.regular += n;
      else c.guards += n;
    }
    if (k === 5) {
      c.wall = clamp(c.wall + 15);
      c.guards += 500;
      c.pop -= 500;
      recordDraft(s, id, 500);
    }
    c.love = clamp(c.love);
  }
  const area =
    k === 4
      ? "全军"
      : typeof order.scope === "number"
        ? s.cities[order.scope].name
        : order.scope + " " + p.ids.length + " 城";
  const result =
    k === 3
      ? "招募" + corps[tier].name + " " + fmt(p.recruits) + " 人"
      : policies[k][0] +
        (k === 1
          ? "，富裕度与民心提升"
          : k === 0
            ? " " + fmt(p.gain) + " 人"
            : k === 5
              ? "，增兵 " + fmt(p.recruits) + " 人"
              : "");
  log(s, area + " · " + result + "。");
  check(s);
  return "";
}
export function govern(s: Game, id: number, k: number, tier = 1) {
  return enact(s, { kind: k, tier, scope: id, limit: 1 });
}
export function council(s: Game, kind: string, i = 0) {
  const o = s.officers[i];
  if (kind === "封官" || kind === "加爵") {
    if (!o || i <= 0) return "仅可封赏未被俘的麾下将领";
    const err = issuePatent(s, o.id, kind);
    if (!err) check(s);
    return err;
  }
  const price =
    kind === "和谈"
      ? 1800
      : kind === "上表"
        ? 1200
        : kind === "赏赐"
          ? 600
          : 1500;
  if (!s.points) return "本旬政令已用尽";
  if (s.money < price) return "府库白银不足";
  if (kind === "赏赐" && inactive(s, i)) return "此人已离任";
  if (kind === "和谈") {
    if (
      i === s.side ||
      !factions[i] ||
      s.truce[i] > s.day ||
      !s.cities.some((c) => c.owner === i)
    )
      return "无法议和";
    if (s.wars[i])
      return settleWar(s, i, { cash: -1800, days: 60, give: [], take: [] });
    s.truce[i] = s.day + 60;
    log(s, "与" + realmName(s, i) + "停战六十日。");
  }
  if (kind === "上表") {
    if (s.side) return "已自掌军政，请直接封赏将领";
    s.fear -= 14;
    s.glory += 2;
    log(s, "上表述职，朝廷释疑。");
  }
  if (kind === "赏赐") {
    if (!o?.hired || i <= 0 || captor(s, i)) return "仅可赏赐未被俘的麾下将领";
    o.loyal = clamp(o.loyal + 12);
    if (o.loyal > danger) o.honors.warned = -1;
    s.trust += 2;
    remember(s, i, "奉旨受赏");
    log(s, "赏赐" + o.name + "，军心振奋。");
  }
  if (kind === "招揽") {
    if (detained(s, i)) return "请在外交的俘虏名册中招降";
    if (!unemployed(s, i)) return "仅可招揽在野将领";
    if (s.glory < o.skill - 28) return "声望不足";
    rejoin(s, i);
    o.hired = true;
    o.loyal = 65;
    remember(s, i, "应召来投");
    inscribe(s, "人物", o.name + "应召来投。");
    log(s, o.name + "来投，愿听调遣。");
  }
  cash(s, kind === "和谈" ? "外交军情" : "朝廷赏赐", price);
  s.points--;
  check(s);
  return "";
}
export function loseCity(
  s: Game,
  id: number,
  enemy: number,
  recipient?: number,
) {
  const c = s.cities[id],
    owner = recipient ?? attacker(s, id);
  if (owner === undefined || owner === s.side) return;
  if (recipient === undefined)
    inscribe(s, "征战", c.name + "失守，落入" + realmName(s, owner) + "之手。");
  c.owner = owner;
  if (!s.regional && recipient === undefined) return;
  // On losing a district HQ, survivors fall back to the next friendly depot.
  const fallback = depot(s, id),
    target = fallback < 0 ? capital(s) : fallback;
  if (target >= 0) {
    if (c.guards)
      settleLocal(s, target, {
        source: id,
        count: c.guards,
        personal: 0,
        guests: c.guests,
      });
    if (target === capital(s)) {
      s.personal += c.royal;
      s.regular += c.imperial;
    } else {
      s.cities[target].royal += c.royal;
      s.cities[target].imperial += c.imperial;
    }
  }
  c.imperial = c.royal = 0;
  c.guests = [];
  c.guards = enemy;
}
export function districtRelief(s: Game) {
  const base = depot(s, s.ambush);
  const posts = incoming(s) && s.ambush !== base ? [base, s.ambush] : [base];
  return [
    { source: base, count: s.cities[base].guards },
    ...posts.flatMap((i) => [
      { source: post(i), count: s.cities[i].imperial },
      { source: royalPost(i), count: s.cities[i].royal },
    ]),
  ].filter((u) => u.count);
}
export const reliefStrength = (s: Game) =>
  sum(districtRelief(s).map((u) => u.count));
export function choose(s: Game, i: number) {
  const event = s.event;
  if (
    !events[event] ||
    !Number.isInteger(i) ||
    i < 0 ||
    i + 1 >= events[event].length
  )
    return "无此选项";
  if (event === "诸将夜宴" && i === 0 && s.money < 1500) return "府库白银不足";
  if (event === "河朔流民" && i === 0 && s.grain < 2000) return "粮草不足";
  if (event === "边关急报") {
    if (
      (i === 0 && defender(s) < 0) ||
      (i === 3 && districtDefense(s).leader < 0)
    )
      return "没有空闲将领";
    if (i === 0 && army(s) < 1000) return "京师兵力不足一千";
    if (i === 3 && reliefStrength(s) < 1000) return "守军不足一千";
    if (i === 1 && s.money < 1800) return "府库白银不足";
  }
  if (event === "陈桥驿变") {
    const follow = power(s);
    if (i === 1 && follow < 68) return "军权不足";
    s.path = ["效忠后周", "黄袍加身", "拥兵自立"][i];
    if (i !== 0) {
      for (const b of [...s.fronts]) recall(s, b, "陈桥易帜");
      for (const m of s.moves) returnUnits(s, m.units);
      s.moves = [];
      s.side = i === 1 ? 7 : 8;
      s.calendar = calendar(s.side, s.day);
      s.calendar.start = s.day;
      if (s.side === 7) log(s, "大宋立国，现可在「内政 → 发展经济」开放夜市。");
      s.cities.forEach((c, j) => {
        if (c.owner === 0 && (i === 1 || [0, 1, 13].includes(j)))
          c.owner = s.side;
      });
      const ratio = i === 1 ? follow / 100 : 0.35;
      const keep = Math.floor((s.regular + posted(s)) * ratio);
      for (const c of s.cities) c.imperial = Math.floor(c.imperial * ratio);
      s.regular = keep - posted(s);
      s.officers.forEach((o, k) => {
        if (
          o.hired &&
          k > 0 &&
          !inactive(s, k) &&
          o.loyal < 60 &&
          !captor(s, k)
        ) {
          o.hired = false;
          o.honors = { ...honors(o.merit), departures: o.honors.departures };
        }
      });
      for (const a of s.legions) {
        const { deputies, ...command } = remainingCommand(s, a);
        a.banner.deputies = deputies;
        commander(s, a, command.leader);
        Object.assign(a, command);
        askOrders(s, a, a.leader < 0 ? "陈桥易帜，主将空缺" : "陈桥易帜");
      }
      s.fear = 0;
    } else {
      s.fear = 0;
      const admitted = s.regional ? 0 : Math.min(2500, guardSlots(s).room);
      s.regular += admitted;
      if (admitted < 2500) {
        s.cities[capital(s)].guards += 2500 - admitted;
        log(s, fmt(2500 - admitted) + " 人编入京师城防军队。");
      }
      s.glory += 12;
    }
    log(
      s,
      "陈桥风云 · " + s.path + "。归附兵马 " + fmt(totalArmy(s)) + " 人。",
    );
  } else if (event === "边关急报") {
    const c = s.cities[s.ambush];
    const r = incoming(s);
    if (r && rescueFor(s, r)) return "已有援军在途";
    if (i === 0 || i === 3) {
      if (r) {
        const rows =
          i === 0 ? [{ source: JOINT, count: army(s) }] : districtRelief(s);
        const staff =
          i === 0 ? { leader: defender(s), deputy: -1 } : districtDefense(s);
        return relieve(
          s,
          staff.leader,
          { deputies: staff.deputy < 0 ? [] : [staff.deputy], generals: [] },
          0,
          rows,
        );
      }
      const err = start(
        s,
        s.ambush,
        i === 3 ? districtDefense(s).leader : defender(s),
        i === 0 ? army(s) : cityDefense(s, depot(s, s.ambush)),
        0,
        true,
        i === 3 ? districtDefense(s).deputy : -1,
        i === 0 ? JOINT : depot(s, s.ambush),
      );
      if (err) return err;
      s.event = "";
      return "";
    }
    if (i === 1 && r?.siege) return "已被围困，请抢修或调军救援";
    if (i === 1 && s.money >= 1800) {
      cash(s, "军需", 1800);
      if (s.wars[s.raidOwner]) theater(s, s.raidOwner).expense += 1800;
      if (r) withdrawEnemy(s, r);
      log(s, c.name + "募兵固守，敌军退却。");
    } else {
      if (s.wars[s.raidOwner])
        territory(theater(s, s.raidOwner), s.ambush, false);
      loseCity(
        s,
        s.ambush,
        r ? strengthOf(r) : raidStrength(s.day, s.difficulty),
      );
      if (!s.side) s.fear += 12;
      log(s, "放弃" + c.name + "，朝野震动。");
    }
    if (r) {
      commitResponse(s, r);
      return "";
    }
  } else {
    if (event === "河朔流民") {
      if (!i) {
        s.grain -= 2000;
        s.glory += 8;
        s.trust += 4;
      } else {
        s.cities[capital(s)].guards += 600;
        s.fear += 5;
      }
    }
    if (event === "禁中密诏") {
      if (!i) {
        s.regular = Math.max(0, s.regular - 1000);
        s.fear -= 18;
      } else {
        s.trust += 9;
        s.fear += 12;
      }
    }
    if (event === "诸将夜宴") {
      if (!i) {
        cash(s, "朝廷赏赐", 1500);
        s.officers.forEach((o, k) => {
          if (o.hired && !captor(s, k)) {
            o.loyal = clamp(o.loyal + 10);
            if (o.loyal > danger) o.honors.warned = -1;
          }
        });
      } else {
        s.fear -= 8;
      }
    }
    log(s, event + " · " + events[event][i + 1].split("｜")[0]);
  }
  s.event = "";
  check(s);
  return "";
}
export const events: Record<string, string[]> = {
  河朔流民: [
    "渡口涌来六百户流民，营外粥棚已经见底。赵普请你定夺。",
    "开仓赈济｜粮草 −2,000，声望 +8，军心 +4",
    "编入城防｜京畿城防军队 +600，猜忌 +5",
  ],
  禁中密诏: [
    "宫中来使催你交还一千禁军。石守信握着刀柄，一言不发。",
    "奉诏交兵｜禁军至多 −1,000，猜忌 −18",
    "以战事推辞｜军心 +9，猜忌 +12",
  ],
  诸将夜宴: [
    "更鼓三响，部下齐聚帐前，想听你对朝局的看法。",
    "设宴犒军｜白银 −1,500，麾下忠诚 +10",
    "闭门谢客｜猜忌 −8",
  ],
  陈桥驿变: [
    "陈桥驿外鼓声大作。诸将捧来黄袍，帐外火光映红半边天。你要把这支军队带往何处？",
    "护送幼主，效忠后周｜京师城防军队 +2,500，猜忌清零",
    "接受拥立，建立大宋｜需军权 68，禁军按军权比例归附",
    "拥兵自立｜仅保有开封、洛阳、襄州中所辖诸城与 35% 禁军",
  ],
  边关急报: [
    "",
    "京师解围｜亲军与禁军合兵，至少一千人",
    "增募守军｜花费 1,800 两解围",
    "弃城保兵｜失去该城，猜忌 +12",
    "军区迎战｜所属军区城防军队与外驻亲军、禁军合守，至少一千人",
  ],
};
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
function split(n: number) {
  return [
    Math.floor(n * 0.27),
    n - 2 * Math.floor(n * 0.27),
    Math.floor(n * 0.27),
  ];
}
// Each camp is debited exactly once. JOINT is the legacy proportional
// split of the two capital corps, so never allow it alongside either.
export function musterPlan(
  s: Game,
  target: number,
  rows: Contingent[],
  minimum = 1000,
  relief = false,
) {
  const counts = [0, 0, 0],
    seen = new Set<number>(),
    routes: Route[] = [];
  let error = "";
  for (const { source, count } of rows) {
    if (
      !Number.isSafeInteger(source) ||
      seen.has(source) ||
      (source < 0 &&
        !isPost(source) &&
        (seen.has(JOINT) ||
          (source === JOINT && (seen.has(PERSONAL) || seen.has(CENTRAL)))))
    ) {
      error = "同一兵源不能重复征调";
      break;
    }
    seen.add(source);
    // The garrison defends its own district even if the commander refuses an expedition.
    const max =
      source >= 0 &&
      s.cities[target]?.owner === s.side &&
      (relief || s.event === "边关急报") &&
      depot(s, target) === source
        ? s.cities[source].guards
        : strength(s, source);
    if (!max) {
      error = withheld(s, source) || "军营不可用";
      break;
    }
    if (!Number.isSafeInteger(count) || count < 1 || count > max) {
      error = campName(s, source) + "可调 1 至 " + fmt(max) + " 人";
      break;
    }
    const part = musterCounts(s, source, count);
    part.forEach((n, i) => (counts[i] += n));
    const origin = station(s, source);
    const days = relief && origin === target ? 0 : travel(origin, target);
    routes.push({
      origin,
      arrival:
        s.day +
        (s.cities[target].owner !== s.side
          ? marchDays(
              s,
              origin,
              target,
              pace(days, target, s.day, distribute(part, s.arms)),
            )
          : days),
    });
  }
  const total = sum(counts);
  if (!error && total < minimum) error = "各营合计至少 " + fmt(minimum) + " 人";
  return { total, counts, error, routes };
}
// Before assembly, routes[i] belongs to units[i]. A single column uses the
// same origin/arrival fields as older saves. No extra troop ledger is kept.
function itinerary(routes: Route[]) {
  const last = routes.reduce((a, b) => (a.arrival >= b.arrival ? a : b));
  return { ...last, routes: routes.length > 1 ? routes : [] };
}
export function campLabel(s: Game, u: Unit) {
  if (u.source !== CENTRAL) return campName(s, u.source);
  return u.personal === u.count ? "亲军" : u.personal ? "京师合兵" : "中央禁军";
}
export function readyCount(s: Game, b: Front | Move) {
  if ("ours" in b && s.day >= b.arrival) return sum(b.ours);
  return b.routes.length
    ? sum(b.units.map((u, i) => (b.routes[i].arrival <= s.day ? u.count : 0)))
    : s.day >= b.arrival
      ? sum(b.units.map((u) => u.count))
      : 0;
}
function reportArrival(s: Game, b: Front | Move, label: string) {
  if (!b.routes.length) return;
  const arrived = b.units.filter((_, i) => b.routes[i].arrival === s.day);
  if (s.day >= b.arrival) {
    b.routes = [];
  } else if (arrived.length) {
    report(
      s,
      label +
        " · " +
        arrived.map((u) => campLabel(s, u)).join("、") +
        "已到，合计 " +
        fmt(readyCount(s, b)) +
        " 人待命，" +
        date(b.arrival) +
        "会齐。",
    );
  }
}
function makeBattle(
  s: Game,
  id: number,
  leader: number,
  deputy: number,
  count: number,
  mode: number,
  defense: boolean,
  foes: number,
): Battle {
  const c = s.cities[id];
  const wall = Math.ceil(c.wall * 16);
  return {
    ...(s.difficulty ? { difficulty: s.difficulty } : {}),
    arms: outfit(s, defense ? (attacker(s, id) ?? 0) : c.owner),
    rival: rivalFor(s, defense ? (attacker(s, id) ?? -1) : c.owner, id),
    target: id,
    deputy,
    leader,
    defense,
    mode,
    phase: 0,
    tick: 0,
    wall,
    maxWall: wall,
    ours: split(count),
    enemy: split(defense ? foes : Math.floor(foes * 0.55)),
    start: count,
    foes,
    morale: 0, // Set after the opening units and staff have been assigned.
    will: 80,
    order: [0, 0, 0],
    auto: [0, 0, 0],
    line: [0, 0, 0],
    duration: 0,
    notes: [
      defense
        ? "援军抵达，依托城防迎敌。"
        : "敌军出城列阵，先破野战，再攻城门。",
    ],
    outcome: "",
    spent: defense ? 0 : 1200,
  };
}
export type CommandStaff = Pick<Staff, "deputies" | "generals">;
export function commandCandidates(s: Game, a?: Legion | Front, relief = false) {
  const current = a ? leaders(a) : [];
  const home =
    relief && !a && s.ambush >= 0 ? district(s.ambush, s) : undefined;
  return s.officers.flatMap((o, i) =>
    o.hired &&
    !captor(s, i) &&
    (current.includes(i) ||
      available(s, i) ||
      (!committed(s, i) && (home?.chief === i || home?.deputy === i)))
      ? [i]
      : [],
  );
}
function commandError(
  s: Game,
  leader: number,
  staff: CommandStaff,
  a?: Legion | Front,
  relief = false,
) {
  const allowed = commandCandidates(s, a, relief);
  const ids = [leader, ...staff.deputies, ...staff.generals];
  if (staff.deputies.length > 3) return "副将最多三人";
  if (
    ids.some((id, j) => !allowed.includes(id) || (j > 0 && id === 0)) ||
    new Set(ids).size !== ids.length
  )
    return "请选择不同且可用的将领，御驾只能担任主将";
  return "";
}
function assignCommand(a: Legion | Front, leader: number, staff: CommandStaff) {
  a.leader = leader;
  a.banner!.deputies = [...staff.deputies];
  a.deputy = staff.deputies[0] ?? -1;
  a.support = [...staff.deputies.slice(1), ...staff.generals];
}
export function reorganize(
  s: Game,
  key: number,
  leader: number,
  staff: CommandStaff,
) {
  const a = [...s.legions, ...s.fronts].find((x) => x.banner?.id === key);
  if (!a?.banner || s.battle || s.event || s.ending) return "军情已变";
  if ("city" in a && a.wing) return "会战期间不能改编协同军团";
  const err = commandError(s, leader, staff, a);
  if (err) return err;
  if (leader === 0) stopMission(s, a, "御驾亲征");
  commander(s, a, leader);
  assignCommand(a, leader, staff);
  if ("target" in a && leader === 0) {
    a.direct = true;
    a.mode = 0;
  }
  log(
    s,
    a.banner.name +
      "整编 · " +
      (leader === 0
        ? s.side === 7
          ? "御驾亲征"
          : "亲自领军"
        : s.officers[leader].name + "任主将") +
      "，副将 " +
      staff.deputies.length +
      " 人，随军 " +
      staff.generals.length +
      " 人。",
  );
  return "";
}
export function readyForRelief(s: Game, a: Legion) {
  return (
    !a.wing &&
    a.ready <= s.day &&
    sum(fieldCounts(a)) >= 1000 &&
    s.cities[a.city].owner === s.side
  );
}
// A siege uses calendar travel until the first column arrives.
// Each extra day of travel is two tactical ticks for the remaining columns.
export function relieve(
  s: Game,
  leader: number,
  staff: CommandStaff,
  mode: number,
  rows: Contingent[],
  key?: number,
) {
  const id = s.ambush;
  const r = incoming(s);
  const timed = !!r;
  let eta = s.day;
  if (
    s.event !== "边关急报" ||
    (r && rescueFor(s, r)) ||
    s.battle ||
    s.ending ||
    s.cities[id]?.owner !== s.side ||
    ![0, 1, 2].includes(mode)
  )
    return "当前无法驰援";
  const a =
    key === undefined ? undefined : s.legions.find((x) => x.banner.id === key);
  if (key !== undefined && (!a || !readyForRelief(s, a) || rows.length))
    return "军团尚未就绪";
  const err = commandError(s, leader, staff, a, true);
  if (err) return err;
  const pending: Wave[] = [],
    units: Unit[] = [];
  let origin = id;
  if (a) {
    delete a.banner.mission;
    commander(s, a, leader);
    assignCommand(a, leader, staff);
    units.push(...a.units);
    origin = a.city;
    if (timed && origin !== id) eta += travel(origin, id);
    s.legions.splice(s.legions.indexOf(a), 1);
  } else {
    const plan = musterPlan(s, id, rows, 1000, timed);
    if (plan.error) return plan.error;
    const first = Math.min(...plan.routes.map((r) => r.arrival));
    if (timed) eta = first;
    plan.routes.forEach((r, i) => {
      const unit = draw(s, rows[i].source, rows[i].count);
      if (r.arrival === first) {
        origin = r.origin;
        units.push(unit);
      } else pending.push({ ...r, arrival: eta + r.arrival - first, unit });
    });
    pending.sort((a, b) => a.arrival - b.arrival);
  }
  const count = sum(units.map((u) => u.count));
  if (timed && r) r.siege ??= shelter(s, r);
  const f: Front = {
    ...makeBattle(
      s,
      id,
      leader,
      staff.deputies[0] ?? -1,
      count,
      mode,
      true,
      r ? strengthOf(r) : raidStrength(s.day, s.difficulty),
    ),
    ...(r ? { assault: r, rival: r.leader, difficulty: r.difficulty } : {}),
    stance: 0,
    departed: s.day,
    arrival: s.day,
    origin,
    routes: [],
    pending,
    units,
    direct: true,
    ahead: 0,
    timing: "先到先战",
    support: [...staff.deputies.slice(1), ...staff.generals],
    ...(a
      ? { banner: a.banner, morale: a.morale }
      : { reliefDeputies: [...staff.deputies] }),
  };
  if (s.wars[s.raidOwner]) theater(s, s.raidOwner);
  if (r?.march) f.will = r.march.will;
  if (a) f.arms = outfit(s, f.arms!.enemy, a.banner.kit);
  if (!a) f.morale = forceRatings(s, f).spirit;
  setForage(s, f);
  if (r && eta > s.day) {
    delete f.assault;
    f.arrival = eta;
    s.rescues.push(f);
    s.event = "";
    report(
      s,
      s.officers[leader].name +
        "领军驰援" +
        s.cities[id].name +
        "，先锋预计" +
        date(eta) +
        "抵达。",
    );
    openRaid(s);
  } else if (r) commitResponse(s, r, f);
  else {
    s.event = "";
    s.battle = f;
  }
  log(
    s,
    (leader === 0
      ? s.side === 7
        ? "御驾亲征"
        : "亲自领军"
      : s.officers[leader].name + "领军") +
      " · " +
      (a ? a.banner.name : "各营合兵") +
      "驰援" +
      s.cities[id].name +
      "，先到 " +
      fmt(count) +
      " 人，后军 " +
      fmt(pendingCount(f)) +
      " 人。",
  );
  return "";
}

export function start(
  s: Game,
  id: number,
  leader: number,
  contingent: number | Contingent[],
  mode: number,
  defense = false,
  deputy = -1,
  source = JOINT,
  timing: Timing = "会齐再战",
  staff?: Staff,
  legion?: Legion,
  reroute?: Route[],
) {
  if (
    !timings.includes(timing) ||
    s.battle ||
    !s.cities[id] ||
    ![0, 1, 2, 3].includes(mode) ||
    (defense && Array.isArray(contingent))
  )
    return "无法发兵";
  if (s.regional && !defense && !legion && !staff)
    staff = {
      name: "第" + s.nextLegion + "军团",
      deputies: deputy < 0 ? [] : [deputy],
      generals: [],
    };
  if (
    legion &&
    (legion.wing ||
      (member(s, legion.banner.id) &&
        legion.banner.enemy !== s.cities[id]?.owner) ||
      !s.legions.includes(legion) ||
      legion.city === id ||
      legion.leader !== leader ||
      legion.deputy !== deputy ||
      (legion.ready > s.day && !reroute) ||
      legion.leader < 0 ||
      defense ||
      staff ||
      !s.wars[s.cities[id].owner] ||
      s.grain < 1200 ||
      !objectives(s, s.cities[id].owner).includes(id) ||
      sum(fieldCounts(legion)) < 1000)
  )
    return "军团不可用";
  if (staff) {
    if (!s.regional || defense || deputy !== (staff.deputies[0] ?? -1))
      return "任命无效";
    const err = staffError(s, leader, staff);
    if (err) return err;
  }
  const rows = Array.isArray(contingent)
    ? contingent
    : [{ source, count: contingent }];
  const localDefense =
    defense && source === depot(s, id) && !Array.isArray(contingent);
  if (localDefense && (source < 0 || contingent !== cityDefense(s, source)))
    return "请调本城全军迎敌";
  const {
    total: count,
    error,
    routes,
  } = legion
    ? {
        total: sum(fieldCounts(legion)),
        error: "",
        routes: reroute ?? [
          {
            origin: legion.city,
            arrival:
              s.day + marchDays(s, legion.city, id, routeDays(s, legion, id)),
          },
        ],
      }
    : musterPlan(
        s,
        id,
        localDefense
          ? [
              { source, count: s.cities[source].guards },
              { source: post(source), count: s.cities[source].imperial },
              { source: royalPost(source), count: s.cities[source].royal },
            ].filter((r) => r.count)
          : rows,
      );
  if (error) return error;
  const seatStaff = localDefense ? district(id, s) : null;
  if (
    !legion &&
    ((!available(s, leader) && !(leader >= 1 && seatStaff?.chief === leader)) ||
      (mode === 3 && leader === 0))
  )
    return "请选择空闲的领军将领";
  if (
    !legion &&
    deputy !== -1 &&
    (deputy === 0 ||
      leader === deputy ||
      (!available(s, deputy) && seatStaff?.deputy !== deputy))
  )
    return "副将不可用";
  if (defense && (mode === 3 || s.cities[id].owner !== s.side))
    return "无法驰援";
  const c = s.cities[id],
    foes = defense ? raidStrength(s.day, s.difficulty) : Math.max(1, c.guards);
  if (!defense) {
    if (!legion && reason(s, id)) return "无法发兵";
    const required = s.regional ? issue(count) : 1200;
    if (s.grain < required) return "出征需粮 " + fmt(required) + " 石";
    const order = {
      grain: required,
      men: legion?.banner.enemy === c.owner ? 0 : count,
      guard: legion ? 0 : fromCapital(s, rows),
    };
    const denial = permit(s, c.owner, order);
    if (denial) return denial;
    if (!s.wars[c.owner]) declareWar(s, c.owner);
    charge(s, c.owner, order);
    s.grain -= required;
  }
  const battle = makeBattle(s, id, leader, deputy, count, mode, defense, foes);
  if (!defense) {
    const first = Math.min(...routes.map((r) => r.arrival));
    const stagger =
      timing === "先到先战" && routes.some((r) => r.arrival > first);
    const pending: Wave[] = [],
      units: Unit[] = [],
      initial: Route[] = [];
    if (legion) {
      units.push(...legion.units);
      initial.push(...routes);
      s.legions.splice(s.legions.indexOf(legion), 1);
    } else
      rows.forEach((row, i) => {
        const unit = draw(s, row.source, row.count);
        if (stagger && routes[i].arrival > first)
          pending.push({ ...routes[i], unit });
        else {
          units.push(unit);
          initial.push(routes[i]);
        }
      });
    pending.sort((a, b) => a.arrival - b.arrival);
    const opening = sum(units.map((u) => u.count));
    const front: Front = {
      ...battle,
      mode: mode === 3 ? 2 : mode,
      direct: mode !== 3,
      ...itinerary(initial),
      departed: s.day,
      timing: stagger ? timing : "会齐再战",
      pending,
      ahead: 0,
      units,
      start: opening,
      ours: split(opening),
      support:
        legion?.support ??
        (staff ? [...staff.deputies.slice(1), ...staff.generals] : []),
      ...(legion
        ? {
            banner: { ...legion.banner, enemy: c.owner },
            morale: legion.morale,
          }
        : staff
          ? { banner: commission(s, c.owner, staff, leader, count) }
          : {}),
      stance: 0,
    };
    if (s.regional) {
      front.train = provision(count);
      front.spent = 200;
    }
    if (legion && front.banner) delete front.banner.mission;
    if (legion) front.arms = outfit(s, c.owner, legion.banner.kit);
    if (!legion) front.morale = forceRatings(s, front).spirit;
    setForage(s, front);
    meet(s, front);
    if (front.clash) front.enemy = split(front.foes);
    beginWatch(s, front, s.desk.defaults);
    s.fronts.push(front);
    log(
      s,
      describe(s, front) +
        "调" +
        (legion
          ? reroute
            ? "原军团改道"
            : s.cities[legion.city].name + "余部"
          : rows.map((row) => campName(s, row.source)).join("、")) +
        " " +
        fmt(count) +
        " 人，预计" +
        date(front.arrival) +
        (stagger
          ? "先锋 " + fmt(opening) + " 人先战，后军分批加入。"
          : rows.length > 1
            ? "会齐。"
            : "抵达。"),
    );
    return "";
  }
  if (source !== JOINT) {
    if (source !== depot(s, id)) return "只能调动所属军区";
    if (source !== id) battle.defenseBase = source;
    battle.garrison = true;
  }
  battle.morale = forceRatings(s, battle).spirit;
  setForage(s, battle);
  if (s.wars[s.raidOwner]) theater(s, s.raidOwner);
  s.battle = battle;
  log(
    s,
    s.officers[leader].name + (defense ? "驰援" : "领军征讨") + c.name + "。",
  );
  return "";
}
function note(b: Battle, msg: string) {
  b.notes.unshift(
    (b.duration ? "第" + b.duration + "刻" : "接战") + " · " + msg,
  );
  b.notes.length = Math.min(12, b.notes.length);
}
export function finish(
  s: Game,
  result: string,
  b: Battle = s.battle!,
  random: () => number = Math.random,
) {
  if (b.outcome) return;
  const soldiersBefore = isFront(b) && b.banner ? corpsProfile(s, b).xp : 0;
  const staffBefore = b.duration
    ? formationStaff(s, b).map((i) => ({ i, xp: careerFile(s, i).xp }))
    : [];
  returnKit(s, b, result === "大捷", result);
  const c = s.cities[b.target],
    o = s.officers[b.leader],
    win = result === "大捷";
  const gloryGain = Math.min(8, 100 - s.glory);
  const enemy = b.defense ? attacker(s, b.target) : c.owner;
  const tookSeat =
    win && !b.defense && !b.clash && courtSeat(s, c.owner) === b.target;
  if (tookSeat && isFront(b)) b.tookCapital = true;
  const fall =
    enemy !== undefined ? recordBattle(s, enemy, b, result) : undefined;
  if (
    (b.duration > 0 || (b.clash && win)) &&
    enemy !== undefined &&
    (!b.defense || b.assault) &&
    (b.clash ||
      b.assault ||
      (!s.rivals.some((v) => v.id === enemy && v.host) &&
        !engagedHost(s, enemy)))
  )
    recordCommand(
      s,
      b.assault?.owner ?? enemy,
      !win,
      b.assault,
      b.difficulty ?? 0,
    );
  const captive =
    win &&
    b.rival &&
    detained(
      s,
      s.officers.findIndex((other) => other.id === b.rival),
    );
  if (captive)
    note(b, "俘获敌将" + b.rival + "，可在「外交 → 俘虏」招降或释放。");
  battleReview(s, b, result);
  afterAction(s, b, win);
  b.outcome = result;
  inscribe(
    s,
    "征战",
    o.name +
      (b.clash ? "会战于" : b.defense ? "守" : "攻") +
      c.name +
      (b.clash ? "城外，对阵" + titleOf(b.clash.owner) : "") +
      "，" +
      result +
      "。" +
      (captive ? "俘获" + b.rival + "。" : ""),
  );
  const front = isFront(b) ? b : null;
  const war = enemy === undefined ? undefined : ongoing(s, enemy);
  const lost =
    result === "败退" && war
      ? loseOfficer(
          s,
          war,
          b,
          front ? leaders(front) : [b.leader, b.deputy],
          random,
        )
      : -1;
  if (lost > 0) remember(s, lost, c.name + "兵败被俘");
  const leaderless =
    lost === b.leader && b.deputy < 0 && !front?.support.length;
  if (front) {
    release(s, front, !!front.banner);
    if (front.banner) keepLegion(s, front, win, tookSeat);
  } else if (b.garrison) {
    const [royal, guards, local] = battleCounts(s, b);
    const base = s.cities[b.defenseBase ?? b.target];
    base.royal = royal;
    base.guests = share(base.guests, base.guards, local);
    base.imperial = guards;
    base.guards = local;
  } else losses(s, b.start - sum(b.ours));
  if (b.clash) settleHost(s, b, win);
  if (win) {
    // recordBattle has already taken half the surviving attackers prisoner.
    if (b.assault && !b.sortie)
      withdrawEnemy(s, b.assault, Math.ceil(sum(b.enemy) / 2));
    s.wins++;
    s.glory += gloryGain;
    note(
      b,
      gloryGain
        ? "大捷，声望 +" + gloryGain + "，现为 " + s.glory + "。"
        : "大捷，声望已满。",
    );
    s.trust += 5;
    if (!s.side) s.fear += 7;
    for (const i of [b.leader, b.deputy, ...(front?.support ?? [])]) {
      if (i < 0) continue;
      s.officers[i].merit++;
      noticeMerit(s, i);
    }
    o.loyal = clamp(o.loyal + 3);
    if (o.loyal > danger) o.honors.warned = -1;
    o.skill = clamp(o.skill + 1);
    if (!b.defense && !b.clash) {
      acquire(s, b.target, "攻取");
      // Legacy battles raised an occupation guard. Districts use a shared reserve.
      c.guards = s.regional ? 0 : Math.min(500, c.pop);
      c.pop -= c.guards;
      c.wall = Math.max(15, Math.floor(c.wall / 2));
      c.love = 45;
      c.refugees += 900;
      cash(s, "缴获", 1500);
      s.grain += 2600;
    }
  } else {
    s.glory -= 4;
    if (!s.side) s.fear += 9;
    s.trust -= 6;
    o.loyal = clamp(o.loyal - 5);
    if (b.clash) {
      note(b, "决战未克，各军退守。");
    } else if (b.sortie && b.assault) {
      note(b, "野战撤兵，城池仍在我方手中。");
    } else if (b.defense && b.assault?.siege) {
      const h = b.assault.siege;
      h.fort = Math.max(1, h.fort - 12);
      note(b, "援军退却，守军仍在城内。可继续固守或改派援军。");
    } else if (b.defense) {
      const occupiers = b.assault ? sum(b.enemy) : Math.max(1000, sum(b.enemy));
      loseCity(s, b.target, occupiers);
      c.guards = occupiers;
    } else {
      c.guards = Math.max(
        600,
        sum(b.enemy) + (b.phase ? 0 : Math.ceil(b.foes * 0.45)),
      );
      if (b.phase) c.wall = Math.max(12, Math.ceil(b.wall / 16));
    }
  }
  const growth = staffBefore.flatMap(({ i, xp }) => {
    const delta = careerFile(s, i).xp - xp;
    return delta ? [s.officers[i].name + " +" + delta] : [];
  });
  const added = front?.banner ? corpsProfile(s, front).xp - soldiersBefore : 0;
  const gains = [
    added > 0
      ? "军团经验 +" +
        attackBonus(added) +
        "，进攻加成升至 " +
        attackBonus(corpsProfile(s, front!).xp) +
        "%"
      : "",
    growth.length ? "历练 " + growth.join("、") : "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (gains) note(b, gains);
  const continuing =
    win &&
    front?.banner &&
    s.legions.find((a) => a.banner.id === front.banner!.id)?.banner.mission
      ?.status === "执行中";
  (front && !continuing ? report : log)(
    s,
    (front?.banner ? front.banner.name + " · " : "") +
      c.name +
      (b.clash
        ? "城外决战 · " +
          titleOf(b.clash.owner) +
          "余 " +
          fmt(win ? Math.ceil(sum(b.enemy) / 2) : sum(b.enemy)) +
          " 人，城池未易手 · "
        : "之战 · ") +
      o.name +
      " " +
      result +
      (gains ? " · " + gains : "") +
      (front
        ? "，余 " +
          fmt(sum(b.ours)) +
          (front.banner
            ? sum(b.ours)
              ? win
                ? continuing
                  ? " 人，准备再战"
                  : " 人驻前线待命"
                : leaderless
                  ? " 人保留建制，待任主将"
                  : " 人退守休整三日"
              : " 人，保留番号待补兵"
            : " 人归营")
        : "") +
      (b.rival ? (captive ? "，俘获" : "，对阵") + b.rival : "") +
      (win ? (!gloryGain ? "，声望已满" : "，声望 +" + gloryGain) : "") +
      (win && !b.defense && !b.clash
        ? "，缴获 1,500 两、2,600 石，可在内政办理战后治理"
        : "") +
      "，损兵 " +
      fmt(b.start - sum(b.ours)) +
      "，耗粮 " +
      fmt(b.spent) +
      "。",
  );
  check(s);
  if (lost > 0 && war) {
    const successor = front?.banner
      ? s.legions.find((a) => a.banner.id === front.banner!.id)?.leader
      : b.garrison
        ? district(b.target, s).chief
        : undefined;
    const msg =
      s.officers[lost].name +
      "在" +
      c.name +
      "之战被" +
      realmName(s, war.enemy) +
      "俘获。" +
      (lost === b.leader && successor !== undefined && successor > 0
        ? s.officers[successor].name + "接掌指挥。"
        : "") +
      "可在「外交 → 俘虏」营救，十日后敌方可能劝降。";
    report(s, msg);
    note(b, msg);
  }
  if (fall && enemy !== undefined) {
    const w = ongoing(s, enemy);
    const story =
      fall.escape < 0
        ? "俘获" +
          realmName(s, enemy) +
          "国主。" +
          (!w
            ? ""
            : leverage(s, w).surrender
              ? "群臣请降，可在外交中接受降表。"
              : "各州仍在抵抗，敌军余兵 " +
                fmt(courtPressure(s, w).reserves) +
                " 人。")
        : "国主突围，迁往" + s.cities[fall.escape].name + "，可追击行都。";
    note(b, story);
    report(s, "攻克" + c.name + "，" + story);
    if (w && w.envoy) w.notice = true;
  }
  if (enemy !== undefined && s.wars[enemy]) approach(s, theater(s, enemy), win);
}
// Settle earlier casualties before adding a new contingent at full strength.
function join(b: Front, units: Unit[]) {
  const n = sum(units.map((u) => u.count));
  b.units = [...remnants(b), ...units];
  b.start += n;
  const add = split(n);
  b.ours = b.ours.map((v, i) => v + add[i]);
  return n;
}
function joinWaves(s: Game, b: Front) {
  const due = b.pending.filter((w) => w.arrival <= s.day + b.ahead);
  if (!due.length) return;
  b.pending = b.pending.filter((w) => w.arrival > s.day + b.ahead);
  const n = join(
    b,
    due.map((w) => w.unit),
  );
  setForage(s, b);
  const msg =
    due.map((w) => campLabel(s, w.unit)).join("、") +
    "共 " +
    fmt(n) +
    " 人参战，" +
    (b.pending.length
      ? "后军尚有 " + fmt(pendingCount(b)) + " 人在途。"
      : "各营已全部参战。");
  note(b, msg);
  report(s, describe(s, b) + " · " + msg);
}
export function tick(s: Game, b: Battle = s.battle!) {
  if (!b || b.outcome) return;
  const o = s.officers[b.leader],
    c = s.cities[b.target];
  const joint = flank(s, b);
  if (joint && isFront(b) && !b.combined) {
    b.combined = true;
    const p = member(s, b.banner!.id);
    if (p) p.fights++;
    note(b, "会战 · 协同军团 " + fmt(joint.size) + " 人参战。");
  }
  if (!b.duration && !b.defense && !b.clash && b.difficulty) {
    let { total, sources } = enemyRelief(
      s,
      b.target,
      b.difficulty,
      isFront(b) ? Math.min(90, siegeCut(b) + (joint?.cut ?? 0)) : 0,
    );
    if (total) {
      for (const r of sources) s.cities[r.city].guards -= r.count;
      if (isFront(b) && b.train?.lure && b.train.held >= 3) {
        const lost = Math.min(
          Math.floor(total * 0.4),
          Math.floor(sum(b.ours) / 6),
        );
        const w = theater(s, c.owner),
          captured = Math.floor(lost / 4);
        w.theirs += lost - captured;
        registerCaptives(s, w, captured, "援军");
        total -= lost;
        const text =
          "围点打援，截杀 " +
          fmt(lost - captured) +
          " 人，俘 " +
          fmt(captured) +
          " 人。";
        report(s, text);
        note(b, text);
      }
      c.guards += total;
      b.foes += total;
      b.enemy = split(Math.floor(b.foes * 0.55));
      const msg =
        c.name +
        "获" +
        sources.map((r) => s.cities[r.city].name).join("、") +
        "驰援 " +
        fmt(total) +
        " 人，守军共 " +
        fmt(b.foes) +
        " 人。";
      note(b, msg);
      (isFront(b) && b.banner?.mission?.status === "执行中" ? log : report)(
        s,
        msg,
      );
    }
  }
  const troops = deployed(s, b);
  if (!b.duration && troops) {
    equipArmy(s, b, troops);
    if (b.arms?.load)
      note(b, "军器监配发" + manifest(b.arms.load.issued) + "。");
  }
  const equipment = kitBonus(
    troops ?? [],
    b.target,
    fitted(s, b, b.arms?.load),
  );
  const veteran = experience(s, b);
  b.tick++;
  b.duration++;
  const team = fieldBonus(s, b);
  const field =
    b.arms && troops
      ? effects(b.target, s.day, troops, b.arms.enemy, b.defense && !b.sortie)
      : undefined;
  const ration = meal(b, sum(b.ours) + (joint?.size ?? 0));
  const train = isFront(b) ? b.train : undefined;
  const fed = isFront(b) && train ? feed(s, b, ration) : s.grain >= ration;
  if (!fed) {
    b.morale -= 7;
    if (b.morale > 0) note(b, "军中缺粮，士气大跌。");
  }
  if (!train) {
    b.spent += Math.min(ration, s.grain);
    s.grain = Math.max(0, s.grain - ration);
  }
  const main = sum(b.ours),
    combined = main + (joint?.size ?? 0);
  // Weight each corps by its own commander and morale exactly once.
  const ours = forceRatings(s, b),
    rival = enemyRatings(s, b);
  const quality =
    ((main * ours.quality * ours.multiplier +
      (joint ? joint.size * joint.quality : 0)) /
      Math.max(1, combined)) *
    (train && !fed ? 0.65 : 1);
  const protection =
    (main * ours.protection + (joint ? joint.size * joint.protection : 0)) /
    Math.max(1, combined);
  const scale = combined / Math.max(1, main);
  let flankLoss = 0;
  // Command modifies enemy damage around a baseline of 80. Unnamed
  // captains fight at 60 when all regular staff are deployed or captured.
  const closed = b.phase && b.wall > 0;
  const enemy = opposition(s, b, rival.attack);
  const tempo = momentum(b);
  if (b.duration === 1 && b.assault?.plan) {
    const r = b.assault,
      p = r.plan!;
    note(
      b,
      "敌军" +
        p.role +
        " · " +
        p.tactic +
        (b.sortie
          ? " · 途中遭截"
          : countered(s, r)
            ? "已破"
            : p.tactic === "强攻"
              ? " · 恃械攻城"
              : p.tactic === "围点打援" && isFront(b) && b.origin === b.target
                ? " · 就地迎敌，避开伏兵"
                : " · 前六刻谨防突击"),
    );
  }
  // Only the first ranks reach an intact gate. Extra troops can replace losses.
  const frontage = closed
    ? Math.min(1, enemy.frontage / Math.max(1, combined))
    : 1;
  if (field && b.tick === 1) {
    const w = sky(b.target, s.day);
    note(
      b,
      w.land +
        " · " +
        w.season +
        " · " +
        w.weather +
        "，我军" +
        (b.defense ? (b.sortie ? "截击" : "守备") : "野战") +
        field.attack +
        "%，敌攻" +
        field.pressure +
        "%" +
        (b.defense ? "" : "，破城" + field.breach + "%") +
        "。",
    );
  }
  const a = [...b.ours],
    e = [...b.enemy];
  // In tougher fights, divisions which have broken through wheel onto
  // the remaining flanks instead of continuing to attack an empty line.
  const flanking = b.difficulty
    ? sum(e.filter((_, i) => !a[i])) / Math.max(1, a.filter(Boolean).length)
    : 0;
  for (let i = 0; i < 3; i++) {
    let j = e[i] ? i : e.indexOf(Math.max(...e));
    const ai = closed
      ? i === 1 || o.style === 1
        ? 5
        : 4
      : o.style === 1
        ? 1
        : o.style === 2 && b.tick % 4 === 0
          ? 2
          : o.style === 4
            ? 4
            : i === 1
              ? 1
              : 3;
    b.auto[i] = ai;
    const tactic = "stance" in b ? b.stance : 0;
    const k =
      tactic === 2
        ? 2
        : tactic === 1
          ? closed
            ? 5
            : 1
          : b.mode === 2 || (b.mode === 1 && b.order[i] === 0)
            ? ai
            : b.order[i];
    const strength =
      quality *
      (1 +
        (militaryBonus(
          s,
          b.target,
          b.defense,
          b.leader,
          isFront(b) ? b.origin : -1,
        ) +
          campaignSupport(
            s,
            b.target,
            b.defense
              ? (b.assault?.owner ?? s.raidOwner)
              : s.cities[b.target].owner,
          )) /
          100) *
      (1 +
        strategyBonus(
          s,
          b.defense
            ? (b.assault?.owner ?? s.raidOwner)
            : s.cities[b.target].owner,
        ));
    const attack = [
      1,
      1.43,
      0.58,
      i === 1 ? 0.75 : 1.3,
      closed ? 1.45 : 0.93,
      closed ? 1.2 : 0.51,
    ][k];
    const risk = [1, 1.48, 0.48, 1.14, 0.87, 1.1][k];
    const wave = 1 + Math.sin(b.tick * 12.3 + i * 5.6) * 0.16;
    const bonus = (field?.tactics[k] ?? 0) * 0.65;
    const efficiency = field
      ? ((closed ? 100 : field.attack) + (k === 2 ? 0 : bonus)) / 100
      : 1;
    let hit =
      (b.sortie && b.duration <= 6
        ? 1 + b.sortie.bonus / 100
        : train?.lure && b.duration <= 6
          ? 0.9
          : 1) *
      a[i] *
      scale *
      0.052 *
      strength *
      tempo.deal *
      attack *
      wave *
      efficiency *
      (1 + team.attack / 100) *
      (1 + veteran / 100) *
      (1 - rival.protection / 100);
    if (closed) {
      hit *= frontage;
      b.wall = Math.max(
        0,
        b.wall -
          Math.ceil(
            hit *
              (train?.gear === 1 ? 1.8 : 1) *
              enemy.breach *
              (1 + equipment.breach / 100) *
              (reformDone(s, 2) ? 1.25 : 1) *
              ((field?.breach ?? 100) / 100) *
              (k === 5 ? 1.12 : 0.13),
          ),
      );
      hit *= k === 4 ? 0.42 : 0.12;
    }
    hit *=
      1 +
      (equipment.missiles + (closed || b.phase ? 0 : equipment.cavalry)) / 100;
    b.enemy[j] = Math.max(0, b.enemy[j] - Math.ceil(hit));
    const pressure = e[i] + flanking + sum(e) * 0.045;
    const hurt =
      (pressure *
        enemy.pressure *
        tempo.take *
        (1 - protection / 100) *
        (1 - team.protection / 100) *
        (1 - equipment.protection / 100) *
        ((field?.pressure ?? 100) / 100) *
        (k === 2 ? 1 - bonus / 100 : 1) *
        0.058 *
        (0.68 + b.will / 210) *
        risk *
        (closed ? (train?.gear === 2 ? 1.2 : 1.6) : 1) *
        (b.defense && !b.sortie ? 1 - c.wall / 220 : 1)) /
      wave;
    const shared = joint
      ? Math.floor(
          Math.min(Math.ceil(hurt), a[i] * scale) * (joint.size / combined),
        )
      : 0;
    flankLoss += shared;
    b.ours[i] = Math.max(0, a[i] - (Math.ceil(hurt) - shared));
    b.line[i] = clamp(
      b.line[i] + (k === 2 ? 3 : 10) + Math.round((a[i] - e[i]) / 500),
      0,
      100,
    );
  }
  if (joint && isFront(b)) {
    wingDamage(s, b, joint.units, flankLoss);
    b.will -= joint.units.length;
  }
  if (closed && !b.wall) {
    b.order = b.order.map((k) => (k === 5 ? 1 : k));
    note(b, "城门已破，冲车队转为突击！");
  }
  b.morale -= Math.ceil(
    ((sum(a) - sum(b.ours)) * clamp(167 - ours.spirit, 76, 112)) / b.start,
  );
  b.will -= Math.ceil(((sum(e) - sum(b.enemy)) * 100) / b.foes);
  if (b.tick % 6 === 0)
    note(
      b,
      closed
        ? "城头箭雨，冲车逼近城门。"
        : sum(a) > sum(e)
          ? "我军步步推进，敌阵渐乱。"
          : "敌众我寡，注意保存兵力。",
    );
  if (b.morale <= 0 || sum(b.ours) < b.start * 0.18 || b.duration >= 110) {
    finish(s, "败退", b);
    return;
  }
  if (sum(b.enemy) === 0 || b.will <= 0 || sum(b.enemy) < b.foes * 0.055) {
    if (b.clash || b.phase || b.defense) {
      finish(s, "大捷", b);
      return;
    }
    b.phase = 1;
    b.tick = 0;
    b.will = 70;
    b.enemy = split(Math.ceil(b.foes * 0.45));
    b.order = [4, 5, 4];
    b.line = [0, 0, 0];
    note(b, "野战告捷！弓手掩护，冲车破门。");
  }
  if (isFront(b) && b.direct && b.duration % 2 === 0) supplyDay(s, b);
  if (isFront(b) && b.direct && b.pending.length && b.duration % 2 === 0) {
    b.ahead++;
    joinWaves(s, b);
  }
}
export function closeBattle(s: Game) {
  const b = s.battle!;
  if (!b.outcome) return;
  s.battle = null;
  if (b.sortie && b.assault) {
    const r = b.assault,
      m = r.march!,
      left = sum(b.enemy);
    if (b.outcome === "大捷")
      withdrawEnemy(s, r, Math.ceil(left / 2) - b.sortie.pursued);
    else if (left < 1000 || left * 2 < m.initial || !m.food || b.will <= 20) {
      withdrawEnemy(s, r, left);
      report(s, "敌军无力再进，余部回营。");
    } else {
      survivors(r, left);
      m.will = clamp(b.will);
      s.invasions.push(r);
      report(
        s,
        s.cities[r.target].name +
          "野战未能阻敌，敌军余 " +
          fmt(left) +
          " 人继续进军。",
      );
    }
  }
  if (b.assault?.siege && b.outcome !== "大捷") {
    const r = b.assault,
      left = sum(b.enemy);
    if (left < 1000) {
      withdrawEnemy(s, r, left);
      report(s, "围城敌军不足千人，撤回本营。");
    } else {
      survivors(r, left);
      if (r.march) r.march.will = clamp(b.will);
      r.siege!.review = s.day;
      s.invasions.push(r);
    }
  }
  if (s.ending) return;
  if (s.defenses.length) {
    openDefense(s);
    return;
  }
  if (openRaid(s)) return;
  if (!b.sortie) advance(s, 3 + Math.ceil(b.duration / 5));
}
export function available(s: Game, i: number) {
  return (
    !(
      s.battle &&
      !s.battle.outcome &&
      (s.battle.leader === i || s.battle.deputy === i)
    ) &&
    !!s.officers[i]?.hired &&
    !inactive(s, i) &&
    !captor(s, i) &&
    !assigned(s, i) &&
    !civilOffice(s, s.officers[i].id) &&
    ![...active(s), ...s.legions].some((f) => leaders(f).includes(i)) &&
    !s.moves.some((m) => m.officers.includes(i))
  );
}
export const defender = (s: Game) =>
  s.officers.findIndex((_, i) => available(s, i));
export function declareWar(s: Game, i: number, offensive = true) {
  if (i === s.side || !factions[i] || !s.cities.some((c) => c.owner === i))
    return "无此敌国";
  if (s.wars[i]) return "已在交战";
  if (s.truce[i] > s.day) return "停战期内";
  s.wars[i] = true;
  theater(s, i);
  inscribe(
    s,
    "征战",
    domestic(i)
      ? realmName(s, i) + "起兵，朝廷议讨。"
      : "与" + realmName(s, i) + "开战。",
  );
  log(s, "向" + realmName(s, i) + "宣战，两国交兵。");
  const p = offensive && patron(s, i);
  if (p && !s.wars[p.a]) {
    const status = excuse(s, p);
    if (!status) {
      declareWar(s, p.a, false);
      p.trust = clamp(p.trust + 6);
      report(
        s,
        realmName(s, p.a) + "为保护附庸" + realmName(s, i) + "对我宣战。",
      );
    } else {
      p.trust = clamp(p.trust - 15);
      report(
        s,
        "宗主" +
          realmName(s, p.a) +
          status +
          "，未能驰援" +
          realmName(s, i) +
          "。",
      );
    }
  }
  return "";
}
function conclude(s: Game, w: Conflict, result: Conflict["result"]) {
  const v = s.rivals.find((x) => x.id === w.enemy);
  if (v?.host) {
    if (result === "受降" || result === "攻灭")
      registerCaptives(s, w, strengthOf(v.host), "主力");
    else withdrawEnemy(s, v.host);
    delete v.host;
  }
  for (const r of s.invasions.filter((a) => a.owner === w.enemy)) {
    cancelRescue(s, r);
    if (result === "受降" || result === "攻灭")
      registerCaptives(s, w, strengthOf(r), "出征军", r.plan?.rank);
    else withdrawEnemy(s, r);
    report(
      s,
      corpsName(s, r) +
        "因" +
        result +
        "停止进攻" +
        s.cities[r.target].name +
        "。",
    );
  }
  s.invasions = s.invasions.filter((r) => r.owner !== w.enemy);
  endWarPlan(s, w.enemy, result);
  inscribe(
    s,
    "征战",
    realmName(s, w.enemy) +
      "战事以" +
      result +
      "告终。得 " +
      w.gained.length +
      " 州，失 " +
      w.lost.length +
      " 州，我军折损 " +
      fmt(w.ours) +
      " 人，敌军折损 " +
      fmt(w.theirs) +
      " 人。",
  );
  w.result = result;
  w.ended = s.day;
  w.envoy = "";
  w.notice = true;
  s.wars[w.enemy] = false;
  s.intel.effects = s.intel.effects.filter(
    (x) => x.enemy !== w.enemy || x.kind !== "破坏粮道",
  );
  for (const a of s.legions)
    if (a.banner.enemy === w.enemy) {
      const reason = realmName(s, w.enemy) + "战事结束 · " + result;
      stopMission(
        s,
        a,
        reason,
        result === "受降" || result === "攻灭" ? "完成" : "终止",
      );
      if (result !== "失国") askOrders(s, a, reason);
    }
  if (result === "攻灭" || result === "受降") {
    changeThreat(
      s,
      w.enemy,
      24,
      realmName(s, w.enemy) + (result === "受降" ? "举国投降" : "覆亡"),
    );
    capture(s, w);
    scholarFlight(s, w.enemy, s.side);
  }
  if (
    result === "攻灭" ||
    result === "他国吞并" ||
    result === "受降" ||
    (result === "议和" && w.terms.returnAll)
  ) {
    for (const p of heldBy(s, w.enemy)) {
      p.method = result === "议和" ? "和约" : "获救";
      report(s, s.officers[p.id].name + "获释归队。");
    }
  }
  report(
    s,
    (domestic(w.enemy) && (result === "攻灭" || result === "受降")
      ? realmName(s, w.enemy) + "叛乱已平，俘将可在「外交 → 俘虏」处置。"
      : realmName(s, w.enemy) + "战事结束 · " + result + "。") +
      "战后总结已存入外交战史。",
  );
}
function approach(s: Game, w: Conflict, afterVictory = false) {
  if (!s.wars[w.enemy] || w.result || !held(s).length) return;
  const { surrender, allowance, cities } = leverage(s, w);
  if (!cities) return;
  if (w.envoy === "投降" && !surrender) {
    w.envoy = "";
    w.notice = false;
  }
  if (surrender && w.envoy !== "投降" && (afterVictory || s.day >= w.next)) {
    w.envoy = "投降";
  } else if (
    !w.envoy &&
    ((afterVictory && allowance >= 1000 && w.next === w.started + 30) ||
      s.day >= w.next)
  ) {
    w.envoy = "求和";
  } else return;
  w.notice = true;
  report(s, realmName(s, w.enemy) + "遣使" + w.envoy + "，可在外交中接见。");
}
export function refuse(s: Game, enemy: number) {
  const w = ongoing(s, enemy);
  if (!w?.envoy) return "使团已离开";
  log(s, "拒绝" + realmName(s, enemy) + "使团，继续交战。");
  w.notice = false;
  w.envoy = "";
  w.next = s.day + 20;
  return "";
}
export function settleWar(s: Game, enemy: number, terms: Terms | null) {
  const w = ongoing(s, enemy);
  if (!w || !s.wars[enemy] || s.battle || s.event || s.ending)
    return "当前无法议约";
  if (terms) {
    const why = termsError(s, w, terms);
    if (why) return why;
  } else if (!leverage(s, w).surrender) return "对方尚不肯投降";
  if (!w.envoy && !s.points) return "本旬政令已用尽";
  const result = terms ? "议和" : "受降";
  if (!w.envoy) s.points--;
  w.initiator = w.envoy ? "敌方" : "我方";
  // Recall before transfers so the old owner still identifies the front.
  for (const b of [...s.fronts])
    if (s.cities[b.target].owner === enemy) recall(s, b, "双方" + result);
  if (terms) {
    w.terms = structuredClone({ ...terms, cash: terms.cash || 0 });
    cash(s, terms.cash >= 0 ? "外交收入" : "外交军情", Math.abs(terms.cash));
    s.truce[enemy] = s.day + terms.days;
    const refuge = s.cities.find(
      (c, i) => c.owner === enemy && !terms.take.includes(i),
    )!;
    for (const i of terms.take) {
      const c = s.cities[i];
      refuge.guards += c.guards;
      c.guards = 0;
      acquire(s, i, "割让");
      territory(w, i, true);
    }
    for (const i of terms.give) {
      loseCity(s, i, 0, enemy);
      territory(w, i, false);
    }
  } else {
    for (const [i, c] of s.cities.entries())
      if (c.owner === enemy) {
        territory(w, i, true);
        registerCaptives(s, w, c.guards, "归降州兵");
        c.guards = 0;
        acquire(s, i, "受降");
      }
  }
  conclude(s, w, result);
  check(s);
  return "";
}
export function disposeSoldiers(
  s: Game,
  index: number,
  n: number,
  base: number,
) {
  const w = s.conflicts[index];
  if (!w?.result || !Number.isSafeInteger(n) || n < 1 || n > remaining(w))
    return "请核对待处置人数";
  if (base === -1) {
    takeBatch(w, n);
    w.freed += n;
    log(
      s,
      "遣散" + realmName(s, w.enemy) + "降卒 " + fmt(n) + " 人，放归乡里。",
    );
  } else {
    if (
      !Number.isInteger(base) ||
      s.cities[base]?.owner !== s.side ||
      depot(s, base) !== base
    )
      return "请选择己方大营";
    takeBatch(w, n);
    w.enlisted += n;
    s.cities[base].guards += n;
    log(
      s,
      "收编" +
        realmName(s, w.enemy) +
        "降卒 " +
        fmt(n) +
        " 人，编入" +
        s.cities[base].name +
        "城防军队。",
    );
  }
  return "";
}
export function decideRuler(
  s: Game,
  index: number,
  choice: "安置京师" | "准予归隐",
) {
  const w = s.conflicts[index];
  if (!w || !needsRuling(w) || !["安置京师", "准予归隐"].includes(choice))
    return "无待处置的国主";
  w.ruling = choice;
  log(s, realmName(s, w.enemy) + "故主 · " + choice + "。");
  return "";
}
export function disposeOfficer(
  s: Game,
  index: number,
  id: number,
  hire: boolean,
  random: () => number = Math.random,
) {
  const w = s.conflicts[index],
    g = w?.generals.find((o) => o.id === id && o.action === "待处置");
  if (
    !w ||
    !g ||
    g.action !== "待处置" ||
    s.officers[id].hired ||
    typeof hire !== "boolean"
  )
    return "该将领已不在俘册";
  if (hire) {
    if ((g.retry ?? 0) > s.day) return "请待下次招降";
    if (random() * 100 >= recruitChance(s, w, id)) {
      g.retry = s.day + 10;
      log(s, s.officers[id].name + "拒绝归降，" + date(g.retry) + "可再试。");
      return "";
    }
  }
  g.action = hire ? "收编" : "释放";
  const o = s.officers[id];
  if (hire) {
    rejoin(s, id);
    o.hired = true;
    o.loyal = 55;
    remember(s, id, "受降入仕");
  }
  inscribe(s, "人物", (hire ? "招降" : "释放") + o.name + "。");
  log(
    s,
    (hire ? "招降" : "释放") + realmName(s, w.enemy) + "将领" + o.name + "。",
  );
  return "";
}

export function recoverOfficer(
  s: Game,
  index: number,
  slot: number,
  method: "谈判" | "赎回" | "换俘",
  swap = -1,
  random: () => number = Math.random,
) {
  const w = s.conflicts[index],
    p = w?.captives[slot];
  if (!w || !p || p.method || !s.officers[p.id]?.hired) return "该将领已不在押";
  const name = s.officers[p.id].name;
  let detail = "";
  if (method === "谈判") {
    if (!s.points) return "本旬政令已用尽";
    if (p.retry > s.day) return "使者尚未返回";
    s.points--;
    if (random() * 100 >= talkChance(s, w, p)) {
      p.retry = s.day + 10;
      log(
        s,
        realmName(s, w.enemy) +
          "拒绝放还" +
          name +
          "，" +
          date(p.retry) +
          "可再谈。",
      );
      return "";
    }
  } else if (method === "赎回") {
    const price = ransom(s, p.id);
    if (s.money < price) return "府库不足以支付赎金";
    cash(s, "外交军情", price);
    p.paid = price;
    detail = "支出 " + fmt(price) + " 两，";
  } else if (method === "换俘") {
    const g = offers(s, w.enemy).find((g) => g.id === swap);
    if (!g) return "请选择同一势力尚在押的俘将";
    g.action = "交换";
    p.swap = swap;
    detail = "送还" + s.officers[swap].name + "，";
  } else return "请选择交涉方式";
  p.method = method;
  remember(s, p.id, method + "归朝");
  report(s, method + "成功，" + detail + name + "已归队，可重新任命。");
  return "";
}
export function report(s: Game, text: string) {
  log(s, text);
  s.reports.unshift(s.log[0]);
  s.reports.length = Math.min(60, s.reports.length);
  s.unread = Math.min(s.reports.length, s.unread + 1);
}
export function imperialCommand(s: Game) {
  const army = [...active(s), ...s.legions].find((a) => a.leader === 0);
  if (army) return army.banner?.name ?? "亲领部队";
  return s.moves.some((m) => m.officers.includes(0)) ? "归途" : "";
}
export function relocate(s: Game, id: number) {
  if (imperialCommand(s)) return "亲征期间不能另行移驻";
  if (s.cities[id]?.owner !== s.side) return "只能坐镇己方城池";
  if (id === s.hq) return "已在此地坐镇";
  if (!s.points) return "本旬政令已用尽";
  s.points--;
  s.hq = id;
  log(s, "移驻" + s.cities[id].name + "，就近督战。");
  return "";
}
// Approximate stage length on the scenario map, independent of the ruler's location.
export function travel(from: number, to: number) {
  return Math.max(1, Math.ceil(distance(from, to) / 90));
}
export function position(
  s: Pick<Game, "day">,
  b: Pick<Front, "origin" | "target" | "departed" | "arrival">,
) {
  if (s.day >= b.arrival) return b.target;
  if (s.day <= b.departed) return b.origin;
  const a = seats[b.origin],
    z = seats[b.target],
    f = (s.day - b.departed) / (b.arrival - b.departed);
  const x = a[2] + (z[2] - a[2]) * f,
    y = a[3] + (z[3] - a[3]) * f;
  const distance = (i: number) => Math.hypot(seats[i][2] - x, seats[i][3] - y);
  return seats.reduce(
    (best, _, i) => (distance(i) < distance(best) ? i : best),
    b.origin,
  );
}
function describe(s: Game, b: Front) {
  return (
    (b.banner?.name ?? "") +
    "【" +
    s.cities[b.target].name +
    "】" +
    s.officers[b.leader].name
  );
}
export function stage(s: Game, b: Front) {
  return b.arrival > s.day
    ? (b.routes.length ? "会师" : "行军") + " · " + (b.arrival - s.day) + " 日"
    : b.clash
      ? "军团决战"
      : besieging(b)
        ? "围城 " + b.train!.held + "/" + b.train!.siege + " 日"
        : !b.phase
          ? "野战"
          : b.wall
            ? "攻城"
            : "巷战";
}
export const leaders = (b: Front | Legion) => [
  ...(b.leader < 0 ? [] : [b.leader]),
  ...(b.deputy < 0 ? [] : [b.deputy]),
  ...b.support,
];
export const isAid = (m: Move) => m.kind === "增援" || m.kind === "转援";
// Round the cumulative share, so split units cannot create or lose men.
export function share(guests: Guest[], total: number, count: number) {
  let start = 0,
    assigned = 0;
  return guests
    .map((g) => {
      start += g.count;
      const portion = Math.round((start * count) / total) - assigned;
      assigned += portion;
      return { home: g.home, count: portion };
    })
    .filter((g) => g.count > 0);
}
function homes(u: Unit) {
  const rows = u.guests ?? [];
  const here = u.count - sum(rows.map((g) => g.count));
  return here ? [...rows, { home: u.source, count: here }] : rows;
}
function settleLocal(s: Game, id: number, u: Unit) {
  const c = s.cities[id];
  c.guards += u.count;
  for (const row of homes(u)) {
    if (row.home === id) continue;
    const old = c.guests.find((g) => g.home === row.home);
    if (old) old.count += row.count;
    else c.guests.push({ ...row });
  }
}
function draw(s: Game, source: number, count: number): Unit {
  const [personal, regular, local] = musterCounts(s, source, count);
  const guests: Guest[] = [];
  if (isPost(source)) {
    const c = s.cities[postCity(source)];
    c.imperial -= regular;
    c.royal -= personal;
  } else {
    s.personal -= personal;
    s.regular -= regular;
  }
  if (local) {
    const c = s.cities[source];
    guests.push(...share(c.guests, c.guards, local));
    for (const g of guests)
      c.guests.find((row) => row.home === g.home)!.count -= g.count;
    c.guests = c.guests.filter((g) => g.count);
    c.guards -= local;
  }
  return {
    source: source === PERSONAL || source === JOINT ? CENTRAL : source,
    ...(guests.length ? { guests } : {}),
    count,
    personal,
  };
}
// Apportion only losses incurred since the last reinforcement. Rounding the
// cumulative share keeps even a mixed force's last soldier accounted for.
export function remnants(b: Front): Unit[] {
  const total = sum(b.units.map((u) => u.count)),
    left = sum(b.ours);
  let assigned = 0,
    base = 0;
  return b.units
    .map((u) => {
      base += u.count;
      const count = Math.round((base * left) / total) - assigned;
      assigned += count;
      return {
        ...u,
        count,
        personal: Math.round((count * u.personal) / u.count),
        ...(u.guests ? { guests: share(u.guests, u.count, count) } : {}),
      };
    })
    .filter((u) => u.count > 0);
}
function homeTarget(s: Game, u: Unit) {
  const id = station(s, u.source);
  return u.source === CENTRAL || s.cities[id]?.owner !== s.side ? CENTRAL : id;
}
function credit(s: Game, target: number, u: Unit) {
  const imperial = isGuard(u.source) ? u.count - u.personal : 0;
  const city = s.cities[target];
  if (city && city.owner === s.side) {
    if (u.source >= 0) settleLocal(s, target, u);
    else if (target === capital(s)) {
      s.regular += imperial;
      s.personal += u.personal;
    } else {
      city.imperial += imperial;
      city.royal += u.personal;
    }
  } else {
    s.personal += u.personal;
    s.regular += imperial;
    if (u.source >= 0) {
      // Only a deliberate transfer/withdrawal to the imperial reserve converts
      // a garrison. Guards returning after loss of their city remain local.
      const seat = s.cities[capital(s)];
      const admit =
        target === CENTRAL && seat
          ? Math.min(u.count, Math.max(0, s.guardLimit - rolls(s)[1].total))
          : 0;
      s.regular += admit;
      if (seat && admit < u.count) {
        const left = u.count - admit;
        settleLocal(s, capital(s), {
          ...u,
          count: left,
          guests: share(u.guests ?? [], u.count, left),
        });
        log(s, fmt(u.count - admit) + " 人归入京师城防军队。");
      }
    }
  }
}
function returnUnits(s: Game, units: Unit[]) {
  for (const u of units)
    credit(s, isPost(u.source) ? postCity(u.source) : u.source, u);
}
function send(
  s: Game,
  kind: Move["kind"],
  origin: number,
  target: number,
  units: Unit[],
  officers: number[],
  routes: Route[] = [
    { origin, arrival: s.day + travel(origin, station(s, target)) },
  ],
) {
  const m: Move = {
    kind,
    ...itinerary(routes),
    target,
    units,
    officers,
    departed: s.day,
  };
  s.moves.push(m);
  log(s, moveLabel(s, m) + "，预计" + date(m.arrival) + "抵达。");
  return m;
}
export function moveLabel(s: Game, m: Move) {
  const officers = m.officers.map((i) => s.officers[i].name).join("、");
  const c = s.cities[station(s, m.target)];
  const dest = isAid(m)
    ? c.name
    : m.units.every((u) => u.personal === u.count)
      ? c.name + "亲军"
      : m.units.every((u) => isGuard(u.source) && !u.personal)
        ? c.name + "禁军"
        : m.units.every((u) => u.source >= 0)
          ? m.target === CENTRAL && m.kind === "回营"
            ? c.name + "城防军队"
            : campName(s, m.target)
          : c.name + "各营";
  return (
    (officers ? officers + " " : "") +
    fmt(moveCount(m)) +
    " 人" +
    (m.kind === "休整"
      ? "在" + dest + "休整"
      : (m.routes.length
          ? m.routes.length + " 营合兵"
          : m.kind === "增援" && m.units.length > 1
            ? "合兵"
            : "自" + s.cities[m.origin].name) +
        m.kind +
        "至" +
        dest)
  );
}
export function transfer(
  s: Game,
  source: number,
  target: number,
  count: number,
  forward = false,
) {
  if (
    s.battle ||
    source === target ||
    (source < 0 && station(s, source) === station(s, target)) ||
    source === JOINT ||
    (forward && (source >= 0 || target < 0)) ||
    (source === PERSONAL && target === CENTRAL) ||
    (target !== CENTRAL && s.cities[target]?.owner !== s.side)
  )
    return "请选择不同的己方驻地";
  if (!Number.isSafeInteger(count) || count < 1 || count > strength(s, source))
    return "可调兵力不足";
  if (s.regional && target === CENTRAL && source >= 0)
    return "请在军队招募中选拔禁军";
  if (target === CENTRAL && source >= 0 && count > guardSlots(s).room)
    return "禁军空额不足，请先调整编制上限";
  const unit = draw(s, source, count);

  const m = send(s, "调防", station(s, source), target, [unit], []);
  if (forward) m.forward = true;
  return "";
}
export function reinforce(
  s: Game,
  target: number,
  leader: number,
  source: number | Contingent[],
  count = 0,
) {
  if (s.battle || !s.fronts.some((f) => f.target === target)) return "战场已变";
  if (leader <= 0 || !available(s, leader)) return "请选择空闲将领";
  const rows = Array.isArray(source) ? source : [{ source, count }];
  const { error, routes } = musterPlan(s, target, rows, 1);
  if (error) return error;
  if (s.grain < 300) return "增援需粮 300 石";
  const enemy = s.cities[target].owner,
    order = {
      men: sum(rows.map((r) => r.count)),
      guard: fromCapital(s, rows),
      grain: 300,
    };
  const denial = permit(s, enemy, order);
  if (denial) return denial;
  charge(s, enemy, order);
  s.grain -= 300;
  send(
    s,
    "增援",
    routes[0].origin,
    target,
    rows.map((r) => draw(s, r.source, r.count)),
    [leader],
    routes,
  );
  return "";
}
function columnPositions(s: Game, b: Front | Move) {
  if (!b.routes.length)
    return [position(s, { ...b, target: station(s, b.target) })];
  return b.routes.map((r) =>
    position(s, { ...r, departed: b.departed, target: station(s, b.target) }),
  );
}
function wavePosition(s: Game, b: Front, w: Wave) {
  return position(
    { day: s.day + b.ahead },
    { ...w, departed: b.departed, target: b.target },
  );
}
export function redirectPlan(s: Game, b: Front, dest: number) {
  let origins = columnPositions(s, b);
  if (b.pending.length) {
    if (!b.routes.length) origins = remnants(b).map(() => origins[0]);
    origins.push(...b.pending.map((w) => wavePosition(s, b, w)));
  }
  return origins.map((origin) => ({
    origin,
    arrival: s.day + travel(origin, station(s, dest)),
  }));
}
// The same plan drives the preview and the order. Only an explicit all-army
// withdrawal may break up formations commanded by a shared officer.
export type RecallScope = "court" | "royal" | "guard" | "local" | "all";
export function returningHome(s: Game, m: Move) {
  return (
    m.kind === "回营" &&
    m.units.every((u) =>
      u.source < 0
        ? m.target === CENTRAL
        : m.target === u.source &&
          !u.guests?.some((g) => s.cities[g.home]?.owner === s.side),
    )
  );
}
export function homeward(s: Game, scope: RecallScope, withdraw = false) {
  const seat = capital(s);
  const columns: Move[] = [];
  const replace: Move[] = [];
  const counts = [0, 0, 0];
  let blocked = 0;
  const all = scope === "all",
    include = all && withdraw;
  const own = (i: number) => s.cities[i]?.owner === s.side;
  function route(origin: number, target: number, unit: Unit) {
    addUnit(counts, unit);
    const arrival = s.day + travel(origin, station(s, target));
    const m: Move = {
      kind: "回营",
      origin,
      target,
      departed: s.day,
      arrival,
      units: [unit],
      officers: [],
      routes: [],
    };
    columns.push(m);
    return m;
  }
  const camps = s.cities.flatMap((c, id) => {
    if (!own(id)) return [];
    const royal = all || scope === "court" || scope === "royal" ? c.royal : 0;
    const guard =
      all || scope === "court" || scope === "guard" ? c.imperial : 0;
    const local =
      all || scope === "local"
        ? c.guests.filter((g) => {
            if (own(g.home)) return true;
            blocked += g.count;
            return false;
          })
        : [];
    if (royal)
      route(id, CENTRAL, { source: CENTRAL, count: royal, personal: royal });
    if (guard)
      route(id, CENTRAL, { source: CENTRAL, count: guard, personal: 0 });
    for (const g of local)
      route(id, g.home, { source: g.home, count: g.count, personal: 0 });
    return royal || guard || local.length ? [{ id, royal, guard, local }] : [];
  });
  function turn(units: Unit[], positions: number[], officers: number[]) {
    if (!units.length) return;
    const first = columns.length;
    units.forEach((u, i) => {
      const origin = positions[i] ?? positions[0];
      if (u.source < 0) {
        route(origin, CENTRAL, { ...u, source: CENTRAL });
        return;
      }
      for (const g of homes(u)) {
        const target = own(g.home) ? g.home : own(u.source) ? u.source : seat;
        route(origin, target, {
          source: target,
          count: g.count,
          personal: 0,
          ...(target === g.home ? {} : { guests: [g] }),
        });
      }
    });
    const last = columns
      .slice(first)
      .reduce((a, b) => (a.arrival >= b.arrival ? a : b));
    last.officers = [...officers];
  }
  if (include) {
    for (const a of s.legions) turn(a.units, fieldPositions(s, a), leaders(a));
    for (const b of s.fronts) {
      const origins = redirectPlan(s, b, seat).map((r) => r.origin);
      turn(expedition(b), origins, leaders(b));
    }
    for (const m of s.moves) {
      if (returningHome(s, m)) continue;
      const positions =
        m.kind === "休整" ? [station(s, m.target)] : columnPositions(s, m);
      turn(m.units, positions, m.officers);
      replace.push(m);
    }
  }
  return {
    camps,
    columns,
    replace,
    counts,
    blocked,
    total: sum(counts),
    last: columns.reduce((n, m) => Math.max(n, m.arrival), s.day),
  };
}
export function returnHome(s: Game, scope: RecallScope, withdraw = false) {
  if (s.battle || s.event || s.ending || capital(s) < 0)
    return "请先处理当前事务";
  if (
    !["all", "court", "guard", "royal", "local"].includes(scope) ||
    (withdraw && scope !== "all")
  )
    return "归营范围无效";
  if (withdraw && s.theaters.plans.some((p) => p.state !== "结束"))
    return "请先撤销各战区";
  if (withdraw && s.legions.some((a) => a.wing)) return "请先撤回会战各路";
  const plan = homeward(s, scope, withdraw);
  if (!plan.total) return "暂无可召回的部队";
  for (const { id, royal, guard, local } of plan.camps) {
    const c = s.cities[id];
    c.royal -= royal;
    c.imperial -= guard;
    c.guards -= sum(local.map((g) => g.count));
    c.guests = c.guests.filter((g) => !local.includes(g));
  }
  if (withdraw) {
    for (const b of s.fronts) {
      disengage(s, b);
      endWatch(s, b);
      returnStores(s, b);
    }
    for (const a of [...s.fronts, ...s.legions])
      if (a.banner) releaseGear(s, a.banner);
    s.fronts = [];
    s.legions = [];
    s.moves = s.moves.filter((m) => !plan.replace.includes(m));
  }
  s.moves.push(...plan.columns);
  report(
    s,
    "归营令 · " +
      fmt(plan.total) +
      " 人分 " +
      plan.columns.length +
      " 路返回，预计" +
      date(plan.last) +
      "全部抵达。",
  );
  return "";
}

function divert(s: Game, m: Move) {
  if (m.kind === "增援") {
    const w = ongoing(s, s.cities[m.target].owner);
    if (w) w.spent += 300;
  }
  // An interrupted mixed relief force returns by original camp. The commander
  // stays occupied with the last column rather than being assigned multiple times.
  const positions =
    m.kind === "休整" ? [station(s, m.target)] : columnPositions(s, m);
  const columns = m.units.map((u, i) => {
    const origin = positions[i] ?? positions[0];
    const target = homeTarget(s, u);
    return {
      origin,
      target,
      u,
      arrival: s.day + travel(origin, station(s, target)),
    };
  });
  const last = columns.reduce((a, b) => (a.arrival >= b.arrival ? a : b));
  const index = s.moves.indexOf(m);
  s.moves.splice(
    index,
    1,
    ...columns.map(({ origin, target, u, arrival }) => ({
      kind: "回营" as const,
      origin,
      target,
      units: [u],
      departed: s.day,
      arrival,
      routes: [],
      officers: u === last.u ? m.officers : [],
    })),
  );
  report(
    s,
    "军情有变，" +
      fmt(moveCount(m)) +
      " 人折返，预计" +
      date(last.arrival) +
      "全部回营。",
  );
}
function detach(s: Game, b: Front) {
  endWatch(s, b);
  releaseWings(s, b);
  returnStores(s, b);
  const index = s.fronts.indexOf(b);
  if (index >= 0) s.fronts.splice(index, 1);
  // An incoming column must not join a later expedition against the same city.
  for (const m of s.moves) if (isAid(m) && m.target === b.target) divert(s, m);
}
function release(s: Game, b: Front, retain = false) {
  detach(s, b);
  if (!retain) returnUnits(s, remnants(b));
  if (b.pending.length) {
    const msg = "后军 " + fmt(pendingCount(b)) + " 人未参战，分路折返。";
    for (const w of b.pending) {
      const target = homeTarget(s, w.unit);
      send(s, "回营", wavePosition(s, b, w), target, [w.unit], []);
    }
    b.pending = [];
    note(b, msg);
    report(s, describe(s, b) + " · " + msg);
  }
}
function disengage(s: Game, b: Front) {
  returnKit(s, b);
  recordBattle(s, s.cities[b.target].owner, b, "撤军");
  const c = s.cities[b.target];
  if (b.clash) {
    settleHost(s, b, false);
    return;
  }
  if (b.duration && c.owner !== s.side) {
    c.guards = Math.max(
      600,
      sum(b.enemy) + (b.phase ? 0 : Math.ceil(b.foes * 0.45)),
    );
    if (b.phase) c.wall = Math.max(12, Math.ceil(b.wall / 16));
  }
}
function recall(s: Game, b: Front, why: string) {
  if (b.banner) {
    const a = pullBack(s, b, fallbackCity(s, b.target), false);
    if (why === "粮道中断") askOrders(s, a, why);
    return;
  }
  disengage(s, b);
  release(s, b);
  report(
    s,
    describe(s, b) + " · " + why + "，余部 " + fmt(sum(b.ours)) + " 人归营。",
  );
}
export function redirect(
  s: Game,
  target: number,
  dest: number,
  aid: boolean,
  approveMerge = false,
  byTheater = false,
) {
  const b = s.fronts.find((f) => f.target === target);
  if (s.regional && dest === CENTRAL && !aid) return "请撤往军区大营";
  if (s.battle || !b || target === dest) return "军情已变";
  if (
    aid
      ? !s.fronts.some((f) => f.target === dest)
      : dest !== CENTRAL && s.cities[dest]?.owner !== s.side
  )
    return "目的地不可用";
  if (b.banner && !aid) {
    const p = member(s, b.banner.id);
    if (p && !byTheater) pauseTheater(s, p, "奉旨撤军");
    stopMission(s, b, "奉令撤军");
    pullBack(s, b, dest, true);
    return "";
  }
  if (b.banner && member(s, b.banner.id)) return "请先撤销战区，再合并军团";
  if (b.banner && !approveMerge) return "并入友军将解散本军团，请确认";
  if (aid && s.cities[target].owner !== s.cities[dest].owner) {
    const denial = permit(s, s.cities[dest].owner, {
      men: sum(b.ours) + pendingCount(b),
    });
    if (denial) return denial;
  }
  disengage(s, b);
  if (b.banner) releaseGear(s, b.banner);
  detach(s, b);
  const routes = redirectPlan(s, b, dest);
  send(
    s,
    aid ? "转援" : "撤军",
    routes[0].origin,
    dest,
    expedition(b),
    leaders(b),
    routes,
  );
  report(
    s,
    describe(s, b) +
      "奉令" +
      (aid
        ? "转援" + s.cities[dest].name
        : "撤往" + s.cities[station(s, dest)].name) +
      "，余 " +
      fmt(sum(b.ours) + pendingCount(b)) +
      " 人。",
  );
  return "";
}
export function command(
  s: Game,
  target: number,
  action: "换将" | "方略",
  value: number,
) {
  const b = s.fronts.find((f) => f.target === target);
  if (!b || !Number.isSafeInteger(value)) return "军情已变";
  const title = describe(s, b);
  if (action === "换将") {
    if (value < 0 || !available(s, value)) return "请选择空闲将领";
    if (value === 0) {
      stopMission(s, b, "御驾亲征");
      b.direct = true;
      b.mode = 0;
    }
    commander(s, b, value);
    b.leader = value;
    log(s, title + "交印，由" + s.officers[value].name + "接掌军队。");
  } else {
    if (!stances[value] || b.direct) return "方略无效";
    b.stance = value;
    log(s, title + "改行" + stances[value] + "。");
  }
  return "";
}
export function delegate(s: Game) {
  const b = s.battle;
  if (!b || !isFront(b) || b.defense || b.outcome) return "当前无法分路指挥";
  s.battle = null;
  b.direct = false;
  b.mode = 2;
  b.stance = 0;
  s.fronts.push(b);
  return "";
}
function moveColumns(s: Game) {
  for (const m of [...s.moves]) {
    if (
      !isAid(m) &&
      m.target !== CENTRAL &&
      (s.cities[m.target].owner !== s.side ||
        (m.forward &&
          s.invasions.some((r) => r.target === m.target && r.siege)))
    ) {
      divert(s, m);
      continue;
    }
    if (m.routes.length)
      reportArrival(
        s,
        m,
        "【" + s.cities[station(s, m.target)].name + "】" + m.kind,
      );
    if (s.day < m.arrival) continue;
    if (isAid(m)) {
      const b = s.fronts.find((f) => f.target === m.target);
      if (!b) {
        divert(s, m);
        continue;
      }
      if (s.day < b.arrival) continue;
      recruits(s, b, sum(m.units.map((u) => u.count)));
      const n = join(b, m.units);
      setForage(s, b);
      b.support.push(...m.officers);
      b.morale = clamp(
        b.morale +
          Math.min(
            12,
            Math.ceil((50 * n) / b.start) +
              Math.floor((s.officers[m.officers[0]]?.skill ?? 0) / 25),
          ),
      );
      if (m.kind === "增援") b.spent += 300;
      report(s, moveLabel(s, m) + "，已会师，士气 " + b.morale + "。");
    } else if (m.kind === "撤军") {
      m.kind = "休整";
      m.arrival = s.day + 3;
      report(s, moveLabel(s, m) + "，三日后可调。");
      continue;
    } else {
      // Settle guards first so a mixed column never double-counts them
      // against the cap when the garrison component joins the reserve.
      s.moves.splice(s.moves.indexOf(m), 1);
      if (m.forward && m.target >= 0 && depot(s, m.target) !== m.target)
        s.cities[m.target].outpost = true;
      for (const u of m.units) if (u.source < 0) credit(s, m.target, u);
      for (const u of m.units)
        if (u.source >= 0)
          credit(
            s,
            m.kind === "回营" && m.target === CENTRAL
              ? s.regional
                ? capital(s)
                : u.source
              : m.target,
            u,
          );
      report(
        s,
        moveLabel(s, m) +
          (m.kind === "休整" ? "完毕，可再出征。" : "，已抵达。"),
      );
      continue;
    }
    s.moves.splice(s.moves.indexOf(m), 1);
  }
}
function march(s: Game) {
  const waiting = new Set<Front>();
  const joining = new Set(
    s.fronts.filter((f) => f.routes.length && f.arrival === s.day),
  );
  for (const b of s.fronts) {
    if (b.routes.length) reportArrival(s, b, describe(s, b));
    if (b.pending.length) joinWaves(s, b);
  }
  moveColumns(s);
  for (const b of [...s.fronts]) {
    if (s.ending) break;
    const title = describe(s, b);
    if (!near(s, b.target)) {
      recall(s, b, "粮道中断");
      continue;
    }

    supplyDay(s, b);
    if (s.day < b.arrival) continue;
    if (s.day === b.arrival && b.timing === "先到先战") {
      const msg =
        "先锋 " +
        fmt(sum(b.ours)) +
        (besieging(b)
          ? " 人抵达，奉令围城。后军 "
          : " 人抵达，立即交战。后军 ") +
        fmt(pendingCount(b)) +
        " 人在途。";
      note(b, msg);
      report(s, title + " · " + msg);
    }
    if (besieging(b)) {
      if (s.day === b.arrival || blockade(s, b)) {
        waiting.add(b);
        continue;
      }
    }
    if (b.direct) continue;
    if (s.day === b.arrival && b.timing === "会齐再战") {
      (b.banner?.mission?.status === "执行中" ? log : report)(
        s,
        title +
          (joining.has(b) ? "各营已会齐，敌军 " : "已抵达，敌军 ") +
          fmt(b.foes) +
          " 人，次日交战。",
      );
      continue;
    }
    const phase = b.phase,
      wall = b.wall;
    if (!imperialCommand(s) && links[b.target].includes(s.hq))
      b.morale = clamp(b.morale + 2);
    for (let n = 0; n < 2 && !b.outcome && b.phase === phase; n++) tick(s, b);
    if (b.outcome) continue;
    const event =
      phase !== b.phase
        ? "野战告捷，开始攻城"
        : phase && wall && !b.wall
          ? "城门已破"
          : b.morale < 30
            ? "士气低落，请速决断"
            : s.day > b.arrival && (s.day - b.arrival) % 4 === 0
              ? stage(s, b) + "战报"
              : "";
    if (event)
      (b.banner?.mission?.status === "执行中" ? log : report)(
        s,
        title +
          " · " +
          event +
          "，余 " +
          fmt(sum(b.ours)) +
          " 人，士气 " +
          b.morale +
          "。",
      );
  }
  // Open at most one tactical view once every other front has moved.
  if (!s.ending) {
    const ready = s.fronts.find(
      (b) => b.direct && !waiting.has(b) && s.day >= b.arrival,
    );
    if (ready) {
      s.fronts.splice(s.fronts.indexOf(ready), 1);
      s.battle = ready;
      report(s, describe(s, ready) + "已抵达，进入" + modes[ready.mode] + "。");
    }
  }
}

export function valid(obj: unknown): obj is Game {
  if (!obj || typeof obj !== "object") return false;
  const s = obj as Game;
  function matches(template: any, x: any): boolean {
    if (typeof template === "number")
      return Number.isSafeInteger(x) && Math.abs(x) < 1e10;
    if (Array.isArray(template))
      return (
        Array.isArray(x) &&
        x.length === template.length &&
        template.every((t, i) => matches(t, x[i]))
      );
    if (template && typeof template === "object")
      return (
        !!x && Object.keys(template).every((k) => matches(template[k], x[k]))
      );
    return typeof template === typeof x;
  }
  const { battle, log, fronts, moves, reports, ...base } = fresh();
  function validGuests(rows: Guest[], local: number, n: number) {
    return (
      Array.isArray(rows) &&
      rows.length <= s.cities.length &&
      rows.every(
        (row) =>
          matches({ home: 0, count: 0 }, row) &&
          !!s.cities[row.home] &&
          row.home !== local &&
          row.count > 0,
      ) &&
      new Set(rows.map((g) => g.home)).size === rows.length &&
      sum(rows.map((g) => g.count)) <= n
    );
  }
  // Visiting companies have variable length, unlike the fixed city roster.
  const {
    cities,
    legions,
    zones,
    conflicts,
    invasions,
    defenses,
    world,
    civil,
    counsel,
    economy,
    intel,
    house,
    chronicle,
    embassy,
    desk,
    theaters,
    careers,
    patents,
    politics,
    fiscal,
    recovery,
    revenue,
    rescues,
    authority,
    annals,
    foreign,
    schisms,
    league,
    arsenal,
    survey,
    calendar: eraCalendar,
    rivals: rivalStates,
    ...fixed
  } = base;
  if (
    !matches(fixed, s) ||
    !validTable(s.arms) ||
    !Array.isArray(s.invasions) ||
    !Array.isArray(s.defenses) ||
    !Array.isArray(s.rescues) ||
    !validReforms(s) ||
    !validAnnals(s) ||
    !validForeign(s) ||
    !validSchisms(s) ||
    s.taxGain < 0 ||
    s.taxGain > s.taxTotal ||
    s.eliteUsed.some((n) => n < 0) ||
    !Array.isArray(s.zones) ||
    !!s.zones.length !== s.regional ||
    !Array.isArray(s.legions) ||
    s.nextLegion < 1 ||
    !Array.isArray(s.cities) ||
    s.cities.length !== cities.length ||
    !s.cities.every((c, i) => {
      const { guests, ...shape } = cities[i];
      return (
        matches(shape, c) &&
        (c.outpost === undefined || c.outpost === true) &&
        validWorks(c) &&
        c.wealth >= 1 &&
        c.wealth <= 100 &&
        c.rate >= 0 &&
        c.rate <= 100 &&
        taxOrders.includes(c.taxOrder) &&
        c.lastTax >= -1 &&
        validGuests(c.guests, i, c.guards) &&
        (c.owner === s.side || !c.guests.length)
      );
    }) ||
    s.version !== SAVE_VERSION ||
    !validDifficulty(s.difficulty) ||
    (s.taxDay !== -1 &&
      (s.taxDay <= 0 || s.taxDay > s.day || s.taxDay % 30 !== 0)) ||
    s.taxTotal < 0 ||
    ![0, 7, 8].includes(s.side) ||
    s.day < s.startDay ||
    (s.startDay !== 0 &&
      (s.startDay !== SONG_START ||
        s.side !== 7 ||
        s.path !== "黄袍加身" ||
        s.story !== 3)) ||
    (s.raidOwner !== -1 && !factions[s.raidOwner]) ||
    s.points < 0 ||
    s.points > ORDERS_PER_TEN_DAYS ||
    s.cities.some(
      (c, i) =>
        c.id !== base.cities[i].id ||
        c.name !== seats[i][0] ||
        !factions[c.owner],
    ) ||
    s.cities.some(
      (c) =>
        domestic(c.owner) &&
        s.officers.find((_, i) => rebelRealm(i) === c.owner)?.honors
          .employer !== c.owner,
    ) ||
    s.officers.some(
      (o, i) =>
        o.id !== base.officers[i].id ||
        (i !== 0 && o.name !== base.officers[i].name) ||
        !styles[o.style] ||
        !validHonors(s, i) ||
        (domestic(o.honors.employer) && o.honors.employer !== rebelRealm(i)),
    ) ||
    (s.ambush !== -1 && !s.cities[s.ambush]) ||
    !Array.isArray(s.log) ||
    !s.log.every((x) => typeof x === "string") ||
    (s.event && !Object.hasOwn(events, s.event)) ||
    (s.event === "边关急报" && !s.cities[s.ambush])
  )
    return false;
  if (
    s.points < 0 ||
    s.grain < 0 ||
    s.money < 0 ||
    s.arrears < 0 ||
    s.personal < 0 ||
    s.regular < 0 ||
    s.guardLimit < 0 ||
    s.guardLimit > 999999999 ||
    s.cities.some(
      (c, i) =>
        c.imperial < 0 ||
        c.royal < 0 ||
        ((c.imperial > 0 || c.royal > 0) &&
          (c.owner !== s.side || i === capital(s))),
    ) ||
    s.story < 0 ||
    s.story > 3 ||
    s.side < 0 ||
    !s.officers[0].hired ||
    s.cities.some((c) => c.guards < 0 || c.pop < 0 || c.refugees < 0) ||
    (!held(s).length && !s.ending)
  )
    return false;
  if (
    !s.cities[s.hq] ||
    (!s.ending && s.cities[s.hq].owner !== s.side) ||
    !Array.isArray(s.reports) ||
    s.reports.length > 60 ||
    !s.reports.every((r) => typeof r === "string") ||
    s.unread < 0 ||
    s.unread > s.reports.length ||
    !Array.isArray(s.fronts) ||
    s.wars.some((w, i) => w && (s.side === i || s.truce[i] > s.day))
  )
    return false;
  if (
    !Array.isArray(s.moves) ||
    !validWorld(s) ||
    !validLeague(s) ||
    !validArsenal(s) ||
    !validStaffPetition(s) ||
    !validPolicies(s) ||
    !validCentury(s) ||
    !validCongress(s) ||
    !validSurvey(s) ||
    !sound(s) ||
    !validRivals(s) ||
    !validCalendar(s) ||
    !validEmbassy(s) ||
    !validDesk(s) ||
    !validRecords(s) ||
    !validHouse(s) ||
    !validChronicle(s) ||
    !validCivil(s) ||
    !validCounsel(s) ||
    !validEconomy(s) ||
    !validIntel(s)
  )
    return false;
  const districtsSeen = new Set<number>(),
    citySet = new Set<number>(),
    officerSet = new Set<number>(),
    districtNames = new Set<string>();
  for (const z of s.zones) {
    if (
      !matches({ id: 0, name: "", chief: 0, deputy: 0, hub: 0 }, z) ||
      z.id < 0 ||
      districtsSeen.has(z.id) ||
      !z.name.endsWith("军区") ||
      z.name.length < 3 ||
      z.name.length > 10 ||
      districtNames.has(z.name) ||
      !Array.isArray(z.cities) ||
      !z.cities.includes(z.hub) ||
      (z.deputy !== -1 && z.chief === -1)
    )
      return false;
    districtsSeen.add(z.id);
    districtNames.add(z.name);
    for (const i of z.cities) {
      if (!Number.isInteger(i) || !s.cities[i] || citySet.has(i)) return false;
      citySet.add(i);
    }
    for (const i of [z.chief, z.deputy])
      if (i !== -1) {
        if (
          i <= 0 ||
          !s.officers[i]?.hired ||
          captor(s, i) ||
          officerSet.has(i) ||
          !!civilOffice(s, s.officers[i].id) ||
          !z.cities.some((j) => s.cities[j].owner === s.side)
        )
          return false;
        officerSet.add(i);
      }
  }
  if (s.regional && citySet.size !== s.cities.length) return false;
  const sample = fresh();
  start(sample, 0, 0, 5000, 1, true);
  const { notes, arms: sampleArms, ...bt } = sample.battle!;
  const rivals = new Set<string>();
  const used = new Set<number>(),
    targets = new Set<number>();
  let historicalBattle = false;
  function reserve(i: number) {
    if (
      !Number.isInteger(i) ||
      !s.officers[i]?.hired ||
      (!historicalBattle && inactive(s, i)) ||
      used.has(i) ||
      (!historicalBattle && !!civilOffice(s, s.officers[i].id)) ||
      (!historicalBattle && captor(s, i))
    )
      return false;
    used.add(i);
    return true;
  }
  function roster(units: Unit[]) {
    return (
      Array.isArray(units) &&
      units.length > 0 &&
      units.every(
        (u) =>
          matches({ source: 0, count: 0, personal: 0 }, u) &&
          u.count > 0 &&
          u.personal >= 0 &&
          u.personal <= u.count &&
          (u.guests === undefined ||
            (u.source >= 0 && validGuests(u.guests, u.source, u.count))) &&
          (u.source === CENTRAL ||
            (isPost(u.source) &&
              !!s.cities[postCity(u.source)] &&
              u.personal === (isRoyal(u.source) ? u.count : 0)) ||
            (!!s.cities[u.source] && !u.personal)),
      )
    );
  }
  const banners = new Set<number>();
  function validBanner(a: Front | Legion, done = false) {
    const k = a.banner;
    if (
      !k ||
      !validPolicy(k.refill) ||
      !validKit(k.kit) ||
      !validMission(s, a, done) ||
      !s.regional ||
      !matches({ name: "", id: 0, enemy: 0, battles: 0, victories: 0 }, k) ||
      !k.name.trim() ||
      k.name.length > 16 ||
      k.id < 1 ||
      k.id >= s.nextLegion ||
      banners.has(k.id) ||
      !validRoll(s, k) ||
      (!(k.enemy === -1 && ("city" in a || a.defense)) && !factions[k.enemy]) ||
      k.enemy === s.side ||
      k.battles < 0 ||
      k.victories < 0 ||
      k.victories > k.battles ||
      !Array.isArray(k.deputies) ||
      k.deputies.length > 3 ||
      new Set(k.deputies).size !== k.deputies.length ||
      (k.deputies[0] ?? -1) !== a.deputy ||
      !k.deputies.slice(1).every((i) => i > 0 && a.support.includes(i))
    )
      return false;
    if (!done) banners.add(k.id);
    return done || !("ours" in a) || a.defense || s.wars[k.enemy];
  }
  function validBattle(b: Battle) {
    if (
      b?.sortie !== undefined &&
      (!isFront(b) || !b.defense || (!b.assault && !s.rescues.includes(b)))
    )
      return false;
    if (
      b?.arms !== undefined &&
      (!b.arms ||
        !validTable(b.arms.table) ||
        !validLoad(s, b) ||
        !Number.isInteger(b.arms.enemy) ||
        !factions[b.arms.enemy] ||
        !Number.isInteger(b.arms.forage) ||
        b.arms.forage < 100 ||
        b.arms.forage > 148)
    )
      return false;
    if (
      !matches(bt, b) ||
      (b.difficulty !== undefined && !validDifficulty(b.difficulty)) ||
      !s.cities[b.target] ||
      targets.has(b.target)
    )
      return false;
    targets.add(b.target);
    if (b.rival) {
      const id = s.officers.findIndex((o) => o.id === b.rival);
      if (
        id <= 0 ||
        (nativeRealm(b.rival) < 0 && defectorRealm(s, id) === undefined)
      )
        return false;
      if (!b.outcome) {
        const enemy = b.defense
          ? (b.assault?.owner ??
            s.invasions.find((r) => r.target === b.target)?.owner ??
            attacker(s, b.target))
          : s.cities[b.target].owner;
        if (
          enemy === undefined ||
          enemy === s.side ||
          service(s, id) !== enemy ||
          rivals.has(b.rival)
        )
          return false;
        rivals.add(b.rival);
      }
    }
    if (b.garrison !== undefined && (!b.defense || b.garrison !== true))
      return false;
    if (
      b.defenseBase !== undefined &&
      (!b.garrison ||
        !Number.isInteger(b.defenseBase) ||
        !s.cities[b.defenseBase] ||
        (!b.outcome && b.defenseBase !== depot(s, b.target)))
    )
      return false;
    if (!reserve(b.leader) || (b.deputy !== -1 && !reserve(b.deputy)))
      return false;
    return (
      b.deputy !== 0 &&
      [0, 1, 2].includes(b.mode) &&
      [0, 1].includes(b.phase) &&
      b.start > 0 &&
      (isFront(b) || b.start >= 1000) &&
      b.foes > 0 &&
      b.duration >= 0 &&
      [...b.order, ...b.auto].every((k) => k >= 0 && k < orders.length) &&
      [...b.ours, ...b.enemy].every((n) => n >= 0) &&
      sum(b.ours) <= b.start &&
      Array.isArray(b.notes) &&
      b.notes.every((x) => typeof x === "string")
    );
  }
  function routesValid(b: Front | Move) {
    if (!Array.isArray(b.routes)) return false;
    if (!b.routes.length) return true;
    return (
      b.routes.length >= 2 &&
      b.routes.length === b.units.length &&
      b.arrival > s.day &&
      b.routes.every(
        (r) =>
          matches({ origin: 0, arrival: 0 }, r) &&
          !!s.cities[r.origin] &&
          r.arrival > b.departed &&
          r.arrival <= b.arrival,
      ) &&
      b.routes.some((r) => r.arrival === b.arrival && r.origin === b.origin)
    );
  }
  function validFront(f: Front) {
    if (
      ![f.jointStart ?? 0, f.jointLeft ?? 0].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ) ||
      (f.jointLeft ?? 0) > (f.jointStart ?? 0)
    )
      return false;
    if (!validWatch(s, f) || !validTrain(s, f)) return false;
    if (f.defense) {
      if (
        (s.battle !== f && !s.defenses.includes(f) && !s.rescues.includes(f)) ||
        f.routes?.length ||
        f.timing !== "先到先战" ||
        f.garrison ||
        (s.battle === f && f.target !== s.ambush) ||
        (!s.rescues.includes(f) &&
          (f.departed !== s.day || f.arrival !== s.day)) ||
        !f.direct ||
        !Array.isArray(f.support) ||
        (!f.outcome && s.cities[f.target].owner !== s.side)
      )
        return false;
      const d = f.reliefDeputies;
      if (f.banner) {
        if (d !== undefined || !s.regional) return false;
      } else if (
        !Array.isArray(d) ||
        d.length > 3 ||
        new Set(d).size !== d.length ||
        (d[0] ?? -1) !== f.deputy ||
        !d.slice(1).every((i) => i > 0 && f.support.includes(i))
      )
        return false;
    } else if (f.reliefDeputies !== undefined) return false;
    if (
      !matches(
        { stance: 0, origin: 0, departed: 0, arrival: 0, direct: false },
        f,
      ) ||
      (f.banner !== undefined &&
        (!Array.isArray(f.support) ||
          !validBanner(f, !!f.outcome) ||
          (!f.defense &&
            !f.outcome &&
            s.cities[f.target].owner !== f.banner.enemy))) ||
      !roster(f.units) ||
      !routesValid(f) ||
      !timings.includes(f.timing) ||
      !matches(0, f.ahead) ||
      f.ahead < 0 ||
      f.ahead > Math.floor(f.duration / 2) ||
      !Array.isArray(f.pending) ||
      (f.pending.length > 0 && (f.timing !== "先到先战" || !!f.outcome)) ||
      !f.pending.every(
        (w, i) =>
          matches({ origin: 0, arrival: 0 }, w) &&
          !!s.cities[w.origin] &&
          w.arrival > Math.max(f.arrival, s.day + f.ahead) &&
          (!i || w.arrival >= f.pending[i - 1].arrival) &&
          roster([w.unit]),
      ) ||
      (f.start < 1000 &&
        (f.timing !== "先到先战" ||
          (!f.outcome && f.start + pendingCount(f) < 1000)))
    )
      return false;
    const n = sum(f.units.map((u) => u.count));
    return (
      n <= f.start &&
      n >= sum(f.ours) &&
      !!stances[f.stance] &&
      (f.direct || f.mode === 2) &&
      !!s.cities[f.origin] &&
      (f.defense || f.origin !== f.target) &&
      f.departed >= 0 &&
      f.departed <= s.day &&
      f.arrival >= f.departed &&
      Array.isArray(f.support) &&
      f.support.every((i) => (!f.defense || i > 0) && reserve(i))
    );
  }
  if (s.battle !== null) {
    historicalBattle = !!s.battle.outcome;
    if (!validBattle(s.battle)) return false;
    if (isFront(s.battle)) {
      if (!validFront(s.battle) || !s.battle.direct || s.battle.arrival > s.day)
        return false;
      if (s.battle.outcome && s.battle.banner) used.clear();
    } else if (
      "reliefDeputies" in s.battle ||
      "direct" in s.battle ||
      "support" in s.battle ||
      "origin" in s.battle
    )
      return false;
  }
  historicalBattle = false;
  if (
    new Set(s.rescues.map((f) => f?.target)).size !== s.rescues.length ||
    s.rescues.some((f) => s.event === "边关急报" && f?.target === s.ambush) ||
    !s.rescues.every(
      (f) =>
        f && f.defense && validBattle(f) && validFront(f) && validRescue(s, f),
    ) ||
    !s.defenses.every((f) => f && f.defense && validBattle(f) && validFront(f))
  )
    return false;
  for (const i of officerSet) {
    if (
      used.has(i) &&
      ![...s.defenses, ...s.rescues, ...(s.battle ? [s.battle] : [])].some(
        (f) =>
          f.defense &&
          (!isFront(f) || !f.banner) &&
          assigned(s, i) === district(f.target, s) &&
          (f.leader === i ||
            f.deputy === i ||
            (isFront(f) && f.support.includes(i))),
      )
    )
      return false;
    used.add(i);
  }
  if (
    !s.fronts.every(
      (f) =>
        !f.defense &&
        !f.assault &&
        validBattle(f) &&
        validFront(f) &&
        !f.outcome &&
        sum(f.ours) > 0 &&
        s.wars[s.cities[f.target].owner],
    )
  )
    return false;
  for (const a of s.legions) {
    if (
      !matches(
        { city: 0, ready: 0, departed: 0, morale: 0, leader: 0, deputy: 0 },
        a,
      ) ||
      !s.cities[a.city] ||
      (!a.wing && s.cities[a.city].owner !== s.side && capital(s) >= 0) ||
      typeof a.review !== "string" ||
      a.review.length > 90 ||
      typeof a.retreat !== "boolean" ||
      (a.leader === -1 && (a.deputy !== -1 || a.support?.length)) ||
      a.leader < -1 ||
      a.morale < 0 ||
      a.morale > 100 ||
      a.departed < 0 ||
      a.departed > s.day ||
      a.ready < a.departed ||
      !Array.isArray(a.support) ||
      !validBanner(a) ||
      !Array.isArray(a.units) ||
      (a.units.length > 0 ? !roster(a.units) : a.banner.battles === 0) ||
      !leaders(a).every(reserve) ||
      !Array.isArray(a.routes) ||
      (a.retreat && !a.routes.length)
    )
      return false;
    if (
      a.routes.length &&
      (a.routes.length !== a.units.length ||
        a.ready <= s.day ||
        !a.routes.every(
          (r) =>
            matches({ origin: 0, arrival: 0 }, r) &&
            !!s.cities[r.origin] &&
            (r.arrival > a.departed ||
              (r.arrival === a.departed && r.origin === a.city)) &&
            r.arrival <= a.ready,
        ) ||
        !a.routes.some((r) => r.arrival === a.ready))
    )
      return false;
  }
  if (
    !validTheaters(s) ||
    !validInvasions(s) ||
    !validHosts(s) ||
    !validCareers(s) ||
    !validPatents(s) ||
    !validPolitics(s) ||
    !validFiscal(s) ||
    !validRecovery(s) ||
    !validRevenue(s) ||
    !validAuthority(s)
  )
    return false;
  return s.moves.every(
    (m) =>
      matches({ origin: 0, target: 0, departed: 0, arrival: 0 }, m) &&
      ["调防", "增援", "转援", "撤军", "休整", "回营"].includes(m.kind) &&
      !!s.cities[m.origin] &&
      m.departed >= 0 &&
      m.departed <= s.day &&
      m.arrival > m.departed &&
      (isAid(m)
        ? active(s).some((f) => f.target === m.target)
        : m.target === CENTRAL || !!s.cities[m.target]) &&
      roster(m.units) &&
      (m.forward === undefined ||
        (m.forward === true &&
          m.kind === "调防" &&
          m.target >= 0 &&
          m.units.every((u) => u.source < 0))) &&
      routesValid(m) &&
      Array.isArray(m.officers) &&
      (m.kind === "调防"
        ? m.officers.length === 0
        : m.kind === "回营" ||
          (m.kind === "增援" &&
            active(s).some((f) => !!f.banner && f.target === m.target)) ||
          m.officers.length > 0) &&
      m.officers.every(reserve),
  );
}
