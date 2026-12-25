import { useState } from "react";
import { Crown, ScrollText, Swords, Flag, Handshake } from "lucide-react";
import {
  fmt,
  date,
  factions,
  council,
  declareWar,
  decideRuler,
  disposeOfficer,
  disposeSoldiers,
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
type Detail = Props & { w: Conflict; back: () => void };
const towns = (s: Game, ids: number[]) =>
  ids.map((i) => s.cities[i].name).join("、") || "无";
const cashText = (n: number) =>
  n === 0 ? "互不赔款" : (n > 0 ? "获赔 " : "赔付 ") + fmt(Math.abs(n)) + " 贯";
const caption = (w: Conflict) =>
  w.result === "攻灭"
    ? "攻灭全境"
    : w.result === "受降"
      ? "举国投降"
      : w.result === "议和"
        ? "签订和约"
        : w.result === "失国"
          ? "我方失国"
          : "交战中";
function Banner({ s, w }: { s: Game; w: Conflict }) {
  return (
    <div className="accord-banner">
      <div>
        <strong>{factions[w.enemy]}之战</strong>
        <b>{w.result ? caption(w) : w.envoy ? "遣使" + w.envoy : "交战中"}</b>
      </div>
      <span>
        {date(w.started)} 至 {w.result ? date(w.ended) : "今日"}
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
      <small>俘虏另计，伤亡按已结算战斗统计。</small>
      <p>
        <b>新得 {w.gained.length} 州</b>　{towns(s, w.gained)}
      </p>
      <p>
        <b>失去 {w.lost.length} 州</b>　{towns(s, w.lost)}
      </p>
      <p>
        缴获 {fmt(w.loot)} 贯、{fmt(w.grain)} 石粮
        <br />
        战场耗粮 {fmt(w.spent)} 石 · 固守用钱 {fmt(w.expense)} 贯
      </p>
      {w.result && (
        <p className="net">
          战事净收支　{fmt(w.loot + w.terms.cash - w.expense)} 贯 ·{" "}
          {fmt(w.grain - w.spent)} 石
        </p>
      )}
    </div>
  );
}
function Captives({ s, w, update }: Props & { w: Conflict }) {
  const index = s.conflicts.indexOf(w),
    left = remaining(w);
  const [count, setCount] = useState(String(left)),
    [base, station] = useState(capital(s));
  const n = Number(count),
    ok = Number.isInteger(n) && n > 0 && n <= left;
  function act(hire: boolean) {
    if (!ok || (!hire && !confirm("遣散 " + fmt(n) + " 人归乡？"))) return;
    update((g) => disposeSoldiers(g, index, n, hire ? base : -1));
    setCount(String(left - n));
  }
  return (
    <div className="front-card">
      <strong>俘虏处置 · {pending(w) ? "待裁决" : "已办结"}</strong>
      <small>
        待处置 {fmt(left)} 人 · 已收编 {fmt(w.enlisted)} 人 · 已遣散{" "}
        {fmt(w.freed)} 人
      </small>
      {!w.result && <small>俘将现在即可招降。士卒待停战后处置。</small>}
      {w.result && left > 0 && (
        <>
          <label className="field-action">
            人数
            <input
              type="number"
              inputMode="numeric"
              aria-label="处置人数"
              value={count}
              min={1}
              max={left}
              onChange={(e) => setCount(e.target.value)}
            />
            <button onClick={() => setCount(String(left))}>全部</button>
          </label>
          {base >= 0 && (
            <>
              <label className="field-action">
                编入
                <select
                  aria-label="收编军区"
                  value={base}
                  onChange={(e) => station(+e.target.value)}
                >
                  {bases(s).map((i) => (
                    <option key={i} value={i}>
                      {district(i, s).name} · {s.cities[i].name}
                    </option>
                  ))}
                </select>
              </label>
              <small>
                {ok
                  ? "编入城防军队后，每日军饷增加 " +
                    fmt(payroll(s, n) - payroll(s)) +
                    " 贯。"
                  : "请输入有效人数。"}
              </small>
            </>
          )}
          <div className="tabs">
            <button disabled={!ok} onClick={() => act(false)}>
              遣散归乡
            </button>
            <button
              className="teal"
              disabled={!ok || base < 0}
              onClick={() => act(true)}
            >
              收编士卒
            </button>
          </div>
        </>
      )}
      {w.generals.map((g) => {
        const o = s.officers[g.id];
        return (
          <div className="row" key={g.id}>
            <div>
              <b>{o.name}</b>
              <small>
                {styles[o.style]} · 统率 {o.skill}
              </small>
            </div>
            {g.action === "待处置" ? (
              <div>
                <button
                  onClick={() => {
                    if (
                      confirm(
                        "释放" +
                          o.name +
                          "？" +
                          (!w.result
                            ? "本战不再领兵，停战后可重归故国。"
                            : s.cities.some((c) => c.owner === w.enemy)
                              ? "他将返回故国。"
                              : "他将归野。"),
                      )
                    )
                      update((game) =>
                        disposeOfficer(game, index, g.id, false),
                      );
                  }}
                >
                  释放
                </button>
                <button
                  className="teal"
                  disabled={base < 0}
                  onClick={() =>
                    update(
                      (game) => disposeOfficer(game, index, g.id, true),
                      o.name + "已归降，可任职或出征",
                    )
                  }
                >
                  招降
                </button>
              </div>
            ) : (
              <b>{g.action === "收编" ? "已招降 · 初始忠诚 55" : "已释放"}</b>
            )}
          </div>
        );
      })}
    </div>
  );
}
function Throne({ s, w, update }: Props & { w: Conflict }) {
  const last = w.court.at(-1);
  if (!last) return null;
  const captive = capturedRuler(w),
    enemy = factions[w.enemy],
    { reserves, limit, capitulate } = courtPressure(s, w);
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
            破城余部 {fmt(last.force)} 人 · 敌境守军 {fmt(reserves)} 人
          </p>
          <small>
            {capitulate
              ? "敌军无力救驾，群臣愿奉表归降。"
              : leverage(s, w).surrender
                ? "敌境已大部陷落，群臣愿降。"
                : "各州仍在抵抗。敌境守军减至 " +
                  fmt(limit) +
                  " 人或以下，便可迫使其归降。"}
            若议和，签约时送还国主。
          </small>
        </>
      )}
      {captive && w.result === "议和" && <p>和约生效，国主已送还。</p>}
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

