import { dual } from "./era.ts";
import { brief } from "./maneuvers.ts";
import { useState, useLayoutEffect, useRef } from "react";
import { Flag, ChevronRight, MapPin } from "lucide-react";
import { type Game, fmt } from "./game.ts";
import { realmName } from "./foreign.ts";
import { speakers } from "./special.ts";
import {
  threshold,
  participants,
  position,
  routes,
  member,
  type Tactic,
  moves,
  quote,
  counter,
} from "./league.ts";
import { strengthOf } from "./invasions.ts";
import { ongoing } from "./war.ts";

const estimate = (r: Parameters<typeof strengthOf>[0]) =>
  fmt(Math.round(strengthOf(r) / 1000) * 1000);
export function LeagueLink({ s, open }: { s: Game; open: () => void }) {
  if (s.side !== 7 || !s.regional) return null;
  const z = s.league;
  return (
    <button className="wide watch-link" onClick={open}>
      <Flag size={18} />
      <b>合纵连横</b>
      <span>
        {z.members.length
          ? z.members.length + " 国反宋"
          : "威胁 " + z.threat + " / 100"}
      </span>
      <ChevronRight size={16} />
    </button>
  );
}

type Props = {
  s: Game;
  back: () => void;
  parley: (index: number) => void;
  locate: (target: number) => void;
  update: (fn: (g: Game) => string, msg: string) => void;
};
export function LeagueDesk({ s, back, parley, locate, update }: Props) {
  const z = s.league,
    list = z.members,
    lead = list[0],
    nations = participants(s),
    plans = routes(s);
  const [page, show] = useState(0),
    [chosen, pick] = useState(-1),
    [draft, write] = useState<Tactic>("援助修好");
  const panel = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const box = panel.current?.closest(".content");
    if (box) box.scrollTop = 0;
  }, [page]);
  const id = nations.some((c) => c.id === chosen)
    ? chosen
    : (lead?.id ?? nations[0]?.id ?? -1);
  const name = (i: number) => realmName(s, i);
  const q = quote(s, id, draft);
  const open = (i: number, k: Tactic) => {
    pick(i);
    write(k);
    show(1);
  };
  const send = () => {
    if (
      !q.reason &&
      confirm(
        "向" +
          name(id) +
          "施行「" +
          draft +
          "」，支出 " +
          fmt(q.fee) +
          " 两、一道政令。" +
          q.detail +
          "确认下令？",
      )
    ) {
      update((g) => counter(g, id, draft), "已下诏");
      show(3);
    }
  };
  const advisor = speakers(s);
  const soft = list.slice(1).sort((a, b) => a.will - b.will)[0];
  const available = nations
    .filter((c) => !quote(s, c.id, "援助修好").reason)
    .sort((a, b) => position(s, b.id).will - position(s, a.id).will)[0];
  const strongest = plans
    .slice()
    .sort((a, b) => strengthOf(b) - strengthOf(a))[0];
  const peace = (i: number) => {
    const w = ongoing(s, i);
    return w ? (
      <button onClick={() => parley(s.conflicts.indexOf(w))}>单独议和</button>
    ) : null;
  };
  const phase = !lead
    ? z.cooldown > s.day
      ? "休盟期 · 余 " + (z.cooldown - s.day) + " 日"
      : z.threat >= threshold
        ? "列国观望"
        : "尚未会盟"
    : z.waves >= 3
      ? "三轮出兵已毕"
      : z.next <= s.day
        ? "等候前军回报"
        : "距出兵 " + (z.next - s.day) + " 日";
  return (
    <section ref={panel} className="relations pact league">
      <div className="league-title">
        <button onClick={back}>‹ 邦交</button>
        <b>合纵连横</b>
        <small>声望 {s.glory}</small>
      </div>
      <section className="accord-banner">
        <div>
          <strong>{lead ? name(lead.id) + "主盟" : "天下形势"}</strong>
          <span>{phase}</span>
        </div>
        <div className="league-scale">
          <i style={{ width: z.threat + "%" }} />
          <em style={{ left: threshold + "%" }} />
        </div>
        <div>
          <b>天下威胁 {z.threat} / 100</b>
          <span>
            {lead
              ? list.length + " 国 · 第 " + (s.day - z.formed + 1) + " 日"
              : "会盟线 " + threshold}
          </span>
        </div>
      </section>
      <nav>
        {["形势", "施策", "特别会议", "纪事"].map((label, i) => (
          <button
            key={label}
            className={page === i ? "teal" : ""}
            onClick={() => {
              if (i === 1 && page !== 1 && lead) open(lead.id, "重金劝退");
              else show(i);
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      {page === 0 && (
        <>
          {lead ? (
            <>
              <h4>反宋联盟 · 已发兵 {z.waves} / 3 轮</h4>
              <small>
                {z.waves >= 3
                  ? "盟期至" + dual(s, z.formed + 180) + "。"
                  : "预计" +
                    dual(s, Math.max(z.next, s.day)) +
                    "出兵，十日后抵达。兵数、目标按当前战局估算。"}{" "}
                退盟不撤回在途军团，停战须另议。
              </small>
              {list.map((m, k) => {
                const r = plans.find((x) => x.owner === m.id),
                  w = ongoing(s, m.id),
                  march = s.invasions.find((x) => x.owner === m.id);
                return (
                  <section key={m.id} className="league-paper">
                    <div>
                      <b>
                        {k ? "盟国" : "盟主"} · {name(m.id)}
                      </b>
                      <strong>战意 {m.will}</strong>
                    </div>
                    {march && (
                      <button
                        className="league-route on-road"
                        onClick={() => locate(march.target)}
                      >
                        <span>
                          {march.siege ? "围城" : "在途"} ·{" "}
                          {s.cities[march.target].name}
                        </span>
                        <b>{brief(s, march).range} 人</b>
                        <MapPin size={15} />
                      </button>
                    )}
                    {r ? (
                      <button
                        className="league-route"
                        onClick={() => locate(r.target)}
                      >
                        <span>
                          拟攻 · {s.cities[r.origin].name} →{" "}
                          {s.cities[r.target].name}
                        </span>
                        <b>约 {estimate(r)} 人</b>
                        <MapPin size={15} />
                      </button>
                    ) : (
                      <small>
                        {z.waves >= 3
                          ? "本期不再出兵"
                          : m.will < 40
                            ? "战意不足，按兵不动"
                            : "暂无可调兵马或路线"}
                      </small>
                    )}
                    <small>
                      已出兵 {z.waves - m.idle} 轮 · 缺席 {m.idle} 轮
                      {w
                        ? " · 折损 " +
                          fmt(Math.max(0, w.theirs - m.loss)) +
                          " 人"
                        : ""}
                    </small>
                    <div className="league-buttons">
                      <button onClick={() => open(m.id, "重金劝退")}>
                        劝退
                      </button>
                      {k > 0 && (
                        <button onClick={() => open(m.id, "离间诸侯")}>
                          离间
                        </button>
                      )}
                      {peace(m.id)}
                    </div>
                  </section>
                );
              })}
            </>
          ) : (
            <>
              <h4>列国动向</h4>
              <small>
                威胁达到 60
                后，至少两国能会盟才会起兵。战意受朝局、对宋好感和双方战事影响。会盟后有二十日可斡旋。
              </small>
            </>
          )}
          <details open={!lead}>
            <summary>威胁如何变化</summary>
            <small>
              攻取一州 +6，受让一州 +3，受降每州 +1。攻灭或受降另加
              24，和平纳土每国只加 4。撕毁停战约
              +20。平叛不计。三十日未扩张且无外战时，每月初
              −4。威胁与声望分别计算。
            </small>
          </details>
          {nations
            .filter((c) => !member(s, c.id))
            .map((c) => {
              const { will, reason } = position(s, c.id);
              return (
                <div className="league-nation" key={c.id}>
                  <div>
                    <b>
                      {name(c.id)} ·{" "}
                      {reason || (z.threat < threshold ? "观望" : "有意参盟")}
                    </b>
                    <small>
                      战意 {will}　好感 {c.favor}
                    </small>
                  </div>
                  {s.wars[c.id] ? (
                    peace(c.id)
                  ) : (
                    <button onClick={() => open(c.id, "援助修好")}>斡旋</button>
                  )}
                </div>
              );
            })}
          {!nations.length && <small>列国已平定。</small>}
        </>
      )}
      {page === 1 &&
        (id < 0 ? (
          <small>暂无可接洽的朝廷。</small>
        ) : (
          <section className="league-paper">
            <h4>拟定诏令</h4>
            <label>
              对象
              <select
                aria-label="施策国家"
                value={id}
                onChange={(e) => pick(+e.target.value)}
              >
                {nations.map((c) => (
                  <option key={c.id} value={c.id}>
                    {name(c.id)}
                    {member(s, c.id)
                      ? lead.id === c.id
                        ? " · 盟主"
                        : " · 盟国"
                      : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              方略
              <select
                aria-label="外交方略"
                value={draft}
                onChange={(e) => write(e.target.value as Tactic)}
              >
                {moves.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <small>
              战意 {member(s, id)?.will ?? position(s, id).will} · 好感{" "}
              {nations.find((c) => c.id === id)?.favor}　库银 {fmt(s.money)} 两
            </small>
            <p>{q.detail}</p>
            <small>同一国家的合纵施策须间隔三十日。撕毁和约除外。</small>
            <button
              disabled={!!q.reason}
              className={"wide " + (draft === "撕毁和约" ? "red" : "teal")}
              onClick={send}
            >
              {q.reason || "下诏 · " + fmt(q.fee) + " 两 · 1 政令"}
            </button>
            {peace(id)}
          </section>
        ))}
      {page === 2 && (
        <>
          <h4>特别会议 · {lead ? "如何破盟" : "如何防范合纵"}</h4>
          <small>采纳后可改换对象和方略，确认下诏才消耗银与政令。</small>
          {lead && (
            <section className="league-paper">
              <b>{advisor("宰相")} · 釜底抽薪</b>
              <p>
                请以 {fmt(quote(s, lead.id, "重金劝退").fee)} 两劝退盟主
                {name(lead.id)}，使诸国失去号令。
                {s.wars[lead.id] ? "仍须与其另议停战。" : ""}
              </p>
              <button onClick={() => open(lead.id, "重金劝退")}>
                采纳或修改
              </button>
            </section>
          )}
          {soft && (
            <section className="league-paper">
              <b>{advisor("三司使")} · 分化诸国</b>
              <p>
                {name(soft.id)}战意仅 {soft.will}，遣使离间可降至{" "}
                {Math.max(0, soft.will - 30)}。
                {soft.will < 55
                  ? "有望使其退盟。"
                  : soft.will < 70
                    ? "可阻其下轮出兵。"
                    : "单次离间仍不足以阻其出兵。"}
              </p>
              <button onClick={() => open(soft.id, "离间诸侯")}>
                采纳或修改
              </button>
            </section>
          )}
          {strongest && (
            <section className="league-paper">
              <b>{advisor("枢密使")} · 集兵防守</b>
              <p>
                敌军以{name(strongest.owner)}一路兵势最盛，约{" "}
                {estimate(strongest)} 人。请先查
                {s.cities[strongest.target].name}守备，再调军迎敌。
              </p>
              <button onClick={() => locate(strongest.target)}>查看该州</button>
            </section>
          )}
          {!lead && (
            <section className="league-paper">
              <b>{advisor("宰相")} · 休养生息</b>
              <p>
                {s.wars.some(Boolean)
                  ? "可与交战各国议和，留出休整时间。"
                  : "可先巩固新附州府。"}
                三十日内未扩张又无外战，月初可降低四点威胁。
              </p>
              {nations
                .filter((c) => s.wars[c.id])
                .map((c) => (
                  <button
                    key={c.id}
                    onClick={() =>
                      parley(s.conflicts.indexOf(ongoing(s, c.id)!))
                    }
                  >
                    与{name(c.id)}议和
                  </button>
                ))}
            </section>
          )}
          {available && (
            <section className="league-paper">
              <b>{advisor("翰林学士")} · 远交近攻</b>
              <p>
                可援助{name(available.id)}，使其对宋好感从 {available.favor}{" "}
                增至 {Math.min(25, available.favor + 18)}，降低参盟意愿。
              </p>
              <button onClick={() => open(available.id, "援助修好")}>
                采纳或修改
              </button>
            </section>
          )}
          {list.some((m) => s.wars[m.id]) && (
            <section className="league-paper">
              <b>{advisor("御史中丞")} · 各个击破</b>
              <p>可与交战国分别议和，停战即退出联盟。</p>
              {list
                .filter((m) => s.wars[m.id])
                .map((m) => (
                  <button
                    key={m.id}
                    onClick={() =>
                      parley(s.conflicts.indexOf(ongoing(s, m.id)!))
                    }
                  >
                    与{name(m.id)}议和
                  </button>
                ))}
            </section>
          )}
          <button onClick={() => show(0)}>暂不采纳</button>
        </>
      )}
      {page === 3 && (
        <>
          <h4>合纵纪事</h4>
          {!z.news.length && <small>尚无纪事。</small>}
          {z.news.map((e, i) => (
            <div className="league-entry" key={i}>
              <small>{dual(s, e.day)}</small>
              {e.text}
            </div>
          ))}
        </>
      )}
    </section>
  );
}
