import { northStart } from "./liao.ts";
import {
  priorOfficers,
  priorFactions,
  roster91,
  factions91,
} from "./frontier.ts";
import { calendar } from "./era.ts";
import {
  oldFactions,
  oldTowns,
  oldOfficers,
  oldSplit,
  hetao,
  townsBeforeHetao,
  officersBeforeHetao,
} from "./frontier.ts";
import { newRivals } from "./doctrine.ts";
import { newSurvey } from "./overview.ts";
import { newArsenal } from "./arsenal.ts";
import { newLeague } from "./league.ts";
import { newTies } from "./vassal-state.ts";
import { newSchisms } from "./schism-state.ts";
import { newForeign } from "./foreign-state.ts";
import { newAnnals } from "./annals.ts";
import { newAuthority } from "./authority.ts";
import { newMarch } from "./maneuvers.ts";
import type { Invasion } from "./invasions.ts";
import { newRevenue } from "./revenue.ts";
import { newRecovery } from "./recovery.ts";
import { newFiscal } from "./accounts.ts";
import { newPolitics } from "./politics.ts";
import { newPatents } from "./patents.ts";
import { newCareers } from "./careers.ts";
import { newArms } from "./arms.ts";
import { newTheaters } from "./theaters.ts";
import { newDesk } from "./watch.ts";
import { newEmbassy } from "./embassy.ts";
import { newChronicle } from "./chronicle.ts";
import { newHouse } from "./dynasty.ts";
import { newIntel } from "./intel-state.ts";
import { newEconomy } from "./economy.ts";
import { newCounsel } from "./deliberation.ts";
import { vacantCourt } from "./civil.ts";
import { newWorld } from "./world.ts";
import { vacantWorks, vacantReforms } from "./works.ts";
import { defaultRate } from "./finance.ts";
import { honors } from "./loyalty.ts";
import { firstApproach } from "./captivity.ts";
import { begin } from "./war.ts";
import { regions } from "./regions.ts";
import {
  post,
  royalPost,
  isRoyal,
  postCity,
  isPost,
  factions,
  fresh,
  valid,
  SAVE_VERSION,
  assignLegacyRivals,
  resumeCourt,
  type Game,
} from "./game.ts";

// These are the immutable keys present in the original release. Never derive
// them from the current atlas: a truncated save must not look like a new city.
const originalCities =
  "开封 洛阳 潞州 太原 辽州 幽州 大名 青州 徐州 寿州 金陵 杭州 江陵 襄州 兴元".split(
    " ",
  );
const originalOfficers =
  "赵匡胤 石守信 王审琦 赵光义 赵普 高怀德 张令铎 罗彦瓌 韩通 李重进 曹彬 潘美 李处耘 党进 杨光义 慕容延钊 韩令坤 王全斌 郭进 张永德 向拱 王彦升 赵彦徽 杨业 郭无为 耶律休哥 林仁肇 卢绛 钱俶 孟昶".split(
    " ",
  );

export class SaveError extends Error {}
function invalid(): never {
  throw new SaveError("存档不完整或格式异常");
}
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function upgradeRoster(rows: unknown, names: string[]) {
  if (!Array.isArray(rows) || rows.length !== names.length) invalid();
  return rows.map((row, i) => {
    if (!record(row) || row.name !== names[i]) invalid();
    return { ...row, id: names[i] };
  });
}
function fromV1(old: Record<string, unknown>) {
  return {
    ...old,
    version: 2,
    cities: upgradeRoster(old.cities, originalCities),
    officers: upgradeRoster(old.officers, originalOfficers),
  };
}

const oldRoads = [
  [0, 1],
  [0, 6],
  [0, 8],
  [0, 13],
  [0, 9],
  [1, 2],
  [1, 13],
  [1, 14],
  [2, 3],
  [2, 4],
  [2, 6],
  [3, 4],
  [4, 6],
  [4, 5],
  [5, 6],
  [5, 7],
  [6, 7],
  [6, 8],
  [7, 8],
  [8, 9],
  [8, 10],
  [8, 11],
  [9, 10],
  [9, 13],
  [10, 11],
  [10, 12],
  [12, 13],
  [12, 14],
  [13, 14],
];

