import { useSubpage } from "./navigation.tsx";
import { dual } from "./era.ts";
import { EraLink } from "./era-view.tsx";
import { daysToTax, monthlyTax } from "./finance.ts";
import { useEffect, useState } from "react";
import {
  ChevronsRight,
  ChevronRight,
  Settings2,
  Star,
  Coins,
  Wheat,
  Swords,
  TriangleAlert,
  Landmark,
  Pause,
  Flag,
  ScrollText,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { type Game, fmt, date } from "./game.ts";
import { author, subject, due, evaluate } from "./deliberation.ts";
import { observe } from "./watch.ts";
import { realmName } from "./foreign.ts";
import {
  netFlow,
  shortcuts,
  triggers,
  measures,
  grainDays,
  snapshot,
  warnings,
  business,
  ordinary,
  pin,
  approve,
  preview,
  runDay,
  runSpan,
  type Notice,
} from "./overview.ts";

type Visit = (route: string, target?: number) => void;
type Props = {
  s: Game;
  visit: Visit;
  update: (
    effect: (g: Game) => string | void,
    msg?: string,
    close?: boolean,
  ) => void;
};
const signed = (n: number) => (n > 0 ? "+" : "") + fmt(n);
const daily = (d: number) => date(d).split("年").pop();
function Line({
  n,
  visit,
  hot = false,
}: {
  n: Notice;
  visit: Visit;
  hot?: boolean;
}) {
  return (
    <button
      className={"ov-line" + (hot ? " ov-alert" : "")}
      onClick={() => visit(n.route, n.target)}
    >
      <span>
        <b>{n.title}</b>
        <small>{n.info}</small>
      </span>
      <ChevronRight size={16} />
    </button>
  );
}
function Trends({ s }: { s: Game }) {
  const [index, select] = useState(0),
    [pick, show] = useState(-1);
  const list = [...s.survey.months, snapshot(s)],
    last = list.length - 1;
  const values = list.map((r) => r.values[index]);
  const low = Math.min(...values),
    high = Math.max(...values);
  const points = values.map((n, i) => [
    last ? 12 + (276 * i) / last : 150,
    high === low ? 65 : 112 - (92 * (n - low)) / (high - low),
  ]);
  const id = pick < 0 || pick > last ? last : pick,
    unit = ["两", "石", "人", "人", "州", ""][index];
  return (
    <div className="ov-chart">
      <div className="ov-grid">
        {measures.map((name, i) => (
          <button
            key={name}
            aria-pressed={index === i}
            onClick={() => {
              select(i);
              show(-1);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="ov-row">
        <strong>{dual(s, list[id].day)}</strong>
        <b>
          {fmt(values[id])} {unit}
        </b>
      </div>
      {last > 0 ? (
        <>
          <svg
            role="img"
            aria-label={measures[index] + "走势"}
            viewBox="0 0 300 130"
          >
            {[20, 66, 112].map((y) => (
              <path
                key={y}
                d={"M8 " + y + " H292"}
                stroke="#cbb891"
                strokeDasharray="3 3"
              />
            ))}
            <polygon
              fill="#23675d1c"
              points={
                "12,114 " +
                points.map((p) => p.join(",")).join(" ") +
                " 288,114"
              }
            />
            <polyline
              fill="none"
              stroke="#195e54"
              strokeWidth="2.5"
              points={points.map((p) => p.join(",")).join(" ")}
            />
            {points.map(([x, y], i) => (
              <g key={i} onClick={() => show(i)}>
                <circle
                  cx={x}
                  cy={y}
                  r={id === i ? 6 : 3.5}
                  stroke="#fff9ed"
                  fill={id === i ? "#ad4528" : "#195e54"}
                />
                <circle r="11" cx={x} cy={y} fill="transparent" />
              </g>
            ))}
          </svg>
          <input
            aria-label="查看历史月份"
            type="range"
            min={0}
            max={last}
            value={id}
            onChange={(e) => show(+e.target.value)}
          />
          <div className="ov-row">
            <small>{dual(s, list[0].day)}</small>
            <small>今日</small>
          </div>
          <p>
            {id
              ? "较上期 " + signed(values[id] - values[id - 1]) + " " + unit
              : "首期记录"}{" "}
            · 最高 {fmt(high)} · 最低 {fmt(low)}
          </p>
        </>
      ) : (
        <p>首份月末记录将在下月初一生成。目前只显示今日实数。</p>
      )}
      <small>
        保留最近十二个月末及今日数据。库银变化含借还款、封存与启用，财政结余不计这些款项。可点折线或拖动滑杆查看各期。
      </small>
    </div>
  );
}
function Petitions({ s, update, visit }: Props) {
  const papers = due(s).sort(
    (a, b) => Number(b.urgent) - Number(a.urgent) || a.id - b.id,
  );
  const [checked, mark] = useState<number[]>([]);
  const eligible = papers
    .filter((p) => ordinary(s, p) && !evaluate(s, p.motion).error)
    .map((p) => p.id);
  const ids = eligible.filter((id) => checked.includes(id));
  const quote = preview(s, ids);
  const text =
    quote.orders +
    " 道政令 · 库银 " +
    signed(-quote.money) +
    " 两 · 粮 " +
    signed(-quote.grain) +
    " 石";
  return (
    <>
      <div className="ov-row">
        <b>待批 {papers.length} 封</b>
        <button onClick={() => visit("奏折")}>
          奏折与早朝 <ChevronRight size={15} />
        </button>
      </div>
      {!papers.length && (
        <p>暂无待批奏折。可召集大臣议事，或在早朝补齐中枢空缺。</p>
      )}
      {eligible.length > 0 && (
        <div className="ov-batch">
          <div className="ov-row">
            <button
              onClick={() =>
                mark(ids.length === eligible.length ? [] : eligible)
              }
            >
              {ids.length === eligible.length ? "清空勾选" : "全选常奏"}
            </button>
            <button
              className="teal"
              disabled={!!quote.error}
              onClick={() => {
                if (
                  confirm(
                    "照准以下 " +
                      ids.length +
                      " 封常奏？\n" +
                      papers
                        .filter((p) => ids.includes(p.id))
                        .map((p) => subject(p.motion))
                        .join("\n") +
                      "\n" +
                      text,
                  )
                ) {
                  update(
                    (g) => approve(g, ids),
                    "已照准 " + ids.length + " 封，详见批录",
                  );
                  mark([]);
                }
              }}
            >
              一并照准 · {ids.length}
            </button>
          </div>
          <small>
            {ids.length
              ? quote.error || text
              : "可勾选日常用粮、购粮、城防与兴业事项。急奏、任免及廷议等请逐封审阅。"}
          </small>
        </div>
      )}
      {papers.map((p) => {
        const q = evaluate(s, p.motion);
        return (
          <div className="ov-paper" key={p.id}>
            <div className="ov-row">
              <small>
                {author(p)} · {daily(p.day)}
              </small>
              {p.urgent ? (
                <em>急奏</em>
              ) : (
                eligible.includes(p.id) && (
                  <label>
                    <input
                      type="checkbox"
                      checked={ids.includes(p.id)}
                      onChange={(e) =>
                        mark(
                          e.target.checked
                            ? [...ids, p.id]
                            : ids.filter((i) => i !== p.id),
                        )
                      }
                    />
                    勾选
                  </label>
                )
              )}
            </div>
            <button onClick={() => visit("奏折", p.id)}>
              <b>{subject(p.motion)}</b>
              <ChevronRight size={16} />
            </button>
            <small>{q.error || q.detail}</small>
          </div>
        );
      })}
    </>
  );
}
export function Overview({
  s,
  update,
  visit,
  tab,
  setTab,
}: Props & { tab: number; setTab: (i: number) => void }) {
  const [setup, configure] = useState(false),
    [left, remaining] = useState(0),
    [span, limit] = useState(30),
    [rate, setRate] = useState(1),
    [until, setUntil] = useState(0),
    [reason, explain] = useState("");
  useSubpage(setup ? "常用与停表" : "", () => configure(false));
  const pinned = (name: string) =>
    s.survey.pinned.some((i) => shortcuts[i] === name);
  const alerts = warnings(s),
    tasks = business(s),
    papers = due(s),
    urgent = papers.filter((p) => p.urgent);
  const z = s.survey,
    values = snapshot(s).values,
    prev = z.months.at(-1);
  const grain = grainDays(s),
    flow = netFlow(s),
    counts = [
      alerts.length + urgent.length + tasks.length,
      papers.length,
      s.unread,
      0,
    ];
  const arrivals = (g: Game) =>
    [
      ...g.rescues.map((f) => f.arrival),
      ...g.moves.map((m) => m.arrival),
      ...g.legions.filter((a) => a.routes.length).map((a) => a.ready),
      ...g.fronts.flatMap((f) => [
        f.arrival,
        ...f.pending.map((p) => p.arrival),
      ]),
    ].filter((d) => d > g.day);
  const read = (route: string, id?: number) => {
    remaining(0);
    visit(route, id);
  };
  const stop = (reason: string) => {
    remaining(0);
    explain(reason);
  };
  useEffect(() => {
    if (!left) return;
    const pause = () => {
      if (document.hidden) stop("已切到后台");
    };
    document.addEventListener("visibilitychange", pause);
    const t = window.setTimeout(() => {
      if (document.hidden) return pause();
      update(
        (g) => {
          const prior = g.conflicts.filter((w) => !w.result);
          const arrival = until === 1 ? Math.min(...arrivals(g)) : Infinity;
          const message =
            runDay(g, Math.random, until !== 0) ||
            (until === 1 && (g.day >= arrival || !arrivals(g).length)
              ? "部队行程结束"
              : until === 2 &&
                  prior.some(
                    (w) =>
                      !g.conflicts.some(
                        (n) =>
                          n.enemy === w.enemy &&
                          n.started === w.started &&
                          !n.result,
                      ),
                  )
                ? "已有战事结束"
                : until === 3 && g.day % 30 === 0
                  ? "已到下月"
                  : until === 4 && g.day % 360 === 180
                    ? "已到新年"
                    : "");
          if (message || left === 1) stop(message || "已到连续推进上限");
          else remaining(left - 1);
        },
        "",
        true,
      );
    }, 500 / rate);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", pause);
    };
  }, [left, s, rate, until]);
  const single = (n: number) =>
    update(
      (g) => {
        const d = g.day;
        const message = runSpan(g, n);
        explain(
          message ||
            (g.day - d < n
              ? "推进 " + (g.day - d) + " 日后收到新消息"
              : "已推进 " + n + " 日"),
        );
      },
      "",
      true,
    );
  return (
    <section className="overview">
      <div className="ov-scroll">
        {s.calendar.petition && <EraLink s={s} open={read} />}
        <div className="ov-seal">
          <div className="ov-row">
            <span>
              <Landmark size={16} />
              {realmName(s, s.side)} · {dual(s)}
            </span>
            <span>政令 {s.points}</span>
          </div>
          <div className="ov-numbers">
            {[Coins, Wheat, Swords].map((Icon, i) => (
              <div key={i}>
                <span>
                  <Icon size={14} />
                  {measures[i]}
                </span>
                <b>{fmt(values[i])}</b>
                <small>
                  {i === 0
                    ? prev
                      ? "较上月 " + signed(values[0] - prev.values[0])
                      : "两"
                    : i === 1
                      ? grain === null
                        ? "暂无日耗"
                        : "约 " + grain + " 日"
                      : "在外 " + fmt(values[3])}
                </small>
              </div>
            ))}
          </div>
        </div>
        <div className="ov-short">
          {z.pinned.map((i) => (
            <button key={i} onClick={() => read(shortcuts[i])}>
              {shortcuts[i]}
            </button>
          ))}
          <button
            aria-label="设置常用与停表"
            disabled={!!left}
            aria-pressed={setup}
            onClick={() => configure(!setup)}
          >
            <Settings2 size={18} />
          </button>
        </div>
        {setup ? (
          <div className="ov-settings">
            <h4>
              <Star size={16} />
              常用入口 · {z.pinned.length}/4
            </h4>
            <div className="ov-grid">
              {shortcuts.map((n, i) => (
                <button
                  key={n}
                  aria-pressed={z.pinned.includes(i)}
                  onClick={() => update((g) => pin(g, i))}
                >
                  {n}
                </button>
              ))}
            </div>
            <h4>连续推进 · 遇到以下新情况暂停</h4>
            <div className="ov-checks">
              {triggers.map((t, i) => (
                <label key={t}>
                  <input
                    type="checkbox"
                    checked={z.stops[i]}
                    onChange={() =>
                      update((g) => {
                        g.survey.stops[i] = !g.survey.stops[i];
                      })
                    }
                  />
                  {t}
                </label>
              ))}
            </div>
            <small>
              选择抵达、停战或日期时最多推一年，略过例行军报与来信。预算告急、战斗、使臣入朝、军团请旨、待裁史事等要事始终停表。关闭御览台或切到后台也会停止。
            </small>
            <div className="ov-row">
              <label>
                本次最多推进{" "}
                <select
                  aria-label="连续推进上限"
                  value={span}
                  onChange={(e) => limit(+e.target.value)}
                >
                  {[10, 30, 90, 180, 360].map((n) => (
                    <option key={n} value={n}>
                      {n} 日
                    </option>
                  ))}
                </select>
              </label>
              <button className="teal" onClick={() => configure(false)}>
                完成
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="ov-tabs">
              {["要务", "奏折", "军情", "国势"].map((t, i) => (
                <button
                  key={t}
                  aria-pressed={tab === i}
                  onClick={() => setTab(i)}
                >
                  {t}
                  {counts[i] > 0 && <sup>{counts[i]}</sup>}
                </button>
              ))}
            </div>
            {tab === 0 && (
              <>
                {!!(alerts.length + urgent.length) && (
                  <h4 className="ov-urgent">
                    <TriangleAlert size={17} />
                    急务 · {alerts.length + urgent.length}
                  </h4>
                )}
                {alerts.map((n) => (
                  <Line key={n.key} n={n} visit={read} hot />
                ))}
                {urgent.map((p) => (
                  <Line
                    key={p.id}
                    hot
                    visit={read}
                    n={{
                      title: "急奏 · " + subject(p.motion),
                      key: "",
                      route: "奏折",
                      target: p.id,
                      info: author(p),
                      priority: 0,
                    }}
                  />
                ))}
                {!alerts.length && !urgent.length && (
                  <div className="ov-peace">
                    <ShieldCheck size={18} />
                    暂无告急军情或急奏
                  </div>
                )}
                <h4>
                  <ScrollText size={16} />
                  请示与待办
                </h4>
                {tasks
                  .filter((n) => n.priority < 30)
                  .map((n) => (
                    <Line key={n.key} n={n} visit={read} />
                  ))}
                {tasks.some((n) => n.priority >= 30) && (
                  <details className="edict">
                    <summary>
                      例行通知 · {tasks.filter((n) => n.priority >= 30).length}{" "}
                      件
                    </summary>
                    {tasks
                      .filter((n) => n.priority >= 30)
                      .map((n) => (
                        <Line key={n.key} n={n} visit={read} />
                      ))}
                  </details>
                )}
                {papers.length > urgent.length && (
                  <button className="ov-line" onClick={() => setTab(1)}>
                    常奏待批 · {papers.length - urgent.length} 封
                    <ChevronRight size={16} />
                  </button>
                )}
                {s.unread > 0 && (
                  <button className="ov-line" onClick={() => setTab(2)}>
                    未读军报 · {s.unread} 封<ChevronRight size={16} />
                  </button>
                )}
                {!tasks.length && !papers.length && !s.unread && (
                  <small>今日无待办。可查看国势或推进时间。</small>
                )}
                <div className="ov-line ov-flow">
                  <span>
                    <b>
                      {flow.name} {signed(flow.value)} 两
                    </b>
                    <small>
                      {daysToTax(s)} 日后预计收州税 {fmt(monthlyTax(s))} 两
                    </small>
                  </span>
                  {!pinned("国家财政") && (
                    <button onClick={() => read("国家财政")}>财政 ›</button>
                  )}
                </div>
                <div className="ov-row ov-links">
                  {!pinned("局势") && (
                    <button onClick={() => read("局势")}>天下局势</button>
                  )}
                  <button onClick={() => read("奏报")}>全部奏报</button>
                  <button onClick={() => setTab(3)}>
                    <TrendingUp size={16} />
                    国势变化
                  </button>
                </div>
              </>
            )}
            {tab === 1 && (
              <Petitions
                s={s}
                update={(f, msg) => {
                  stop("");
                  update(f, msg);
                }}
                visit={read}
              />
            )}
            {tab === 2 && (
              <>
                <h4>
                  <Flag size={16} />
                  战场 · {s.invasions.length} 路来袭 · {s.fronts.length} 路出征
                </h4>
                {alerts
                  .filter((n) => n.target !== undefined)
                  .map((n) => (
                    <Line key={n.key} n={n} visit={read} hot />
                  ))}
                {s.fronts
                  .filter((f) => !observe(s, f).flags)
                  .map((f) => (
                    <Line
                      key={f.target}
                      visit={read}
                      n={{
                        key: "",
                        title:
                          s.cities[f.target].name +
                          " · " +
                          (f.banner?.name ?? s.officers[f.leader].name),
                        info: observe(s, f).status,
                        route: "调度",
                        target: f.target,
                        priority: 0,
                      }}
                    />
                  ))}
                <div className="ov-row ov-links">
                  <button onClick={() => read("军务")}>各路军团</button>
                  {!pinned("御前督战") && (
                    <button onClick={() => read("御前督战")}>御前督战</button>
                  )}
                  <button onClick={() => read("军报")}>军报簿</button>
                </div>
                <h4>未读军报 · {s.unread}</h4>
                {s.reports.slice(0, s.unread).map((text, i) => (
                  <p className="ov-report" key={i}>
                    {text}
                  </p>
                ))}
                {s.unread > 0 && (
                  <button
                    className="wide"
                    onClick={() => {
                      stop("");
                      update((g) => {
                        g.unread = 0;
                      }, "军报已阅");
                    }}
                  >
                    全部标为已阅
                  </button>
                )}
              </>
            )}
            {tab === 3 && <Trends s={s} />}
          </>
        )}
      </div>
      <div className="ov-clock">
        {!left && (
          <div className="speedbar">
            <select
              aria-label="时间倍速"
              value={rate}
              onChange={(e) => setRate(+e.target.value)}
            >
              {[1, 2, 5, 10].map((x) => (
                <option key={x} value={x}>
                  {x} 倍速
                </option>
              ))}
            </select>
            <select
              aria-label="推进目标"
              value={until}
              onChange={(e) => setUntil(+e.target.value)}
            >
              {[
                "最多 " + span + " 日",
                "部队抵达",
                "一场战争结束",
                "下月初一",
                "新年正月",
              ].map((x, i) => (
                <option key={i} value={i}>
                  {x}
                </option>
              ))}
            </select>
          </div>
        )}
        {(!!left || reason) && (
          <small role="status">
            {left ? dual(s) + " · 还将推进至多 " + left + " 日" : reason}
          </small>
        )}
        {left ? (
          <button className="red wide" onClick={() => stop("已手动暂停")}>
            <Pause size={16} />
            暂停推进
          </button>
        ) : (
          <div>
            <button onClick={() => single(1)}>一日</button>
            <button onClick={() => single(10)}>一旬</button>
            <button
              className="teal"
              onClick={() => {
                configure(false);
                explain("");
                if (until === 1 && !arrivals(s).length)
                  return explain("暂无在途部队");
                if (until === 2 && !s.conflicts.some((w) => !w.result))
                  return explain("尚无战事");
                remaining(until ? 360 : span);
              }}
            >
              <ChevronsRight size={16} />
              连续推进
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
