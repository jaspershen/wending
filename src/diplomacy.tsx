import { InvitationCard } from "./invitation-card.tsx";
import { useSubpage } from "./navigation.tsx";
import { batches, screen, canAbsorb } from "./prisoners.ts";
import {
  strength,
  profile,
  attackBonus,
  mixedXp,
  rank,
  ranks,
} from "./service-roll.ts";
import { forceRatings, readiness, staffOf } from "./ratings.ts";
import { shortStats } from "./ratings-view.tsx";
import { dual } from "./era.ts";
import { LeagueLink, LeagueDesk } from "./league-view.tsx";
import { warning } from "./patronage.ts";
import { VassalLink } from "./vassal-view.tsx";
import { SchismLink } from "./schisms-view.tsx";
import { CourtsLink } from "./foreign-view.tsx";
import { realmName } from "./foreign.ts";
import { punish } from "./events.ts";
import { onThrone } from "./foreign-state.ts";
import { pendingTowns, indexOfTown } from "./recovery.ts";
import { tiesToCourt } from "./careers.ts";
import { speakers } from "./special.ts";
import { SpecialCouncil } from "./special-view.tsx";
import { Embassy } from "./embassy-view.tsx";
import { SpyLink } from "./spy-desk.tsx";
import { ForeignTies, WorldDesk } from "./world-view.tsx";
import {
  defectionChance,
  prestige,
  rulerHeld,
  offers,
  heldBy,
  recruitChance,
  ransom,
  talkChance,
  treatyCost,
} from "./captivity.ts";
import { domestic, rebelRealm, sovereigns } from "./command.ts";
import { useState } from "react";
import { Crown, ScrollText, Swords, Flag, Handshake } from "lucide-react";
import {
  fmt,
  fieldCounts,
  factions,
  council,
  declareWar,
  decideRuler,
  disposeOfficer,
  recoverOfficer,
  refuse,
  settleWar,
  capital,
  payroll,
  styles,
  type Game,
} from "./game.ts";
import {
  capturedRuler,
  needsRuling,
  courtPressure,
  border,
  leverage,
  ongoing,
  pending,
  price,
  proposal,
  remaining,
  termsError,
  whitePeace,
  type Terms,
  type Conflict,
} from "./war.ts";
import { inks, realms } from "./realms.ts";
import { bases, district } from "./regions.ts";

type Props = {
  s: Game;
  update: (
    effect: (g: Game) => void | string,
    msg?: string,
    close?: boolean,
  ) => void;
};
type Detail = Props & {
  recover?: (id: string) => void;
  w: Conflict;
  back: () => void;
};
const towns = (s: Game, ids: number[]) =>
  ids.map((i) => s.cities[i].name).join("、") || "无";
const cashText = (n: number) =>
  n === 0 ? "互不赔款" : (n > 0 ? "获赔 " : "赔付 ") + fmt(Math.abs(n)) + " 两";
const caption = (w: Conflict) =>
  w.result === "攻灭"
    ? domestic(w.enemy)
      ? "叛乱已平"
      : "攻灭全境"
    : w.result === "受降"
      ? domestic(w.enemy)
        ? "叛军归降"
        : "举国投降"
      : w.result === "议和"
        ? "签订和约"
        : w.result === "他国吞并"
          ? "他国吞并"
          : w.result === "失国"
            ? "我方失国"
            : "交战中";
