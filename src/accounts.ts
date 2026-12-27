import type { Game } from "./game.ts";

// The shared calendar begins on 959-07-01. Close the old ledger before collecting January tax.
export const fiscalYear = (day: number) => 959 + Math.floor((day + 180) / 360);
export const nextYear = (day: number) => 180 + (fiscalYear(day) - 959) * 360;
export const lines = ["州政", "兴业", "募兵", "购粮"] as const;
export type Line = (typeof lines)[number];
export const receipts = [
  "州税",
  "商税",
  "朝贡",
  "查税",
  "缴获",
  "外交收入",
  "官营",
  "售粮",
] as const;
export const expenses = [
  "军饷",
  "官俸",
  "州政",
  "兴业",
  "募兵",
  "购粮",
  "军需",
  "外交军情",
  "朝廷赏赐",
  "赈济杂支",
  "利息",
] as const;
export const categories = [...receipts, ...expenses, "举债", "还本"] as const;
type Account = (typeof categories)[number];
export type Limits = Record<Line, number>;
export type Plan = { caps: Limits; days: number; floor: number };
export const unrestricted = (): Limits => ({
  州政: -1,
  兴业: -1,
  募兵: -1,
  购粮: -1,
});
function openBook(start: number, opening: number) {
  return {
    start,
    opening,
    amounts: Object.fromEntries(categories.map((k) => [k, 0])) as Record<
      Account,
      number
    >,
  };
}
export type Book = ReturnType<typeof openBook>;
type Closed = Book & {
  limits: Limits;
  sealed: number;
  debt: number;
  grain: number;
};
export type Bond = {
  id: number;
  day: number;
  months: number;
  principal: number;
  rate: number;
  paid: number;
  late: boolean;
};
export function newFiscal() {
  return {
    current: null as Book | null,
    history: [] as Closed[],
    plan: { caps: unrestricted(), days: 0, floor: 1000 } as Plan,
    locked: 0,
    stores: 0,
    release: false,
    issued: 0,
    bonds: [] as Bond[],
    last: -1,
    grainDay: -1,
    drawn: 0,
    notes: [] as { day: number; text: string }[],
  };
}
export const interest = (n: number, rate: number) =>
  Math.ceil((n * rate) / 100);
export const maturity = (b: Bond) => b.day + 30 * b.months;
export const outstanding = (b: Bond) =>
  b.principal + interest(b.principal, b.rate) - b.paid;
export const dueBy = (s: Game, day: number) =>
  s.fiscal.bonds.reduce(
    (n, b) => n + (maturity(b) <= day ? outstanding(b) : 0),
    0,
  );
export function totals(b: Book) {
  const a = b.amounts;
  const income = receipts.reduce((n, k) => n + a[k], 0),
    outgo = expenses.reduce((n, k) => n + a[k], 0);
  return {
    income,
    outgo,
    net: income - outgo,
    closing: b.opening + income - outgo + a.举债 - a.还本,
  };
}
export function ledger(s: Game): Book {
  return s.fiscal.current ?? openBook(s.day, s.money + s.fiscal.locked);
}
export function beginYear(s: Game) {
  const f = s.fiscal,
    b = f.current;
  if (b && fiscalYear(b.start) === fiscalYear(s.day)) return false;
  if (b) {
    f.history.unshift({
      ...b,
      limits: { ...f.plan.caps },
      sealed: f.locked,
      debt: dueBy(s, Infinity),
      grain: f.stores,
    });
    f.history.length = Math.min(5, f.history.length);
  }
  f.current = openBook(s.day, s.money + f.locked);
  f.drawn = 0;
  return !!b;
}
// All amounts are gross. Borrowing and principal repayments are financing,
// never tax revenue or ordinary spending. Internal transfers bypass this function.
export function cash(s: Game, k: Account, n: number) {
  if (!n) return;
  beginYear(s);
  s.fiscal.current!.amounts[k] += n;
  s.money += k === "举债" || receipts.some((x) => x === k) ? n : -n;
}
export function room(s: Game, line: Line) {
  const f = s.fiscal,
    cap = f.plan.caps[line],
    book = f.current;
  return cap < 0
    ? Infinity
    : Math.max(
        0,
        cap -
          (book && fiscalYear(book.start) === fiscalYear(s.day)
            ? book.amounts[line]
            : 0),
      );
}
export const ceilingError = (s: Game, line: Line, n: number) =>
  n > room(s, line) ? line + "年度预算不足，请到国家财政追加额度" : "";
