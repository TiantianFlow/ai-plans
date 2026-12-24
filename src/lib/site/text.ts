import type { PriceRange, OfficialRow } from "./compute";

export type Lang = "en" | "zh";

export const LANGS: Lang[] = ["en", "zh"];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** English lives at the root and Chinese under /zh/. */
export function langPaths() {
  return LANGS.map((lang) => ({ params: { lang: lang === "en" ? undefined : lang }, props: { lang } }));
}

export function url(lang: Lang, path = ""): string {
  const base = import.meta.env.BASE_URL.replace(/\/*$/, "/");
  return `${base}${lang === "zh" ? "zh/" : ""}${path}`;
}

export function words(lang: Lang) {
  const zh = lang === "zh";
  const t = (en: string, cn: string) => (zh ? cn : en);
  const date = (day: string) => {
    const [, month, dd] = day.split("-").map(Number);
    return t(`${MONTHS[month - 1]} ${dd}`, `${month}月${dd}日`);
  };
  return {
    zh,
    t,
    date,
    shortDate: (day: string) => {
      const [, month, dd] = day.split("-").map(Number);
      return t(`${MONTHS[month - 1]} ${dd}`, `${month}/${dd}`);
    },
    range: ({ from, to }: PriceRange) =>
      from === 0 ? t(`Under $${to}`, `$${to}以下`) : to === Infinity ? t(`Over $${from}`, `$${from}以上`) : `$${from}–${to}`,
    tiers: ({ first, andUp, names }: OfficialRow["label"]) =>
      andUp ? t(`${first} and up`, `${first} 及以上`) : names.join(t(", ", "、")),
    /** Chinese text keeps a space between Latin letters and characters. */
    spaced: (name: string, side: "after" | "both" = "after") =>
      `${side === "both" && /^[A-Za-z0-9]/.test(name) ? " " : ""}${name}${/[A-Za-z0-9]$/.test(name) ? " " : ""}`,
    list: (items: string[]) => items.join(t(", ", "、")),
  };
}

export function money(value: number): string {
  return `$${Math.round(value).toLocaleString("en-US")}`;
}
