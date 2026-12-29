import { changeThreat } from "./league.ts";
import { submitToSong } from "./patronage.ts";
import { newTies } from "./vassal-state.ts";
import { recall } from "./vassals.ts";
import { heldBy } from "./captivity.ts";
import { realmName } from "./foreign.ts";
import { court } from "./foreign-state.ts";
import { historicalAccession } from "./foreign.ts";
import {
  type Game,
  factions as places,
  check,
  log,
  clamp,
  declareWar,
  near,
  transfer,
  CENTRAL,
  links,
  disposeOfficer,
} from "./game.ts";
import {
  type Incident,
  type Brief,
  record,
  visitors,
  scholarFrom,
  heirs,
  successor,
  unsettled,
} from "./annals.ts";
import { cash } from "./accounts.ts";
import { bond } from "./embassy.ts";
import { acquire } from "./recovery.ts";
import { inService } from "./careers.ts";
import { rulerHeld, rejoin } from "./captivity.ts";
import { courtSeat } from "./war.ts";
import { decreeMarch, proposal } from "./provinces.ts";
import { lord, lordZone, compliance, rebellionRisk } from "./authority.ts";
import { unemployed, nativeRealm, rebelRealm } from "./command.ts";
import {
  abdicate,
  designate,
  handoverError,
  palaceSuccession,
} from "./dynasty.ts";

const holds = (s: Game, i: number) => s.cities.some((c) => c.owner === i);
const governor = (s: Game, name: string) =>
  s.authority.marches.find((m) => m.lord === name && lord(s, m));
const idle = (s: Game, i: number) =>
  holds(s, i) &&
  !s.wars[i] &&
  !s.embassy.missions.some((m) => m.realm === i) &&
  !rulerHeld(s, i);
const realmOf = (s: Game, name: string) =>
  rebelRealm(s.officers.findIndex((o) => o.id === name));
const captive = (s: Game, name: string) => {
  const id = s.officers.findIndex((o) => o.id === name);
  const index = s.conflicts.findIndex(
    (w) =>
      !!w.result &&
      w.enemy === rebelRealm(id) &&
      w.generals.some((g) => g.id === id && g.action === "待处置"),
  );
  return { id, index };
};
const freshTalent = (s: Game) =>
  s.annals.refuge.find((x) => scholarFrom(x.name) > 0)?.name ??
  visitors.find((n) => scholarFrom(n) < 0 && !s.annals.joined.includes(n));
function admit(s: Game, name: string) {
  s.annals.joined.push(name);
  s.annals.refuge = s.annals.refuge.filter((r) => r.name !== name);
}
export function scholarFlight(s: Game, defeated: number, winner: number) {
  if (s.side !== 7 || holds(s, defeated)) return;
  const name = visitors.find((n) => scholarFrom(n) === defeated);
  if (
    !name ||
    s.annals.joined.includes(name) ||
    s.annals.refuge.some((v) => v.name === name)
  )
    return;
  const realm =
    winner !== s.side && holds(s, winner)
      ? winner
      : [5, 4, 3, 6, 10, 9, 1, 2].find((i) => holds(s, i));
  if (!realm) {
    admit(s, name);
    record(s, "人物", name + "随旧朝归附，入文官名册。");
    return;
  }
  s.annals.refuge.push({ name, realm });
  record(
    s,
    "人物",
    places[defeated] +
      "失国，文臣" +
      name +
      "避居" +
      places[realm] +
      "。可遣使寻访。",
  );
}
const candidates = (s: Game) =>
  s.officers
    .flatMap((o, i) =>
      i > 0 &&
      unemployed(s, i) &&
      !s.careers.files.some((p) => p.id === o.id && p.status !== "在世")
        ? [i]
        : [],
    )
    .sort((a, b) => s.officers[b].skill - s.officers[a].skill);
