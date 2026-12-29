import { enemyCamps, encounters, titleOf } from "./encounter.ts";
import { priorOfficers, songStaff, realmsOfFrontier } from "./frontier.ts";
import { realmName } from "./foreign.ts";
import { onThrone } from "./foreign-state.ts";
import { inactive } from "./careers.ts";
import { activeIntel } from "./intel-state.ts";
import { civilOffice } from "./civil.ts";
import {
  foreignStaff,
  service,
  historical,
  sovereigns,
  detained,
  onParole,
} from "./command.ts";
export { sovereigns };
import { type Game } from "./game.ts";
import { captor } from "./captivity.ts";
import { assigned } from "./regions.ts";

// Historical sketches are keyed by the same immutable names as the roster.
// Separate historical titles from the current campaign assignments.
export const people: Record<string, [string, string]> = {
  ...Object.fromEntries(
    songStaff.map((name, i) => [
      name,
      [
        "宋军将领",
        "本剧本中，" +
          name +
          "出身军中，" +
          [
            "为人忠厚，与同袍共战时易结交。",
            "性情骁勇，领兵进击时历练更快。",
            "行事谨慎，败退时不易重伤。",
            "长于谋划，随师学习进步较快。",
            "好胜心切，胜时进步快，败时易生嫌隙。",
          ][((priorOfficers + i) * 7) % 5],
      ] as [string, string],
    ]),
  ),
  李煜: ["南唐嗣主", "新君即位，南唐须在保境与奉表称臣之间作出取舍。"],
  周保权: ["武平幼主", "年少承袭，由军府重臣辅政。邻国或借机插手。"],
  高继冲: ["荆南嗣主", "坐守江陵，面对大国借道与兼并之险，外交进退尤为关键。"],
  刘继元: ["北汉嗣主", "领河东诸州，新朝能否立足取决于军心和外援。"],
  耶律贤: ["辽国新主", "初承大位，朝中诸部尚待整合，南境也需派遣重将留守。"],
  柴宗训: [
    "后周恭帝",
    "周世宗柴荣之子。显德六年，世宗北征归来后病逝，年幼的宗训在开封即位。朝政倚重范质等宰辅，京城的安危则系于禁军诸将。",
  ],
  刘钧: [
    "北汉皇帝",
    "原名刘承钧，承继父亲刘崇的河东基业，改元天会。他以太原为根本，北结契丹，又与南唐、后蜀互通声息，牵制中原。",
  ],
  耶律璟: [
    "辽穆宗",
    "辽太宗之子，在火神淀之变后被拥立，年号应历。后周北伐时，辽廷调兵应对，燕南州县成为两军争夺的前线。",
  ],
  李璟: [
    "南唐中主",
    "南唐烈祖李昪之子。即位后南唐一度向闽、楚扩张。淮南战败后割让江北州县，去帝号，改称江南国主。",
  ],
  孟昶: [
    "后蜀皇帝",
    "孟知祥之子，少年即位于成都。他整顿宿将把持的军政，重视文教。秦、凤等州失陷后，蜀北关隘成为保卫成都的屏障。",
  ],
  钱俶: [
    "吴越王",
    "钱氏第五位国主，以杭州为都。吴越凭海路与中原通使，沿钱塘江和东南海岸经营水军，并与南唐争夺两浙外围要地。",
  ],
  高保融: [
    "南平王",
    "高从诲之子，据江陵守长江中游。荆南地小，处在诸国往来要道上。他奉后周正朔，也曾写信劝后蜀向周称臣。",
  ],
  刘鋹: [
    "南汉皇帝",
    "刘晟之子，继位后改元大宝。南汉以广州为中心，倚重岭南山川与水路。朝中龚澄枢等近侍掌权，边将屡遭猜疑。",
  ],
  周行逢: [
    "武平军节度使",
    "朗州武陵人，早年从军，与王进逵等起兵逐走南唐军。后来据有湖南，治军严厉，军府要务多与幕僚李观象商议。",
  ],
  赵匡胤: [
    "殿前都点检",
    "出身军人之家，高平之战率军反击，后随周世宗征淮南、北伐。显德六年掌殿前军，成为幼主继位时手握禁军的重将。",
  ],
  石守信: [
    "禁军宿将",
    "开封浚仪人，早年从军，随周太祖和周世宗征战。在高平、淮南等战事中积累军功，与赵匡胤同在禁军任职。",
  ],
  王审琦: [
    "殿前将领",
    "洛阳人，善射，曾随周世宗出征淮南。他与赵匡胤交情深厚，长期在殿前军领兵。",
  ],
  赵光义: [
    "宗室",
    "赵匡胤之弟，原名匡义。陈桥前后与兄长的亲信往来密切，后来长期执掌开封府，史称宋太宗。",
  ],
  赵普: [
    "幕府谋臣",
    "字则平，早年在地方幕府任职。赵匡胤领镇时延入幕中，常与他商量军国大事，后来成为北宋宰相。",
  ],
  高怀德: [
    "骑军将领",
    "出身将门，父亲高行周久镇北方。高怀德善骑射，曾在父亲遇围时率骑兵突阵救援，后随周世宗征战。",
  ],
  张令铎: [
    "侍卫亲军将领",
    "棣州厌次人，曾随郭威平定河中。后周攻寿州时，他又率兵参加淮南战事，逐步升为禁军将领。",
  ],
  罗彦瓌: ["禁军将领", "早年从军，在高平之战中奋力作战，随后参加淮南之役。"],
  韩通: [
    "侍卫亲军将领",
    "出身行伍，先后参与河中、高平等战事。周世宗北征时，他曾带兵修筑水陆通道，是后周倚重的宿将。",
  ],
  李筠: [
    "昭义宿将",
    "本局受命镇守潞州，手握昭义军。新朝若急于收兵，须防他据险抗命。",
  ],
  王彦超: ["宿将", "本局领兵镇守大名。宜以恩信相结，先定北境，再议调任。"],
  李重进: [
    "淮南重将",
    "郭威的外甥，统领侍卫亲军多年。高平之战与淮南战事中屡掌重兵，后来镇守扬州。",
  ],
  曹彬: [
    "将领",
    "字国华，周世宗时曾奉使吴越，以不轻受馈赠闻名。后来统军南下，渡江攻取金陵。",
  ],
  潘美: [
    "将领",
    "字仲询，早年在后周任职，与赵匡胤相识。入宋后领兵南征，沿途攻克岭南州县，直抵广州。",
  ],
  李处耘: [
    "幕府武将",
    "少年时曾持弓守卫里门。后来在赵匡胤幕府任职，参与军机，入宋后与慕容延钊一同南征荆湖。",
  ],
  党进: [
    "骑军将领",
    "早年在军中以勇力见长，历仕后周与北宋。后来统领禁军骑兵，多次参加北方边防与征讨。",
  ],
  杨光义: [
    "军中故交",
    "传为赵匡胤早年的结义同伴之一。有关义社成员的记载不一，剧本采用杨光义这一姓名。",
  ],
  慕容延钊: [
    "殿前宿将",
    "太原人，高平之战立功。陈桥兵变前夕，他曾领兵先行北上，后来统军南征荆湖。",
  ],
  韩令坤: [
    "侍卫亲军将领",
    "后周攻淮南时曾率军攻取扬州，面对南唐反攻仍守住城池。陈桥前后领兵巡守北边。",
  ],
  王全斌: [
    "步军将领",
    "太原人，出身军旅，曾随周世宗攻取秦、凤等州。入宋后率北路军越过蜀道，进军成都。",
  ],
  郭进: [
    "边将",
    "深州博野人，早年投奔刘知远。入宋后久守西山一带，多次与北汉交锋，以治军严整著称。",
  ],
  张永德: [
    "禁军宿将",
    "郭威的女婿，曾掌殿前军。显德六年北征期间，殿前都点检一职由他转交赵匡胤。",
  ],
  向拱: [
    "节度使",
    "原名向训，避周恭帝名讳改名。曾随郭威征战，又在后周攻取秦、凤诸州时担任方面将领。",
  ],
  王彦升: [
    "禁军将领",
    "字光烈，善使剑，军中称王剑儿。北征时曾随张永德攻瀛州，陈桥兵变后率部先入开封。",
  ],
  赵彦徽: [
    "步军将领",
    "五代末年禁军将领。陈桥兵变之后，宋初重新安排宿卫诸军，他出任步军都指挥使。",
  ],
  范质: [
    "宰相",
    "曾为郭威掌文书，后任宰相。周世宗临终托孤，范质与王溥等辅佐新即位的幼主。",
  ],
  杨业: [
    "骑军将领",
    "善骑射，早年事北汉刘崇，受赐姓名刘继业。凭战功升任建雄军节度使，军中称杨无敌。",
  ],
  郭无为: [
    "枢密重臣",
    "早年隐居武当山，善辩论。投奔北汉后参与枢密事务，在太原朝廷中颇有影响。",
  ],
  萧思温: [
    "南京留守",
    "镇守辽南京幽州，负责燕南防务。周世宗北伐时，他领兵抵御周军，并向辽廷报告边境军情。",
  ],
  耶律休哥: [
    "契丹骑将",
    "字逊宁，契丹宗室将领。后来在高梁河之战中驰援南京，长期统领南面军务，善于以骑兵机动作战。",
  ],
  林仁肇: [
    "南唐将领",
    "建阳人，早年在闽军中任职，后归南唐。以勇力著称，号林虎子，淮南战事中曾领兵抵御后周。",
  ],
  卢绛: [
    "水军将领",
    "宜春人，字晋卿。投身南唐后以水战见长，后来在长江下游领兵，承担江防与援救金陵的任务。",
  ],
  王昭远: [
    "枢密重臣",
    "成都人，自幼在孟昶身边侍读，后参与枢密事务。宋军伐蜀时，他统兵北上，主持剑门方向的防御。",
  ],
  赵崇韬: [
    "北面招讨使",
    "后蜀宿卫将领。周军夺取秦、凤一带后，蜀廷命他出任北面招讨使，防备来自北方的进攻。",
  ],
  沈承礼: [
    "两浙将领",
    "湖州乌程人，曾掌吴越亲兵。钱俶继位后，命他主持威武军事务，又任两浙都钤辖使。",
  ],
  孙承祐: [
    "军府重臣",
    "杭州钱塘人，姐姐是钱俶的王妃。他在两浙军府任职，曾任镇海、镇东两军节度副使。",
  ],
  梁延嗣: [
    "马步军将领",
    "长安人，早年随高季兴，历事荆南数代君主，统领衙内马步军。后来曾率荆南水军出征。",
  ],
  孙光宪: [
    "掌书记",
    "长期在荆南高氏幕府掌文书，参与军政。平日留心唐末五代人物掌故，著有《北梦琐言》。",
  ],
  潘崇彻: [
    "西北面都统",
    "广州南海人，熟读兵书，曾奉命接掌桂州方面的兵马。刘鋹即位后加任西北面都统。",
  ],
  龚澄枢: [
    "内廷重臣",
    "南汉宦官，刘鋹在位时掌握内廷大权。朝政和将领任免多受其影响，外将与朝廷的关系日趋紧张。",
  ],
  张文表: [
    "衡州刺史",
    "朗州武陵人，曾与周行逢等起兵驱逐南唐将领边镐。后来出镇衡州，手握地方兵马。",
  ],
  李观象: [
    "掌书记",
    "桂州临桂人，任周行逢的掌书记。为人谨慎，深得信任，湖南军府的大小政务多由他参与决断。",
  ],
};
for (const r of realmsOfFrontier) {
  people[r.ruler] = [r.name + "首领", r.bio];
  r.staff.forEach(
    (n, i) =>
      (people[n] = [
        r.army + (i ? "副将" : "主将"),
        "剧本虚构人物。" +
          (i
            ? "在军中负责调集兵马、驰援邻城和地方守备。"
            : "统领本部兵马，守卫" + r.region + "。"),
      ]),
  );
}
people["留从效"] = [
  "清源军节度使",
  "泉州永春人。以泉、漳二州为根基，奉南唐正朔，兼与中原通使。",
];
people["张汉思"] = [
  "清源军将领",
  "随留从效据泉州。留从效病重后，曾主持泉州军政。",
];
people["陈洪进"] = [
  "清源军将领",
  "泉州仙游人，随留从效经营闽南，后来掌管泉漳，太平兴国三年献地归宋。",
];
people["王承美"] = [
  "河套骑军主将",
  "王甲之子，后随父归宋，领兵守丰州，曾率军追击契丹。剧本将其领兵时间提前。",
];
export function courtPeople(s: Game, id: number) {
  const ruler =
    id === s.side && id !== 0
      ? s.officers[0].name
      : onThrone(s, id, sovereigns[id]);
  const roster = s.officers
    .filter((o, i) =>
      id === s.side ? o.hired && !inactive(s, i) : service(s, i) === id,
    )
    .map((o) => o.name);
  const names = Array.from(
    new Set([...roster, ...(historical[id]?.split(" ") ?? [])]),
  ).filter((n) => n !== ruler);
  return { ruler, names };
}
export function posting(s: Game, id: number) {
  const o = s.officers[id];
  if (!o) return "";
  if (inactive(s, id))
    return s.careers.files.find((p) => p.id === o.id)!.status;
  const jailer = captor(s, id);
  if (jailer) return "被" + realmName(s, jailer.enemy) + "扣押";
  const ruling = s.conflicts
    .flatMap((w) => w.generals)
    .find((g) => g.id === id && (g.action === "处决" || g.action === "流放"));
  if (ruling) return "已" + ruling.action;
  if (detained(s, id)) return "被俘待处置";
  if (onParole(s, id)) return "本战已获释";
  if (!o.hired) {
    const h = [...enemyCamps(s), ...encounters(s).map((b) => b.clash!)].find(
      (h) => [h.leader, h.deputy].includes(o.id),
    );
    if (h) return titleOf(h.owner) + (h.leader === o.id ? "主将" : "副将");
    const enemy = service(s, id);
    if (enemy < 0) return "";
    const force = [
      ...s.invasions,
      ...s.defenses.map((f) => f.assault),
      s.battle?.outcome ? undefined : s.battle?.assault,
    ].find((a) => a && (a.leader === o.id || a.deputy === o.id));
    if (force)
      return (
        s.cities[force.origin].name +
        "行营" +
        (force.leader === o.id ? "主将" : "副将") +
        " · 进攻" +
        s.cities[force.target].name
      );
    const fight = [...s.fronts, ...(s.battle ? [s.battle] : [])].find(
      (b) => !b.outcome && b.rival === o.id,
    );
    if (fight)
      return (
        s.cities[fight.target].name + (fight.defense ? "出征中" : "迎战中")
      );
    if (activeIntel(s, "反间计", enemy, o.id)) return "受疑停职";
    const command = foreignStaff(s, enemy).find((x) => x.id === id);
    return command ? command.zone.name + command.role : "候命";
  }
  const office = civilOffice(s, o.id);
  if (office) return office;
  const z = assigned(s, id);
  if (z)
    return (
      z.name +
      (z.chief === id
        ? s.authority.marches.some((m) => m.zone === z.id)
          ? "节度使"
          : "主将"
        : "副将")
    );
  if (
    s.battle &&
    !s.battle.outcome &&
    (s.battle.leader === id || s.battle.deputy === id)
  )
    return s.cities[s.battle.target].name + "交战中";
  const front = [...s.fronts, ...s.legions].find((a) =>
    [a.leader, a.deputy, ...a.support].includes(id),
  );
  if (front) return front.banner?.name ?? "出征中";
  const order = s.moves.find((m) => m.officers.includes(id));
  return order?.kind ?? "麾下";
}