function fromV2(old: Record<string, unknown>) {
  if (
    !Array.isArray(old.truce) ||
    old.truce.length !== 7 ||
    !Array.isArray(old.cities) ||
    old.cities.length !== originalCities.length
  )
    invalid();
  const model = fresh();
  const cities = old.cities;
  const target =
    old.event === "边关急报"
      ? old.ambush
      : record(old.battle) && old.battle.defense
        ? old.battle.target
        : -1;
  let raidOwner = -1;
  if (typeof target === "number" && target >= 0) {
    // The old enemy may no longer be adjacent on the new road network.
    const idx = originalCities.indexOf(cities[target]?.id);
    for (const pair of oldRoads) {
      if (!pair.includes(idx)) continue;
      const other = pair.find((j) => j !== idx)!;
      const rival = cities.find(
        (row) => row?.id === originalCities[other],
      )?.owner;
      if (rival !== old.side && old.truce[rival] <= Number(old.day)) {
        raidOwner = rival;
        break;
      }
    }
  }
  const extra = model.cities.filter((c) => !originalCities.includes(c.id));
  if (old.side === 7) for (const c of extra) if (c.owner === 0) c.owner = 7;
  const truce = [...old.truce, ...model.truce.slice(7, 11)];
  if (
    (old.ambush !== -1 && !cities[Number(old.ambush)]) ||
    (record(old.battle) && !cities[Number(old.battle.target)])
  )
    invalid();
  return {
    ...old,
    version: 3,
    cities: [...cities, ...extra],
    truce,
    raidOwner,
  };
}

function fromV3(old: Record<string, unknown>) {
  if (!Array.isArray(old.cities) || !Array.isArray(old.truce)) invalid();
  const wars = factions.slice(0, 11).map(() => false);
  let hq = old.cities.findIndex(
    (c) => c?.id === "开封" && c.owner === old.side,
  );
  if (hq < 0)
    hq = Math.max(
      0,
      old.cities.findIndex((c) => c?.owner === old.side),
    );
  const current = old.battle;
  if (current !== null && !record(current)) invalid();
  const rival =
    current && !current.outcome && !current.defense
      ? old.cities[Number(current.target)]?.owner
      : old.event === "边关急报" || (current?.defense && !current.outcome)
        ? old.raidOwner
        : -1;
  if (
    typeof rival === "number" &&
    factions[rival] &&
    rival !== old.side &&
    old.truce[rival] <= Number(old.day)
  )
    wars[rival] = true;
  return {
    ...old,
    version: 4,
    extended: false,
    hq,
    wars,
    fronts: [],
    reports: [],
    unread: 0,
    battle: current ? { ...current, deputy: -1 } : null,
  };
}

function fromV4(old: Record<string, unknown>) {
  if (!Array.isArray(old.fronts)) invalid();
  const fronts = old.fronts.map((f) => {
    if (!record(f)) invalid();
    // The V4 origin was a supply point. All troops had already been debited
    // from the imperial reserve, including any reinforcements.
    const { personal, ...battle } = f;
    return {
      ...battle,
      departed: Math.min(Number(old.day), Number(f.arrival)),
      direct: false,
      units: [{ source: -1, count: f.start, personal }],
      support: [],
    };
  });
  return { ...old, version: 5, fronts, moves: [] };
}

// V5 stores the personal component of every dispatched unit. It needs
// no reallocation, and older campaigns owe no pay for elapsed days.
function fromV5(old: Record<string, unknown>) {
  return { ...old, version: 6, arrears: 0 };
}

// V6 armies, including those already reinforced, marched as one column.
// Keep their original arrival and counts, without charging anything again.
function fromV6(old: Record<string, unknown>) {
  if (!Array.isArray(old.fronts) || !Array.isArray(old.moves)) invalid();
  const together = (f: unknown) => {
    if (!record(f)) invalid();
    return { ...f, routes: [] };
  };
  return {
    ...old,
    version: 7,
    fronts: old.fronts.map(together),
    moves: old.moves.map(together),
    battle:
      record(old.battle) && "units" in old.battle
        ? together(old.battle)
        : old.battle,
  };
}

// Keep existing orders, including partly assembled forces, on their original timetable.
function fromV7(old: Record<string, unknown>) {
  if (!Array.isArray(old.fronts)) invalid();
  function wait(f: unknown) {
    if (!record(f)) invalid();
    return { ...f, timing: "会齐再战", pending: [], ahead: 0 };
  }
  return {
    ...old,
    version: 8,
    fronts: old.fronts.map(wait),
    battle:
      record(old.battle) && "units" in old.battle
        ? wait(old.battle)
        : old.battle,
  };
}