function Summary({ s, w, update, back }: Detail) {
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
            停战 {t.days} 日，至{date(w.ended + t.days)}。
          </p>
          {!!t.take.length && <p>对方割让　{towns(s, t.take)}</p>}
          {!!t.give.length && <p>我方割让　{towns(s, t.give)}</p>}
        </div>
      ) : (
        <p>
          {w.result === "受降"
            ? "对方奉表归降，余下州府全部接管，守军列入俘册。"
            : w.result === "攻灭"
              ? "敌国最后一州已攻克，其政权覆灭。"
              : "我方最后一州失守。"}
        </p>
      )}
      <Ledger s={s} w={w} />
      {(w.prisoners > 0 || w.generals.length > 0) && (
        <Captives s={s} w={w} update={update} />
      )}
      <button className="wide teal" onClick={back}>
        {w.notice ? "收阅 · 存入战史" : "返回"}
      </button>
    </section>
  );
}
function Parley({ s, w, update, back }: Detail) {
  const enemy = w.enemy,
    name = factions[enemy],
    ask = proposal(s, w),
    { ceiling, surrender, cities } = leverage(s, w);
  const [terms, edit] = useState<Terms>(() => (w.envoy ? ask : whitePeace()));
  const [direction, pay] = useState(terms.cash < 0 ? "pay" : "receive");
  const why = termsError(s, w, terms),
    blocked = !w.envoy && !s.points;
  const cost = w.envoy ? "" : " · 1 政令";
  function sign(t: Terms | null) {
    const msg = t
      ? [
          "与" + name + "停战 " + t.days + " 日",
          cashText(t.cash),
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
              " 贯"}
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
                {d} 日 · 至{date(s.day + d)}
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
          贯
        </div>
        <small>
          我方府库 {fmt(s.money)} 贯 · 对方最多可付 {fmt(ceiling)} 贯
        </small>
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
                    <small>折 {fmt(price(s, i))} 贯</small>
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
      <button className="wide" onClick={back}>
        {w.notice ? "暂缓答复 · 稍后从外交查看" : "返回外交"}
      </button>
      <Ledger s={s} w={w} />
    </section>
  );
}
export function Diplomacy({
  s,
  update,
  notice = -1,
}: Props & { notice?: number }) {
  const [tab, select] = useState(0),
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
  if (w && !w.result && tab === 2 && notice < 0)
    return (
      <section className="relations pact">
        <Banner s={s} w={w} />
        <Captives key={index} s={s} w={w} update={update} />
        <small>
          降将忠诚为 55，可直接领军或出任军区主副将。释放的将领本战不再上阵。
        </small>
        <button className="wide teal" onClick={() => show(-1)}>
          返回俘虏名册
        </button>
      </section>
    );
  if (w) {
    const Detail = w.result ? Summary : Parley;
    return (
      <Detail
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
  return (
    <section className="relations pact">
      <div className="tabs">
        {[
          "邦交",
          "战史",
          "俘虏" + (queue.length ? " " + queue.length : ""),
        ].map((label, i) => (
          <button
            key={i}
            className={tab === i ? "teal" : ""}
            onClick={() => select(i)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <>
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
                          onClick={() => update((g) => declareWar(g, r.id))}
                        >
                          宣战
                        </button>
                        <button
                          aria-label={"与" + r.name + "缔结互不侵犯约"}
                          onClick={() => {
                            if (
                              confirm(
                                "花费 1,800 贯和一道政令，与" +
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
                : "暂无待处置的战俘。战中可招降或释放俘将，战后可处置降卒。"}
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
                {factions[w.enemy]} · {caption(w)}
                <small>
                  {w.result ? date(w.ended) : "战中可招降"}　
                  {pending(w)
                    ? "待处置 " +
                      (w.result ? fmt(remaining(w)) + " 卒、" : "") +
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
