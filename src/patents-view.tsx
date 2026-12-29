import { dual } from "./era.ts";
import { useState } from "react";
import { Stamp, ScrollText, Landmark } from "lucide-react";
import { fmt, type Game } from "./game.ts";
import { ladders, review } from "./loyalty.ts";
import { posting } from "./people.ts";
import {
  commands,
  grades,
  officePay,
  titlePay,
  rankOf,
  register,
  rent,
  stipend,
  proposal,
  issuePatent,
  type Patent,
} from "./patents.ts";

type Props = { s: Game; open: () => void };
export function PatentLink({ s, open }: Props) {
  return (
    <button className="wide watch-link" onClick={open}>
      <Stamp size={16} />
      <b>官职与封爵</b>
      <span>
        军印 {s.patents.seals.filter(Boolean).length}/4 · 食邑{" "}
        {s.patents.fiefs.length}
      </span>
    </button>
  );
}
const signed = (n: number) => (n > 0 ? "+" : "") + fmt(n);
const titles = ladders.加爵.names;
export function Patents({
  s,
  initial,
  update,
  court,
  back,
}: {
  s: Game;
  initial: string;
  update: (op: (g: Game) => string, msg: string) => void;
  court: () => void;
  back: () => void;
}) {
  const [tab, show] = useState(0),
    [chosen, pick] = useState(initial),
    [place, grant] = useState(""),
    [query, find] = useState("");
  const book = s.patents,
    bill = stipend(s);
  const all = register(s).map((name) => rankOf(s, name));
  function vacancy(r: (typeof all)[number]) {
    return Object.values(ladders).some((l) => {
      return r.active && r.total >= l.merit[r[l.key] + 1];
    });
  }
  const ready = all.filter(vacancy).sort((a, b) => b.total - a.total);
  const r =
    all.find((r) => r.name === chosen) ??
    ready[0] ??
    all.find((r) => r.active) ??
    all[0];
  const chosenName = r?.name;
  const cities = s.cities.filter(
    (c) => c.owner === s.side && !book.fiefs.some((f) => f.city === c.id),
  );
  const city = cities.find((c) => c.id === place) ?? cities[0];
  function select(name: string, to = 0) {
    pick(name);
    show(to);
    find("");
  }
  function order(act: Patent, target = "", name = chosenName) {
    const p = proposal(s, name, act, target);
    const amounts = [
      p.cost ? fmt(p.cost) + " 两" : "",
      p.delta ? "忠诚 " + signed(p.delta) : "",
      p.monthly ? "月支 " + signed(p.monthly) + " 两" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    return (
      <button
        className="wide patent-action"
        aria-label={name + act + target}
        disabled={!!p.error}
        onClick={() => {
          if (
            !confirm(
              name +
                " · " +
                p.text +
                "\n耗 1 道政令" +
                (amounts ? " · " + amounts : "") +
                "，确认颁旨？",
            )
          )
            return;
          update(
            (g) => issuePatent(g, name, act, target),
            name + " · " + p.text,
          );
          pick(name);
        }}
      >
        <strong>{p.text}</strong>
        {amounts && (
          <small>
            {p.cost > 0 && (
              <>
                {fmt(p.cost)} 两 · 忠诚 {signed(p.delta)}
                <br />
              </>
            )}
            {p.cost > 0 ? "月支 " + signed(p.monthly) + " 两" : amounts}
          </small>
        )}
        {p.error && <small className="patent-error">{p.error}</small>}
      </button>
    );
  }
  const post = (x: typeof r) => x.post || posting(s, x.i) || "待命";
  const list = all
    .filter((x) =>
      (
        x.name +
        post(x) +
        (commands[x.seal]?.name ?? "") +
        titles[x.title] +
        (x.city ?? "")
      ).includes(query.trim()),
    )
    .sort((a, b) => b.salary - a.salary || b.total - a.total);
  return (
    <section className="watch-desk career-book patents">
      <div className="watch-banner">
        <div>
          <b>文武百官 · {all.length} 人</b>
          <span>可晋 {ready.length} 人</span>
        </div>
        <div>
          <span>府库 {fmt(s.money)} 两</span>
          <span>政令 {s.points}</span>
        </div>
        <div className="patent-bill">
          <span>下月官俸 {fmt(bill.salary)}</span>
          <span>食邑 {fmt(bill.fiefs)}</span>
          <b>共 {fmt(bill.total)} 两</b>
        </div>
      </div>
      <div className="tabs">
        {["封赏", "军职", "食邑", "俸册"].map((t, i) => (
          <button
            key={t}
            className={tab === i ? "teal" : ""}
            onClick={() => show(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab !== 3 && r && (
        <>
          <select
            aria-label="选官员"
            value={r.name}
            onChange={(e) => pick(e.target.value)}
          >
            {all.map((x) => (
              <option key={x.name} value={x.name}>
                {x.name} · {post(x)}
                {vacancy(x) ? " · 可晋" : ""}
              </option>
            ))}
          </select>
          <div className="watch-editor patent-person">
            <div className="patent-head">
              <span className="patent-seal">
                {r.office ? grades[r.office] : "无品"}
              </span>
              <div>
                <b>
                  {r.name} · {r.ranks[r.office]}
                </b>
                <small>
                  {titles[r.title]} · {commands[r.seal]?.name ?? post(r)}
                  {r.city ? " · 食邑" + r.city : ""}
                </small>
              </div>
            </div>
            <div className="career-count">
              <span>战功 {r.war}</span>
              <span>政绩 {r.merit}</span>
              <span>忠诚 {r.loyal}</span>
              <b>月俸 {r.salary} 两</b>
            </div>
            {!r.active ? (
              <small className="patent-error">被俘期间暂停发俸与封赏。</small>
            ) : (
              <small>
                {r.post
                  ? "文阶加成 · 政治、理财、民政、廉洁各 +" + r.office * 2
                  : "统率 " +
                    s.officers[r.i].skill +
                    " · 担任主将时官品加攻势 " +
                    r.office +
                    "%"}
              </small>
            )}
            {r.i > 0 && s.officers[r.i].honors.waiting >= 0 && (
              <small className="patent-error">
                待封战功 {review(s.officers[r.i], s.day).pending} ·
                请尽快封赏，以免失忠。
              </small>
            )}
          </div>
        </>
      )}
      {tab === 0 && r && (
        <>
          {ready.length > 0 && (
            <label>
              可晋人选 · 按功绩排序
              <select
                aria-label="可晋人选"
                value={
                  ready.some((x) => x.name === chosenName) ? chosenName : ""
                }
                onChange={(e) => pick(e.target.value)}
              >
                <option disabled value="">
                  按功选人
                </option>
                {ready.map((x) => (
                  <option key={x.name} value={x.name}>
                    {x.name} · 功绩 {x.total}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="patent-buttons">
            {order("封官")}
            {order("加爵")}
          </div>
          <small>
            战功与政绩合计为功绩。每月办成州务的知州和当月参与施政的中枢官员各记一功。文武转任时保留品级。晋升会结清待封战功，也可能引起同僚不满。
          </small>
          <details className="watch-line">
            <summary>查阅官品、爵位与俸禄</summary>
            {[ladders.封官, ladders.加爵].map((l) => (
              <div key={l.key}>
                {l.names.slice(1).map((n, i) => (
                  <div key={n} className="patent-row">
                    <span>
                      {l.key === "office"
                        ? grades[i + 1] + " · " + r.ranks[i + 1]
                        : n}
                    </span>
                    <span>
                      {l.merit[i + 1]} 功 ·{" "}
                      {(l.key === "office" ? officePay : titlePay)[i + 1]} 两
                    </span>
                  </div>
                ))}
              </div>
            ))}
            <small>
              主将每升一阶，攻势多 1%。文官每升一阶，政治、理财、民政、廉洁各加
              2，最高
              100。表内为月俸。官品、爵位和军职俸禄相加。官名与品级按游戏简化。
            </small>
          </details>
          {(r.office > 0 || r.title > 0) && (
            <details className="watch-line">
              <summary>降官与削爵</summary>
              <small>每次降一级，不退还费用。削至无爵时一并收回食邑。</small>
              {r.office > 0 && order("降官")}
              {r.title > 0 && order("削爵")}
            </details>
          )}
          <button className="wide watch-link" onClick={court}>
            <Landmark size={16} />
            任免中枢大臣与知州<span>文官与朝廷 ›</span>
          </button>
        </>
      )}
      {tab === 1 && r && (
        <>
          <small>
            每职一人，每人一印。统率达到 80
            或已有官品的武将可受印。军职可与军区、军团任命并存，只有持印者担任主将时才有相应加成。被俘自动收印，任文职前须交印。
          </small>
          {commands.map((c, k) => {
            const who = book.seals[k];
            return (
              <div className="watch-editor" key={c.name}>
                <div className="patent-row">
                  <b>{c.name}</b>
                  <span>{who || "空缺"}</span>
                </div>
                <small>
                  {c.effect} · 月俸 {c.pay} 两
                </small>
                {who && who !== chosenName ? (
                  <button className="wide" onClick={() => pick(who)}>
                    选中现任 · {who}
                  </button>
                ) : who ? (
                  order("收印")
                ) : (
                  order("授印", c.name)
                )}
              </div>
            );
          })}
        </>
      )}
      {tab === 2 && r && (
        <>
          <div className="watch-editor">
            <b>
              {titles[r.title]} · 分税 {r.title * 5}%
            </b>
            {r.city ? (
              <>
                <p>
                  {r.city} · 预计下月分得 {rent(s, r.city, r.title)} 两
                </p>
                {order("收邑")}
              </>
            ) : !r.title ? (
              <button className="wide" onClick={() => show(0)}>
                尚无爵位，前往封赏
              </button>
            ) : city ? (
              <>
                <select
                  aria-label="选食邑"
                  value={city.id}
                  onChange={(e) => grant(e.target.value)}
                >
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · 预计 {rent(s, c.id, r.title)} 两
                    </option>
                  ))}
                </select>
                {order("赐邑", city.id)}
              </>
            ) : (
              <p>暂无可封州府。</p>
            )}
          </div>
          <small>
            一人一邑，一州一主。按实缴州税分给封主，每级爵位占 5%，最多
            25%。足额分得至少 1 两时每月忠诚
            +2。免税时不分，失地收回。州政与兵权仍归朝廷。
          </small>
          {book.fiefs.map((f) => (
            <button key={f.city} className="wide" onClick={() => pick(f.name)}>
              {f.city} · {f.name} · {titles[rankOf(s, f.name).title]}
            </button>
          ))}
        </>
      )}
      {!r && tab !== 3 && <small>暂无在任官员。</small>}
      {tab === 3 && (
        <>
          <div className="watch-line">
            <b>
              {book.last < 0
                ? "本朝尚未结算官俸"
                : dual(s, book.last) + " · 实付 " + fmt(book.paid) + " 两"}
            </b>
            {book.short > 0 && (
              <small className="patent-error">
                缺额 {fmt(book.short)} 两 · 领俸者忠诚 −3
              </small>
            )}
            <small>
              每月初一收税、发军饷后支付官俸与食邑。府库不足时领俸者忠诚
              −3，本月缺额不再追补。被俘或离任停发。
            </small>
          </div>
          <details className="watch-line">
            <summary>
              <ScrollText size={15} /> 诏令簿 · 近 {book.edicts.length} 条
            </summary>
            {book.edicts.map((e, i) => (
              <div className="career-note" key={i}>
                <small>{dual(s, e.day)}</small>
                {e.text}
              </div>
            ))}
          </details>
          <input
            type="search"
            placeholder="搜姓名、职务、爵位或食邑"
            aria-label="搜索俸册"
            value={query}
            onChange={(e) => find(e.target.value)}
          />
          <small>按月俸排列，金额另列食邑分税。点选可封赏。</small>
          {list.map((x) => (
            <button
              key={x.name}
              className="patent-entry"
              onClick={() => select(x.name)}
            >
              <div className="patent-row">
                <b>
                  {x.name} · {titles[x.title]}
                </b>
                <span>
                  {x.salary} 两
                  {x.city && x.active ? " + " + rent(s, x.city, x.title) : ""}
                </span>
              </div>
              <small>
                {commands[x.seal]?.name ?? post(x)} · {x.ranks[x.office]}
                {x.city ? " · " + x.city : ""}
              </small>
            </button>
          ))}
          {!list.length && <small>未找到匹配的官员。</small>}
        </>
      )}
      <button className="wide" onClick={back}>
        返回将领
      </button>
    </section>
  );
}
