import { msg, rankLabel, roleLabel, teamLabel } from "./i18n";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useEffect, useState } from "react";
import * as A from "../logic/actions";
import { calc_team_sr, get_team_size } from "../logic/common";
import { class_names } from "../logic/defines";
import { S } from "../logic/state";
import { runAndRender } from "./controller";
import { IconX, RankBadge, RoleIcon } from "./icons";
import { EmptySlot, PlayerCard } from "./PlayerCard";
import { ui } from "./store";
import { emptySlotId } from "./dropTargets";
import { Tip } from "./Tip";

export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const mv = useMotionValue(value);
  const rounded = useTransform(mv, (v) => Math.round(v).toString());
  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] });
    return () => controls.stop();
  }, [value, mv]);
  return <motion.span className={className}>{rounded}</motion.span>;
}

function TeamName({ team }: { team: 1 | 2 }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      className="team-name"
      value={draft ?? teamLabel(team)}
      aria-label={msg("Team {number} name", { number: team })}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft === null) return;
        runAndRender(() => A.save_team_name(team, draft));
        setDraft(null);
      }}
      onKeyDown={(e) => {
        if (e.key == "Enter") (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

export function TeamPanel({ team }: { team: 1 | 2 }) {
  const flat = team == 1 ? S.team1 : S.team2;
  const slots = team == 1 ? S.team1_slots : S.team2_slots;
  const container = team == 1 ? "team1" : "team2";
  const color = team == 1 ? "var(--t1)" : "var(--t2)";
  const roleLock = S.role_lock_enabled;
  const teamSize = get_team_size();
  const sr = calc_team_sr(flat, slots);
  const count = roleLock ? Object.values(slots).reduce((a, s) => a + s.length, 0) : flat.length;
  const method = S.Settings.sr_calc_method;
  const full = teamSize > 0 && count >= teamSize;
  const dragged = ui.dragPlayer;
  const fits = (role?: string) => !!dragged && (!role || !!dragged.flex || dragged.classes.includes(role));

  return (
    <section
      className="panel team-panel flex min-w-0 flex-col p-4"
      style={{ "--team": color } as React.CSSProperties}
      aria-label={msg("Team {number}", { number: team })}
    >
      <div className="team-glow" />
      {ui.balancePulse > 0 && <div key={ui.balancePulse} className="balance-pulse pointer-events-none absolute inset-0" />}
      {full && <div key={`full-${ui.balancePulse}`} className="team-full-sweep pointer-events-none absolute inset-0" />}
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="hud-label" style={{ color }}>
            {msg("Team")} {team} · {count}/{teamSize}
          </div>
          <TeamName team={team} />
        </div>
        <Tip label={msg("Send everyone except pinned players back to the lobby")}>
          <button className="icon-btn" aria-label={msg("Clear team {number}", { number: team })} onClick={() => runAndRender(() => A.move_team_to_lobby(team))}>
            <IconX size={17} />
          </button>
        </Tip>
      </div>

      <div className="relative mt-2 flex items-center gap-3">
        <RankBadge sr={sr} size={46} />
        <div>
          <AnimatedNumber value={sr} className="team-sr" />
          {full ? (
            <div className="hud-label mt-1">
              {msg("Avg SR ·")} {rankLabel(sr)}</div>
          ) : (
            <Tip label={msg("Empty slots count as 0 SR in the team average")}>
              <div className="hud-label mt-1 w-fit cursor-help">
                {msg("Avg SR ·")} {msg("Open slots: {count}", { count: teamSize - count })}
              </div>
            </Tip>
          )}
        </div>
        {!roleLock && (
          <div className="ml-auto flex flex-col items-end gap-1">
            <span className="hud-label">{msg("Sort")}</span>
            <div className="seg !p-[2px]">
              {[
                ["class", msg("Role")],
                ["display_name", msg("Name")],
                ["sr", "SR"],
              ].map(([f, l]) => (
                <button key={f} className="!h-7 !px-2.5 !text-[12px]" onClick={() => runAndRender(() => A.sort_team(team, f))}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="relative mt-4 flex flex-col gap-2">
        {roleLock
          ? class_names.flatMap((c) => {
              const arr = slots[c] ?? [];
              const items = arr.map((p) => <PlayerCard key={p.id} player={p} srMethod={method} slotClass={c} />);
              for (let i = arr.length; i < (S.Settings.slots_count[c] ?? 0); i++) {
                items.push(<EmptySlot key={`${c}-e${i}`} id={emptySlotId(container, c, i)} role={c} fits={fits(c)} />);
              }
              return items;
            })
          : [
              ...flat.map((p) => <PlayerCard key={p.id} player={p} srMethod={method} />),
              ...Array.from({ length: Math.max(0, teamSize - flat.length) }, (_, i) => <EmptySlot key={`e${i}`} id={emptySlotId(container, undefined, i)} fits={fits()} />),
            ]}
      </div>

      {roleLock && (
        <div className="relative mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-muted">
          {class_names.map((c) => (
            <span key={c} className="flex items-center gap-1">
              <span aria-hidden="true"><RoleIcon role={c} size={15} /></span>
              {roleLabel(c)} {(slots[c] ?? []).length}/{S.Settings.slots_count[c]}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
