import { useEffect, useEffectEvent, useRef } from "react";
import { S } from "../../logic/state";
import { ui } from "../store";
import { play } from "./play";
import { balanceScene, crownForTeam, recordScene, type Scene, type Shot } from "./scenes";

// Isolate the cosmetic draw from the random sequence used for team selection.
const roll = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

export function Arcade({ perfect }: { perfect: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const lastShot = useRef<Shot | undefined>(undefined);
  const history = useRef<Scene[]>([]);
  const { balancePulse, lastRecordAt } = ui;
  const previous = useRef({ balancePulse, lastRecordAt });

  const show = useEffectEvent((event: "balance" | "record" | "undo") => {
    if (!canvas.current) return;
    if (event === "balance") {
      lastShot.current = balanceScene(perfect, roll(), lastShot.current);
      return play(canvas.current, lastShot.current);
    }
    if (event === "undo") return play(canvas.current, "undo");
    const crown = crownForTeam(S.team1_slots, S.team2_slots);
    const scene = recordScene(perfect, crown, history.current, roll());
    if (history.current.includes(scene)) history.current.length = 0;
    history.current.push(scene);
    return play(canvas.current, scene);
  });

  // Observe successful UI actions only. Renders, errors and restored history
  // never start a scene. React cleans up the previous clip before the next.
  useEffect(() => {
    const prev = previous.current;
    previous.current = { balancePulse, lastRecordAt };
    if (prev.balancePulse !== balancePulse) return show("balance");
    if (prev.lastRecordAt !== lastRecordAt) return show(lastRecordAt ? "record" : "undo");
  }, [balancePulse, lastRecordAt]);

  return <canvas ref={canvas} hidden width={128} height={72} className="arcade-stage" aria-hidden="true" />;
}