function Banner({ s, w }: { s: Game; w: Conflict }) {
  return (
    <div className="accord-banner">
      <div>
        <strong>
          {domestic(w.enemy)
            ? "平叛 · " + sovereigns[w.enemy]
            : realmName(s, w.enemy) + "之战"}
        </strong>
        <b>{w.result ? caption(w) : w.envoy ? "遣使" + w.envoy : "交战中"}</b>
      </div>
      <span>
        {dual(s, w.started)} 至 {w.result ? dual(s, w.ended) : "今日"}
      </span>
      <div className="accord-stats">
        <span>
          历时 <b>{(w.result ? w.ended : s.day) - w.started + 1} 日</b>
        </span>
        <span>
          胜 <b>{w.wins}</b>
        </span>
        <span>
          败 <b>{w.defeats}</b>
        </span>
        <span>
          撤 <b>{w.retreats}</b>
        </span>
      </div>
      {w.partial && <span>旧档续战 · 自升级日统计，含当时未结算的战斗。</span>}
    </div>
  );
}
function Ledger({ s, w }: { s: Game; w: Conflict }) {
  const paid = w.captives.reduce((n, p) => n + p.paid, 0);
  return (
    <div className="front-card ledger">
      <div className="accord-pair">
        <span>
          我军伤亡 <b>{fmt(w.ours)}</b>
        </span>
        <span>
          敌军伤亡 <b>{fmt(w.theirs)}</b>
        </span>
      </div>
      <div className="accord-pair">
        <span>
          俘获士卒 <b>{fmt(w.prisoners)}</b>
        </span>
        <span>
          俘获将领 <b>{w.generals.length}</b>
        </span>
      </div>
      {!!w.captives.length && (
        <small>
          我将被俘 {w.captives.length} 人次 · 投敌{" "}
          {w.captives.filter((p) => p.method === "投敌").length} 人次 · 仍在押{" "}
          {w.captives.filter((p) => !p.method).length} 人 · 赎金 {fmt(paid)} 两
        </small>
      )}
      <small>俘虏另计，伤亡按已结算战斗统计。</small>
      <p>
        <b>新得 {w.gained.length} 州</b>　{towns(s, w.gained)}
      </p>
      <p>
        <b>失去 {w.lost.length} 州</b>　{towns(s, w.lost)}
      </p>
      <p>
        缴获 {fmt(w.loot)} 两、{fmt(w.grain)} 石粮
        <br />
        战场耗粮 {fmt(w.spent)} 石 · 守城与后勤用银 {fmt(w.expense)} 两
      </p>
      {w.result && (
        <p className="net">
          战事净收支　{fmt(w.loot + w.terms.cash - w.expense - paid)} 两 ·{" "}
          {fmt(w.grain - w.spent)} 石
        </p>
      )}
    </div>
  );
}
function Rescue({ s, w, update, slot }: Props & { w: Conflict; slot: number }) {
  const [selected, select] = useState(-1);
  const p = w.captives[slot],
    o = s.officers[p.id],
    price = ransom(s, p.id),
    options = offers(s, w.enemy);
  const index = s.conflicts.indexOf(w);
  const swap = options.some((g) => g.id === selected)
    ? selected
    : (options[0]?.id ?? -1);
  const wait = p.retry - s.day;
  function act(method: "谈判" | "赎回" | "换俘") {
    if (
      method === "赎回" &&
      !confirm("支付 " + fmt(price) + " 两赎回" + o.name + "？")
    )
      return;
    if (
      method === "换俘" &&
      !confirm("送还" + s.officers[swap].name + "，换回" + o.name + "？")
    )
      return;
    update((g) => recoverOfficer(g, index, slot, method, swap));
  }
  return (
    <div className="front-card rescue">
      <div className="accord-pair">
        <strong>
          {o.name} · 统率 {o.skill}
        </strong>
        <b>
          {p.method === "投敌"
            ? "改投" + realmName(s, w.enemy)
            : p.method
              ? p.method + "归队"
              : "我方被俘"}
        </b>
      </div>
      <small>
        {shortStats(s, p.id)}
        <br />
        {dual(s, p.day)} · {s.cities[p.city].name}之战 · {realmName(s, w.enemy)}
        {p.method ? "" : "扣押中"}
        {p.paid > 0
          ? " · 已付 " + fmt(p.paid) + " 两"
          : p.swap >= 0
            ? " · 送还" + s.officers[p.swap].name
            : ""}
      </small>
      {p.method === "投敌" && (
        <small>
          {dual(s, p.offerDay)}接受
          {onThrone(s, w.enemy, sovereigns[w.enemy])}劝降。
          {p.returned ? "后已重归麾下。" : "须重新俘获，方可招降。"}
        </small>
      )}
      {!p.method && (
        <>
          <div className="turn-risk">
            <div className="accord-pair">
              <b>投敌风险</b>
              <strong>
                {rulerHeld(s, w.enemy)
                  ? "劝降暂停"
                  : defectionChance(s, w.enemy, p) + "%"}
              </strong>
            </div>
            <small>
              对我忠诚 {o.loyal} · 我方声望 {s.glory} · 本朝人缘{" "}
              {tiesToCourt(s, p.id)}
            </small>
            <small>
              {onThrone(s, w.enemy, sovereigns[w.enemy])}声望{" "}
              {prestige(s, w.enemy)} · 已扣押 {s.day - p.day} 日
            </small>
            <small>
              {rulerHeld(s, w.enemy)
                ? "敌君被俘，暂不能劝降。"
                : (p.offerDay > s.day ? dual(s, p.offerDay) : "明日") +
                  "劝降，遭拒后每 20 日再试。"}
            </small>
          </div>
          <small>
            府库 {fmt(s.money)} 两 · 政令 {s.points} · 谈判成功率{" "}
            {talkChance(s, w, p)}%
          </small>
          <div className="tabs">
            <button
              disabled={wait > 0 || !s.points}
              onClick={() => act("谈判")}
            >
              谈判 · {wait > 0 ? wait + " 日后" : "1 政令"}
            </button>
            <button
              className="teal"
              disabled={s.money < price}
              onClick={() => act("赎回")}
            >
              赎回 · {fmt(price)} 两
            </button>
          </div>
          {wait > 0 ? (
            <small className="refusal">
              对方拒绝放人，{dual(s, p.retry)}可再谈，仍可赎回或换俘。
            </small>
          ) : (
            <small>
              声望、战局和在押天数影响谈判。谈判不付赎金，失败后等十日再谈。
            </small>
          )}
          {swap >= 0 ? (
            <div className="field-action">
              <select
                aria-label={"换回" + o.name + "的俘将"}
                value={swap}
                onChange={(e) => select(+e.target.value)}
              >
                {options.map((g) => (
                  <option key={g.id} value={g.id}>
                    送还{s.officers[g.id].name} · 统 {s.officers[g.id].skill}
                  </option>
                ))}
              </select>
              <button onClick={() => act("换俘")}>换俘</button>
            </div>
          ) : (
            <small>尚无{realmName(s, w.enemy)}俘将可交换。</small>
          )}
        </>
      )}
    </div>
  );
}
function Soldiers({ s, w, update }: Props & { w: Conflict }) {
  const rows = [...batches(w)].sort((a, b) => b.xp - a.xp);
  const [selected, pick] = useState(""),
    [amount, set] = useState<string | null>(null),
    [dest, station] = useState("");
  const key = (r: (typeof rows)[number]) => r.source + "-" + r.xp;
  const row = rows.find((r) => key(r) === selected) ?? rows[0];
  const left = row.count,
    n = amount === null ? left : Number(amount),
    ok = Number.isSafeInteger(n) && n > 0 && n <= left;
  const units = s.legions.filter((a) => canAbsorb(s, a)),
    baseIds = bases(s);
  const target =
    dest || (units.length ? "军" + units[0].banner.id : "州" + capital(s));
  const a = units.find((x) => "军" + x.banner.id === target);
  const base = baseIds.find((i) => "州" + i === target);
  const old = a ? profile(s, a).xp : 0;
  const next = a && ok ? mixedXp(strength(a), old, n, row.xp) : old;
  const estimate = () => {
    if (!a || !ok) return;
    const counts = fieldCounts(a);
    counts[2] += n;
    const projected = readiness(s, staffOf(a), counts, a.morale, next);
    return (
      <div className="prize-power">
        军团战斗力　{fmt(forceRatings(s, a).power)} → {fmt(projected.power)}
      </div>
    );
  };
  function act(hire: boolean) {
    if (!ok) return;
    if (!hire && !confirm("遣散" + row.source + " " + fmt(n) + " 人归乡？"))
      return;
    if (
      hire &&
      base !== undefined &&
      row.xp &&
      !confirm("编入城防军将按普通州兵重新编练，原有经验不保留。确认收编？")
    )
      return;
    update(
      (g) =>
        screen(
          g,
          s.conflicts.indexOf(w),
          row.source,
          row.xp,
          n,
          !hire
            ? { kind: "遣散" }
            : a
              ? { kind: "军团", id: a.banner.id }
              : { kind: "军区", id: base ?? -1 },
        ),
      hire ? "已收编 " + fmt(n) + " 人" : "已遣散 " + fmt(n) + " 人",
    );
    set(null);
  }
  return (
    <section className="prize-list">
      <strong>降卒名册 · 按战力排列</strong>
      <small>以城防军为 100%，按原部队、军阶和军备估算。战时可分批处置。</small>
      {rows.map((r) => (
        <button
          className="prize-row"
          key={key(r)}
          aria-pressed={r === row}
          onClick={() => {
            pick(key(r));
            set(null);
          }}
        >
          <span>
            {r.source}
            {r.source === "旧档未详" ? "" : " · " + ranks[rank(r.xp)]}
          </span>
          <b>战力 {100 + attackBonus(r.xp)}%</b>
          <small>
            {fmt(r.count)} 人 · 经验 {attackBonus(r.xp)}
          </small>
          <i>{r === row ? "已选" : "选择"}</i>
        </button>
      ))}
      <label>
        人数
        <input
          aria-label="处置人数"
          type="number"
          inputMode="numeric"
          min={1}
          max={left}
          value={amount ?? String(left)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => set(e.target.value)}
        />
        <button onClick={() => set(null)}>全部</button>
      </label>
      <label>
        编入
        <select
          aria-label="收编去向"
          value={target}
          onChange={(e) => station(e.target.value)}
        >
          {units.map((a) => (
            <option key={a.banner.id} value={"军" + a.banner.id}>
              军团 · {a.banner.name} · {fmt(strength(a))} 人
            </option>
          ))}
          {baseIds.map((i) => (
            <option key={i} value={"州" + i}>
              城防 · {district(i, s).name} · {s.cities[i].name}
            </option>
          ))}
        </select>
      </label>
      {ok ? (
        <>
          {estimate()}
          <div>
            {a
              ? "军团进攻加成　+" +
                attackBonus(old) +
                "% → +" +
                attackBonus(next) +
                "%"
              : "编入城防军重新编练，不保留经验。"}
          </div>
          <small>
            {a ? "保留经验，按人数加权。" : "可选驻定军团保留经验。"}
            按城防军计饷，每日增支 {fmt(payroll(s, n) - payroll(s))} 两。
          </small>
        </>
      ) : (
        <small>请核对人数。</small>
      )}
      <div className="tabs">
        <button disabled={!ok} onClick={() => act(false)}>
          遣散归乡
        </button>
        <button
          className="teal"
          disabled={!ok || (!a && base === undefined)}
          onClick={() => act(true)}
        >
          {a ? "改编入团" : "收编士卒"}
        </button>
      </div>
    </section>
  );
}
function Captives({ s, w, update }: Props & { w: Conflict }) {
  const index = s.conflicts.indexOf(w),
    left = remaining(w);
  return (
    <>
      {w.captives
        .map((p, i) => ({ p, i }))
        .sort((a, b) => Number(!!a.p.method) - Number(!!b.p.method))
        .map(({ i }) => (
          <Rescue key={i} s={s} w={w} slot={i} update={update} />
        ))}
      {(w.prisoners > 0 || !!w.generals.length) && (
        <div className="front-card">
          <strong>
            敌方俘虏 ·{" "}
            {w.generals.some((g) => g.action === "待处置") || left > 0
              ? "待处置"
              : "已办结"}
          </strong>
          <small>
            降卒待处置 {fmt(left)} 人 · 已收编 {fmt(w.enlisted)} 人 · 已遣散{" "}
            {fmt(w.freed)} 人
          </small>
          {left > 0 && <Soldiers s={s} update={update} w={w} key={index} />}
          {w.generals.map((g, entry) => {
            const o = s.officers[g.id],
              wait = (g.retry ?? 0) - s.day;
            const releaseText = !w.result
              ? "本战不再领兵。"
              : s.cities.some((c) => c.owner === w.enemy)
                ? "他将返回故国。"
                : "他将归野。";
            return (
              <div className="persuade" key={entry}>
                <div className="accord-pair">
                  <b>
                    {o.name} · {styles[o.style]}
                  </b>
                  <small>统率 {o.skill}</small>
                </div>
                <small>{shortStats(s, g.id)}</small>
                {g.action === "待处置" ? (
                  <>
                    <small>
                      原主忠诚 {o.loyal} · 我方声望 {s.glory} · 本朝人缘{" "}
                      {tiesToCourt(s, g.id)} · 招降成功率{" "}
                      <b>{recruitChance(s, w, g.id)}%</b>
                    </small>
                    {wait > 0 ? (
                      <small className="refusal">
                        {o.name}拒绝归降，{dual(s, g.retry!)}可再试。
                      </small>
                    ) : (
                      <small>
                        原主忠诚越低、我方声望越高、战局越有利，越容易归降。失败后等十日再试。
                      </small>
                    )}
                    <div className="tabs">
                      <button
                        onClick={() => {
                          if (confirm("释放" + o.name + "？" + releaseText))
                            update((game) =>
                              disposeOfficer(game, index, g.id, false),
                            );
                        }}
                      >
                        释放
                      </button>
                      <button
                        className="teal"
                        disabled={capital(s) < 0 || wait > 0}
                        onClick={() =>
                          update((game) =>
                            disposeOfficer(game, index, g.id, true),
                          )
                        }
                      >
                        {wait > 0 ? wait + " 日后再试" : "招降"}
                      </button>
                    </div>
                    {w.result && w.enemy === rebelRealm(g.id) && (
                      <div className="tabs">
                        {(["流放", "处决"] as const).map((k) => (
                          <button
                            key={k}
                            onClick={() => {
                              if (
                                confirm(
                                  k +
                                    o.name +
                                    "后不可再任用。" +
                                    (k === "处决"
                                      ? "声望 −5，各镇戒备 +10。"
                                      : "军心 +2。") +
                                    "确定？",
                                )
                              )
                                update((game) => punish(game, index, g.id, k));
                            }}
                          >
                            {k}叛将
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <strong>
                    {g.action === "转投"
                      ? "曾归降，后改换阵营"
                      : g.action === "收编"
                        ? "已招降 · 初始忠诚 55"
                        : g.action === "交换"
                          ? "已换俘送还"
                          : g.action === "处决" || g.action === "流放"
                            ? "已" + g.action
                            : "已释放"}
                  </strong>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
function Throne({ s, w, update }: Props & { w: Conflict }) {
  const last = w.court.at(-1);
  if (!last) return null;
  const captive = capturedRuler(w),
    enemy = realmName(s, w.enemy),
    { reserves, limit, capitulate, holding, needed, net } = courtPressure(s, w);
  const name = s.cities[last.city].name;
  return (
    <div className="front-card court-news">
      <strong>
        <Crown size={17} />
        {name}陷落 · {enemy}国主{captive ? "被俘" : "突围"}
      </strong>
      {!captive && (
        <p>
          国主转往{s.cities[last.escape].name}
          {w.result ? "。" : "，在此设行都，可继续追击。"}
        </p>
      )}
      {captive && !w.result && (
        <>
          <p>
            破城余部 {fmt(last.force)} 人 · 敌方余兵 {fmt(reserves)} 人
          </p>
          <small>
            {capitulate
              ? "敌军无力救驾，群臣愿奉表归降。"
              : leverage(s, w).surrender
                ? "敌境已大部陷落，群臣愿降。"
                : "各州仍在抵抗。" +
                  (reserves <= limit
                    ? "余兵未超过迫降上限（" + fmt(limit) + " 人）。"
                    : "还须将敌方余兵削减至 " + fmt(limit) + " 人以内。") +
                  (!holding
                    ? (w.wins <= w.defeats ? "战绩须胜多败少。" : "") +
                      (net < needed
                        ? "须净夺至少 " +
                          needed +
                          " 州（现 " +
                          net +
                          "），还差 " +
                          (needed - net) +
                          " 州。"
                        : "") +
                      (leverage(s, w).cities > w.initial - needed
                        ? "敌方至多可保留 " + (w.initial - needed) + " 州。"
                        : "")
                    : "")}
            若议和，签约时送还国主。
          </small>
        </>
      )}
      {captive && w.result === "议和" && <p>和约生效，国主已送还。</p>}
      {captive && w.result === "他国吞并" && <p>故国已亡，国主获释。</p>}
      {captive && w.result === "失国" && <p>我方失国，国主获释。</p>}
      {needsRuling(w) && (
        <>
          <small>故主已解送军前，请裁定去留。</small>
          <div className="tabs">
            {(["安置京师", "准予归隐"] as const).map((choice) => (
              <button
                key={choice}
                onClick={() => {
                  if (confirm("对" + enemy + "故主下令" + choice + "？"))
                    update((g) =>
                      decideRuler(g, s.conflicts.indexOf(w), choice),
                    );
                }}
              >
                {choice}
              </button>
            ))}
          </div>
        </>
      )}
      {w.ruling && <p>故主处置 · {w.ruling}</p>}
      {w.court.length > 1 && (
        <small>
          追击路线　{w.court.map((f) => s.cities[f.city].name).join(" → ")}
        </small>
      )}
    </div>
  );
}

function Summary({ s, w, update, back, recover }: Detail) {
  const townsToTreat = pendingTowns(s).filter(
    (t) =>
      w.gained.includes(indexOfTown(t)) &&
      t.former === w.enemy &&
      t.since >= w.started &&
      t.since <= w.ended,
  );

  const t = w.terms;
  return (
    <section className="relations pact">
      <Banner s={s} w={w} />
      <Throne s={s} w={w} update={update} />
      {w.result === "议和" ? (
        <div className="front-card">
          <strong>
            {w.initiator}遣使 · {cashText(t.cash)}
          </strong>
          <p>
            停战 {t.days} 日，至{dual(s, w.ended + t.days)}。
          </p>
          {t.returnAll && <p>对方按约放还全部我方被俘将领。</p>}
          {!!t.take.length && <p>对方割让　{towns(s, t.take)}</p>}
          {!!t.give.length && <p>我方割让　{towns(s, t.give)}</p>}
        </div>
      ) : (
        <p>
          {w.result === "受降"
            ? "对方奉表归降，余下州府全部接管，守军列入俘册。"
            : w.result === "攻灭"
              ? domestic(w.enemy)
                ? "叛军最后一州已收复，可在下方处置俘虏。"
                : "敌国最后一州已攻克，其政权覆灭。"
              : w.result === "他国吞并"
                ? (factions[
                    s.world.news.find(
                      (e) => e.kind === "吞并" && e.b === w.enemy,
                    )?.a ?? -1
                  ] ?? "他国") +
                  "取得敌国最后一州，我军结束作战。在押我将归队。"
                : "我方最后一州失守。"}
        </p>
      )}
      {!!townsToTreat.length && recover && !s.ending && !s.event && (
        <button
          className="wide"
          onClick={() => {
            if (w.notice) back();
            recover(townsToTreat[0].city);
          }}
        >
          战后治理 · {townsToTreat.length} 州待治
        </button>
      )}
      {w.notice &&
        s.legions.some((a) => a.review && a.banner.enemy === w.enemy) && (
          <p className="order-request">
            军令待决 ·{" "}
            {s.legions
              .filter((a) => a.review && a.banner.enemy === w.enemy)
              .map((a) => a.banner.name)
              .join("、")}
            保留建制。收阅后可逐一决定留驻、改派或解散。
          </p>
        )}
      <Ledger s={s} w={w} />
      {(w.captives.length > 0 || w.prisoners > 0 || w.generals.length > 0) && (
        <Captives s={s} w={w} update={update} />
      )}
      {w.notice && (
        <button className="wide teal" onClick={back}>
          收阅 · 存入战史
        </button>
      )}
    </section>
  );
}
function Parley({ s, w, update, back }: Detail) {
  const enemy = w.enemy,
    name = realmName(s, enemy),
    ask = proposal(s, w),
    { ceiling, surrender, cities } = leverage(s, w);
  const [terms, edit] = useState<Terms>(() => (w.envoy ? ask : whitePeace()));
  const [direction, pay] = useState(terms.cash < 0 ? "pay" : "receive");
  const [meeting, call] = useState(false);
  const waiting = heldBy(s, enemy);
  const why = termsError(s, w, terms),
    blocked = !w.envoy && !s.points;
  const cost = w.envoy ? "" : " · 1 政令";
  function sign(t: Terms | null) {
    const msg = t
      ? [
          "与" + name + "停战 " + t.days + " 日",
          cashText(t.cash),
          t.returnAll
            ? "放还我将 " + waiting.map((p) => s.officers[p.id].name).join("、")
            : "",
          t.take.length ? "对方割让 " + towns(s, t.take) : "",
          t.give.length ? "我方割让 " + towns(s, t.give) : "",
        ]
          .filter(Boolean)
          .join("，")
      : "接受" + name + "投降，接管余下 " + cities + " 州";
    if (
      confirm(
        msg +
          (t && capturedRuler(w) ? "，送还国主" : "") +
          "，各路军队撤回。确定？",
      )
    )
      update((g) => settleWar(g, enemy, t));
  }
  return (
    <section className="relations pact">
      <Banner s={s} w={w} />
      <Throne s={s} w={w} update={update} />
      <section className="retire-box special">
        <button
          className="wide"
          aria-expanded={meeting}
          onClick={() => call(!meeting)}
        >
          <b>召开特别会议</b>
          <span>{meeting ? "散会 −" : "议和 ＋"}</span>
        </button>
        {meeting && (
          <div className="edict-form">
            <strong>
              与{name}议和 · 库银 {fmt(s.money)} 两
            </strong>
            {[
              { seat: "宰相", reason: "照对方条件议和，尽早收兵。", t: ask },
              {
                seat: "枢密使",
                reason: "维持疆界，争取更长整军时间。",
                t: { ...whitePeace(), days: 120 },
              },
              {
                seat: "三司使",
                reason: "保全州府，以钱款换取停战。",
                t: {
                  ...whitePeace(),
                  cash: Math.max(
                    -s.money,
                    Math.min(
                      ceiling,
                      Math.floor(leverage(s, w).allowance / 100) * 100 - 300,
                    ),
                  ),
                  days: 90,
                },
              },
            ].map(({ seat, reason, t }) => {
              const error = termsError(s, w, t);
              return (
                <div className="counsel-option" key={seat}>
                  <b>{speakers(s)(seat)}</b>
                  {reason}
                  <small>
                    {t.days} 日 · {cashText(t.cash)}
                    {t.take.length ? " · 得" + towns(s, t.take) : ""}
                    {t.give.length ? " · 让" + towns(s, t.give) : ""}
                  </small>
                  {error && <small className="caution">{error}</small>}
                  <div className="tabs">
                    <button
                      disabled={!!error || blocked}
                      className="teal"
                      onClick={() => sign(t)}
                    >
                      采纳
                    </button>
                    <button
                      onClick={() => {
                        pay(t.cash < 0 ? "pay" : "receive");
                        edit(t);
                        call(false);
                      }}
                    >
                      修改条款
                    </button>
                  </div>
                </div>
              );
            })}
            <button className="wide" onClick={() => call(false)}>
              全部驳回，自行决断
            </button>
          </div>
        )}
      </section>
      {surrender && (
        <div className="front-card">
          <strong>降表 · {name}愿举国归附</strong>
          <p>
            接管剩余 {cities} 州，守军和降将列入俘册。也可保留其国，另议和约。
          </p>
          <button
            className="wide red"
            disabled={blocked}
            onClick={() => sign(null)}
          >
            接受投降{cost}
          </button>
        </div>
      )}
      <div className="front-card">
        <strong>
          {w.envoy ? "来使呈约" : "遣使求和"} · {name}
        </strong>
        <p>
          {w.envoy ? "来使提议" : "对方愿议"}停战 60 日，
          {ask.cash === 0
            ? "互不赔款"
            : (ask.cash > 0 ? "对方赔付" : "我方赔付") +
              fmt(Math.abs(ask.cash)) +
              " 两"}
          ，
          {ask.give.length
            ? "我方割让" + towns(s, ask.give)
            : ask.take.length
              ? "对方割让" + towns(s, ask.take)
              : "维持现有疆界"}
          。
        </p>
        <small>可改议条款。每次只结束与{name}的战争，其余战线继续。</small>
        <label className="field-action">
          停战
          <select
            aria-label="停战期限"
            value={terms.days}
            onChange={(e) => edit({ ...terms, days: +e.target.value })}
          >
            {[60, 90, 120].map((d) => (
              <option key={d} value={d}>
                {d}日 · {dual(s, s.day + d)}
              </option>
            ))}
          </select>
        </label>
        <div className="field-action">
          <select
            aria-label="赔款方向"
            value={direction}
            onChange={(e) => {
              pay(e.target.value);
              edit({
                ...terms,
                cash:
                  (e.target.value === "pay" ? -1 : 1) * Math.abs(terms.cash),
              });
            }}
          >
            <option value="receive">对方赔付</option>
            <option value="pay">我方赔付</option>
          </select>
          <input
            aria-label="战争赔款"
            type="number"
            min={0}
            inputMode="numeric"
            value={Math.abs(terms.cash) || ""}
            placeholder="0"
            onChange={(e) =>
              edit({
                ...terms,
                cash:
                  (direction === "pay" ? -1 : 1) * Math.abs(+e.target.value),
              })
            }
          />
          两
        </div>
        <small>
          我方府库 {fmt(s.money)} 两 · 对方最多可付 {fmt(ceiling)} 两
        </small>
        {waiting.length > 0 && (
          <div className="accord-land">
            <label>
              <input
                type="checkbox"
                checked={!!terms.returnAll}
                onChange={(e) =>
                  edit({ ...terms, returnAll: e.target.checked })
                }
              />
              放还我将 {waiting.map((p) => s.officers[p.id].name).join("、")}
            </label>
            <small>
              计入议价 {fmt(treatyCost(s, enemy))}{" "}
              两，不另扣款。未约定放还，停战后仍须另行交涉。
            </small>
          </div>
        )}
        {(["take", "give"] as const).map((k) => {
          const ids = border(s, enemy, k === "take"),
            chosen = terms[k];
          return (
            <details key={k}>
              <summary>
                {k === "take" ? "索取州府" : "我方割地"} ·{" "}
                {chosen.length ? towns(s, chosen) : "未选"}
              </summary>
              <small>
                仅限接壤州府，最多三州。原驻军撤离，京师和其他战线的军团驻地保留。
              </small>
              {!ids.length && <small>无可划转州府</small>}
              <div className="accord-land">
                {ids.map((i) => (
                  <label key={i}>
                    <input
                      type="checkbox"
                      checked={chosen.includes(i)}
                      disabled={!chosen.includes(i) && chosen.length >= 3}
                      onChange={(e) =>
                        edit({
                          ...terms,
                          [k]: e.target.checked
                            ? [...chosen, i]
                            : chosen.filter((j) => j !== i),
                        })
                      }
                    />
                    {s.cities[i].name}
                    <small>折 {fmt(price(s, i))} 两</small>
                  </label>
                ))}
              </div>
            </details>
          );
        })}
        <p className={why || blocked ? "refusal" : "net"}>
          {why ||
            (blocked
              ? "本旬政令已用尽"
              : "对方愿意签约 · " + cashText(terms.cash))}
        </p>
        <div className="tabs">
          <button
            onClick={() => {
              pay(ask.cash < 0 ? "pay" : "receive");
              edit(ask);
            }}
          >
            按对方条件
          </button>
          <button
            className="teal"
            disabled={!!why || blocked}
            onClick={() => sign(terms)}
          >
            签订和约{cost}
          </button>
        </div>
      </div>
      {w.envoy && (
        <button
          className="wide red"
          onClick={() =>
            update((g) => refuse(g, enemy), "已拒绝，继续交战", true)
          }
        >
          拒绝来使 · 继续交战
        </button>
      )}
      {w.notice && (
        <button className="wide" onClick={back}>
          暂缓答复 · 稍后从外交查看
        </button>
      )}
      <Ledger s={s} w={w} />
    </section>
  );
}
export function Diplomacy({
  vassals,
  schisms,
  courts,
  recover,
  spies,
  locate,
  inspect,
  s,
  update,
  notice = -1,
  captives = false,
  envoys = false,
}: Props & {
  recover: (id: string) => void;
  schisms: () => void;
  vassals: () => void;
  courts: () => void;
  spies: () => void;
  notice?: number;
  captives?: boolean;
  envoys?: boolean;
  locate: (id: number) => void;
  inspect: (id: number) => void;
}) {
  const [client, targetClient] = useState(-1);
  const wars = s.world.relations.filter((t) => t.kind === "交战").length;
  const [tab, select] = useState(captives ? 2 : envoys ? 4 : 0),
    [index, show] = useState(-1);
  const w = s.conflicts[notice >= 0 ? notice : index];
  const history = s.conflicts
    .filter((w) => w.result)
    .sort(
      (a, b) =>
        b.ended - a.ended || s.conflicts.indexOf(b) - s.conflicts.indexOf(a),
    );
  const queue = [...s.conflicts.filter((w) => !w.result), ...history].filter(
    pending,
  );
  useSubpage(
    notice >= 0
      ? ""
      : w
        ? w.result
          ? "战后总结"
          : tab === 2
            ? "处置俘虏"
            : "议和条款"
        : tab === 5
          ? "合纵连横"
          : tab === 4 && client >= 0
            ? "遣使干涉"
            : "",
    () => {
      if (w) show(-1);
      else {
        targetClient(-1);
        select(3);
      }
    },
  );
  if (w && !w.result && tab === 2 && notice < 0)
    return (
      <section className="relations pact">
        <Banner s={s} w={w} />
        <Captives key={index} s={s} w={w} update={update} />
        <small>降将初始忠诚为 55。获救的将领归队后可重新任命。</small>
      </section>
    );
  if (w) {
    const Detail = w.result ? Summary : Parley;
    return (
      <Detail
        recover={recover}
        key={s.conflicts.indexOf(w)}
        s={s}
        update={update}
        w={w}
        back={() =>
          notice >= 0
            ? update(
                (g) => {
                  g.conflicts[notice].notice = false;
                },
                "",
                true,
              )
            : show(-1)
        }
      />
    );
  }
  if (tab === 5)
    return <LeagueDesk s={s} parley={show} locate={locate} update={update} />;
  return (
    <section className="relations pact">
      <div className="tabs">
        {[
          "邦交",
          "战史",
          "俘虏" + (queue.length ? " " + queue.length : ""),
          "列国" + (wars ? "·" + wars : ""),
          "使节" + (s.embassy.unread ? "·" + s.embassy.unread : ""),
        ].map((label, i) => (
          <button
            key={i}
            className={tab === i ? "teal" : ""}
            onClick={() => {
              targetClient(-1);
              select(i);
              if (i === 4 && s.embassy.unread)
                update((g) => {
                  g.embassy.unread = 0;
                  return "";
                }, "");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {(tab === 0 || tab === 3 || tab === 4) && (
        <InvitationCard s={s} update={update} />
      )}
      {tab === 3 && <LeagueLink s={s} open={() => select(5)} />}
      {tab === 4 && <VassalLink s={s} open={vassals} />}
      {tab === 3 && <CourtsLink s={s} open={courts} />}
      {tab === 3 && <SchismLink s={s} open={schisms} />}
      {tab === 4 ? (
        <Embassy s={s} update={update} initial={client} subvert={client >= 0} />
      ) : tab === 3 ? (
        <WorldDesk
          s={s}
          locate={locate}
          inspect={inspect}
          subvert={(id) => {
            targetClient(id);
            select(4);
          }}
        />
      ) : tab === 0 ? (
        <>
          <SpecialCouncil s={s} update={update} foreign />
          <SpyLink s={s} open={spies} />
          <small>
            交战后可谈判赔款、割地与停战期限。来使可还价、拒绝或暂缓答复。主动求和用一道政令。
          </small>
          {realms(s)
            .filter((r) => !r.mine)
            .sort((a, b) => Number(s.wars[b.id]) - Number(s.wars[a.id]))
            .map((r) => {
              const w = ongoing(s, r.id),
                truce = s.truce[r.id] > s.day;
              return (
                <div key={r.id} className="row">
                  <div>
                    <b style={{ color: inks[r.id] }}>
                      {r.name} · {r.cities.length} 州
                    </b>
                    <small>
                      {w && capturedRuler(w)
                        ? "国主被俘 · " + (w.envoy || "抵抗中")
                        : w?.envoy
                          ? "遣使" + w.envoy
                          : r.relation}
                    </small>
                    <ForeignTies s={s} id={r.id} />
                  </div>
                  {w ? (
                    <button
                      className={w.envoy ? "red" : "teal"}
                      aria-label={
                        w.envoy
                          ? "接见" + r.name + "来使"
                          : "与" + r.name + "议和"
                      }
                      onClick={() => show(s.conflicts.indexOf(w))}
                    >
                      {w.envoy ? "接见来使" : "遣使求和"}
                    </button>
                  ) : (
                    !truce && (
                      <div>
                        <button
                          className="red"
                          aria-label={"向" + r.name + "宣战"}
                          onClick={() => {
                            const note = warning(s, r.id);
                            if (!note || confirm(note + "确定宣战？"))
                              update((g) => declareWar(g, r.id));
                          }}
                        >
                          宣战
                        </button>
                        <button
                          aria-label={"与" + r.name + "缔结互不侵犯约"}
                          onClick={() => {
                            if (
                              confirm(
                                "花费 1,800 两和一道政令，与" +
                                  r.name +
                                  "互不侵犯六十日？",
                              )
                            )
                              update(
                                (g) => council(g, "和谈", r.id),
                                "停战六十日",
                              );
                          }}
                        >
                          缔约
                        </button>
                      </div>
                    )
                  )}
                </div>
              );
            })}
        </>
      ) : (
        <>
          {!(tab === 1 ? history : queue).length && (
            <p>
              {tab === 1
                ? "尚无结束的战争。"
                : "暂无待处置的战俘。可在这里营救我将、招降敌将，分批改编或遣散降卒。"}
            </p>
          )}
          {(tab === 1 ? history : queue).map((w) => {
            const i = s.conflicts.indexOf(w),
              Icon =
                w.result === "议和"
                  ? Handshake
                  : w.result === "受降"
                    ? Flag
                    : w.result === "攻灭"
                      ? Swords
                      : ScrollText;
            return (
              <button className="choice" key={i} onClick={() => show(i)}>
                <Icon />
                {realmName(s, w.enemy)} · {caption(w)}
                <small>
                  {w.result ? dual(s, w.ended) : "交战中"}　
                  {pending(w)
                    ? (w.captives.some((p) => !p.method)
                        ? "我方被俘 " +
                          w.captives
                            .filter((p) => !p.method)
                            .map((p) => s.officers[p.id].name)
                            .join("、") +
                          " · "
                        : "") +
                      "敌方 " +
                      (fmt(remaining(w)) + " 卒、") +
                      w.generals.filter((g) => g.action === "待处置").length +
                      " 将" +
                      (needsRuling(w) ? "、国主一人" : "")
                    : "已办结"}
                </small>
              </button>
            );
          })}
        </>
      )}
    </section>
  );
}
