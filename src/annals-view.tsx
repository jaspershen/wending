import { Review } from "./council-view.tsx";
import { reign } from "./era.ts";
import { dual } from "./era.ts";
import { court } from "./foreign-state.ts";
import { useState } from "react";
import { BookOpen, ChevronRight, Download, Share2 } from "lucide-react";
import { type Game, fmt, factions } from "./game.ts";
import {
  biographyText,
  formatYear,
  stamp,
  topics,
  successor,
  unsettled,
  type Brief,
} from "./annals.ts";
import { rule, hearing, seek } from "./events.ts";

type Props = {
  s: Game;
  update: (f: (s: Game) => string, msg: string) => void;
  open: (v: string) => void;
};
export function HistoryLink({ s, open }: Pick<Props, "s" | "open">) {
  const p = s.annals.pending;
  return (
    <button className="wide watch-link" onClick={() => open("国史")}>
      <BookOpen size={16} />
      国史<span>{p ? p.key + " · 待批" : "大事 · 人物 · 编年"}</span>
      <ChevronRight size={16} />
    </button>
  );
}
function Decision({ s, p, update }: Omit<Props, "open"> & { p: Brief }) {
  const { body, opts } = hearing(s, p),
    [choice, select] = useState(-1);
  const active = opts[choice];
  const dangerous =
    active &&
    /下诏讨伐|先发制人|处决|流放|伐虢|发兵入蜀|乘势北伐|听任禁卫|传位太子|接纳国土/.test(
      active.title,
    );
  return (
    <section className="history-decision">
      <div className="history-heading">
        <strong>{p.key}</strong>
        <small>余 {p.day + 30 - s.day} 日</small>
      </div>
      <p>{body}</p>
      {opts.map((o, i) => (
        <button
          className="history-choice"
          aria-pressed={choice === i}
          onClick={() => select(i)}
          key={o.title}
        >
          <span>
            <b>{o.title}</b>
            {o.fee > 0 && <em>{fmt(o.fee)} 两</em>}
          </span>
          <small>{o.effect}</small>
          {o.blocked && <small className="caution">{o.blocked}</small>}
        </button>
      ))}
      <button
        className={"wide " + (dangerous ? "red" : "teal")}
        disabled={!active || !!active.blocked}
        onClick={() => {
          if (
            dangerous &&
            !confirm("确定「" + active.title + "」？" + active.effect)
          )
            return;
          update((g) => rule(g, p.key, p.day, choice), "已载入国史");
        }}
      >
        {!active ? "请选择一项决议" : "裁定 · 1 政令"}
      </button>
      <small>可先关闭，{dual(s, p.day + 30)} 到期留中，不代你花费钱粮。</small>
    </section>
  );
}
export function Rolls({ s }: { s: Game }) {
  const z = s.annals;
  const [year, pick] = useState(0),
    [kind, set] = useState("全部"),
    [limit, more] = useState(25),
    [status, say] = useState("");
  const years = [...new Set(z.records.map((r) => formatYear(r.day)))];
  const rows = z.records.filter(
    (e) =>
      (!year || formatYear(e.day) === year) &&
      (kind === "全部" || e.kind === kind),
  );
  function download() {
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", biographyText(s)], {
        type: "text/plain;charset=utf-8",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "问鼎-帝王纪-" + dual(s) + ".txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    say("已生成帝王纪文本，含本册全部年份。");
  }
  async function share() {
    const text = biographyText(s);
    try {
      if (navigator.share) {
        await navigator.share({ title: "问鼎 · 帝王纪", text });
        return;
      }
      await navigator.clipboard.writeText(text);
      say("帝王纪已复制。");
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        say("当前浏览器无法分享，请先导出文本。");
    }
  }
  return (
    <>
      <div className="actions">
        <button onClick={download}>
          <Download />
          导出帝王纪
        </button>
        <button onClick={share}>
          <Share2 />
          分享国史
        </button>
      </div>
      {status && <small role="status">{status}</small>}
      <div className="history-filter">
        <select
          aria-label="年份"
          value={year}
          onChange={(e) => {
            pick(+e.target.value);
            more(25);
          }}
        >
          <option value={0}>全部年份</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}年
            </option>
          ))}
        </select>
        <select
          aria-label="分类"
          value={kind}
          onChange={(e) => {
            set(e.target.value);
            more(25);
          }}
        >
          {["全部", ...topics].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <div className="history-lines">
        {rows.slice(0, limit).map((r, i) => (
          <section key={i}>
            {(!i || formatYear(r.day) !== formatYear(rows[i - 1].day)) && (
              <strong>{formatYear(r.day)}年</strong>
            )}
            <div>
              <small>
                {stamp(r.day)} · {reign(s, r.day)} · {r.ruler} · {r.kind}
              </small>
              {r.text}
            </div>
          </section>
        ))}
        {!rows.length && <p>暂无记载。旧档从本次续玩起记录新事。</p>}
        {rows.length > limit && (
          <button className="wide" onClick={() => more(limit + 25)}>
            再阅二十五条
          </button>
        )}
      </div>
      <small>
        本册留存最近 2,000 条。
        {z.omitted ? "已移出 " + z.omitted + " 条。" : ""}
        导出与分享仅含本局史文，不含存档。
      </small>
    </>
  );
}
export function HistoryDesk({ s, update, open }: Props) {
  const z = s.annals,
    p = z.pending;
  const [tab, set] = useState(p ? 0 : 1);
  return (
    <section className="watch-desk history-desk">
      <div className="watch-banner">
        <div>
          <b>{s.officers[0].name} · 本纪</b>
          <span>{dual(s)}</span>
        </div>
        <div>
          <span>
            {factions[s.side]} ·{" "}
            {s.cities.filter((c) => c.owner === s.side).length} 州
          </span>
          <span>
            声望 {s.glory} · 胜绩 {s.wins}
          </span>
        </div>
      </div>
      <Review s={s} />
      <div className="tabs">
        {[p ? "大事 1" : "大事", "编年", "人物"].map((t, i) => (
          <button
            key={i}
            className={tab === i ? "teal" : ""}
            onClick={() => set(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 0 &&
        (p ? (
          <Decision s={s} p={p} key={p.key + p.day} update={update} />
        ) : (
          <div className="watch-line">
            <strong>{z.records[0]?.text ?? "暂无待议大事"}</strong>
            <p>
              {s.side !== 7
                ? "建宋后可处理开国大事。"
                : z.turn || z.passage
                  ? "后续消息最早于" +
                    dual(s, Math.max(z.next, s.day + 1)) +
                    "送达，届时依局势再议。"
                  : "暂无待议大事。新报送达时会暂停推进。"}
            </p>
            <button className="wide" onClick={() => open("天下纪事")}>
              查看天下纪事
            </button>
            {s.authority.enabled && (
              <button className="wide" onClick={() => open("削藩与集权")}>
                查看藩镇
              </button>
            )}
          </div>
        ))}
      {tab === 1 && <Rolls s={s} />}
      {tab === 2 && (
        <>
          {s.side === 7 && (
            <div className="watch-line">
              <b>访贤令</b>
              <p>优先延请文士，再访在野武将。十五日复命，六十日内只派一次。</p>
              <button
                className="wide teal"
                onClick={() => update(seek, "已遣使寻访")}
                disabled={
                  !!z.search ||
                  z.lastSearch > s.day ||
                  s.money < 300 ||
                  !s.points
                }
              >
                {z.search
                  ? dual(s, z.search) + " 复命"
                  : z.lastSearch > s.day
                    ? dual(s, z.lastSearch) + " 可再访"
                    : "寻访贤才 · 300 两 · 1 政令"}
              </button>
              {z.joined.length > 0 && <p>入朝文士 · {z.joined.join("、")}</p>}
              <button className="wide" onClick={() => open("朝堂")}>
                前往朝堂任用
              </button>
            </div>
          )}
          <div className="watch-line">
            <b>列国继位</b>
            {z.thrones.length ? (
              [...z.thrones].reverse().map((t) => (
                <p key={t.id}>
                  {factions[t.id]} · {successor(s, t.id)?.name}
                  <small>
                    {dual(s, t.day)} 继位 ·{" "}
                    {!s.cities.some((c) => c.owner === t.id)
                      ? "已失国"
                      : court(s, t.id)?.generation
                        ? "已退位"
                        : unsettled(s, t.id)
                          ? (successor(s, t.id)?.regent
                              ? "军府辅政"
                              : "新朝未稳") +
                            " · 声望 −" +
                            unsettled(s, t.id)
                          : "朝局已定"}
                  </small>
                </p>
              ))
            ) : (
              <small>尚无新君登基。</small>
            )}
          </div>
          {z.refuge.length > 0 && (
            <div className="watch-line">
              <b>流亡去向</b>
              {z.refuge.map((x) => (
                <p key={x.name}>
                  {x.name} · 曾投{factions[x.realm]}
                </p>
              ))}
            </div>
          )}
        </>
      )}
      <small>帝王纪记载本局推演，事件与人物际遇随局势变化。</small>
    </section>
  );
}
