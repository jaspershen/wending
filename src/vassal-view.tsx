import { dual } from "./era.ts";
import { useState } from "react";
import { ScrollText, ChevronRight } from "lucide-react";
import { type Game, fmt } from "./game.ts";
import { type Bond, tribute, expectedTribute, courts } from "./embassy.ts";
import { Embassy } from "./embassy-view.tsx";
import { clients, rates, newTies, abroad } from "./vassal-state.ts";
import {
  changes,
  estimate,
  issue,
  stage,
  warsOf,
  type Order,
} from "./vassals.ts";
import { realmName, monarch } from "./foreign.ts";
import { conflict } from "./schism-state.ts";
import { other } from "./world.ts";

type Update = (f: (g: Game) => string, msg: string) => void;
const signed = (n: number) => (n > 0 ? "+" + n : String(n));
export function VassalLink({
  s,
  id,
  open,
}: {
  s: Game;
  id?: number;
  open: () => void;
}) {
  if (s.side !== 7 || (id !== undefined && !courts(s).includes(id)))
    return null;
  const list = clients(s);
  const pact = list.find((p) => p.realm === id);
  const alerts = list.filter(
    (p) => p.until - s.day <= 60 || (p.ties?.ultimatum ?? -1) >= 0,
  );
  return (
    <button className="wide watch-link" onClick={open}>
      <ScrollText size={18} />
      <b>附庸与纳土</b>
      <span>
        {pact
          ? stage(pact.ties ?? newTies(), s.day)
          : id !== undefined || !list.length
            ? "招为附庸"
            : alerts.length
              ? alerts.length + " 国待议"
              : list.length + " 国称臣"}
      </span>
      <ChevronRight size={16} />
    </button>
  );
}
function Decree({
  s,
  order,
  update,
  done,
}: {
  s: Game;
  order: Order;
  update: Update;
  done?: () => void;
}) {
  const q = estimate(s, order);
  const label = order.kind;
  const price =
    (q.cost ? " · " + fmt(q.cost) + " 贯" : "") +
    (q.grain ? " · " + fmt(q.grain) + " 石" : "");
  return (
    <div className="client-decree">
      <small>{q.detail}</small>
      <button
        className="wide teal"
        disabled={!!q.error}
        onClick={() => {
          if (
            ["接纳国土", "撤回禁军", "接掌兵权", "调停外战"].includes(label) &&
            !confirm(
              realmName(s, order.id) +
                " · " +
                label +
                price +
                "\n" +
                q.detail +
                "\n确定颁令？",
            )
          )
            return;
          update(
            (g) => issue(g, order),
            realmName(s, order.id) + " · " + label + "已办",
          );
          done?.();
        }}
      >
        {label}
        {price} · 1 政令
      </button>
      {q.error && <small className="client-block">{q.error}</small>}
    </div>
  );
}
function Charter({
  s,
  p,
  update,
  locate,
  done,
}: {
  done: () => void;
  s: Game;
  p: Bond;
  update: Update;
  locate: (i: number) => void;
}) {
  const id = p.realm,
    t = p.ties ?? newTies(),
    d = t.guard;
  const [tab, change] = useState(0),
    [rate, setRate] = useState(t.rate),
    [men, post] = useState(2000),
    [retain, setRetain] = useState(0);
  const delta = changes(s, id, t),
    wars = warsOf(s, id);
  const decree = (kind: Order["kind"], value?: number) => (
    <Decree
      s={s}
      update={update}
      order={{ id, kind, value }}
      done={kind === "接纳国土" ? done : undefined}
    />
  );
  const client = realmName(s, id);
  const step = t.command >= 0 ? 2 : d && d.arrival <= s.day ? 1 : 0;
  const until = p.until - s.day;
  return (
    <>
      <div className="watch-banner">
        <div>
          <b>
            {client} · {monarch(s, id)}
          </b>
          <span>{stage(t, s.day)}</span>
        </div>
        <div>
          <span>月贡 {fmt(tribute(s, id))} 贯</span>
          <span>约余 {until} 日</span>
        </div>
        {(
          [
            ["归心", t.trust, delta.trust],
            ["融合", t.integration, delta.integration],
          ] as const
        ).map(([name, n, trend]) => (
          <div className="client-meter" key={name}>
            {name}
            <span>
              <i style={{ width: n + "%" }} />
            </span>
            {n}（{signed(trend)}）
          </div>
        ))}
        <div>括号内为按当前局势预计的月变化</div>
      </div>
      {t.ultimatum >= 0 && (
        <div className="watch-line critical">
          <b>附庸告急 · 余 {t.ultimatum - s.day} 日</b>
          <small>归心须恢复至 30，否则将脱离宗主。可减贡或赐金。</small>
        </div>
      )}
      {until <= 60 && (
        <div className="watch-line critical">
          <b>{dual(s, p.until)} 期满</b>
          {decree("续约一年")}
        </div>
      )}
      <div className="client-steps">
        {["称臣", "驻军", "交权", "纳土"].map((v, i) => (
          <span key={i} className={i <= step ? "done" : ""}>
            {v}
          </span>
        ))}
      </div>
      <small>
        {step === 0
          ? d
            ? "禁军将在" + dual(s, d.arrival) + "抵达。"
            : "归心达 55 后可派驻禁军。先到「怀柔」赐金或互市兴学。"
          : step === 1
            ? "驻军满 30 日、归心 70、融合 45 后可接掌兵权。"
            : "交权满 30 日、归心 85、融合 75、声望 50 后可议纳土。"}
      </small>
      <div className="tabs">
        {["贡赋", "怀柔", "驻军", "纳土"].map((v, i) => (
          <button
            key={i}
            className={tab === i ? "teal" : ""}
            onClick={() => change(i)}
          >
            {v}
          </button>
        ))}
      </div>
      <section className="watch-line schism-form">
        {tab === 0 ? (
          <>
            <div className="watch-title">
              <b>朝贡簿</b>
              <small>累计收贡 {fmt(t.paid)} 贯</small>
            </div>
            <label>
              贡额
              <select
                aria-label="贡额"
                value={rate}
                onChange={(e) => setRate(+e.target.value)}
              >
                {rates.map((n, i) => (
                  <option key={n} value={n}>
                    {["免贡", "减半", "常贡", "加征"][i]} · {n}%
                    {n === t.rate ? "（现行）" : ""}
                  </option>
                ))}
              </select>
            </label>
            {decree("核定贡额", rate)}
            <small>
              常贡每州 40 贯，合计最高 500
              贯。免贡、减半、常贡、加征每月分别影响归心
              +7、+4、+1、−8。归心低于 20 会有离叛风险。约满前六十日可以续约。
            </small>
          </>
        ) : tab === 1 ? (
          <>
            <b>怀柔属国</b>
            {decree("赐金安抚")}
            {decree("互市兴学")}
            <small>
              声望高、守住附庸都城有利于归心。朝局动荡、连年征战会削弱归心。受驻军保护可加快融合。
            </small>
          </>
        ) : tab === 2 ? (
          <>
            <b>宗主驻军 · 京师禁军 {fmt(s.regular)}</b>
            {d ? (
              <>
                <button onClick={() => locate(d.seat)}>
                  {s.cities[d.seat].name} · {fmt(d.men)} 人 ·{" "}
                  {d.arrival > s.day
                    ? "在途"
                    : "协防 " + (s.day - d.arrival) + " 日"}
                </button>
                {t.command < 0 ? (
                  decree("接掌兵权")
                ) : (
                  <small>兵权已交，未经诏令不会主动对外宣战。</small>
                )}
                {decree("撤回禁军")}
              </>
            ) : (
              <>
                <label>
                  禁军
                  <select
                    aria-label="派驻人数"
                    value={men}
                    onChange={(e) => post(+e.target.value)}
                  >
                    {[2000, 5000, 10000].map((n) => (
                      <option key={n} value={n}>
                        {fmt(n)} 人
                      </option>
                    ))}
                  </select>
                </label>
                {decree("派驻禁军", men)}
              </>
            )}
            <small>
              驻地失守、约满或纳土时余部自动回京。驻军抵达满三十日后才可接掌兵权。
            </small>
          </>
        ) : (
          <>
            <b>和平归宋 · 声望 {s.glory}</b>
            {wars.length > 0 && (
              <small>
                正在交战 ·{" "}
                {wars.map((r) => realmName(s, other(r, id))).join("、")}
              </small>
            )}
            {conflict(s, id) ? (
              <small>须先结束内战。</small>
            ) : (
              wars.length > 0 && decree("调停外战")
            )}
            <label>
              守军
              <select
                aria-label="守军安置"
                value={retain}
                onChange={(e) => setRetain(+e.target.value)}
              >
                <option value={0}>解甲归田</option>
                <option value={1}>留编城防</option>
              </select>
            </label>
            {decree("接纳国土", retain)}
            <small>
              朝局必须稳定，且无未结战事或在途国书。纳土后声望
              +5，归附州府从安定 72、交融 60 起步。
            </small>
          </>
        )}
      </section>
    </>
  );
}
export function VassalDesk({
  s,
  initial,
  update,
  locate,
}: {
  s: Game;
  initial: number;
  update: Update;
  locate: (i: number) => void;
}) {
  const list = clients(s);
  const [id, set] = useState(initial);
  const [mode, tab] = useState(
    (initial && !list.some((p) => p.realm === initial)) || !list.length ? 1 : 0,
  );
  const pact = list.find((p) => p.realm === id) ?? list[0];
  return (
    <section className="watch-desk">
      <div className="watch-title">
        <b>
          附庸 {list.length} 国 · 驻军 {fmt(abroad(s))}
        </b>
        <small>政令 {s.points}</small>
      </div>
      <small>
        库 {fmt(s.money)} 贯 · 粮 {fmt(s.grain)} 石 · 月贡{" "}
        {fmt(expectedTribute(s))} 贯
      </small>
      <div className="tabs">
        {["宗藩", "招抚", "使报"].map((n, i) => (
          <button
            key={i}
            className={mode === i ? "teal" : ""}
            onClick={() => {
              tab(i);
              if (i === 2 && s.embassy.unread)
                update((g) => {
                  g.embassy.unread = 0;
                  return "";
                }, "");
            }}
          >
            {n}
          </button>
        ))}
      </div>
      {mode === 0 ? (
        pact ? (
          <>
            <div className="schism-form">
              <label>
                属国
                <select
                  aria-label="选择附庸"
                  value={pact.realm}
                  onChange={(e) => set(+e.target.value)}
                >
                  {list.map((p) => (
                    <option key={p.realm} value={p.realm}>
                      {realmName(s, p.realm)} ·{" "}
                      {s.cities.filter((c) => c.owner === p.realm).length} 州
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <Charter
              key={pact.realm}
              p={pact}
              s={s}
              update={update}
              locate={locate}
              done={() => tab(2)}
            />
          </>
        ) : (
          <div className="watch-line">
            暂无附庸。可在「招抚」遣使，或在内战中扶立称臣。
          </div>
        )
      ) : mode === 1 ? (
        <>
          <div className="watch-banner">
            <div>
              <b>和平统一</b>
            </div>
            遣使招为附庸，或扶立内战中的割据势力。称臣后可减贡、兴学、驻军，接掌兵权后再议纳土。
          </div>
          <Embassy s={s} update={update} initial={initial} solicit />
        </>
      ) : (
        <div className="watch-line">
          <b>鸿胪寺使报</b>
          {!s.embassy.news.length && <small>尚无使报。</small>}
          {s.embassy.news.map((r, i) => (
            <div key={i} className="court-news">
              <small>{dual(s, r.day)}</small>
              {r.text}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
