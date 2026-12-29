import { Ratings, PowerLine, shortStats } from "./ratings-view.tsx";
import { dual } from "./era.ts";
import { warning } from "./patronage.ts";
import { realmName } from "./foreign.ts";
import { brief } from "./maneuvers.ts";
import { Compatibility } from "./careers-view.tsx";
import { Kit, BattleGround, Weather } from "./arms-view.tsx";
import { kits } from "./arms.ts";

import { observe } from "./watch.ts";
import { useMemo, useState, useLayoutEffect, useRef } from "react";
import { Flag, ChevronRight } from "lucide-react";
import {
  type Game,
  defendersLeft,
  fmt,
  stagingSites,
  fieldCounts,
  sum,
  stage,
} from "./game.ts";
import {
  type Order,
  type Limits,
  type Theater,
  type Role,
  standard,
  goals,
  tactics,
  roles,
  availableCorps,
  generals,
  prepare,
  establish,
  unit,
  losses,
  marshal,
  setOrders,
  dispatchWing,
} from "./theaters.ts";
import { force } from "./strategy.ts";
import { SpecialCouncil } from "./special-view.tsx";

type Props = {
  s: Game;
  update: (fn: (g: Game) => string, msg: string) => void;
};
export function TheaterLink({ s, open }: { s: Game; open: () => void }) {
  const n = s.theaters.plans.filter((p) => p.state !== "结束").length;
  return (
    <button className="wide watch-link" onClick={open}>
      <Flag size={17} />
      <b>战区与会战</b>
      <span>{n ? n + " 个战区" : "统领多路军团"}</span>
      <ChevronRight size={15} />
    </button>
  );
}
const titles = {
  days: "期限（自设立起）",
  loss: "折损上限（人）",
  budget: "出击粮额（石）",
  money: "军械预算（两）",
};
function Policy({ value, set }: { value: Limits; set: (n: Limits) => void }) {
  return (
    <>
      <div className="tabs">
        {tactics.map((strategy) => (
          <button
            key={strategy}
            className={value.strategy === strategy ? "teal" : ""}
            aria-pressed={value.strategy === strategy}
            onClick={() => set({ ...value, strategy })}
          >
            {strategy}
          </button>
        ))}
      </div>
      <small>
        {value.strategy === "合兵会战"
          ? "主力攻城，其他作战军团赶赴同一战场。会合后共同攻防，分担伤亡，拦截敌援。"
          : "主力优先逼近敌都，东西两路各择边城，目标不足时转援友军。"}
      </small>
      {value.strategy === "合兵会战" && (
        <label>
          <input
            type="checkbox"
            checked={value.wait}
            onChange={(e) => set({ ...value, wait: e.target.checked })}
          />{" "}
          等各作战军团会齐再战
        </label>
      )}
      <label>
        <input
          type="checkbox"
          checked={value.rescue}
          onChange={(e) => set({ ...value, rescue: e.target.checked })}
        />{" "}
        授权预备军自动驰援
      </label>
      <label>
        <input
          type="checkbox"
          checked={value.retreat}
          onChange={(e) => set({ ...value, retreat: e.target.checked })}
        />{" "}
        授权危急时撤军休整
      </label>
      <div className="theater-grid">
        {(Object.keys(titles) as (keyof typeof titles)[]).map((k) => (
          <label key={k}>
            {titles[k]}
            <input
              type="number"
              min={k === "loss" ? 1 : 0}
              inputMode="numeric"
              value={value[k] ?? ""}
              onChange={(e) => set({ ...value, [k]: +e.target.value })}
            />
          </label>
        ))}
      </div>
      <small>
        期限按日计，填 0
        不限期。粮额只管统帅调兵出击，军械预算只管自动配发投石车。日常口粮、自动运粮和亲下军令另计。达到限额将暂停新调遣，已出发的军队继续执行原令。
      </small>
    </>
  );
}
const countries = (s: Game) =>
  [...new Set(s.cities.map((c) => c.owner))].filter(
    (i) =>
      i !== s.side &&
      stagingSites(s, i).length &&
      !s.theaters.plans.some((p) => p.state !== "结束" && p.enemy === i),
  );