// V8 never recorded which settled garrison soldiers once belonged to the
// imperial guard. Only columns still on the road retain that information.
function fromV8(old: Record<string, unknown>) {
  if (!Array.isArray(old.cities)) invalid();
  return {
    ...old,
    version: 9,
    guardLimit: 50000,
    autoGuard: false,
    cities: old.cities.map((c) => {
      if (!record(c)) invalid();
      return { ...c, imperial: 0 };
    }),
  };
}
// V9 merged local garrisons on arrival. Start tracking home cities now
// without guessing the provenance of any soldiers already settled.
function fromV9(old: Record<string, unknown>) {
  if (!Array.isArray(old.cities)) invalid();
  return {
    ...old,
    version: 10,
    cities: old.cities.map((c) => {
      if (!record(c)) invalid();
      return { ...c, royal: 0, guests: [] };
    }),
  };
}
// Normalize historical monetary prose without replacing names, IDs or ledger
// amounts. The source snapshot is also the player's backup.
function silverRecords(input: Record<string, unknown>) {
  const data = structuredClone(input);
  const prose = new Set([
    "log",
    "reports",
    "lines",
    "text",
    "note",
    "work",
    "detail",
    "reason",
    "result",
    "summary",
    "description",
    "message",
    "content",
    "preview",
    "situation",
    "effect",
    "brief",
    "news",
    "entry",
  ]);
  function walk(item: unknown, key: string): unknown {
    if (typeof item === "string" && prose.has(key))
      return item
        .replace(/([0-9零一二三四五六七八九十百千万亿]\s*)\u8d2f/g, "$1两")
        .replaceAll("库钱", "库银")
        .replaceAll("钱财", "白银")
        .replaceAll("现钱", "现银")
        .replaceAll("用钱 ", "用银 ")
        .replaceAll("耗钱", "耗银")
        .replaceAll("入钱 ", "入银 ");
    if (Array.isArray(item)) return item.map((x) => walk(x, key));
    if (record(item))
      for (const name of Object.keys(item)) item[name] = walk(item[name], name);
    return item;
  }
  walk(data, "");
  return data;
}
// Add a separate step for each future schema. Earlier steps must remain runnable.
const migrations: Record<
  number,
  (data: Record<string, unknown>) => Record<string, unknown>