export function foreignAftermath(s: Game, defeated: number, winner: number) {
  if (
    s.side !== 7 ||
    holds(s, defeated) ||
    !holds(s, winner) ||
    winner === s.side
  )
    return;
  scholarFlight(s, defeated, winner);
  const id = candidates(s).find(
    (i) =>
      nativeRealm(s.officers[i].id) === defeated &&
      s.officers[i].honors.employer < 0,
  );
  if (id === undefined) return;
  const name = s.officers[id].id;
  s.annals.refuge = s.annals.refuge.filter((x) => x.name !== name);
  s.annals.refuge.push({ name, realm: winner });
  record(
    s,
    "人物",
    places[defeated] +
      "失国，" +
      name +
      "转投" +
      places[winner] +
      "，可为其领兵。",
  );
}
export function seek(s: Game) {
  const z = s.annals;
  if (
    s.side !== 7 ||
    s.event ||
    s.battle ||
    s.ending ||
    !s.points ||
    z.search ||
    z.lastSearch > s.day
  )
    return "暂不能派人寻访";
  if (s.money < 300) return "寻访需三百两";
  if (!freshTalent(s) && !candidates(s).length) return "暂时无人可访";
  s.points--;
  cash(s, "朝廷赏赐", 300);
  z.search = s.day + 15;
  z.lastSearch = s.day + 60;
  record(s, "人物", "遣使寻访在野贤才，支出三百两，十五日后复命。");
  return "";
}
function nextRuler(s: Game) {
  for (const h of heirs) {
    if (
      s.day < 180 + h.after ||
      successor(s, h.id) ||
      court(s, h.id)?.generation ||
      court(s, h.id)?.crisis ||
      !holds(s, h.id) ||
      rulerHeld(s, h.id)
    )
      continue;
    s.annals.thrones.push({ id: h.id, day: s.day });
    const text =
      places[h.id] +
      "旧主去世，" +
      h.name +
      "即位。" +
      (h.regent ? "幼主临朝，军府辅政一年。" : "新朝未稳，九十日内威望下降。");
    record(s, "列国", text);
    historicalAccession(s, h.id, text);
    log(s, text);
    break;
  }
}
export function stale(s: Game, p: Brief) {
  const k = p.key;
  if (s.side !== 7) return "国号已变";
  const realms: Partial<Record<Incident, number[]>> = {
    借道荆南: [6, 10],
    江陵变局: [6, 10],
    西川内乱: [4],
    南唐称臣: [3],
    吴越纳土: [5],
    淮南密约: [3],
    辽廷易主: [2],
  };
  if (realms[k]?.some((id) => court(s, id)?.dynasty)) return "旧朝已亡";
  if (["昭义密报", "御前议潞", "李筠回奏"].includes(k) && !governor(s, "李筠"))
    return "李筠已不再掌镇";
  if (
    k === "淮南密约" &&
    (!s.wars[realmOf(s, "李重进")] || !holds(s, 3) || s.wars[3])
  )
    return "淮南战局已变";
  if (
    (k === "借道荆南" || k === "江陵变局") &&
    (!idle(s, 6) ||
      s.truce[6] > s.day ||
      !holds(s, 10) ||
      !s.cities.some((c, i) => c.owner === 6 && near(s, i)))
  )
    return "荆南或武平局势已变";
  if (k === "西川内乱" && (!idle(s, 4) || bond(s, 4))) return "后蜀已不宜交涉";
  if (k === "南唐称臣" && (!idle(s, 3) || bond(s, 3)))
    return "南唐已有新约或战局已变";
  if (
    k === "吴越纳土" &&
    (!idle(s, 5) || bond(s, 5)?.kind !== "附庸" || s.glory < 60)
  )
    return "吴越纳土条件已变";
  if (k === "辽廷易主" && (!holds(s, 2) || !unsettled(s, 2)))
    return "辽廷局势已变";
  if (k === "烛影斧声" && (s.house.gen !== 1 || !s.house.children.length))
    return "皇位已有归属";
  if (
    k === "贤士投书" &&
    (!visitors.some((v) => v === p.ref) || s.annals.joined.includes(p.ref))
  )
    return "来人已有去处";
  if (k === "平叛善后" && captive(s, p.ref).index < 0) return "俘将已有处置";
  return "";
}
function start(s: Game, key: Incident, ref = "") {
  const z = s.annals,
    p = { key, day: s.day, ref };
  if (z.seen.includes(key) || stale(s, p)) return false;
  z.pending = p;
  z.seen.push(key);
  log(s, key + " · 请至国史裁定，限三十日。");
  return true;
}
function close(s: Game, p: Brief, detail: string, delay = 30) {
  const z = s.annals;
  z.pending = null;
  z.next = s.day + delay;
  record(s, "朝政", p.key + " · " + detail);
  log(s, p.key + " · " + detail);
}
export function reconcileHistory(s: Game) {
  const p = s.annals?.pending;
  if (!p) return;
  const reason = stale(s, p);
  if (reason) {
    if (["昭义密报", "御前议潞", "李筠回奏"].includes(p.key)) s.annals.turn = 0;
    if (p.key === "江陵变局") s.annals.passage = false;
    close(s, p, reason + "，撤议。", 5);
  } else if (s.day >= p.day + 30) {
    if (p.key === "昭义密报" || p.key === "御前议潞" || p.key === "李筠回奏")
      s.annals.turn = 0;
    if (p.key === "江陵变局") s.annals.passage = false;
    close(s, p, "逾期留中，维持原状。", 10);
  }
}
export function historyDay(s: Game) {
  if (s.side !== 7 || s.ending || s.battle || s.event) return false;
  const z = s.annals;
  if (z.since < 0) z.since = s.day - 1;
  const age = s.day - z.since;
  if (z.search && s.day >= z.search) {
    z.search = 0;
    const name = freshTalent(s),
      id = candidates(s)[0];
    if (name) {
      admit(s, name);
      record(s, "人物", name + "应访入朝，可在文官与朝廷任用。");
    } else if (id !== undefined) {
      const o = s.officers[id];
      rejoin(s, id);
      o.hired = true;
      o.loyal = 65;
      record(s, "人物", o.name + "应访归朝，等候军令。");
    } else record(s, "人物", "使者复命，此次未访得在野之才。");
    log(s, s.annals.records[0].text);
  }
  if (s.day % 30 === 0) nextRuler(s);
  reconcileHistory(s);
  if (
    z.pending ||
    s.conflicts.some((w) => w.notice) ||
    s.legions.some((l) => l.review)
  )
    return false;
  const prisoner = ["李筠", "李重进"].find((n) => captive(s, n).index >= 0);
  if (prisoner && start(s, "平叛善后", prisoner)) return true;
  if (s.wars[realmOf(s, "李重进")] && start(s, "淮南密约")) return true;
  if (s.day < z.next) return false;
  if (
    s.house.gen === 1 &&
    (s.day >= 180 + 16 * 360 || s.house.health < 30) &&
    start(s, "烛影斧声")
  )
    return true;
  if (unsettled(s, 2) && start(s, "辽廷易主")) return true;
  if (z.turn && !governor(s, "李筠")) {
    z.turn = 0;
    record(s, "朝政", "李筠不再掌镇，停议昭义军务。");
  }
  if (z.passage && stale(s, { key: "江陵变局", ref: "", day: s.day })) {
    z.passage = false;
    record(s, "列国", "荆南局势已变，取消借道。");
  }
  if (z.turn === 1 && start(s, "御前议潞")) return true;
  if (z.turn === 2 && start(s, "李筠回奏")) return true;
  if (z.passage && start(s, "江陵变局")) return true;
  if (s.house.gen === 1 && age >= 12 && start(s, "昭义密报")) return true;
  if (age >= 45 && freshTalent(s) && start(s, "贤士投书", freshTalent(s)))
    return true;
  if (age >= 90 && s.glory >= 60 && start(s, "吴越纳土")) return true;
  if (
    age >= 90 &&
    s.cities.some((c, i) => c.owner === 6 && near(s, i)) &&
    start(s, "借道荆南")
  )
    return true;
  if (age >= 150 && s.glory >= 55 && start(s, "南唐称臣")) return true;
  if (age >= 210 && !bond(s, 4) && start(s, "西川内乱")) return true;
  return false;
}
function vassal(s: Game, id: number) {
  submitToSong(s, id);
  s.embassy.pacts.push({
    realm: id,
    kind: "附庸",
    ties: newTies(),
    since: s.day,
    until: s.day + 360,
  });
  s.truce[id] = Math.max(s.truce[id], s.day + 360);
}
export function acceptLand(s: Game, id: number, all: boolean, keep = false) {
  const towns = s.cities.flatMap((c, i) =>
    c.owner === id && (all || (near(s, i) && !c.cap)) ? [i] : [],
  );
  const selected = all ? towns : towns.slice(0, 1);
  for (const i of selected) {
    const c = s.cities[i];
    if (!keep) {
      c.pop += c.guards;
      c.guards = 0;
    }
    acquire(s, i, all ? "纳土" : "割让");
  }
  if (all) {
    if (selected.length) changeThreat(s, id, 4, realmName(s, id) + "和平纳土");
    const pact = bond(s, id);
    if (pact) {
      recall(s, pact);
      s.embassy.pacts = s.embassy.pacts.filter((p) => p !== pact);
    }
    for (const p of heldBy(s, id)) p.method = "获救";
    scholarFlight(s, id, s.side);
    for (const a of s.legions)
      if (a.banner.enemy === id) {
        delete a.banner.mission;
        a.review = realmName(s, id) + "纳土，请另行调度。";
      }
  }
  return selected.map((i) => s.cities[i].name).join("、");
}
type Option = {
  title: string;
  effect: string;
  fee: number;
  blocked: string;
  run: () => string;
  own: boolean;
};
export function hearing(s: Game, p: Brief) {
  const z = s.annals,
    opts: Option[] = [];
  const add = (
    title: string,
    effect: string,
    run: () => string,
    fee = 0,
    error = "",
    own = false,
  ) =>
    opts.push({
      title,
      effect,
      run,
      fee,
      own,
      blocked:
        error ||
        (s.money < fee ? "府库不足" : !s.points ? "本旬政令已用尽" : ""),
    });
  const tell = (msg: string) => {
    record(s, "列国", msg);
    return "";
  };
  const fame = (n: number) => {
    s.glory = clamp(s.glory + n);
    return "";
  };
  const speak = (name: string, office: string) =>
    inService(
      s,
      s.officers.findIndex((o) => o.id === name),
    ) || s.civil.posts.some((x) => x.name === name)
      ? name
      : office;
  let body = "";
  const m = governor(s, "李筠"),
    o = m && lord(s, m);
  if (stale(s, p)) return { body: stale(s, p), opts };
  switch (p.key) {
    case "昭义密报": {
      const zhen = lordZone(s, m!)!;
      body =
        "密探截获一封未署名的北行书信。" +
        zhen.name +
        "节度使李筠与北汉是否已有往来，尚无实据。";
      add(
        "继续监视",
        "核验信使，戒备 −5，五日后召集朝议。",
        () => {
          m!.tension = clamp(m!.tension - 5);
          return "";
        },
        150,
      );
      add("召其入京", "急召令至，戒备 +15、忠诚 −5。五日后议其去留。", () => {
        m!.tension = clamp(m!.tension + 15);
        o!.loyal = clamp(o!.loyal - 5);
        return "";
      });
      const dest = s.cities.findIndex(
        (c) => c.name === "洛阳" && c.owner === s.side,
      );
      add(
        "调禁军戒备",
        "从京师调三千禁军驻洛阳，走正常调防路线。",
        () => transfer(s, CENTRAL, dest, 3000),
        0,
        dest < 0 || s.regular < 3000 ? "需控制洛阳且京师禁军不少于三千" : "",
      );
      add(
        "遣使安抚",
        "忠诚 +10、戒备 −10。五日后再议。",
        () => {
          o!.loyal = clamp(o!.loyal + 10);
          m!.tension = clamp(m!.tension - 10);
          return "";
        },
        400,
      );
      break;
    }
    case "御前议潞": {
      body =
        "李筠上表自陈无罪，军府却迟迟不交兵籍。忠诚 " +
        o!.loyal +
        "，戒备 " +
        m!.tension +
        "，服从 " +
        compliance(s, m!) +
        "。";
      const plan = proposal(s, m!, "武力削藩");
      add(
        speak("赵普", "中书") + " · 先发制人",
        plan.detail,
        () => decreeMarch(s, m!.zone, "武力削藩"),
        0,
        plan.error,
        true,
      );
      add(
        speak("石守信", "枢密院") + " · 整军示威",
        "整训 +4，李筠戒备 +12，十日后复议。",
        () => {
          s.drill = clamp(s.drill + 4);
          m!.tension = clamp(m!.tension + 12);
          return "";
        },
        300,
      );
      add(
        speak("范质", "礼部") + " · 招抚",
        "忠诚 +16，戒备 −18，控制 +12。十日后议交印。",
        () => {
          m!.control = Math.min(99, m!.control + 12);
          o!.loyal = clamp(o!.loyal + 16);
          m!.tension = clamp(m!.tension - 18);
          return "";
        },
        600,
      );
      add(
        speak("赵光义", "内廷") + " · 先安诸镇",
        "其余各镇戒备 −20、忠诚 +6，十日后再议。",
        () => {
          for (const x of s.authority.marches)
            if (x !== m) {
              x.tension = clamp(x.tension - 20);
              const v = lord(s, x)!;
              v.loyal = clamp(v.loyal + 6);
            }
          return "";
        },
        500,
      );
      break;
    }
    case "李筠回奏": {
      const plan = proposal(s, m!, "杯酒释兵权"),
        war = proposal(s, m!, "武力削藩");
      body =
        "军府回奏。李筠服从 " +
        compliance(s, m!) +
        "，下次查验起兵风险 " +
        rebellionRisk(s, m!) +
        "%。" +
        (plan.error ? "朝廷仍须衡量兵力。" : "李筠愿受厚赐，交回节钺。");
      add(
        "厚赐归朝",
        plan.detail,
        () => decreeMarch(s, m!.zone, "杯酒释兵权"),
        plan.cost,
        plan.error,
        true,
      );
      add(
        "下诏讨伐",
        war.detail,
        () => decreeMarch(s, m!.zone, "武力削藩"),
        0,
        war.error,
        true,
      );
      add("留镇察看", "保留军职，仍按实际忠诚及戒备查验。", () => fame(1));
      break;
    }
    case "淮南密约": {
      const id = realmOf(s, "李重进"),
        base = courtSeat(s, id),
        from = courtSeat(s, 3);
      body = "李重进遣使南唐求援，运粮船已在江口待发。";
      add(
        "截断粮道",
        "派人截获粮草一千五百石。",
        () => {
          s.grain += 1500;
          return "";
        },
        300,
      );
      const n = Math.max(
        0,
        Math.min(1500, (s.cities[from]?.guards ?? 0) - 1000),
      );
      add(
        "放行换约",
        "叛军得南唐援兵 " + n + " 人，换取与南唐九十日互不侵犯。",
        () => {
          s.cities[from].guards -= n;
          s.cities[base].guards += n;
          s.truce[3] = Math.max(s.day + 90, s.truce[3]);
          return "";
        },
        0,
        !n || base < 0 ? "援兵不足" : "",
      );
      break;
    }
    case "借道荆南":
      body = "武平局势动荡。荆南使者愿开放江陵驿路，但要求宋军不得留驻。";
      add(
        "遣使借道",
        "十日后再议过境军令，届时可选择袭取江陵。",
        () => {
          z.passage = true;
          return "";
        },
        300,
      );
      add("尊重边界", "与荆南互不侵犯九十日，声望 +4。", () => {
        s.truce[6] = s.day + 90;
        return fame(4);
      });
      break;
    case "江陵变局": {
      const i = courtSeat(s, 6);
      body =
        "江陵城门已开。若今日翻脸，守军来不及整修城防；但诸国将质疑宋廷信义。";
      add(
        "假途伐虢",
        "与荆南开战，敌都城防 −20、声望 −8。须自行出兵攻城。",
        () => {
          const err = declareWar(s, 6);
          if (err) return err;
          s.cities[i].wall = clamp(s.cities[i].wall - 20);
          return fame(-8);
        },
      );
      add("如约撤回", "军需余粮一千石归仓，声望 +6。", () => {
        s.grain += 1000;
        return fame(6);
      });
      break;
    }
    case "西川内乱": {
      const c = s.cities[courtSeat(s, 4)];
      body = "蜀中军府争权。成都来使求援，边将则请趁势而入。";
      add(
        "扶持亲宋派",
        "后蜀称臣一年，次月起纳贡。",
        () => {
          vassal(s, 4);
          return "";
        },
        1800,
        bond(s, 4) ? "已有盟约" : "",
      );
      add(
        "发兵入蜀",
        "对后蜀宣战，敌都城防 −15。",
        () => {
          const err = declareWar(s, 4);
          if (err) return err;
          c.wall = clamp(c.wall - 15);
          return "";
        },
        0,
        s.truce[4] > s.day ? "停战期内" : "",
      );
      break;
    }
    case "南唐称臣": {
      const i = s.cities.findIndex(
        (c, j) => c.owner === 3 && !c.cap && near(s, j),
      );
      body = "江南奉表，愿岁输贡赋，换取边境安宁。";
      add("准其称臣", "缔结一年附庸之约，按月纳贡。", () => {
        vassal(s, 3);
        return "";
      });
      add(
        "索取边州",
        i < 0
          ? "暂无接壤州府"
          : "接收" + s.cities[i].name + "，守军还乡，停战九十日。",
        () => {
          acceptLand(s, 3, false);
          s.truce[3] = Math.max(s.truce[3], s.day + 90);
          return "";
        },
        0,
        i < 0 || s.cities.filter((c) => c.owner === 3).length < 2
          ? "须保留南唐国土且有接壤边州"
          : "",
      );
      break;
    }
    case "吴越纳土":
      body =
        "吴越已向朝廷称臣，今愿呈上所辖 " +
        s.cities.filter((c) => c.owner === 5).length +
        " 州图籍，求以和平归附。";
      add(
        "接纳国土",
        "接管全境并启动战后治理。守军还乡，原军团请旨待命。",
        () => tell("吴越纳土，接收" + acceptLand(s, 5, true) + "。"),
        1200,
      );
      add("保留吴越", "保留原附庸条约，声望 +6。", () => fame(6));
      break;
    case "辽廷易主":
      body = "耶律贤即位，部族未定。北境诸将请示进退。";
      add(
        "乘势北伐",
        "向辽宣战，边军整训 +5。",
        () => {
          const e = declareWar(s, 2);
          if (e) return e;
          s.drill = clamp(s.drill + 5);
          return "";
        },
        0,
        s.wars[2] || s.truce[2] > s.day ? "已有战事或约期未满" : "",
      );
      add(
        "稳守北境",
        "修缮与辽接壤的州城，坚固 +8。",
        () => {
          for (const [i, c] of s.cities.entries())
            if (
              c.owner === s.side &&
              links[i].some((j) => s.cities[j].owner === 2)
            )
              c.wall = clamp(c.wall + 8);
          return "";
        },
        300,
      );
      break;
    case "烛影斧声": {
      const heir = s.house.children[0].name;
      body =
        "深夜宫门忽闭，禁卫传言有人要改写遗诏。此为本局推演。" +
        (s.house.heir
          ? "现已立" + s.house.heir + "为储。"
          : "储位未定，众说纷纭。");
      add(
        "廷议定储",
        "册立长子" + heir + "，按原有立储规则办理。",
        () => designate(s, heir),
        0,
        s.house.heir === heir ? "长子已立" : "",
        true,
      );
      add(
        "传位太子",
        "依宗室规制传位，现有军令由新主继承。",
        () => abdicate(s, s.house.heir),
        0,
        handoverError(s),
        true,
      );
      add(
        "封锁宫门",
        "军心 +5，维持当前继承安排。",
        () => {
          s.trust = clamp(s.trust + 5);
          return "";
        },
        800,
      );
      add(
        "听任禁卫",
        "宫变，禁卫拥立另一位皇子，声望 −15。",
        () => {
          palaceSuccession(s);
          return fame(-15);
        },
        0,
        s.house.children.length < 2 ? "没有其他皇子" : "",
      );
      break;
    }
    case "贤士投书":
      body = p.ref + "献治国策，自请效力。可在朝堂任中枢或知州。";
      add(
        "延请入朝",
        "加入可任用的文官名册。",
        () => {
          admit(s, p.ref);
          return "";
        },
        200,
      );
      add("婉拒来书", "暂不任用，日后仍可寻访。", () => fame(1));
      break;
    case "平叛善后": {
      const { id, index } = captive(s, p.ref);
      body = p.ref + "败后被俘。其旧部请命，诸镇都在等候朝廷裁决。";
      add("赦免归乡", "释放俘将，诸镇戒备 −10。", () => {
        const err = disposeOfficer(s, index, id, false);
        if (err) return err;
        for (const x of s.authority.marches) x.tension = clamp(x.tension - 10);
        return "";
      });
      add("流放边地", "永久离开仕途，军心 +2。", () =>
        punish(s, index, id, "流放"),
      );
      add("处决叛首", "永久除名，声望 −5，各镇戒备 +10。", () =>
        punish(s, index, id, "处决"),
      );
      add("交有司审理", "留在俘册，可在外交中尝试招降。", () => "");
      break;
    }
  }
  return { body, opts };
}

