// @vitest-environment jsdom
import { expect, it } from "vitest";
import { import_players } from "../src/logic/actions";
import { export_lobby } from "../src/logic/importExport";
import { initLanguage, matchesIn24h, saveLanguage, teamLabel } from "../src/ui/i18n";
import { bootNewApp } from "./state";

it("changes only the UI preference and round-trips identical player JSON in both languages", () => {
  const storage = bootNewApp({ owcgb_team2_name: "Team 2" });
  initLanguage();
  const source = JSON.stringify({
    format_version: 5,
    players: [{
      id: "Маяк-1234", display_name: "Settings", classes: ["support", "dps"],
      sr_by_class: { support: 2400, dps: 2150 }, top_heroes: [{ hero: "ana", playtime: 21 }],
      last_updated: "2026-10-01T12:00:00Z",
    }],
  });
  expect(import_players("json", source)?.ok).toBe(true);
  const english = export_lobby("json");
  const before = storage.dump();

  saveLanguage("ru");
  expect(storage.dump()).toEqual({ ...before, owcgb_language: "ru" });
  expect(document.documentElement.lang).toBe("ru");
  expect(teamLabel(1)).toBe("Команда 1");
  expect(teamLabel(2)).toBe("Team 2");
  expect(export_lobby("json")).toBe(english);

  bootNewApp({ owcgb_language: "ru" });
  initLanguage();
  expect(import_players("json", english)?.ok).toBe(true);
  expect(export_lobby("json")).toBe(english);
  saveLanguage("en");
  expect(export_lobby("json")).toBe(english);
});

it("uses Russian plural forms and falls back to English for unknown saved preferences", () => {
  bootNewApp({ owcgb_language: "ru" });
  initLanguage();
  expect([1, 2, 5, 11, 21].map(matchesIn24h)).toEqual([
    "1 матч за 24 ч", "2 матча за 24 ч", "5 матчей за 24 ч", "11 матчей за 24 ч", "21 матч за 24 ч",
  ]);
  bootNewApp({ owcgb_language: "unknown" });
  initLanguage();
  expect(matchesIn24h(2)).toBe("2 matches in 24 h");
});