function initial(s: Game, enemy: number): Order {
  const sites = stagingSites(s, enemy),
    ids = generals(s);
  const roster = (["主力", "东路", "预备"] as Role[]).map((role, i) => ({
    key: 0,
    site: sites[i % sites.length],
    role,
    leader: ids[i] ?? -1,
    count: [20000, 15000, 10000][i],
  }));
  return {
    ...standard,
    enemy,
    name: realmName(s, enemy) + "战区",
    goal: "攻灭敌国",
    roster,
  };
}
function Found({ s, update, back }: Props & { back: () => void }) {
  const enemies = useMemo(() => countries(s), [s]);
  const [o, set] = useState(() =>
    initial(s, enemies.includes(3) ? 3 : (enemies[0] ?? -1)),
  );
  const { enemy, roster } = o;
  const sites = stagingSites(s, enemy),
    free = generals(s),
    available = availableCorps(s).filter((a) => sites.includes(a.city));
  const draft = useMemo(() => prepare(s, o), [s, o]);
  const patch = (index: number, r: Partial<Order["roster"][number]>) =>
    set({
      ...o,
      roster: roster.map((old, i) => (i === index ? { ...old, ...r } : old)),
    });
  if (!enemies.length)
    return (
      <p>
        暂无其他接壤国家可设战区。
        <button className="wide" onClick={back}>
          返回
        </button>
      </p>
    );
  const corps = draft.error
    ? []
    : draft.g.theaters.plans[0].slots.map(
        (x) => draft.g.legions.find((a) => a.banner.id === x.key)!,
      );
  const n = sum(corps.map(force));
  const declare = o.goal !== "守备边境" && !s.wars[enemy];
  const title = o.name + " · " + o.goal + " · " + fmt(n) + " 人";
  return (
    <div className="edict-form theater-form">
      <button className="wide" onClick={back}>
        返回战区总览
      </button>
      <div className="theater-grid">
        <label>
          目标势力
          <select
            value={enemy}
            onChange={(e) => set(initial(s, +e.target.value))}
          >
            {enemies.map((i) => (
              <option key={i} value={i}>
                {realmName(s, i)}
                {s.wars[i] ? " · 交战" : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          战略目标
          <select
            value={o.goal}
            onChange={(e) => set({ ...o, goal: goals[e.target.selectedIndex] })}
          >
            {goals.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        战区名称
        <input
          type="text"
          maxLength={12}
          value={o.name}
          onChange={(e) => set({ ...o, name: e.target.value })}
        />
      </label>
      <div className="tabs">
        <button onClick={() => set({ ...o, roster: initial(s, enemy).roster })}>
          三路 · 4.5 万
        </button>
        <button
          onClick={() =>
            set({
              ...o,
              roster: (["主力", "东路", "西路", "预备"] as const).map(
                (role, i) => ({
                  role,
                  key: 0,
                  site: sites[i % sites.length],
                  leader: free[i] ?? -1,
                  count: [80000, 50000, 40000, 30000][i],
                }),
              ),
            })
          }
        >
          四路 · 20 万
        </button>
      </div>
      <small>
        以上预设会重填各路，可继续修改。主力主将兼任大元帅。可新编或调入本国边境的闲置军团。新军优先抽调禁军，继以附近城防军，最后动用亲军。
      </small>
      {n > 0 && o.strategy === "合兵会战" && (
        <Compatibility
          s={s}
          team={corps.flatMap((a, i) =>
            roster[i].role === "预备" ? [] : [a.leader],
          )}
        />
      )}
      {roster.map((r, i) => (
        <section className="theater-unit" key={i}>
          <div className="theater-head">
            <b>{i ? "第 " + (i + 1) + " 路" : "大元帅 · 主力"}</b>
            {i > 0 && (
              <select
                aria-label={"第" + (i + 1) + "路任务"}
                value={r.role}
                onChange={(e) => patch(i, { role: e.target.value as Role })}
              >
                {roles.slice(1).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            )}
            {i > 0 && roster.length > 2 && (
              <button
                onClick={() =>
                  set({ ...o, roster: roster.filter((_, j) => j !== i) })
                }
              >
                移除
              </button>
            )}
          </div>
          {available.length > 0 && (
            <select
              aria-label={"第" + (i + 1) + "路军团"}
              value={r.key}
              onChange={(e) => patch(i, { key: +e.target.value })}
            >
              <option value={0}>新编军团</option>
              {available.map((a) => (
                <option key={a.banner.id} value={a.banner.id}>
                  {a.banner.name} · {s.officers[a.leader].name} ·{" "}
                  {fmt(force(a))}
                </option>
              ))}
            </select>
          )}
          {!r.key && (
            <>
              <div className="theater-grid">
                <label>
                  {i ? "主将" : "大元帅"}
                  <select
                    value={r.leader}
                    onChange={(e) => patch(i, { leader: +e.target.value })}
                  >
                    <option value={-1}>请选择</option>
                    {free.map((k) => (
                      <option
                        key={k}
                        value={k}
                        disabled={roster.some(
                          (v, j) => j !== i && !v.key && v.leader === k,
                        )}
                      >
                        {s.officers[k].name} · {shortStats(s, k)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  集结地
                  <select
                    value={r.site}
                    onChange={(e) => patch(i, { site: +e.target.value })}
                  >
                    {sites.map((k) => (
                      <option key={k} value={k}>
                        {s.cities[k].name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                第 {i + 1} 路人数
                <input
                  type="number"
                  inputMode="numeric"
                  min={1000}
                  value={r.count || ""}
                  onChange={(e) => patch(i, { count: +e.target.value })}
                />
              </label>
            </>
          )}
          <Kit
            label={"第" + (i + 1) + "路兵种"}
            value={
              r.kit ?? available.find((a) => a.banner.id === r.key)?.banner.kit
            }
            change={(kit) => patch(i, { kit: kit ?? -1 })}
          />
          {corps[i] && <Ratings s={draft.g} a={corps[i]} />}
          {corps[i] && (
            <small>
              {fieldCounts(corps[i])
                .map((n, j) => ["亲军", "禁军", "城防"][j] + " " + fmt(n))
                .join(" · ")}
              <br />
              {dual(s, Math.max(s.day, corps[i].ready))}就绪
              <br />
              <Weather
                id={corps[i].city}
                day={Math.max(s.day, corps[i].ready)}
              />
            </small>
          )}
        </section>
      ))}
      {roster.length < 4 && (
        <button
          className="wide"
          onClick={() =>
            set({
              ...o,
              roster: [
                ...roster,
                {
                  key: 0,
                  role: roster.some((r) => r.role === "预备") ? "西路" : "预备",
                  site: sites[0],
                  leader:
                    free.find(
                      (k) => !roster.some((r) => !r.key && r.leader === k),
                    ) ?? -1,
                  count: 10000,
                },
              ],
            })
          }
        >
          ＋ 增加一路
        </button>
      )}
      {o.goal !== "守备边境" ? (
        <Policy value={o} set={(v) => set({ ...o, ...v })} />
      ) : (
        <small>
          不主动宣战。敌军来袭时，主帅会就近调兵前往受威胁的州，接敌时由你决定派哪一路救援。
        </small>
      )}
      <div className="edict-quote">
        {draft.error || title}
        <div>
          库粮 {fmt(s.grain)} 石 · 库银 {fmt(s.money)} 两
        </div>
        {declare && (
          <strong>
            确认后立即向{realmName(s, enemy)}宣战。{warning(s, enemy)}
          </strong>
        )}
      </div>
      <button
        className="wide teal"
        disabled={!!draft.error}
        onClick={() => {
          if (
            confirm(
              title +
                "，共 " +
                roster.length +
                " 路。" +
                (declare
                  ? "将向" + realmName(s, enemy) + "宣战。" + warning(s, enemy)
                  : "") +
                "确认调兵？",
            )
          ) {
            update((g) => establish(g, o), "战区已设立，推进日期以集结");
            back();
          }
        }}
      >
        颁布战区军令
      </button>
    </div>
  );
}
function Card({
  s,
  p,
  update,
  watch,
}: Props & { p: Theater; watch: () => void }) {
  const [edit, set] = useState(false),
    [limits, change] = useState<Limits>(p);
  const live = p.state !== "结束",
    chief = unit(s, p.slots[0].key);
  const lines = s.fronts.filter(
    (b) =>
      b.banner?.enemy === p.enemy &&
      p.slots.some((x) => x.key === b.banner!.id),
  );
  const at = (s: Game) => s.theaters.plans.find((x) => x.id === p.id)!;
  function act(action: Parameters<typeof setOrders>[3]) {
    if (
      action === "撤销" &&
      !confirm("撤销战区并交还各军指挥权？现有战斗继续，军团保留。")
    )
      return;
    if (action === "撤回" && !confirm("召回本战区各进攻军团，暂停后续调遣？"))
      return;
    update((g) => setOrders(g, p.id, limits, action), "军令已传达");
    set(false);
  }
  return (
    <div className="theater-card">
      <div className="watch-banner">
        <div>
          <b>{p.name}</b>
          <span>
            {p.state} · 第{" "}
            {(live ? s.day : (p.news[0]?.day ?? s.day)) - p.since + 1} 日
          </span>
        </div>
        <div>
          {realmName(s, p.enemy)} · {p.goal} ·{" "}
          {p.goal === "守备边境" ? "边军待命" : p.strategy}
        </div>
        {live && (
          <div>
            大元帅{" "}
            {chief && chief.leader >= 0
              ? s.officers[chief.leader].name
              : "待任"}{" "}
            · 辖 {p.slots.length} 路 ·{" "}
            {fmt(
              sum(
                p.slots.map((r) => {
                  const a = unit(s, r.key);
                  return a ? force(a) : 0;
                }),
              ),
            )}{" "}
            人
          </div>
        )}
      </div>
      <div className="watch-metrics">
        <span>
          取州<b>{p.wins}</b>
        </span>
        <span>
          会战<b>{p.fights}</b>
        </span>
        <span>
          折损<b>{fmt(live ? losses(s, p) : p.losses)}</b>
        </span>
        <span>
          余粮额<b>{fmt(p.budget - p.grain)}</b>
        </span>
      </div>
      {p.reason && <div className="watch-risk">{p.reason}</div>}
      <small>
        拨粮 {fmt(p.grain)} / {fmt(p.budget)} 石 · 军械 {fmt(p.funds)} /{" "}
        {fmt(p.money)} 两
      </small>
      {live && (
        <small>
          期限 {p.days ? dual(s, p.since + p.days) : "不限"} · 折损上限{" "}
          {fmt(p.loss)} 人
        </small>
      )}
      {live && (
        <>
          {s.invasions
            .filter((r) => r.owner === p.enemy)
            .map((r) => (
              <div className="watch-risk" key={r.target}>
                {s.cities[r.target].name}告急 · 敌军 {brief(s, r).range} 人 · 余{" "}
                {r.arrival - s.day} 日<br />
                接敌时请裁定援军。
              </div>
            ))}
          {p.slots.map(({ key, role }, i) => {
            const a = unit(s, key);
            if (!a) return <small key={key}>{role} · 已离编</small>;
            const wing = "city" in a ? a.wing : undefined;
            const where =
              "city" in a
                ? wing
                  ? wing.target +
                    (wing.joined
                      ? " · 会战中"
                      : " · 余 " + (a.ready - s.day) + " 日合围")
                  : s.cities[a.city].name +
                    (a.ready > s.day
                      ? " · 余 " + (a.ready - s.day) + " 日就绪"
                      : " · 待命")
                : s.cities[a.target].name + " · " + stage(s, a);
            return (
              <div className="theater-unit" key={key}>
                <div className="theater-head">
                  <b>
                    {role} · {a.banner!.name}
                  </b>
                  <strong>{fmt(force(a))} 人</strong>
                  <small>
                    {kits[a.banner!.kit ?? -1]?.name ?? "依三军编制"}
                  </small>
                </div>
                <span>
                  {s.officers[a.leader]?.name ?? "待任"} · {where}
                </span>
                <small>
                  士气 {a.morale} · <PowerLine s={s} a={a} />
                </small>
                {i > 0 && !wing && a.leader > 0 && (
                  <details>
                    <summary>临时调令</summary>
                    <button
                      className="wide"
                      onClick={() => {
                        if (
                          confirm(
                            "由" +
                              s.officers[a.leader].name +
                              "接任大元帅，原主力对调任务？",
                          )
                        )
                          update((g) => marshal(g, at(g), key), "已换帅");
                      }}
                    >
                      接任大元帅
                    </button>
                    {"city" in a &&
                      a.ready <= s.day &&
                      p.state === "执行中" &&
                      lines.map((b) => (
                        <button
                          key={b.target}
                          className="wide"
                          onClick={() => {
                            if (
                              confirm(
                                "派" +
                                  a.banner.name +
                                  "会攻" +
                                  s.cities[b.target].name +
                                  "？将占用出击粮额。",
                              )
                            )
                              update(
                                (g) =>
                                  dispatchWing(
                                    g,
                                    at(g),
                                    g.legions.find((x) => x.banner.id === key)!,
                                    g.fronts.find(
                                      (x) => x.target === b.target,
                                    )!,
                                  ),
                                "会战军令已发",
                              );
                          }}
                        >
                          驰援{s.cities[b.target].name}
                        </button>
                      ))}
                  </details>
                )}
              </div>
            );
          })}
          {lines.map((b) => {
            const q = observe(s, b),
              n = defendersLeft(b);
            const coming = sum(
              s.legions
                .filter((a) => a.wing?.main === b.banner!.id && !a.wing.joined)
                .map(force),
            );
            return (
              <section className="theater-unit theater-fight" key={b.target}>
                <div className="theater-head">
                  <b>
                    {s.cities[b.target].name} · {b.allied ? "会战" : "进军"}
                  </b>
                  <span>{stage(s, b)}</span>
                </div>
                <div className="theater-head">
                  <b>我军 {fmt(q.troops)}</b>
                  <strong>守军 {fmt(n)}</strong>
                </div>
                <BattleGround s={s} b={b} compact />
                <div className="theater-bar">
                  <i
                    style={{
                      width: (q.troops * 100) / Math.max(1, n + q.troops) + "%",
                    }}
                  />
                </div>
                <small>
                  主攻 {fmt(sum(b.ours))} · 协同 {fmt(b.allied ?? 0)} · 待援{" "}
                  {fmt(coming + q.aid + q.pending)}
                </small>
                <small>
                  折损 {fmt(q.lost)} · 士气 {b.morale} · 营粮 {q.food ?? "—"} 日
                </small>
                <SpecialCouncil
                  s={s}
                  target={b.target}
                  update={(f, m) => update(f, m)}
                />
              </section>
            );
          })}
          <div className="tabs">
            <button
              onClick={() => {
                change(p);
                set(!edit);
              }}
            >
              {edit ? "收起" : "调整军令"}
            </button>
            {p.state === "执行中" && (
              <button onClick={() => act("暂停")}>暂停调遣</button>
            )}
            <button onClick={watch}>督战</button>
          </div>
          {edit && (
            <div className="edict-form">
              {p.goal !== "守备边境" ? (
                <Policy value={limits} set={change} />
              ) : (
                <>
                  <label>
                    守备期限（天，0 不限）
                    <input
                      type="number"
                      min={0}
                      value={limits.days}
                      onChange={(e) =>
                        change({ ...limits, days: +e.target.value })
                      }
                    />
                  </label>
                  <label>
                    折损上限（人）
                    <input
                      type="number"
                      min={1}
                      value={limits.loss}
                      onChange={(e) =>
                        change({ ...limits, loss: +e.target.value })
                      }
                    />
                  </label>
                </>
              )}
              <button className="teal wide" onClick={() => act("执行")}>
                更新并执行
              </button>
              {!!lines.length && (
                <button className="wide" onClick={() => act("撤回")}>
                  各路撤军
                </button>
              )}
              <button className="wide red" onClick={() => act("撤销")}>
                撤销战区，保留各军
              </button>
            </div>
          )}
        </>
      )}
      <details open={live}>
        <summary>战区军报 · {p.news.length}</summary>
        {p.news.map((n, i) => (
          <small className="theater-news" key={i}>
            {dual(s, n.day)}　{n.text}
          </small>
        ))}
      </details>
    </div>
  );
}
export function Theaters({ s, update, watch }: Props & { watch: () => void }) {
  const [create, set] = useState(false),
    [archive, show] = useState(false);
  const desk = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const parent = desk.current?.closest(".content");
    if (parent) parent.scrollTop = 0;
  }, [create, archive]);
  if (create)
    return (
      <Found
        s={s}
        update={update}
        back={() => {
          set(false);
          show(false);
        }}
      />
    );
  const rows = s.theaters.plans.filter((p) => (p.state === "结束") === archive);
  return (
    <section ref={desk} className="watch-desk">
      <div className="tabs">
        {["现役战区", "历次战役"].map((v, i) => (
          <button
            key={v}
            className={+archive === i ? "teal" : ""}
            onClick={() => show(!!i)}
          >
            {v}
          </button>
        ))}
      </div>
      {!archive && (
        <button className="wide teal" onClick={() => set(true)}>
          ＋ 新设战区
        </button>
      )}
      {!rows.length && (
        <div className="watch-empty">
          <h3>{archive ? "尚无战役结报" : "统领多路军团"}</h3>
          <p>
            {archive
              ? "战区结束后可在此查看军报。"
              : "选择目标国，任命大元帅，编入二至四路军团。可在南线合兵攻城，同时在北境集结预备军。每旬收到战区军报。"}
          </p>
        </div>
      )}
      {rows.map((p) => (
        <Card key={p.id} s={s} p={p} update={update} watch={watch} />
      ))}
    </section>
  );
}