> = {
  1: fromV1,
  2: fromV2,
  3: fromV3,
  4: fromV4,
  5: fromV5,
  6: fromV6,
  7: fromV7,
  8: fromV8,
  9: fromV9,
  // Banner records are lazy. Historical saves lack dates, commander lists and equipment ownership.
  // Unclassified prisoners from older saves are materialized on first disposition.
  // War ceilings and replacement policies are opt-in, including for wars in progress.
  // The court register is created on first use. Never grant authority retroactively.
  // Incoming invitations are recorded only after the first letter arrives.
  71: (old) => ({ ...old, version: 72 }),
  70: (old) => {
    if (
      !Array.isArray(old.wars) ||
      !Array.isArray(old.truce) ||
      old.wars.length !== old.truce.length ||
      ![factions91, factions.length].includes(old.wars.length) ||
      !Array.isArray(old.rivals) ||
      !record(old.foreign) ||
      !Array.isArray(old.foreign.courts) ||
      old.foreign.courts.length !== old.rivals.length ||
      ![15, newRivals().length].includes(old.rivals.length)
    )
      invalid();
    const extra = factions.length - old.wars.length;
    return {
      ...old,
      version: 71,
      wars: [...old.wars, ...Array(extra).fill(false)],
      truce: [...old.truce, ...Array(extra).fill(0)],
      rivals: [...old.rivals, ...newRivals().slice(old.rivals.length)],
      foreign: {
        ...old.foreign,
        courts: [
          ...old.foreign.courts,
          ...newForeign().courts.slice(old.rivals.length),
        ],
      },
    };
  },
  69: (old) => ({ ...old, version: 70 }),
  68: (old) => ({ ...old, version: 69 }),
  67: (old) => ({ ...old, version: 68 }),
  66: (old) => {
    if (
      !Array.isArray(old.wars) ||
      !Array.isArray(old.truce) ||
      old.wars.length !== old.truce.length ||
      ![priorFactions, factions.length].includes(old.wars.length)
    )
      invalid();
    const extra = factions.length - old.wars.length;
    return {
      ...old,
      version: 67,
      wars: [...old.wars, ...Array(extra).fill(false)],
      truce: [...old.truce, ...Array(extra).fill(0)],
    };
  },
  65: (old) => ({ ...old, version: 66 }),
  64: (old) => ({ ...old, version: 65 }),
  63: (old) => {
    if (!record(old.revenue)) invalid();
    return {
      ...silverRecords(old),
      version: 64,
      revenue: { ...old.revenue, lease: null },
    };
  },
  62: (old) => {
    // Saves before V0.62 have already received current defaults in step 59.
    if (
      !Array.isArray(old.wars) ||
      !Array.isArray(old.truce) ||
      !Array.isArray(old.rivals) ||
      !record(old.foreign) ||
      !Array.isArray(old.foreign.courts) ||
      old.truce.length !== old.wars.length
    )
      invalid();
    if (old.wars.length === factions.length) return { ...old, version: 63 };
    if (
      old.wars.length !== hetao ||
      old.rivals.length !== 14 ||
      old.foreign.courts.length !== 14
    )
      invalid();
    const extra = factions.length - hetao;
    return {
      ...old,
      version: 63,
      wars: [...old.wars, ...Array(extra).fill(false)],
      truce: [...old.truce, ...Array(extra).fill(0)],
      rivals: [...old.rivals, ...newRivals().slice(14)],
      foreign: {
        ...old.foreign,
        courts: [...old.foreign.courts, ...newForeign().courts.slice(14)],
      },
    };
  },
  61: (old) => ({ ...old, version: 62 }),
  60: (old) => ({ ...old, version: 61 }),
  59: (old) => {
    if (
      !Array.isArray(old.wars) ||
      ![oldFactions, factions.length].includes(old.wars.length) ||
      !Array.isArray(old.truce) ||
      old.truce.length !== old.wars.length ||
      !record(old.foreign) ||
      !Array.isArray(old.foreign.courts) ||
      !Array.isArray(old.rivals) ||
      typeof old.day !== "number" ||
      typeof old.side !== "number"
    )
      invalid();
    const extra = factions.length - old.wars.length;
    const addCourts = (rows: unknown[], all: unknown[]) => {
      if (rows.length !== 8 && rows.length !== all.length) invalid();
      return [...rows, ...all.slice(rows.length)];
    };
    return {
      ...old,
      version: 60,
      calendar: old.calendar ?? calendar(old.side, old.day),
      wars: [...old.wars, ...Array(extra).fill(false)],
      truce: [...old.truce, ...Array(extra).fill(0)],
      rivals: addCourts(old.rivals, newRivals()),
      foreign: {
        ...old.foreign,
        courts: addCourts(old.foreign.courts, newForeign().courts),
      },
    };
  },
  58: (old) => ({ ...old, version: 59, rivals: newRivals() }),
  57: (old) => ({ ...old, version: 58, survey: newSurvey() }),
  56: (old) => ({ ...old, version: 57 }),
  55: (old) => ({ ...old, version: 56, arsenal: newArsenal() }),
  // Existing relations carry over. Foreign protectorates arise only on future turns.
  54: (old) => ({ ...old, version: 55, league: newLeague() }),
  53: (old) => {
    const { world, day } = old;
    if (
      !record(world) ||
      !Array.isArray(world.relations) ||
      typeof day !== "number"
    )
      invalid();
    // Earlier saves could still hold a truce that expired between two monthly turns.
    const relations = world.relations.filter(
      (r) =>
        !(
          record(r) &&
          r.kind === "停战" &&
          typeof r.since === "number" &&
          r.until === r.since + 90 &&
          r.until <= day
        ),
    );
    return { ...old, version: 54, world: { ...world, relations } };
  },
  52: (old) => {
    if (!record(old.embassy) || !Array.isArray(old.embassy.pacts)) invalid();
    return {
      ...old,
      version: 53,
      embassy: {
        ...old.embassy,
        pacts: old.embassy.pacts.map((p) =>
          record(p) && p.kind === "附庸" ? { ...p, ties: newTies() } : p,
        ),
      },
    };
  },
  51: (old) => {
    if (
      !Array.isArray(old.wars) ||
      !Array.isArray(old.truce) ||
      old.wars.length !== old.truce.length
    )
      invalid();
    const n = old.wars.length === oldSplit ? oldFactions - oldSplit : 0;
    if (![oldSplit, oldFactions, factions.length].includes(old.wars.length))
      invalid();
    return {
      ...old,
      version: 52,
      schisms: newSchisms(),
      wars: [...old.wars, ...Array(n).fill(false)],
      truce: [...old.truce, ...Array(n).fill(0)],
    };
  },
  50: (old) => ({ ...old, version: 51, foreign: newForeign() }),
  49: (old) => ({ ...old, version: 50, annals: newAnnals() }),
  48: (old) => {
    if (!Array.isArray(old.wars) || !Array.isArray(old.truce)) invalid();
    const append = old.wars.length === oldSplit - 2;
    return {
      ...old,
      version: 49,
      authority: newAuthority(),
      wars: append ? [...old.wars, false, false] : old.wars,
      truce: append ? [...old.truce, 0, 0] : old.truce,
    };
  },
  47: (old) => ({ ...old, version: 48, startDay: 0 }),
  46: (old) => {
    if (!Array.isArray(old.invasions) || !record(old.world)) invalid();
    if (
      !old.invasions.every(
        (r) => record(r) && Array.isArray(r.columns) && r.columns.every(record),
      )
    )
      invalid();
    const seed = Number(old.world.seed);
    return {
      ...old,
      version: 47,
      invasions: old.invasions.map((r: Invasion) => ({
        ...r,
        march: newMarch(r, seed, Number(old.day)),
      })),
    };
  },
  45: (old) => {
    if (!record(old.fiscal) || !Array.isArray(old.fiscal.history)) invalid();
    function addAccounts(b: unknown) {
      if (!record(b) || !record(b.amounts)) invalid();
      return { ...b, amounts: { ...b.amounts, 官营: 0, 售粮: 0 } };
    }
    const f = old.fiscal;
    return {
      ...old,
      version: 46,
      revenue: newRevenue(),
      rescues: [],
      fiscal: {
        ...f,
        current: f.current === null ? null : addAccounts(f.current),
        history: old.fiscal.history.map(addAccounts),
      },
    };
  },
  44: (old) => ({ ...old, version: 45, recovery: newRecovery() }),
  43: (old) => ({ ...old, version: 44, fiscal: newFiscal() }),
  42: (old) => ({ ...old, version: 43, politics: newPolitics() }),
  41: (old) => ({ ...old, version: 42, patents: newPatents() }),
  40: (old) => ({ ...old, version: 41, careers: newCareers() }),
  39: (old) => ({ ...old, version: 40, arms: newArms() }),
  38: (old) => ({ ...old, version: 39, theaters: newTheaters() }),
  37: (old) => ({ ...old, version: 38, desk: newDesk() }),
  36: (old) => ({ ...old, version: 37, embassy: newEmbassy() }),
  35: (old) => ({ ...old, version: 36 }),
  34: (old) => ({ ...old, version: 35, chronicle: newChronicle() }),
  33: (old) => ({ ...old, version: 34, house: newHouse() }),
  32: (old) => ({ ...old, version: 33, intel: newIntel() }),
  31: (old) => ({ ...old, version: 32, economy: newEconomy() }),
  30: (old) => ({ ...old, version: 31, counsel: newCounsel() }),
  29: (old) => ({ ...old, version: 30, civil: vacantCourt() }),
  28: (old) => ({ ...old, version: 29 }),
  27: (old) => ({ ...old, version: 28, world: newWorld() }),
  26: (old) => ({ ...old, version: 27 }),
  25: (old) => ({ ...old, version: 26, invasions: [], defenses: [] }),
  24: (old) => ({ ...old, version: 25, difficulty: 1 }),
  23: (old) => {
    // Preserve orders spent this period. These limits belong to the two save formats.
    const remaining = old.points;
    if (
      typeof remaining !== "number" ||
      !Number.isInteger(remaining) ||
      remaining < 0 ||
      remaining > 4
    )
      invalid();
    return { ...old, version: 24, points: 100 - (4 - remaining) };
  },
  22: (old) => ({ ...old, version: 23 }),
  21: (old) => {
    if (!Array.isArray(old.cities)) invalid();
    return {
      ...old,
      version: 22,
      taxGain: 0,
      reforms: vacantReforms(),
      cities: old.cities.map((c) => {
        if (!record(c)) invalid();
        return { ...c, works: vacantWorks() };
      }),
    };
  },
  20: (old) => {
    if (!Array.isArray(old.cities)) invalid();
    // V0.22 did not distinguish a hand-entered 40% from the scenario default.
    return {
      ...old,
      version: 21,
      cities: old.cities.map((c) => {
        if (!record(c)) invalid();
        return c.rate === 40 ? { ...c, rate: defaultRate } : c;
      }),
    };
  },
  19: (old) => {
    if (!Array.isArray(old.cities)) invalid();
    const defaults = new Map(fresh().cities.map((c) => [c.id, c.wealth]));
    return {
      ...old,
      version: 20,
      taxDay: -1,
      taxTotal: 0,
      cities: old.cities.map((c) => {
        if (!record(c) || typeof c.id !== "string") invalid();
        return {
          ...c,
          wealth: defaults.get(c.id),
          rate: 40,
          taxOrder: "照常",
          lastTax: -1,
        };
      }),
    };
  },
  18: (old) => {
    if (!Array.isArray(old.legions)) invalid();
    return {
      ...old,
      version: 19,
      legions: old.legions.map((a) => {
        if (!record(a) || a.leader === -1) invalid();
        return { ...a, review: "", retreat: false };
      }),
    };
  },
  17: (old) => {
    if (
      !Array.isArray(old.officers) ||
      !Array.isArray(old.wars) ||
      old.wars.length !== 11 ||
      !Array.isArray(old.truce) ||
      old.truce.length !== 11
    )
      invalid();
    const base = fresh();
    return {
      ...old,
      version: 18,
      wars: [...old.wars, ...base.wars.slice(11)],
      truce: [...old.truce, ...base.truce.slice(11)],
      officers: old.officers.map((o) => {
        if (!record(o) || typeof o.merit !== "number") invalid();
        return { ...o, honors: honors(o.merit) };
      }),
    };
  },
  16: (old) => {
    if (!Array.isArray(old.conflicts) || typeof old.day !== "number") invalid();
    // No retroactive rolls. Even a long-held officer gets a rescue window.
    const offerDay = old.day + firstApproach;
    return {
      ...old,
      version: 17,
      conflicts: old.conflicts.map((w) => {
        if (!record(w) || !Array.isArray(w.captives)) invalid();
        return {
          ...w,
          captives: w.captives.map((p) => {
            if (!record(p)) invalid();
            return { ...p, offerDay };
          }),
        };
      }),
    };
  },
  15: (old) => {
    if (!Array.isArray(old.conflicts)) invalid();
    return {
      ...old,
      version: 16,
      conflicts: old.conflicts.map((w) => {
        if (!record(w)) invalid();
        return { ...w, captives: [] };
      }),
    };
  },
  14: (old) => ({ ...old, version: 15 }),
  13: (old) => {
    if (!Array.isArray(old.conflicts)) invalid();
    return {
      ...old,
      version: 14,
      conflicts: old.conflicts.map((w) => {
        if (!record(w)) invalid();
        return { ...w, court: [], ruling: "" };
      }),
    };
  },
  12: (old) => {
    if (
      !Array.isArray(old.wars) ||
      !Array.isArray(old.cities) ||
      typeof old.day !== "number"
    )
      invalid();
    const cities = old.cities,
      day = old.day;
    return {
      ...old,
      version: 13,
      conflicts: old.wars.flatMap((active, i) =>
        active
          ? [
              begin(
                i,
                day,
                cities.filter((c) => record(c) && c.owner === i).length,
                true,
              ),
            ]
          : [],
      ),
    };
  },
  11: (old) => ({
    ...old,
    version: 12,
    scaled: false,
    eliteUsed: [0, 0],
    zones: [],
  }),
  10: (old) => ({
    ...old,
    version: 11,
    legions: [],
    nextLegion: 1,
    regional: false,
  }),
};