export function fiscalNote(s: Game, text: string) {
  const h = s.fiscal.notes;
  h.unshift({ day: s.day, text });
  h.length = Math.min(h.length, 36);
}
const nat = (n: number, max = Number.MAX_SAFE_INTEGER, min = 0) =>
  Number.isSafeInteger(n) && n >= min && n <= max;
export const validLimits = (l: Limits) =>
  !!l && lines.every((k) => nat(l[k], 999999999, -1));
export const validPlan = (p: Plan) =>
  !!p &&
  validLimits(p.caps) &&
  nat(p.floor, 999999999) &&
  [0, 15, 30, 45, 60].includes(p.days);
export const terms = [3, 6, 12];
export function validFiscal(s: Game) {
  const f = s.fiscal;
  if (
    !f ||
    !validPlan(f.plan) ||
    !nat(f.locked, 999999999) ||
    !nat(f.stores, 999999999) ||
    typeof f.release !== "boolean" ||
    !nat(f.drawn) ||
    !nat(f.issued) ||
    !nat(f.last, s.day, -1) ||
    !nat(f.grainDay, s.day, -1) ||
    !Array.isArray(f.history) ||
    f.history.length > 5 ||
    !Array.isArray(f.bonds) ||
    f.bonds.length > 6 ||
    !Array.isArray(f.notes) ||
    f.notes.length > 36 ||
    !f.notes.every(
      (e) =>
        e &&
        nat(e.day, s.day) &&
        typeof e.text === "string" &&
        e.text.length > 0 &&
        e.text.length <= 180,
    )
  )
    return false;
  const good = (b: Book, l: Limits) =>
    validLimits(l) &&
    !!b &&
    nat(b.start, s.day) &&
    nat(b.opening) &&
    !!b.amounts &&
    categories.every((k) => nat(b.amounts[k])) &&
    lines.every((k) => l[k] < 0 || l[k] >= b.amounts[k]) &&
    Object.values(totals(b)).every(Number.isSafeInteger);
  if (f.current === null) {
    if (
      f.history.length ||
      f.issued ||
      f.drawn ||
      f.stores ||
      f.locked ||
      f.last !== -1 ||
      f.grainDay !== -1 ||
      f.notes.length
    )
      return false;
  } else if (
    !good(f.current, f.plan.caps) ||
    fiscalYear(f.current.start) !== fiscalYear(s.day)
  )
    return false;
  for (const [i, b] of f.history.entries())
    if (
      !b ||
      !good(b, b.limits) ||
      fiscalYear(b.start) >=
        fiscalYear(i === 0 ? s.day : f.history[i - 1].start) ||
      !nat(b.sealed) ||
      !nat(b.debt) ||
      !nat(b.grain)
    )
      return false;
  let previous = 0;
  for (const b of f.bonds) {
    if (
      !b ||
      !nat(b.id, f.issued, previous + 1) ||
      !nat(b.day, s.day) ||
      !terms.includes(b.months) ||
      !nat(b.principal, 100000, 100) ||
      b.principal % 100 !== 0 ||
      !nat(b.rate, b.months + 2, b.months) ||
      !nat(b.paid) ||
      outstanding(b) <= 0 ||
      b.late !== maturity(b) <= s.day
    )
      return false;
    previous = b.id;
  }
  return true;
}
