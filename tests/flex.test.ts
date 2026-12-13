import { describe, expect, it } from "vitest";
import * as A from "../src/logic/actions";
import { get_player_sr } from "../src/logic/common";
import { class_names } from "../src/logic/defines";
import { export_lobby, export_teams } from "../src/logic/importExport";
import { is_offrole, offrole_history, record_match } from "../src/logic/offrole";
import { S } from "../src/logic/state";
import type { Player } from "../src/logic/types";
import { balanceTeams, onWorkerMessage, startBalanceRequest } from "../src/ui/controller";
import { ui } from "../src/ui/store";
import { loadWorkerBalancer, seededRandom } from "./legacy";
import { bootNewApp } from "./state";

function setFlex(player: Player, flex: boolean) {
  A.edit_player_ok(player, {
    display_name: player.display_name, rows: A.edit_dialog_rows(player), flex, pinned: false, checkin: false,
  });
}

function worker() {
  const { Balancer } = loadWorkerBalancer("public/balancer", seededRandom(42));
  return Object.assign(Balancer, A.build_balancer_settings());
}

describe("Flex", () => {
  it("uses known SR even on unchecked roles, estimates only missing slots, and keeps preferences across JSON and reload", () => {
    const storage = bootNewApp({});
    A.import_players("text", "Any#1 0 2200 3000 dps\nMain#2 0 2200 3000 dps");
    const [any, main] = S.lobby;
    setFlex(any, true);
    expect(class_names.map((c) => get_player_sr(any, c))).toEqual([2600, 2200, 3000]);
    expect(class_names.map((c) => get_player_sr(main, c))).toEqual([0, 2200, 0]);
    expect(any.ce).toBeUndefined();
    expect(any.se).toBeUndefined();
    bootNewApp(storage.dump());
    expect(S.lobby[0].flex).toBe(true);
    const json = export_lobby("json");
    expect(JSON.parse(json).format_version).toBe(5);
    expect(JSON.parse(json).players[1]).not.toHaveProperty("flex");
    bootNewApp({});
    expect(A.import_players("json", json)?.ok).toBe(true);
    expect(S.lobby[0]).toMatchObject({ flex: true, classes: ["dps"], sr_by_class: { tank: 0, dps: 2200, support: 3000 } });
    setFlex(S.lobby[0], false);
    expect(S.lobby[0]).not.toHaveProperty("flex");
    expect(get_player_sr(S.lobby[0], "support")).toBe(0);
    expect(is_offrole(S.lobby[0], "support")).toBe(true);
  });

  it.each(class_names)("fills the missing %s in 5v5 without overwriting the profile or adding an off-role", (role) => {
    const roles = ["tank", "tank", "dps", "dps", "dps", "dps", "support", "support", "support", "support"];
    const main = role === "tank" ? "support" : "tank";
    roles.splice(roles.indexOf(role), 1);
    const players = roles.map((c, i) => ({ id: "p" + i, classes: [c], sr_by_class: { [c]: 2500 } }));
    const storage = bootNewApp({
      owcgb_saved_format: "5",
      owcgb_team1: JSON.stringify(players.slice(0, 5)),
      owcgb_team2: JSON.stringify([...players.slice(5), { id: "Any-1", classes: [main], sr_by_class: { [main]: 2500 } }]),
      owcgb_offrole_matches: JSON.stringify([{ at: Date.now(), off: ["Any-1"] }]),
    });
    const any = S.team2[4];
    setFlex(any, true);
    const b = worker();
    b.players = structuredClone(startBalanceRequest());
    b.balanceTeams();
    expect(b.is_successfull && b.is_rolelock).toBe(true);
    expect(b.OF_min).toBe(0);
    onWorkerMessage({ data: ["finish", b] });
    expect([...S.team1_slots[role], ...S.team2_slots[role]]).toContain(any);
    expect(get_player_sr(any, role)).toBe(2500);
    expect(export_teams("text-list", true, true, true, false, 2)).toContain(role + "\t2500\tAny\tflex");
    expect(any.classes).toEqual([main]);
    expect(any.sr_by_class[role]).toBeUndefined();
    expect(JSON.stringify(storage.dump())).not.toContain("flex_sr");
    expect(record_match()).toMatchObject({ ok: true, off: [] });
    expect(offrole_history()).toEqual({ "Any-1": 1 });
    setFlex(any, false);
    b.players = structuredClone(startBalanceRequest());
    b.balanceTeams();
    expect(b.is_rolelock).toBe(false);
    onWorkerMessage({ data: ["finish", b] });
  });

  it("reserves mains before flex and flex before off-roles, respecting check-in", () => {
    bootNewApp({ owcgb_role_lock_enabled: "true", owcgb_settings: JSON.stringify({ slots_count: { tank: 1, dps: 0, support: 0 } }) });
    A.import_players("text", "Main#1 2400 0 0 tank\nAny#2 0 0 2500 support\nOff#3 2400 2400 0 dps\nAway#4 2400 0 0 tank");
    S.lobby[2].classes.push("tank");
    setFlex(S.lobby[1], true);
    setFlex(S.lobby[3], true);
    S.checkin_list = new Set(["Main-1", "Any-2", "Off-3"]);
    A.fill_teams();
    expect(S.team1_slots.tank[0].id).toBe("Main-1");
    expect(S.team2_slots.tank[0].id).toBe("Any-2");
    expect(S.lobby.map((p) => p.id)).toEqual(["Off-3", "Away-4"]);
  });

  it("uses Flex before displacing another player at equal SR, including cached rerolls", () => {
    bootNewApp({ owcgb_settings: JSON.stringify({ slots_count: { tank: 1, dps: 1, support: 0 } }) });
    A.import_players("text", "Tank#1 2500 0 0 tank\nDamage#2 0 2500 0 dps\nOther#3 2500 2500 0 dps\nAny#4 0 2500 0 dps");
    S.lobby[2].classes.push("tank");
    setFlex(S.lobby[3], true);
    const b = worker();
    const tanks = () => {
      b.players = S.lobby.map(A.player_for_balance);
      b.balanceTeams();
      return [...b.team1_slots.tank, ...b.team2_slots.tank].map((p: Player) => p.id).sort();
    };
    for (let i = 0; i < 12; i++) expect(tanks()).toEqual(["Any-4", "Tank-1"]);
    // At pure SR priority a much better match still wins.
    b.balance_priority_rolelock = 0;
    S.lobby[3].sr_by_class.tank = 4000;
    expect(tanks()).toEqual(["Other-3", "Tank-1"]);
  });

  it("uses equal role weights in classic and the same SR as the UI for each method", () => {
    bootNewApp({});
    A.import_players("text", "Any#1 0 2200 3000 support");
    const any = S.lobby[0];
    setFlex(any, true);
    const b = worker();
    expect(get_player_sr(any, "weighted")).toBe(2600);
    any.playtime_by_class = { tank: 100, dps: 3, support: 1 };
    for (const [method, sr] of Object.entries({ main: 2600, average: 2600, weighted: 2400, max: 3000 })) {
      S.Settings.sr_calc_method = b.classic_sr_calc_method = method;
      const request = A.player_for_balance(any);
      expect(get_player_sr(any, method)).toBe(sr);
      expect(b.calcPlayerSRClassic(request)).toBe(sr);
      expect(b.calcClassUnevennessClassic([request, request, request], class_names.map((role) => ({ classes: [role] })))).toBe(0);
    }
  });

  it("does not start a zero-SR search for an unrated Flex profile or treat string flags as true", () => {
    bootNewApp({
      owcgb_saved_format: "5",
      owcgb_team1: JSON.stringify([{ id: "Any-1", flex: true }, { id: "Main-2", flex: "false" }]),
    });
    expect(S.team1[1].flex).toBeUndefined();
    balanceTeams();
    expect(ui.balance.phase).toBe("idle");
    expect(ui.toasts.at(-1)?.text).toContain("Any");
  });
});
