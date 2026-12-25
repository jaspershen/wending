import { useState } from "react";
import {
  ChevronRight,
  Castle,
  Crown,
  Shield,
  Swords,
  MapPin,
} from "lucide-react";
import { district, depot, bases, color, assigned } from "./regions.ts";
import {
  issueZone,
  zonePlan,
  recruit,
  recruitPlan,
  rolls,
  guardSlots,
  capital,
  cityTroops,
  available,
  fmt,
  sum,
  corps,
  payroll,
  type Game,
} from "./game.ts";
import { CityTroops } from "./administration.tsx";
import { GuardPolicy } from "./campaign.tsx";
type Props = {
  s: Game;
  city: number;
  update: (
    fn: (g: Game) => string | void,
    msg?: string,
    close?: boolean,
  ) => void;
};
const titles = ["主将", "副将"];
export function ZonePanel({
  s,
  city,
  update,
  creating,
  select,
  back,
  locate,
  move,
  enlist,
}: Props & {
  creating: boolean;
  select: (i: number) => void;
  back: () => void;
  locate: (i: number) => void;
  move: () => void;
  enlist: () => void;
}) {
  const base = depot(s, city),
    z = district(city, s);
  const [mode, edit] = useState(creating ? 1 : 0);
  const members = z.cities.filter((i) => s.cities[i].owner === s.side);
  const [label, rename] = useState(creating ? "" : z.name.slice(0, -2));
  const [chief, appoint] = useState(creating ? -1 : z.chief),
    [deputy, assist] = useState(creating ? -1 : z.deputy);
  const [chosen, setChosen] = useState<number[]>(creating ? [] : members),
    [hub, setHub] = useState(creating ? -1 : base);
  const [query, find] = useState(""),
    [filter, scope] = useState(-1),
    [giveTo, give] = useState(-1);
  const free = s.officers.flatMap((o, i) =>
    i && o.hired && (available(s, i) || (!creating && assigned(s, i) === z))
      ? [i]
      : [],
  );
  const seat = capital(s);
  const head = chosen.includes(seat)
    ? seat
    : chosen.includes(hub)
      ? hub
      : (chosen[0] ?? -1);
  const order = {
    id: creating ? -1 : z.id,
    name: label,
    hub: head,
    chief,
    deputy,
    cities: chosen,
    giveTo,
  };
  const plan = zonePlan(s, order);
  const save = () => {
    if (plan.error) return;
    const transfers = chosen.filter((i) => creating || !members.includes(i));
    if (
      (transfers.length || plan.dropped.length || head !== base) &&
      !confirm(
        plan.zone.name +
          " · 大营" +
          s.cities[head].name +
          "，辖 " +
          chosen.length +
          " 州。划入 " +
          transfers.length +
          " 州，划出 " +
          plan.dropped.length +
          " 州。" +
          (plan.absorbed.length
            ? plan.absorbed.join("、") + "将撤销，原将领卸任。"
            : "") +
          "大营所在州随驻军一并划转。确认颁令？",
      )
    )
      return;
    update((g) => issueZone(g, order), plan.zone.name + "军令已生效");
    select(head);
  };
  if (mode === 0)
    return (
      <section className="district-desk">
        <div className="district-banner">
          <div>
            <i style={{ background: color(z.id) }} />
            <strong>{z.name}</strong>
            <span>{members.length} 州</span>
          </div>
          <div>
            <MapPin size={15} />
            {s.cities[base].name}大营
            <span>驻防 {fmt(sum(cityTroops(s, base)))} 人</span>
          </div>
        </div>
        <CityTroops s={s} id={base} />
        <div className="zone-staff">
          {[z.chief, z.deputy].map((i, k) => (
            <div key={k}>
              <small>{titles[k]}</small>
              <b>{s.officers[i]?.name ?? "待任命"}</b>
              {i >= 0 && (
                <small>
                  统率 {s.officers[i].skill} · 忠诚 {s.officers[i].loyal}
                </small>
              )}
            </div>
          ))}
        </div>
        <div className="tabs">
          <button className="teal" onClick={() => edit(2)}>
            任免将领
          </button>
          <button onClick={() => edit(1)}>调整辖区</button>
        </div>
        <div className="sector-heading">
          <strong>下辖州府</strong>
          <span>点州名定位</span>
        </div>
        <div className="zone-towns">
          {members.map((i) => (
            <button key={i} onClick={() => locate(i)}>
              {i === base && <Castle size={13} />}
              {s.cities[i].name}
            </button>
          ))}
        </div>
        <div className="tabs">
          <button onClick={move}>军区调防</button>
          <button onClick={enlist}>军队招募</button>
        </div>
        <button className="wide" onClick={back}>
          全部军区
        </button>
      </section>
    );
  const candidates = s.cities.flatMap((c, i) =>
    c.owner === s.side &&
    (filter === -1 ||
      (filter === -2 && chosen.includes(i)) ||
      district(i, s).id === filter) &&
    (c.name + district(i, s).name).includes(query.trim())
      ? [i]
      : [],
  );
  return (
    <section className="district-desk">
      <div className="sector-heading">
        <strong>{creating ? "新设军区" : z.name}</strong>
        <span>{mode === 2 ? "任免将领" : "辖区规划"}</span>
      </div>
      {mode === 1 && (
        <>
          <label className="field-action">
            区名
            <input
              value={label}
              aria-label="军区名称"
              placeholder="如 河朔"
              maxLength={8}
              onChange={(e) => rename(e.target.value)}
            />
            军区
          </label>
          <div className="zone-selected">
            <b>已选 {chosen.length} 州</b>
            <small>
              {chosen.map((i) => s.cities[i].name).join("、") ||
                "勾选下方州府划入新军区。"}
            </small>
          </div>
          <div className="zone-filter">
            <input
              type="search"
              aria-label="查找辖区州府"
              placeholder="搜索州名"
              value={query}
              onChange={(e) => find(e.target.value)}
            />
            <select
              aria-label="按原军区筛选"
              value={filter}
              onChange={(e) => scope(+e.target.value)}
            >
              <option value={-1}>全部军区</option>
              <option value={-2}>已选州府</option>
              {bases(s).map((i) => (
                <option key={i} value={district(i, s).id}>
                  {district(i, s).name}
                </option>
              ))}
            </select>
          </div>
          <div className="zone-choices">
            {candidates.map((i) => {
              const current = district(i, s),
                on = chosen.includes(i);
              return (
                <label key={i} className={on ? "picked" : ""}>
                  <input
                    type="checkbox"
                    aria-label={"划入" + s.cities[i].name}
                    checked={on}
                    onChange={() =>
                      setChosen(
                        on ? chosen.filter((j) => j !== i) : [...chosen, i],
                      )
                    }
                  />
                  <b>{s.cities[i].name}</b>
                  <small>
                    {current.name}
                    {depot(s, i) === i ? " · 大营" : ""}
                  </small>
                </label>
              );
            })}
            {!candidates.length && <small>未找到州府</small>}
          </div>
          <label className="field-action">
            大营
            <select
              aria-label="军区大营"
              value={head}
              disabled={!chosen.length || chosen.includes(seat)}
              onChange={(e) => setHub(+e.target.value)}
            >
              {!chosen.length && <option value={-1}>请先选择州府</option>}
              {chosen.map((i) => (
                <option value={i} key={i}>
                  {s.cities[i].name}
                </option>
              ))}
            </select>
          </label>
          {plan.dropped.length > 0 && (
            <label className="field-action">
              划出 {plan.dropped.length} 州至
              <select
                aria-label="接收军区"
                value={giveTo}
                onChange={(e) => give(+e.target.value)}
              >
                <option value={-1}>请选择</option>
                {bases(s)
                  .filter((i) => i !== base)
                  .map((i) => (
                    <option value={district(i, s).id} key={i}>
                      {district(i, s).name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <small>
            普通州府划转不带兵。划入大营所在州时，驻军随州划入。京师始终为所在军区的大营。
          </small>
          {plan.absorbed.length > 0 && (
            <small className="caution">
              {plan.absorbed.join("、")}将撤销，原将领卸任。
            </small>
          )}
        </>
      )}
      {titles.map((role, k) => (
        <label className="field-action" key={role}>
          {role}
          <select
            aria-label={"军区" + role}
            value={k ? deputy : chief}
            disabled={k === 1 && chief < 0}
            onChange={(e) => {
              const n = +e.target.value;
              if (k) assist(n);
              else {
                appoint(n);
                if (n < 0 || n === deputy) assist(-1);
              }
            }}
          >
            <option value={-1}>暂不任命</option>
            {free
              .filter((i) => !k || i !== chief)
              .map((i) => (
                <option key={i} value={i}>
                  {s.officers[i].name} · 统率 {s.officers[i].skill}
                </option>
              ))}
          </select>
        </label>
      ))}
      <small>军区将领负责辖区迎战。卸任后可编入野战军团。</small>
      {plan.error && <small className="caution">{plan.error}</small>}
      <div className="tabs">
        <button onClick={() => (creating ? back() : select(city))}>取消</button>
        <button className="teal" disabled={!!plan.error} onClick={save}>
          {creating ? "设立军区" : mode === 2 ? "确认任命" : "保存辖区"}
        </button>
      </div>
    </section>
  );
}
const troopIcons = [Crown, Swords, Shield];
export function RecruitmentPanel({ s, city, update }: Props) {
  const [tier, choose] = useState(2),
    [area, setArea] = useState(city),
    [amount, set] = useState("1000");
  const count = Number(amount),
    order = { tier, area, count },
    p = recruitPlan(s, order);
  const totals = rolls(s),
    source = corps[tier + 1]?.name ?? "百姓",
    to = corps[tier].name;
  const n = p.error ? 0 : count;
  const [receipt, record] = useState("");
  return (
    <section className="district-desk recruitment">
      <div className="civil-funds">
        <span>钱 {fmt(s.money)} 贯</span>
        <span>政令 {s.points}/4</span>
        <b>{10 - (s.day % 10)} 日后换旬</b>
      </div>
      <div className="recruit-path">
        {[2, 1, 0].map((i) => {
          const Icon = troopIcons[i];
          return (
            <button
              key={i}
              aria-pressed={i === tier}
              onClick={() => {
                choose(i);
                set(String(corps[i].levy));
                record("");
              }}
            >
              <Icon size={18} />
              <b>{corps[i].name}</b>
              <span>{fmt(totals[i].total)}</span>
            </button>
          );
        })}
      </div>
      <section className="recruit-pool">
        <b>
          {source} <ChevronRight size={16} />
          {to}
        </b>
        <small>
          {tier === 2
            ? "从各州百姓中招募，按可募人口分摊，每州至少保留 5,000 人。新兵归当地军区。"
            : "从驻防部队中择优选拔，入京后转入新军种。行军及出征部队不参加。晋升不增加全国总兵力。"}
        </small>
        <label className="field-action">
          兵源
          <select
            aria-label="招募范围"
            value={area}
            onChange={(e) => setArea(+e.target.value)}
          >
            <option value={-1}>全国军区</option>
            {bases(s).map((i) => (
              <option value={i} key={i}>
                {district(i, s).name} · {s.cities[i].name}
              </option>
            ))}
          </select>
        </label>
        <div className="recruit-numbers">
          <span>
            {tier === 2 ? "可募百姓" : "驻防" + source}
            <b>{fmt(p.pool)}</b>
          </span>
          <span>
            本次最多<b>{fmt(p.max)}</b>
          </span>
        </div>
        {tier !== 2 && (
          <small>
            训练 {s.drill} · 本旬全国择优比例 {p.ratio}% · 剩余名额{" "}
            {fmt(p.quota)} 人
            {tier === 1 ? " · 禁军空额 " + fmt(guardSlots(s).room) + " 人" : ""}
          </small>
        )}
        <div className="field-action">
          人数
          <input
            aria-label="招募人数"
            type="number"
            inputMode="numeric"
            min={1}
            max={p.max}
            value={amount}
            onChange={(e) => set(e.target.value)}
          />
          <button disabled={!p.max} onClick={() => set(String(p.max))}>
            最多
          </button>
        </div>
        <small>
          每 {fmt(corps[tier].levy)} 人耗 {fmt(corps[tier].cost)}{" "}
          贯，按实际人数计费。
        </small>
      </section>
      <section className="edict">
        <b>
          {tier === 2 ? "招募" : "选拔"}
          {to} {fmt(n)} 人
        </b>
        {p.error ? (
          <strong className="caution">{p.error}</strong>
        ) : (
          <>
            <span>
              {source} −{fmt(count)}　{to} +{fmt(count)}
            </span>
            <span>
              耗资 {fmt(p.cost)} 贯 · 全国日饷 {fmt(payroll(s))} → {fmt(p.wage)}{" "}
              贯
            </span>
          </>
        )}
        <button
          disabled={!!p.error}
          className="wide red"
          onClick={() => {
            const msg = to + " +" + fmt(n) + " 人，" + source + " −" + fmt(n);
            update((g) => recruit(g, order), msg);
            record(msg);
          }}
        >
          {tier === 2 ? "招募" : "选拔"}
          {to} · 1 政令
        </button>
      </section>
      {receipt && <small role="status">上次办理　{receipt}</small>}
      {tier === 1 && <GuardPolicy s={s} update={update} />}
    </section>
  );
}
