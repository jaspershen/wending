import { StaffRequest } from "./appointments-view.tsx";
import { currentPetition } from "./appointments.ts";
import { useSubpage } from "./navigation.tsx";
import { dual } from "./era.ts";
import { useState } from "react";
import { BookOpen, ScrollText, Landmark } from "lucide-react";
import { type Game, fmt, rations } from "./game.ts";
import { cabinetSlate, ministries } from "./civil.ts";
import {
  appointCabinet,
  author,
  convene,
  due,
  evaluate,
  meetingChanged,
  ministers,
  resolve,
  rule,
  subject,
  topics,
  type Topic,
  type Petition,
} from "./deliberation.ts";

type Props = {
  s: Game;
  update: (op: (g: Game) => string | void, msg?: string) => void;
};
export function AudienceLinks({
  s,
  open,
}: {
  s: Game;
  open: (tab: number) => void;
}) {
  const pending = due(s),
    urgent = pending.filter((p) => p.urgent).length;
  return (
    <div className="tabs audience-links">
      <button className={urgent ? "red" : "teal"} onClick={() => open(0)}>
        <ScrollText size={16} />
        {urgent
          ? "急奏 " + urgent
          : "待批奏折 " + (pending.length + Number(!!currentPetition(s)))}
      </button>
      <button onClick={() => open(1)}>
        <Landmark size={16} />
        {s.counsel.meeting ? "继续朝议" : "召集早朝"}
      </button>
    </div>
  );
}

