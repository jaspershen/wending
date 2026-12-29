import { dual } from "./era.ts";
import { patron, treaties, warning } from "./patronage.ts";
import { realmName } from "./foreign.ts";
import { useState } from "react";
import { type Game, fmt } from "./game.ts";
import {
  mandates,
  courts,
  partners,
  tribute,
  subject,
  proposal,
  sendEnvoy,
} from "./embassy.ts";

export function Embassy({
  s,
  update,
  initial,
  solicit = false,
  subvert = false,
}: {
  initial?: number;
  solicit?: boolean;
  subvert?: boolean;
  s: Game;
  update: (fn: (g: Game) => string, msg: string) => void;
}) {
  const z = s.embassy,
    ids = courts(s);
  const [nation, set] = useState(
      initial && ids.includes(initial) ? initial : ids[0],
    ),
    [action, pick] = useState(
      subvert ? mandates.indexOf("策反附庸") : solicit ? 2 : 0,
    ),
    [ally, select] = useState(-1),
    [gift, toggle] = useState(false);
  const realm = ids.includes(nation) ? nation : ids[0],
    kind = mandates[action];
  const available = partners(s, realm, kind),
    other = available.includes(ally) ? ally : (available[0] ?? -1);
  const request = { realm, kind, other, gift },
    q = proposal(s, request);
  const details = [
    "互不侵犯 180 日，可邀其攻打共同接壤的敌国。",
    "盟友自行征战，攻下的州归盟友。附庸必应召。",
    "称臣 360 日，按辖州每月进贡，现约 " + fmt(tribute(s, realm)) + " 两。",
    "索取 900 两并停战 90 日。若对方拒绝，将立即开战且声望 −5。",
    "瓦解两国盟约。若密议泄露，声望 −3。",
    "劝其脱离宗主，两国停战九十日。归心越高越难策反，失败声望 −3。",
  ][action];
  return (
    <div className="edict-form">
      <h3>鸿胪寺 · 在途 {z.missions.length}/2</h3>
      {z.missions.map((m) => (
        <div key={m.realm}>
          {subject(s, m)} · 余 {m.due - s.day} 日
        </div>
      ))}
      {z.pacts.map((p) => (
        <div key={p.realm}>
          {realmName(s, p.realm)} · {p.kind} · 余 {p.until - s.day} 日
          {p.kind === "附庸" && " · 月贡 " + fmt(tribute(s, p.realm)) + " 两"}
        </div>
      ))}
      {ids.length ? (
        <>
          <label>
            出使
            <select
              aria-label="出使国家"
              value={realm}
              onChange={(e) => set(+e.target.value)}
            >
              {ids.map((i) => (
                <option key={i} value={i}>
                  {realmName(s, i)}
                  {s.wars[i] ? " · 交战" : ""}
                </option>
              ))}
            </select>
          </label>
          <select
            aria-label="国书"
            value={action}
            onChange={(e) => pick(+e.target.value)}
          >
            {mandates.map((m, i) => (
              <option key={m} value={i}>
                {m}
              </option>
            ))}
          </select>
          {other >= 0 && (
            <label>
              {action === 1 ? "合击" : kind === "策反附庸" ? "宗主" : "离间"}
              <select value={other} onChange={(e) => select(+e.target.value)}>
                {available.map((i) => (
                  <option key={i} value={i}>
                    {realmName(s, i)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <small>{details}</small>
          {patron(s, realm) && (
            <small>
              宗主 · {realmName(s, patron(s, realm)!.a)}　归心{" "}
              {patron(s, realm)!.trust} / 100　{warning(s, realm)}
            </small>
          )}
          {kind === "招为附庸" && treaties(s).some((r) => r.a === realm) && (
            <small>若该国称臣，所属各藩将自行独立。</small>
          )}
          <label>
            <input
              type="checkbox"
              checked={gift}
              onChange={(e) => toggle(e.target.checked)}
            />{" "}
            加赠 600 两国礼以增胜算
          </label>
          <div className="edict-quote">
            <b>{subject(s, request)}</b>
            <div>
              预估成功 {q.chance}% · {q.days} 日回报
            </div>
            使费 {fmt(q.fee)} 两 · 1 政令
          </div>
          <small>
            胜算取决于双方兵力、君主声望和国礼。使节抵达时若局势有变，使费不退。
          </small>
          <button
            className="wide teal"
            disabled={!!q.error}
            onClick={() => {
              if (
                confirm(
                  subject(s, request) +
                    "，支出 " +
                    fmt(q.fee) +
                    " 两与一道政令？\n" +
                    details,
                )
              )
                update((g) => sendEnvoy(g, request), "使节已出发");
            }}
          >
            {q.error || "派遣使节"}
          </button>
        </>
      ) : (
        <small>暂无可出使的国家</small>
      )}
      {!solicit && (
        <>
          <h3>使节回报</h3>
          {z.news.slice(0, 12).map((n, i) => (
            <small key={i}>
              {dual(s, n.day)}　{n.text}
            </small>
          ))}
          {!z.news.length && <small>尚无回报</small>}
        </>
      )}
    </div>
  );
}
