import { class_titles, hero_names, rank_division, rank_tier, type ClassName } from "../logic/defines";
import { S, storage_prefix, store } from "../logic/state";
import { ru } from "./ru";

export type Language = "en" | "ru";
type Message = keyof typeof ru;
const preferenceKey = storage_prefix + "language";
const russianPlurals = new Intl.PluralRules("ru");
let language: Language = "en";

export function currentLanguage(): Language {
  return language;
}

export function msg(key: Message, values?: Record<string, string | number>): string {
  const text = language === "ru" ? ru[key] : key;
  return values ? text.replace(/\{(\w+)\}/g, (token, name: string) => String(values[name] ?? token)) : text;
}

function displayLanguage(value: Language) {
  language = value;
  document.documentElement.lang = value;
  document.title = msg("OW Custom Balancer");
}

export function initLanguage() {
  let saved: string | null = null;
  try { saved = store().getItem(preferenceKey); } catch { /* Storage can be unavailable in private browsing. */ }
  displayLanguage(saved === "ru" ? "ru" : "en");
}

export function saveLanguage(value: Language) {
  displayLanguage(value);
  try { store().setItem(preferenceKey, value); } catch { /* The selection still applies to this session. */ }
}

// Only use for application-owned labels, never player names, BattleTags or payloads.
function knownLabel(text: string) {
  return Object.hasOwn(ru, text) ? msg(text as Message) : text;
}

export function roleLabel(role: string) {
  const title = class_titles[role as ClassName];
  return title ? knownLabel(title) : role;
}

export function heroLabel(key: string) {
  return Object.hasOwn(hero_names, key) ? knownLabel(hero_names[key]) : key.replace(/[-_]/g, " ");
}

export function tierLabel(title: string) {
  return knownLabel(title);
}

export function rankLabel(sr: number) {
  const tier = rank_tier(sr);
  const name = tierLabel(tier.title);
  return tier.key === "unranked" ? name : `${name} ${rank_division(sr)}`;
}

export function displayDate(date?: Date) {
  return date && date.getTime() ? date.toLocaleString(language) : "–";
}

export function matchesIn24h(count: number) {
  const form = language === "ru" ? russianPlurals.select(count) : count === 1 ? "one" : "other";
  if (form === "few") return `${count} матча за 24 ч`;
  return msg(form === "one" ? "{count} match in 24 h" : "{count} matches in 24 h", { count });
}

export function teamLabel(team: 1 | 2) {
  const name = S.team_names[team - 1];
  if (name && (language === "en" || name !== `Team ${team}`)) return name;
  // An explicitly saved name belongs to the organizer, even if it matches the English default.
  if (name && store().getItem(`${storage_prefix}team${team}_name`) !== null) return name;
  return msg("Team {number}", { number: team });
}

export function errorLabel(error: string): string {
  if (language === "en") return error;
  if (error.startsWith("Incorrect import format: ")) {
    const detail = error.slice("Incorrect import format: ".length);
    const translated = errorLabel(detail);
    return msg("Incorrect import format: {detail}", { detail: translated === detail ? msg("Invalid JSON") : translated });
  }
  const http = /^Can't get player stats \(HTTP (\d+)\)$/.exec(error);
  if (http) return msg("Can't get player stats (HTTP {status})", { status: http[1] });
  const formats = [
    "Unsupported format version: {value}", "Unsupported format type: {value}", "Unknown import format: {value}",
    "Incorrect SR number {value}", "Incorrect SR value {value}", "Incorrect class name {value}",
  ] as const;
  for (const key of formats) {
    const prefix = key.slice(0, -"{value}".length);
    if (error.startsWith(prefix)) return msg(key, { value: error.slice(prefix.length) });
  }
  return knownLabel(error);
}
