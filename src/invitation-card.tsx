import { type Game, fmt } from "./game.ts";
import {
  invitation,
  callTitle,
  invitedBy,
  replyDays,
  answerCall,
} from "./invitations.ts";
import { realmName, monarch } from "./foreign.ts";
import { border } from "./war.ts";
import { bond } from "./embassy.ts";
import { warning } from "./patronage.ts";
import { dual } from "./era.ts";

export function InvitationCard({
  s,
  update,
}: {
  s: Game;
  update: (op: (g: Game) => string, message: string) => void;
}) {
  const letter = invitation(s);
  if (!letter) return null;
  const { p, w } = letter;
  const foe = realmName(s, p.enemy),
    same = s.wars[p.enemy],
    risk = warning(s, p.enemy);
  const edges = border(s, p.enemy, true);
  const allies = invitedBy(s, p);
  const days = p.day + replyDays - s.day;
  const term = p.aid
    ? "原有盟约尚余 " + (bond(s, p.realm)!.until - s.day) + " 日，参战不续期。"
    : "与" +
      allies +
      (p.partner >= 0 ? "分别" : "") +
      "缔盟 180 日，互不侵犯，可邀其出兵。";
  const states = [p.realm, p.enemy];
  return (
    <section className="invitation-card">
      <header>
        <b>{callTitle(s, p)}</b>
        <span>余 {days} 日</span>
      </header>
      <div>
        <p>
          {realmName(s, p.realm)}国主{monarch(s, p.realm)}
          {p.partner >= 0
            ? "与" +
              realmName(s, p.partner) +
              "国主" +
              monarch(s, p.partner) +
              "联名"
            : ""}
          遣使，请我朝
          {same ? "结盟共讨" : p.aid ? "出兵相助，共讨" : "入盟，共讨"}
          {foe}。
        </p>
        <div className="invitation-lines">
          {states.map((id) => (
            <section key={id}>
              <strong>
                {realmName(s, id)} · {id === w.a ? "宣战方" : "应战方"}
              </strong>
              <small>
                {s.cities.filter((c) => c.owner === id).length} 州 · 失兵{" "}
                {fmt(id === w.a ? w.lostA : w.lostB)}
              </small>
            </section>
          ))}
        </div>
        <small>
          交战 {s.day - w.since + 1} 日 ·{" "}
          {same
            ? "我朝已在交战"
            : "相邻敌境 · " +
              edges
                .slice(0, 3)
                .map((i) => s.cities[i].name)
                .join("、") +
              (edges.length > 3 ? "等 " + edges.length + " 州" : "")}
        </small>
        <p>
          {term}
          {same ? "我军现有军令照常。" : "同意参战即宣战，调兵与议和由你决定。"}
        </p>
        {risk && <strong className="refusal">{risk}</strong>}
        {!same && (
          <button
            className="wide red"
            disabled={!s.points}
            onClick={() => {
              if (
                confirm(
                  term + "确定向" + foe + "宣战？" + risk + "不会自动调兵。",
                )
              )
                update(
                  (g) => answerCall(g, p.day, "参战"),
                  "已向" + foe + "宣战，可在军务调兵",
                );
            }}
          >
            {p.aid ? "应召参战" : "入盟并参战"} · 1 政令
          </button>
        )}
        {!p.aid && (
          <button
            className="wide teal"
            disabled={!s.points}
            onClick={() =>
              update(
                (g) => answerCall(g, p.day, "入盟"),
                "已与" + allies + "结盟",
              )
            }
          >
            {same ? "同意结盟" : "只结盟，不参战"} · 1 政令
          </button>
        )}
        <button
          className="wide"
          onClick={() =>
            update((g) => answerCall(g, p.day, "谢绝"), "已谢绝来使，原约不变")
          }
        >
          谢绝来使
        </button>
        <small>可暂缓至{dual(s, p.day + replyDays)}。逾期维持现状。</small>
      </div>
    </section>
  );
}
