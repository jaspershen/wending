import { dual } from "./era.ts";
import { useState } from "react";
import { Scale, ScrollText, UsersRound, ChevronRight } from "lucide-react";
import { type Game, fmt } from "./game.ts";
import {
  parties,
  aims,
  alignments,
  powerful,
  availableCase,
  adjudicate,
  finding,
  hearing,
  summon,
  type Verdict,
} from "./politics.ts";
import { proposal } from "./patents.ts";
import { relation } from "./careers.ts";

type Props = {
  s: Game;
  update: (f: (g: Game) => string, msg: string) => void;
  official: (name: string) => void;
};
const signs = ["功", "文", "军", "州", "宗", "姻", "归"];
const colors = [
  "#854932",
  "#256453",
  "#ac3522",
  "#78602c",
  "#654a78",
  "#984b53",
  "#306081",
];
const signed = (n: number) => (n > 0 ? "+" : "") + n;
export function PoliticsLink({ s, open }: { s: Game; open: () => void }) {
  const q = s.politics.petition;
  return (
    <button className="wide watch-link" onClick={open}>
      <Scale size={16} />
      <b>朝廷派系</b>
      <span>
        {q
          ? q.target +
            "案 · " +
            (q.notified ? "查毕" : q.due ? "查证中" : "待审")
          : "权臣 · 朋党 · 弹劾"}
      </span>
    </button>
  );
}
function Trial({
  s,
  update,
  official,
}: {
  s: Game;
  update: Props["update"];
  official: Props["official"];
}) {
  const q = s.politics.petition!;
  function rule(act: Verdict, detail: string) {
    const error = hearing(s, act);
    return (
      <button
        className="wide bench-action"
        key={act}
        disabled={!!error}
        onClick={() => {
          if (
            !confirm(
              q.accuser +
                "弹劾" +
                q.target +
                " · " +
                act +
                "\n" +
                detail +
                "\n" +
                (act === "存案" ? "不耗政令。" : "耗 1 道政令。") +
                "确认颁旨？",
            )
          )
            return;
          update(
            (g) => adjudicate(g, q.day, act),
            act === "查证" ? "已命查证，五日后呈报" : "弹章已结 · " + act,
          );
        }}
      >
        <b>{act}</b>
        <small>{error || detail}</small>
      </button>
    );
  }
  const active = availableCase(s, q);
  return (
    <div className="watch-line trial">
      <div className="clique-line">
        <b>弹章 · {q.reason}</b>
        <small>{dual(s, q.day)}</small>
      </div>
      <h3>
        {q.accuser} 弹劾 {q.target}
      </h3>
      <div className="clique-line">
        <span>
          {parties[q.source]}　对　{parties[q.side]}
        </span>
      </div>
      <blockquote>
        臣{q.accuser}奏，{q.target}
        {q.reason}，
        {q.reason === "兵权过重"
          ? "请分其兵柄，另择能臣相佐。"
          : q.reason === "恩赏过厚"
            ? "请核其功与赏是否相称。"
            : q.reason === "久居要职"
              ? "请察其用人，勿令一人独断。"
              : q.reason === "朋党相援"
                ? "请查同僚之间有无互相包庇。"
                : "请辨其所荐之人是否出于私心。"}
      </blockquote>
      <small>立案时 · {q.fact}</small>
      <small>上奏方主张 · {aims[q.source]}</small>
      <small>
        {q.relation < 0
          ? "两人素有嫌隙，交情 " + q.relation + "，须防借题发难。"
          : q.relation > 0
            ? "二人交情 " + q.relation + "。"
            : "未见二人交情倾向。"}
      </small>
      {active ? (
        <>
          <div className="bench-finding">
            {q.notified ? (
              <>
                <strong>查证结果 · 立案时权势 {q.score}</strong>
                <div>{finding(q)}</div>
              </>
            ) : q.due ? (
              dual(s, q.due) + " 呈报。提前裁决将终止查证。"
            ) : (
              "弹章尚未核实。证据不足仍处罚，声望 −3。"
            )}
          </div>
          <small>
            {dual(s, q.day + 30)} 前可裁决，逾期自动存案。查证费不退。
          </small>
          {!q.due &&
            rule("查证", "付 300 贯，五日后据立案时的权势，可下令监察或昭雪。")}
          {q.notified &&
            (q.score >= powerful
              ? rule(
                  "监察",
                  "保留兵权与官职。监察九十日，权势 −18、忠诚 −3，所属派系声势 −5。",
                )
              : rule(
                  "昭雪",
                  "还其清白。声望 +1，被弹劾人忠诚 +5，上奏方声势 −5。",
                ))}
          {rule(
            "调和",
            "付 500 贯。双方忠诚各 +2，声势各 −2。若同在将录，交情 +15。",
          )}
          {rule(
            "驳回",
            q.target +
              "忠诚 +3、所属派系声势 +4，" +
              q.accuser +
              "忠诚 −3、所属派系声势 −4。",
          )}
          <details>
            <summary>申饬与罢免</summary>
            <small>
              处罚使被弹劾方声势 −8，上奏方声势 +4、上奏人忠诚
              +2。若立案时权势不足 {powerful}，声望 −3。不会解散军团。
            </small>
            {rule("申饬", q.target + "忠诚 −6，保留官职。")}
            {(["收印", "降官", "削爵"] as const).map((act) => {
              const p = proposal(s, q.target, act);
              return (
                !p.error &&
                rule(
                  act,
                  p.text +
                    "，忠诚 " +
                    signed(p.delta) +
                    "，月支 " +
                    signed(p.monthly) +
                    " 贯。",
                )
              );
            })}
            {!hearing(s, "罢职") &&
              rule("罢职", "免去当前文职，忠诚 −10。免去宰相将影响州政。")}
          </details>
          <small>驳回或处罚后，若双方同在将录，交情 −6。</small>
          <button className="wide" onClick={() => official(q.target)}>
            查阅{q.target}官爵
          </button>
        </>
      ) : (
        <p>当事人已离任或被俘，不能再行处罚。</p>
      )}
      {rule("存案", "不追究双方，不改变官职、声势或忠诚。")}
    </div>
  );
}
export function Politics({ s, update, official }: Props) {
  const p = s.politics,
    q = p.petition;
  const { people, groups } = alignments(s);
  const [tab, show] = useState(q ? 2 : 0),
    [name, pick] = useState(""),
    [scope, select] = useState(-1);
  const filtered = people.filter((v) => scope === -1 || v.side === scope);
  const r = filtered.find((v) => v.name === name) ?? filtered[0];
  function inspect(side: number, who = "") {
    select(side);
    pick(who);
    show(1);
  }
  function order(inquiry: boolean) {
    const last = inquiry ? p.reviewed : p.called;
    const why =
      inquiry && r.until > s.day
        ? "监察期内暂不再议"
        : inquiry && q
          ? "尚有未决弹章"
          : last >= 0 && s.day - last < 30
            ? dual(s, last + 30) + " 后可用"
            : !s.points
              ? "本旬政令已用尽"
              : "";
    const label = inquiry ? "听取异议" : "单独召见";
    const effect = inquiry
      ? "请另一派就此人陈述异议，立案后可查证或驳回。"
      : "忠诚 +5，所属派系声势 +6。";
    return (
      <button
        className="wide bench-action"
        disabled={!!why}
        onClick={() => {
          if (
            !confirm(
              r.name + " · " + label + "\n" + effect + "消耗 1 政令，确认？",
            )
          )
            return;
          update((g) => summon(g, r.name, inquiry), label + " · " + r.name);
          if (inquiry && groups.filter((v) => v.members.length).length > 1)
            show(2);
        }}
      >
        <b>{label}</b>
        <small>{why || effect}</small>
      </button>
    );
  }
  return (
    <section className="watch-desk career-book cliques">
      <div className="watch-banner">
        <div>
          <b>朝局 · {groups.filter((g) => g.members.length).length} 派</b>
          <span>
            政令 {s.points}　府库 {fmt(s.money)} 贯
          </span>
        </div>
        <div>
          {people.length
            ? "声势最盛 · " + groups[0].label + " " + groups[0].weight
            : "暂无在职文武"}
          <span>
            权臣 {people.filter((x) => x.weight >= powerful).length} 人
          </span>
        </div>
      </div>
      <div className="tabs">
        {["派系", "人物", "弹章" + (q ? " 1" : ""), "纪要"].map((label, i) => (
          <button
            key={i}
            className={tab === i ? "teal" : ""}
            onClick={() => show(i)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 0 && (
        <>
          <small>
            点选派系查看成员与权力来源。官职、地方任命和军印会影响归属，宗亲、姻亲与归附身份优先。
          </small>
          {groups.map((g) => (
            <button
              className="clique-card"
              disabled={!g.members.length}
              key={g.side}
              onClick={() => inspect(g.side)}
            >
              <b className="clique-stamp" style={{ color: colors[g.side] }}>
                {signs[g.side]}
              </b>
              <div>
                <div className="clique-line">
                  <strong>
                    {g.label} · {g.members.length} 人
                  </strong>
                  <b>{g.weight}</b>
                </div>
                <div className="clique-bar">
                  <div
                    style={{
                      width: g.weight + "%",
                      background: colors[g.side],
                    }}
                  />
                </div>
                <small>
                  {g.members.length
                    ? "领袖 " + g.members[0].name + "　朝议 " + signed(g.favor)
                    : "暂无在任成员"}
                </small>
              </div>
              <ChevronRight size={14} />
            </button>
          ))}
          <details className="watch-line">
            <summary>声势如何影响朝局</summary>
            <small>
              每派按个人权势排序，前三人分别计全数、二分之一、三分之一，再加朝议声势，上限
              100。朝议声势在 −20 至 +20 之间，每月向零回落 1
              点。特别会议可看各派表态，修改出征主将会改变意见。中枢大臣拟将时也会考虑声势、亲疏和同派关系。
            </small>
            <small>
              权势达到 {powerful}{" "}
              称为权臣。每月初一，大臣可因权力集中或宿怨上奏弹劾，自动立案间隔至少六十日。派系与亲缘为剧本设定。
            </small>
          </details>
        </>
      )}
      {tab === 1 && (
        <>
          <select
            aria-label="筛选派系"
            value={scope}
            onChange={(e) => inspect(+e.target.value)}
          >
            <option value={-1}>全部文武</option>
            {groups
              .filter((g) => g.members.length)
              .map((g) => (
                <option key={g.side} value={g.side}>
                  {g.label} · {g.members.length} 人
                </option>
              ))}
          </select>
          {r ? (
            <>
              <select
                aria-label="派系人物"
                value={r.name}
                onChange={(e) => pick(e.target.value)}
              >
                {filtered.map((x) => (
                  <option key={x.name} value={x.name}>
                    {x.name} · {x.seat || "无专职"} · 权势 {x.weight}
                  </option>
                ))}
              </select>
              <div className="watch-line">
                <div className="clique-line">
                  <b>
                    {r.name} · {parties[r.side]}
                  </b>
                  <strong>
                    {r.weight >= powerful ? "权臣" : "权势"} {r.weight}
                  </strong>
                </div>
                <small>
                  {aims[r.side]}。忠诚 {r.loyal}
                </small>
                <p>
                  {r.seat || "未掌要职"}
                  {r.seat ? " · " + r.months + " 月" : ""}
                  {r.station && r.station !== r.seat ? " · " + r.station : ""}
                </p>
                <div className="clique-factors">
                  {["基础", "官爵", "文职", "兵权", "人脉", "久任"].map(
                    (v, i) => (
                      <span key={v}>
                        {v}
                        <b>
                          {
                            [
                              8,
                              r.rank,
                              r.official,
                              r.military,
                              r.network,
                              r.seniority,
                            ][i]
                          }
                        </b>
                      </span>
                    ),
                  )}
                </div>
                {r.until > s.day && (
                  <small>奉旨监察至 {dual(s, r.until)} · 权势 −18</small>
                )}
                <small>
                  辖城防军或领军 {fmt(r.forces)} 人。连续任职按月初记录，每月加
                  3，最多 18。权势满 {powerful} 可能遭到弹劾。
                </small>
                <b>
                  <UsersRound size={15} /> 亲近同僚
                </b>
                {!r.allies.length && (
                  <small>未见在任师徒、义亲或交情达 20 的同僚。</small>
                )}
                {r.allies.map(({ j, t }) => (
                  <button
                    key={j}
                    className="wide"
                    onClick={() => inspect(-1, s.officers[j].id)}
                  >
                    {s.officers[j].name} ·{" "}
                    {t.sworn ? "义亲" : t.teacher ? "师徒" : relation(t)}{" "}
                    {signed(t.score)}
                  </button>
                ))}
                <button className="wide" onClick={() => official(r.name)}>
                  查阅与调整官爵
                </button>
              </div>
              {order(false)}
              {order(true)}
              <small>
                两种旨意各耗 1 政令，各自间隔三十日。弹章同时只审一案。
              </small>
            </>
          ) : (
            <small>暂无此派在职成员。</small>
          )}
        </>
      )}
      {tab === 2 &&
        (q ? (
          <Trial s={s} update={update} official={official} />
        ) : (
          <div className="watch-line">
            <h3>暂无待审弹章</h3>
            <small>
              可在人物页指定一人，听取异议。每月也可能有大臣主动上奏。
            </small>
            <button className="wide" onClick={() => inspect(-1)}>
              查阅文武权势
            </button>
          </div>
        ))}
      {tab === 3 && (
        <div className="watch-line">
          <b>
            <ScrollText size={15} /> 朝局纪要 · 最近 {p.history.length} 条
          </b>
          {!p.history.length && (
            <small>即日起记录召见、特别会议表态与弹章裁决。</small>
          )}
          {p.history.map((e, i) => (
            <div className="career-note" key={i}>
              <small>{dual(s, e.day)}</small>
              {e.text}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