export function punish(
  s: Game,
  index: number,
  id: number,
  how: "流放" | "处决",
) {
  const w = s.conflicts[index],
    g = w?.generals.find((v) => v.id === id && v.action === "待处置");
  if (
    !g ||
    !w.result ||
    w.enemy !== rebelRealm(id) ||
    s.event ||
    s.battle ||
    s.ending ||
    !["处决", "流放"].includes(how)
  )
    return "该人不在战后叛将俘册";
  g.action = how;
  if (how === "流放") s.trust = clamp(s.trust + 2);
  else {
    s.glory = clamp(s.glory - 5);
    for (const m of s.authority.marches) m.tension = clamp(m.tension + 10);
  }
  record(s, "人物", how + "叛将" + s.officers[id].name + "。");
  return "";
}
export function rule(s: Game, key: Incident, day: number, index: number) {
  const z = s.annals,
    p = z.pending;
  if (
    !p ||
    p.key !== key ||
    p.day !== day ||
    s.battle ||
    s.event ||
    s.ending ||
    s.day >= day + 30 ||
    !Number.isInteger(index)
  )
    return "局势已变，请重新核对";
  const o = hearing(s, p).opts[index];
  if (!o || o.blocked) return o?.blocked || "该决议已经失效";
  z.pending = null;
  const error = o.run();
  if (error) {
    z.pending = p;
    return error;
  }
  if (!o.own) {
    s.points--;
    cash(s, "朝廷赏赐", o.fee);
  }
  if (key === "昭义密报") z.turn = 1;
  if (key === "御前议潞") z.turn = governor(s, "李筠") ? 2 : 0;
  if (key === "李筠回奏") z.turn = 0;
  if (key === "江陵变局") z.passage = false;
  close(
    s,
    p,
    o.title + "。" + o.effect,
    key === "昭义密报" ? 5 : key === "御前议潞" || key === "借道荆南" ? 10 : 30,
  );
  check(s);
  return "";
}