function Brush({ note, write }: { note: string; write: (n: string) => void }) {
  return (
    <textarea
      aria-label="御批"
      placeholder="写下批语（可选，限一百字）"
      maxLength={100}
      value={note}
      onChange={(e) => write(e.target.value)}
      rows={2}
    />
  );
}
function Paper({
  s,
  p,
  update,
  discuss,
}: { p: Petition; discuss: (note: string) => void } & Props) {
  const [note, write] = useState(p.note);
  const { error, detail } = evaluate(s, p.motion);
  const meeting = s.counsel.meeting;
  const decide = (answer: "照准" | "驳回" | "留中") =>
    update(
      (g) => rule(g, p.id, answer, note),
      answer === "留中"
        ? "十日后再呈"
        : answer === "照准"
          ? "已照准，详见批录"
          : "已驳回",
    );
  return (
    <section className="scroll-paper">
      <div className="scroll-byline">
        <b>{author(p)}</b>
        <span>{dual(s, p.day)}</span>
      </div>
      <h3>
        {p.urgent && <em>急</em>}
        {subject(p.motion)}
      </h3>
      <p>{p.reason}</p>
      <div className="motion-cost">
        <b>准奏后</b>　{detail || "此案已无法施行"}
        <small>{error || "消耗 1 道政令"}</small>
      </div>
      {meeting?.source === p.id ? (
        <button className="wide teal" onClick={() => discuss(note)}>
          查看廷议
        </button>
      ) : (
        <>
          <Brush note={note} write={write} />
          <div className="tabs">
            <button
              className="teal"
              disabled={!!error}
              onClick={() => decide("照准")}
            >
              照准
            </button>
            <button onClick={() => decide("留中")}>留中十日</button>
            <button onClick={() => decide("驳回")}>驳回</button>
          </div>
          <button
            className="wide"
            disabled={!!meeting}
            onClick={() => discuss(note)}
          >
            {meeting ? "请先结束当前朝议" : "交付廷议"}
          </button>
        </>
      )}
    </section>
  );
}
function Convenor({
  s,
  update,
  source,
  draft,
  court,
}: {
  source?: Petition;
  draft: string;

  court: () => void;
} & Props) {
  const attending = ministers(s);
  const [topic, choose] = useState<Topic>(source?.topic ?? topics[0]);
  const [absent, exclude] = useState<string[]>([]);
  const seats = attending
    .filter((p) => !absent.includes(p.seat))
    .map((p) => p.seat);
  return (
    <>
      {source ? (
        <div className="edict-box">
          <small>原奏 · {author(source)}</small>
          <b>{subject(source.motion)}</b>
          <p>{source.reason}</p>
        </div>
      ) : (
        <>
          <h3>今日议何事</h3>
          <div className="topic-list">
            {topics.map((t) => (
              <button
                className={topic === t ? "teal" : ""}
                aria-pressed={t === topic}
                key={t}
                onClick={() => choose(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="edict-box">
        <div className="row">
          <b>召见大臣 · {seats.length} 人</b>
          <button onClick={court}>任免</button>
        </div>
        {attending.map((p) => (
          <label className="invite" key={p.seat}>
            <input
              type="checkbox"
              checked={seats.includes(p.seat)}
              disabled={source?.seat === p.seat}
              onChange={(e) =>
                exclude(
                  e.target.checked
                    ? absent.filter((a) => a !== p.seat)
                    : [...absent, p.seat],
                )
              }
            />
            <strong>{p.seat}</strong>
            {p.name}
            {source?.seat === p.seat && <small>原奏</small>}
          </label>
        ))}
        <small>
          至少召见两位中枢大臣。开朝不耗政令，采纳一案后退朝。
          {source && !ministries.includes(source.seat)
            ? "知州原奏将一并宣读。"
            : ""}
        </small>
        <button
          className="wide teal"
          disabled={seats.length < 2}
          onClick={() =>
            update(
              (g) => convene(g, topic, seats, source?.id, draft),
              "群臣已陈议",
            )
          }
        >
          传召上朝
        </button>
      </div>
    </>
  );
}
function Debate({ s, update, finish }: Props & { finish: () => void }) {
  const t = s.counsel.meeting!;
  const [index, select] = useState(0);
  const [note, write] = useState(
    s.counsel.papers.find((p) => p.id === t.source)?.note ?? "",
  );
  const options = t.voices.flatMap((v, i, voices) => {
    const same = ({ motion }: typeof v) =>
      motion.act === v.motion.act && motion.city === v.motion.city;
    return voices.findIndex(same) === i
      ? [{ ...v, i, supporters: voices.filter(same) }]
      : [];
  });
  const stale = meetingChanged(s);
  const current = t.voices[index],
    preview = evaluate(s, current.motion);
  function settle(i: number) {
    if (i !== -1 && (stale || preview.error)) return;
    update(
      (g) => resolve(g, t.id, i, note),
      i === -1 ? "已退朝" : "已颁旨施行",
    );
    finish();
  }
  return (
    <>
      <div className="row">
        <h3>{t.topic}</h3>
        <span>{dual(s, t.day)}</span>
      </div>
      <small>
        共 {options.length} 案。点选一案，核对当前钱粮后裁决。
        {t.source ? "采纳任一案即结清原折。" : ""}
      </small>
      {t.day < s.day && (
        <small>以下为开朝当日陈词，费用与能否施行按今日复核。</small>
      )}
      {stale && <p className="caution">与议官员或州城已变，请退朝后重议。</p>}
      {options.map(({ motion, i, supporters }) => {
        const { detail, error } = evaluate(s, motion);
        return (
          <button
            className={"court-option" + (i === index ? " chosen" : "")}
            aria-pressed={i === index}
            key={i}
            onClick={() => select(i)}
          >
            <strong>
              {subject(motion)}
              {t.source > 0 && i === 0 ? " · 原案" : ""}
            </strong>
            <span>{supporters.map(author).join("、")}</span>
            {[...new Set(supporters.map((v) => v.reason))].map((reason) => (
              <small key={reason}>{reason}</small>
            ))}
            {detail && <small className="action-preview">{detail}</small>}
            {error && <small className="caution">{error}</small>}
          </button>
        );
      })}
      <div className="edict-box">
        <b>拟准 · {subject(current.motion)}</b>
        <small>{preview.error || preview.detail}</small>
        <Brush note={note} write={write} />
        <button
          className="wide teal"
          disabled={!!preview.error || stale}
          onClick={() => settle(index)}
        >
          采纳此案 · 1 政令
        </button>
        <button className="wide" onClick={() => settle(-1)}>
          退朝不决{t.source ? " · 保留原折" : ""}
        </button>
      </div>
    </>
  );
}
export function Audience({
  s,
  update,
  initial,
  selectedId = 0,
  court,
}: { initial: number; selectedId?: number; court: () => void } & Props) {
  const d = s.counsel,
    party = ministers(s);
  const [tab, show] = useState(initial),
    [selected, pick] = useState(selectedId),
    [source, setSource] = useState(0),
    [draft, write] = useState("");
  const waiting = due(s).sort(
    (a, b) => Number(b.urgent) - Number(a.urgent) || a.id - b.id,
  );
  const p = waiting.find((p) => p.id === selected) ?? waiting[0];
  const held = d.papers.filter((p) => p.defer > s.day);
  const proposed = cabinetSlate(s);
  const src = waiting.find((p) => p.id === source);
  useSubpage(tab === 1 && src && !d.meeting ? "召集朝议" : "", () => go(0));
  function go(i: number) {
    setSource(0);
    show(i);
  }
  const days = rations(s) ? Math.floor(s.grain / rations(s)) : null;
  return (
    <section className="court-view audience">
      <div className="court-seal">
        <div className="row">
          <strong>{dual(s)}</strong>
          <span>政令 {s.points}</span>
        </div>
        <small>
          白银 {fmt(s.money)} 两　粮 {fmt(s.grain)} 石
          {days !== null ? " · 约 " + days + " 日" : ""}
        </small>
      </div>
      <div className="tabs court-tabs">
        {[
          "奏折 " + (waiting.length + Number(!!currentPetition(s))),
          d.meeting ? "朝议中" : "早朝",
          "批录",
        ].map((name, i) => (
          <button
            key={i}
            className={tab === i ? "teal" : ""}
            onClick={() => go(i)}
          >
            {name}
          </button>
        ))}
      </div>
      {tab === 0 && <StaffRequest s={s} update={update} />}
      {tab !== 2 && party.length < 2 && !d.meeting && (
        <div className="edict-box">
          <h3>中枢待任</h3>
          <small>
            现有 {party.length}{" "}
            位大臣。可一次补齐空缺，任文职期间不能同时领兵。不会开启州政拨款。
          </small>
          <p>{proposed.map((p) => p.seat + " " + p.name).join("、")}</p>
          <button
            className="wide teal"
            onClick={() => update((g) => appointCabinet(g), "中枢已补齐")}
          >
            补齐中枢 · 1 政令
          </button>
          <button className="wide" onClick={court}>
            自行任命
          </button>
        </div>
      )}
      {tab === 0 && (
        <>
          {p ? (
            <>
              <section key={p.id}>
                <Paper
                  p={p}
                  s={s}
                  update={update}
                  discuss={(note) => {
                    write(note);
                    setSource(p.id);
                    show(1);
                  }}
                />
              </section>
              {waiting.length > 1 && (
                <div className="paper-list">
                  <b>其余待批</b>
                  {waiting
                    .filter((row) => row.id !== p.id)
                    .map((row) => (
                      <button
                        className="choice"
                        key={row.id}
                        onClick={(e) => {
                          pick(row.id);
                          e.currentTarget.closest(".content")?.scrollTo(0, 0);
                        }}
                      >
                        {row.urgent ? "急 · " : ""}
                        {subject(row.motion)}
                        <small>
                          {author(row)}　{dual(s, row.day)}
                        </small>
                      </button>
                    ))}
                </div>
              )}
            </>
          ) : (
            !currentPetition(s) && <p>暂无待批奏折。</p>
          )}
          {held.length > 0 && (
            <div className="edict-box">
              <b>留中 · {held.length} 份</b>
              {held.map((v) => (
                <small key={v.id}>
                  {author(v)} · {subject(v.motion)} · {dual(s, v.defer)}再呈
                  {v.note ? " · " + v.note : ""}
                </small>
              ))}
            </div>
          )}
          <small>
            每旬择要呈送，粮危、敌袭可加急。留中十日后重新呈送，驳回不耗政令。获授权的宰相可代批民正常奏，急奏仍须亲裁。
          </small>
        </>
      )}
      {tab === 1 &&
        (d.meeting ? (
          <Debate
            key={d.meeting.id}
            s={s}
            update={update}
            finish={() => go(2)}
          />
        ) : (
          party.length >= 2 && (
            <Convenor
              draft={draft}
              key={source}
              s={s}
              update={update}
              court={court}
              source={src}
            />
          )
        ))}
      {tab === 2 && (
        <>
          {!d.minutes.length && <p>尚无批录。批复奏折或退朝后，可在此查阅。</p>}
          {d.minutes.map((r, i) => (
            <details
              className="edict-box"
              open={i === 0}
              key={d.next + "-" + i + "-" + r.day + r.subject}
            >
              <summary>
                {dual(s, r.day)} · {r.subject}
                <b>{r.result}</b>
              </summary>
              {r.lines.map((line, j) => (
                <p key={j}>{line}</p>
              ))}
              {r.note && <p className="vermilion">御批　{r.note}</p>}
            </details>
          ))}
          <small>
            <BookOpen size={14} /> 保存最近 36 条批复、撤折与朝议记录。
          </small>
        </>
      )}
    </section>
  );
}
