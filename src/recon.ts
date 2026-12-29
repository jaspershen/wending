import { fmt, links, sum, cityTroops, type Game } from "./game.ts";
import { activeIntel } from "./intel-state.ts";
import { realmName } from "./foreign.ts";
import { deployments, type Deployment } from "./deployments.ts";

export function report(s: Game, i: number) {
  const c = s.cities[i],
    spy = activeIntel(s, "刺探军情", c.owner, c.id);
  if (c.owner === s.side) return { exact: true, source: "我军名册" };
  const seen = s.century?.reports.find(
    (r) => r.city === i && r.enemy === c.owner,
  );
  if (seen && seen.day === s.day)
    return { exact: true, source: "密探今日核实" };
  if (spy && !s.century)
    return {
      exact: true,
      source: "密探核实 · 余 " + (spy.until - s.day) + " 日",
    };
  if (s.fronts.some((f) => f.target === i && f.arrival <= s.day && !f.clash))
    return { exact: true, source: "交战军报" };
  if (seen && s.day - seen.day <= 180) {
    const ago = s.day - seen.day;
    if (ago < 30 || !links[i].some((j) => s.cities[j].owner === s.side)) {
      const uncertainty = Math.max(
        1000,
        Math.ceil((seen.men * Math.min(1, 0.06 + ago * 0.025)) / 1000) * 1000,
      );
      const n = Math.round(seen.men / 1000) * 1000;
      return {
        exact: false,
        source: ago + " 日前密报" + (ago >= 30 ? " · 旧报，仅供参考" : ""),
        stale: [Math.max(0, n - uncertainty), n + uncertainty],
      };
    }
  }
  if (links[i].some((j) => s.cities[j].owner === s.side))
    return { exact: false, source: "边哨估计" };
  return { exact: false, source: "尚无军报", unknown: true };
}
export function band(n: number, compact = false) {
  const step = n >= 20000 ? 5000 : 2000,
    lo = Math.floor(n / step) * step;
  return compact
    ? lo / 1000 + "–" + (lo + step) / 1000 + "千"
    : fmt(lo) + "–" + fmt(lo + step);
}
export function garrisonText(s: Game, i: number, compact = false) {
  const r = report(s, i),
    n = sum(cityTroops(s, i));
  if (r.stale)
    return compact
      ? r.stale.map((n) => n / 1000).join("–") + "千"
      : r.stale.map(fmt).join("–");
  return r.exact ? fmt(n) : r.unknown ? "待探" : band(n, compact);
}
export const rough = (n: number) =>
  Math.max(
    0,
    Math.round(n / (n >= 20000 ? 10000 : 2000)) * (n >= 20000 ? 10000 : 2000),
  );
export const approximate = (n: number) =>
  rough(n)
    ? "约" +
      (rough(n) >= 10000 ? rough(n) / 10000 + "万" : rough(n) / 1000 + "千")
    : "不足千人";
// The display layer gets sanitized rows, including an identical placeholder for
// unobserved towns with or without troops. It must never sum hidden strengths.
export function mapDeployments(s: Game) {
  const raw = deployments(s),
    result: Deployment[] = [];
  const seen = new Set<number>();
  for (const d of raw) {
    if (d.kind === "驻军" && d.owner === s.cities[d.target].owner)
      seen.add(d.target);
  }
  s.cities.forEach((c, target) => {
    if (!seen.has(target))
      raw.push({
        owner: c.owner,
        target,
        kind: "驻军",
        name: realmName(s, c.owner) + " · " + c.name + "守军",
        status: "驻防",
        commander: "",
        count: 0,
        ...(c.owner === s.side ? { counts: [0, 0, 0] } : {}),
      });
  });
  for (const d of raw) {
    if (d.owner === s.side || d.allied) {
      result.push({ ...d, source: d.allied ? "盟军通报" : "我军名册" });
      continue;
    }
    if (d.kind === "来袭") {
      const estimate = d.status === "预计来袭" ? band(d.count) : d.estimate;
      result.push({
        ...d,
        estimate,
        count: estimate ? 0 : d.count,
        source: estimate ? "来袭估报" : "来袭已核实",
      });
      continue;
    }
    const r = report(s, d.target);
    if (d.status.startsWith("决战")) {
      result.push({ ...d, source: "交战军报" });
      continue;
    }
    if (r.exact) {
      result.push({ ...d, source: r.source });
      continue;
    }
    if ((r.unknown || r.stale) && d.kind !== "驻军") continue;
    result.push({
      kind: d.kind,
      owner: d.owner,
      target: d.target,
      name: d.name,
      status: d.kind === "驻军" ? "守备" : "发现军团",
      commander: "",
      count: 0,
      estimate: d.kind === "驻军" ? garrisonText(s, d.target) : band(d.count),
      source: r.source,
    });
  }
  return result;
}
export function forceText(rows: Deployment[], compact = false) {
  if (!rows.some((d) => d.estimate)) return fmt(sum(rows.map((d) => d.count)));
  if (rows.some((d) => d.estimate === "待探")) return "待探";
  let low = 0,
    high = 0;
  for (const d of rows) {
    const nums = d.estimate?.replaceAll(",", "").split("–").map(Number);
    if (nums && (nums.length !== 2 || nums.some((n) => !Number.isFinite(n))))
      return "待探";
    low += nums ? nums[0] : d.count;
    high += nums ? nums[1] : d.count;
  }
  return compact
    ? Math.floor(low / 1000) + "–" + Math.ceil(high / 1000) + "千"
    : fmt(low) + "–" + fmt(high);
}
