import { storage_prefix, store } from "../../logic/state";
import type { Player, TeamSlots } from "../../logic/types";

const skits = ["flowers", "gift", "battery", "bump", "miss", "hammer", "pop", "truce"] as const;
const shots = ["shot", "beam", "rocket"] as const;
type Weapon = (typeof shots)[number];
export type Shot = Weapon | "banana" | "perfect" | "perfect-beam" | "perfect-rocket";
type Crown = "crown-blue" | "crown-red";
export type Scene = (typeof skits)[number] | "hug" | Shot | Crown | "undo";

const key = storage_prefix + "arcade";
let preference: boolean | undefined;
export function arcadeEnabled() {
  if (preference === undefined) {
    try { preference = store().getItem(key) !== "off"; } catch { preference = true; }
  }
  return preference;
}
export function saveArcade(enabled: boolean) {
  preference = enabled;
  try { store().setItem(key, enabled ? "on" : "off"); } catch { /* Optional preference */ }
}

export function isAnak(player: Player) {
  const name = player.display_name.trim() || player.id.replace(/[-#]\d+$/, "");
  return name.toLowerCase() === "anak";
}

export function crownForTeam(blue: TeamSlots, red: TeamSlots): Crown | undefined {
  const hasAnak = (team: TeamSlots) => Object.values(team).some(players => players.some(isAnak));
  if (hasAnak(blue)) return "crown-blue";
  if (hasAnak(red)) return "crown-red";
}

export function balanceScene(perfect: boolean, roll: number, previous?: Shot): Shot {
  const rare = !perfect && previous !== "banana" ? 0.01 : 0;
  if (roll < rare) return "banana";
  const last = previous === "perfect" ? "shot" : previous?.replace("perfect-", "");
  const choices = shots.filter(shot => shot !== last);
  const weapon = choices[Math.floor((roll - rare) / (1 - rare) * choices.length)];
  if (!perfect) return weapon;
  return weapon === "shot" ? "perfect" : `perfect-${weapon}`;
}

// Draw a full set before replaying a gag, even if the teams change.
export function recordScene(perfect: boolean, crown: Crown | undefined, history: readonly Scene[], roll: number): Scene {
  const previous = history.at(-1);
  if (perfect && !history.includes("hug")) return "hug";
  const choices: Scene[] = crown ? [...skits, crown] : [...skits];
  const fresh = choices.filter(s => !history.includes(s));
  const pool = fresh.length ? fresh : choices.filter(s => s !== previous);
  return pool[Math.floor(roll * pool.length)];
}