// Stable IDs allow the display order to change without changing battle targets.
export function alignRoster<T extends { id: string; name: string }>(
  input: unknown,
  defaults: T[],
  required: string[],
) {
  if (!Array.isArray(input)) invalid();
  const incoming = new Map<string, Record<string, unknown>>();
  const positions = new Map(defaults.map((row, i) => [row.id, i]));
  for (const row of input) {
    if (
      !record(row) ||
      typeof row.id !== "string" ||
      !positions.has(row.id) ||
      incoming.has(row.id) ||
      typeof row.name !== "string"
    )
      invalid();
    incoming.set(row.id, row);
  }
  if (required.some((id) => !incoming.has(id))) invalid();
  return {
    rows: defaults.map((row) => {
      const saved = incoming.get(row.id);
      // Only new roster entries may use initial stats, never reset a saved stat.
      return saved ? { ...saved, name: row.name } : row;
    }),
    index: (old: unknown) => {
      if (
        typeof old !== "number" ||
        !Number.isInteger(old) ||
        old < 0 ||
        old >= input.length
      )
        invalid();
      return positions.get(input[old].id)!;
    },
  };
}

export function migrate(input: unknown): Game {
  if (
    !record(input) ||
    typeof input.version !== "number" ||
    !Number.isSafeInteger(input.version) ||
    input.version < 1
  )
    invalid();
  if (input.version > SAVE_VERSION)
    throw new SaveError("存档来自更高版本，请联网更新游戏");
  let data = input;
  for (let v = input.version; v < SAVE_VERSION; v++) {
    const step = migrations[v];
    if (!step) throw new SaveError("缺少此版本的迁移规则");
    data = step(data);
    if (data.version !== v + 1) invalid();
  }
  const model = fresh();
  const cities = alignRoster(
    data.cities,
    model.cities,
    model.cities
      .slice(
        0,
        input.version < 60
          ? oldTowns
          : input.version < 63
            ? townsBeforeHetao
            : input.version < 70
              ? northStart
              : undefined,
      )
      .map((c) => c.id),
  );
  const legacy = input.version < 15;
  // Only the sovereign changes display name. Stable IDs still bind all army orders.
  if (input.version >= 34 && Array.isArray(data.officers)) {
    const ruler = data.officers.find(
      (o) => record(o) && o.id === model.officers[0].id,
    );
    if (record(ruler) && typeof ruler.name === "string")
      model.officers[0].name = ruler.name;
  }
  const officers = alignRoster(
    data.officers,
    model.officers,
    legacy
      ? originalOfficers
      : (input.version < 60
          ? model.officers.slice(
              0,
              input.version < 49 ? oldOfficers - 2 : oldOfficers,
            )
          : model.officers.slice(
              0,
              input.version < 63
                ? officersBeforeHetao
                : input.version < 67
                  ? priorOfficers
                  : input.version < 71
                    ? roster91
                    : undefined,
            )
        ).map((o) => o.id),
  );
  const camp = (i: unknown) => (i === -1 ? -1 : cities.index(i));
  function guests(rows: unknown) {
    if (!Array.isArray(rows)) invalid();
    return rows.map((g) => {
      if (!record(g)) invalid();
      return { ...g, home: cities.index(g.home) };
    });
  }
  function units(rows: unknown) {
    if (!Array.isArray(rows)) invalid();
    return rows.map((u) => {
      if (!record(u)) invalid();
      return {
        ...u,
        ...("guests" in u ? { guests: guests(u.guests) } : {}),
        source:
          typeof u.source === "number" && isPost(u.source)
            ? (isRoyal(u.source) ? royalPost : post)(
                cities.index(postCity(u.source)),
              )
            : camp(u.source),
      };
    });
  }
  function routes(rows: unknown) {
    if (!Array.isArray(rows)) invalid();
    return rows.map((row) => {
      if (!record(row)) invalid();
      return { ...row, origin: cities.index(row.origin) };
    });
  }
  function ids(rows: unknown) {
    if (!Array.isArray(rows)) invalid();
    return rows.map(officers.index);
  }
  function waves(rows: unknown) {
    if (!Array.isArray(rows)) invalid();
    return rows.map((w) => {
      if (!record(w)) invalid();
      return { ...w, origin: cities.index(w.origin), unit: units([w.unit])[0] };
    });
  }
  const legacyOrder = input.version < 29;
  function banner(row: unknown) {
    if (!record(row)) invalid();
    const copy = { ...row };
    if (legacyOrder) delete copy.mission;
    return { ...copy, deputies: ids(row.deputies) };
  }
  if (!Array.isArray(data.legions)) invalid();
  const legions = data.legions.map((a) => {
    if (!record(a)) invalid();
    return {
      ...a,
      city: cities.index(a.city),
      units: units(a.units),
      routes: routes(a.routes),
      banner: banner(a.banner),
      leader: a.leader === -1 ? -1 : officers.index(a.leader),
      deputy: a.deputy === -1 ? -1 : officers.index(a.deputy),
      support: ids(a.support),
    };
  });
  function invasion(r: unknown) {
    if (!record(r) || !Array.isArray(r.columns)) invalid();
    return {
      ...r,
      origin: cities.index(r.origin),
      target: cities.index(r.target),
      columns: r.columns.map((c) => {
        if (!record(c)) invalid();
        return { ...c, city: cities.index(c.city) };
      }),
    };
  }
  function rebind(battle: unknown) {
    if (!record(battle)) invalid();
    return {
      ...battle,
      ...(record(battle.train) &&
      record(battle.train.convoy) &&
      Array.isArray(battle.train.convoy.path)
        ? {
            train: {
              ...battle.train,
              convoy: {
                ...battle.train.convoy,
                path: battle.train.convoy.path.map((i) => cities.index(i)),
              },
            },
          }
        : {}),
      ...(record(battle.sortie) && Array.isArray(battle.sortie.origins)
        ? {
            sortie: {
              ...battle.sortie,
              origins: battle.sortie.origins.map((i) => cities.index(i)),
            },
          }
        : {}),
      ...("clash" in battle ? { clash: invasion(battle.clash) } : {}),
      ...("assault" in battle ? { assault: invasion(battle.assault) } : {}),
      ...(legacy ? { rival: "" } : {}),
      ...("banner" in battle ? { banner: banner(battle.banner) } : {}),
      ...("defenseBase" in battle
        ? { defenseBase: cities.index(battle.defenseBase) }
        : {}),
      ...("units" in battle
        ? {
            units: units(battle.units),
            pending: waves(battle.pending),
            routes: routes(battle.routes),
            origin: cities.index(battle.origin),
            support: ids(battle.support),
            ...("reliefDeputies" in battle
              ? { reliefDeputies: ids(battle.reliefDeputies) }
              : {}),
          }
        : {}),
      target: cities.index(battle.target),
      leader: officers.index(battle.leader),
      deputy: battle.deputy === -1 ? -1 : officers.index(battle.deputy),
    };
  }
  if (
    !Array.isArray(data.rescues) ||
    !Array.isArray(data.invasions) ||
    !Array.isArray(data.defenses)
  )
    invalid();
  const invasions = data.invasions.map(invasion),
    defenses = data.defenses.map(rebind);
  const battle = data.battle === null ? null : rebind(data.battle);
  if (!Array.isArray(data.fronts) || !Array.isArray(data.moves)) invalid();
  const moves = data.moves.map((m) => {
    if (!record(m)) invalid();
    return {
      ...m,
      origin: cities.index(m.origin),
      target: camp(m.target),
      units: units(m.units),
      routes: routes(m.routes),
      officers: ids(m.officers),
    };
  });
  const fronts = data.fronts.map((f) => {
    if (!record(f)) invalid();
    return { ...rebind(f), origin: cities.index(f.origin) };
  });
  if (!Array.isArray(data.zones)) invalid();
  const officer = (i: unknown) => (i === -1 ? -1 : officers.index(i));
  const zones =
    input.version < 12 && data.regional
      ? structuredClone(regions)
      : data.zones.map((z) => {
          if (!record(z) || !Array.isArray(z.cities)) invalid();
          return {
            ...z,
            id: z.id,
            name: z.name,
            hub: cities.index(z.hub),
            cities: z.cities.map(cities.index),
            chief: officer(z.chief),
            deputy: officer(z.deputy),
          };
        });
  if (input.version < 70 && data.regional && zones.length) {
    const existing = new Set(zones.flatMap((z) => z.cities));
    const first =
      input.version < 60
        ? oldTowns
        : input.version < 63
          ? townsBeforeHetao
          : northStart;
    let next = Math.max(...zones.map((z) => Number(z.id))) + 1;
    for (const zone of regions.filter(
      (z) => z.hub >= first && !existing.has(z.hub),
    )) {
      let name = zone.name;
      for (let i = 1; zones.some((z) => z.name === name); i++)
        name = zone.name.slice(0, -2) + i + "军区";
      zones.push({ ...structuredClone(zone), id: next++, name });
    }
  }
  if (!Array.isArray(data.conflicts)) invalid();
  const towns = (a: unknown) =>
    Array.isArray(a) ? a.map(cities.index) : invalid();
  const legacySurrender = input.version < 60;
  const conflicts = data.conflicts.map((w) => {
    if (
      !record(w) ||
      !record(w.terms) ||
      !Array.isArray(w.generals) ||
      !Array.isArray(w.captives) ||
      !Array.isArray(w.court)
    )
      invalid();
    return {
      ...w,
      court: w.court.map((f) => {
        if (!record(f)) invalid();
        return {
          ...f,
          ...(legacySurrender && w.envoy === "投降" ? { level: 0 } : {}),
          city: cities.index(f.city),
          escape: f.escape === -1 ? -1 : cities.index(f.escape),
        };
      }),
      gained: towns(w.gained),
      lost: towns(w.lost),
      terms: {
        ...w.terms,
        take: towns(w.terms.take),
        give: towns(w.terms.give),
      },
      captives: w.captives.map((p) => {
        if (!record(p)) invalid();
        return {
          ...p,
          id: officers.index(p.id),
          city: cities.index(p.city),
          swap: officer(p.swap),
        };
      }),
      generals: w.generals.map((g) => {
        if (!record(g)) invalid();
        return { ...g, id: officers.index(g.id) };
      }),
    };
  });
  if (!record(data.world) || !Array.isArray(data.world.news)) invalid();
  const world = {
    ...data.world,
    news: data.world.news.map((e) => {
      if (!record(e)) invalid();
      return { ...e, city: e.city === -1 ? -1 : cities.index(e.city) };
    }),
  };
  if (!record(data.embassy) || !Array.isArray(data.embassy.pacts)) invalid();
  const embassy = {
    ...data.embassy,
    pacts: data.embassy.pacts.map((p) => {
      if (!record(p)) invalid();
      if (!record(p.ties) || !record(p.ties.guard)) return p;
      const d = p.ties.guard;
      return {
        ...p,
        ties: {
          ...p.ties,
          guard: {
            ...d,
            origin: cities.index(d.origin),
            seat: cities.index(d.seat),
          },
        },
      };
    }),
  };
  if (!Array.isArray(data.rivals)) invalid();
  const rivals = data.rivals.map((v) => {
    if (!record(v)) invalid();
    return "host" in v ? { ...v, host: invasion(v.host) } : v;
  });
  // Preserve completed unification without granting additional troops.
  const priorTowns =
    input.version < 60
      ? oldTowns
      : input.version < 63
        ? townsBeforeHetao
        : northStart;
  const unified =
    input.version < 70 &&
    data.extended &&
    (data.ending === "天下一统" ||
      data.ending === "四海安宁" ||
      (record(data.recovery) && data.recovery.peace)) &&
    typeof data.side === "number" &&
    Array.isArray(data.cities) &&
    data.cities.every((c) => record(c) && c.owner === data.side);
  // If Liao fell before the expansion, follow the holder of its old seat.
  // No new troops for an annexation or a completed campaign.
  const oldSeat = cities.rows[5];
  if (!("owner" in oldSeat)) invalid();
  const former = oldSeat.owner;
  const annexed =
    input.version < 70 &&
    !cities.rows
      .slice(0, northStart)
      .some((c) => "owner" in c && c.owner === 2);
  const result = {
    ...data,
    rivals,
    embassy,
    world,
    invasions,
    defenses,
    rescues: data.rescues.map(rebind),
    conflicts,
    zones,
    legions,
    moves,
    fronts,
    hq: cities.index(data.hq),
    cities: cities.rows.map((c, i) => ({
      ...c,
      ...(annexed && i >= northStart ? { owner: former, guards: 0 } : {}),
      ...(unified && i >= priorTowns ? { owner: data.side, guards: 0 } : {}),
      guests: guests("guests" in c ? c.guests : undefined),
    })),
    officers: officers.rows,
    battle,
    ambush: data.ambush === -1 ? -1 : cities.index(data.ambush),
  };
  if (!valid(result)) invalid();
  if (input.version < 27 && result.side) {
    resumeCourt(result);
    if (!valid(result)) invalid();
  }
  if (legacy) {
    assignLegacyRivals(result);
    if (!valid(result)) invalid();
  }
  return result;
}

export function decode(raw: string): Game {
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    invalid();
  }
  return migrate(obj);
}
