import { currentLanguage, displayDate, errorLabel, matchesIn24h, msg, roleLabel, saveLanguage, tierLabel, type Language } from "./i18n";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import * as A from "../logic/actions";
import { find_player_by_id, format_player_id, get_default_settings, round_to } from "../logic/common";
import { class_names, ow_ranks, rank_division, rank_tier, sr_from_rank, SR_MAX } from "../logic/defines";
import { heroName, heroRole } from "./HoverCard";
import { export_lobby, export_teams } from "../logic/importExport";
import { S } from "../logic/state";
import type { Player, SettingsShape } from "../logic/types";
import { cancelBalance, clearStatsLog, deleteRecordedMatch, dismissBalance, updatePlayerNow } from "./controller";
import { IconArrowDown, IconArrowUp, IconCopy, IconDownload, IconEdit, IconExternal, IconLock, IconRefresh, IconTrash, IconX, RankBadge, RoleIcon } from "./icons";
import { Field, Modal, Seg } from "./Modal";
import { Toggle } from "./Core";
import { prepareIconDataUris } from "./iconRaster";
import { useVirtualRows } from "./useVirtualRows";
import { recent_matches, reset_offrole } from "../logic/offrole";
import { closeDialog, highlight, rerender, toast, ui } from "./store";

function copyText(text: string) {
  navigator.clipboard?.writeText(text).then(
    () => toast(msg("Copied to clipboard"), "ok", 1800),
    () => toast(msg("Copy failed — select the text and press Ctrl+C"), "warn"),
  );
}

function ImportDialog() {
  const [format, setFormat] = useState<"json" | "text">("text");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const submit = () => {
    const r = A.import_players(format, text);
    if (!r) return;
    if (!r.ok) {
      setError(errorLabel(r.error));
      return;
    }
    closeDialog();
    if (r.added.length) {
      highlight(r.added.map((p) => p.id));
      toast(msg("Players imported: {count}", { count: r.added.length }), "ok");
    } else {
      toast(msg("No new players (all already in the list)"), "info");
    }
  };
  return (
    <Modal
      title={msg("Import players")}
      onClose={closeDialog}
      width={640}
      footer={
        <>
          <button className="btn btn-ghost" onClick={closeDialog}>
            {msg("Cancel")}
          </button>
          <button className="btn btn-primary" onClick={submit}>
            {msg("Import")}
          </button>
        </>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Seg
          label={msg("Import format")}
          value={format}
          onChange={(v) => {
            setFormat(v);
            setError("");
          }}
          options={[
            ["text", msg("BattleTag list")],
            ["json", msg("JSON (full info)")],
          ]}
        />
      </div>
      <textarea className="field" rows={12} autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={format == "text" ? "Player#1234\nOther#5678 2450 3100 1800 dps" : '{ "format_version": 5, "players": [...] }'} aria-label={msg("Import data")} />
      {format == "text" && (
        <p className="mt-2 text-[13px] text-muted">
          {msg("One player per line:")} <code className="text-text">{msg("BattleTag [tank SR, damage SR, support SR, main role]")}</code>{msg(". Fields can be separated by space, tab or")} <code>. , ; |</code>{msg(". SR and role are optional; players without SR are looked up via the stats API.")}
        </p>
      )}
      {error && <p className="mt-2 text-[14px] text-danger">{error}</p>}
    </Modal>
  );
}

function ExportLobbyDialog() {
  const [format, setFormat] = useState<"json" | "text" | "csv">("json");
  const text = useMemo(() => export_lobby(format), [format]);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    ref.current?.select();
    ref.current?.focus();
  }, [text]);
  return (
    <Modal
      title={msg("Export players")}
      subtitle={msg("Players in lobby: {count}", { count: S.lobby.length })}
      onClose={closeDialog}
      width={680}
      footer={
        <>
          <button className="btn" onClick={() => copyText(text)}>
            <IconCopy size={15} /> {msg("Copy")}
          </button>
          <button className="btn btn-primary" onClick={closeDialog}>
            {msg("Done")}
          </button>
        </>
      }
    >
      <div className="mb-3">
        <Seg
          label={msg("Export format")}
          value={format}
          onChange={setFormat}
          options={[
            ["json", "JSON"],
            ["text", "BattleTags"],
            ["csv", "CSV"],
          ]}
        />
      </div>
      <textarea ref={ref} className="field" rows={14} value={text} readOnly aria-label={msg("Exported data")} />
    </Modal>
  );
}

const EXPORT_WRAP = 'style="display:inline-block;padding:8px;background:#fff;color:#111;font-family:Arial,Helvetica,sans-serif;font-size:14px"';

function measureExport(inner: string) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:absolute;left:-10000px;top:0;width:4000px;height:4000px;border:0;visibility:hidden";
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(`<!doctype html><html><body style="margin:0"><div ${EXPORT_WRAP}>${inner}</div></body></html>`);
  doc.close();
  const rect = (doc.body.firstElementChild as HTMLElement).getBoundingClientRect();
  frame.remove();
  return [Math.ceil(rect.width), Math.ceil(rect.height)];
}

async function renderTableImage(html: string): Promise<Blob | null> {
  const inner = html.replace(/<img([^>]*?)\/?>/g, "<img$1/>");
  const [w, h] = measureExport(inner);
  const data =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" ${EXPORT_WRAP}>${inner}</div></foreignObject></svg>`;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error(msg("render failed")));
    img.src = "data:image/svg+xml," + encodeURIComponent(data);
  });
  ctx.drawImage(img, 0, 0);
  return new Promise((resolve) => canvas.toBlob(resolve));
}

function ExportTeamsDialog() {
  const [format, setFormat] = useState(S.ExportOptions.format);
  const [sr, setSr] = useState(S.ExportOptions.include_sr);
  const [classes, setClasses] = useState(S.ExportOptions.include_classes);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const htmlRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const out = useMemo(() => export_teams(format, true, sr, classes, false, 2), [format, sr, classes]);

  useEffect(() => {
    A.save_export_options(format, sr, classes);
    setImgUrl(null);
    if (format == "image") {
      let url: string | null = null;
      prepareIconDataUris()
        .then(() => renderTableImage(export_teams(format, true, sr, classes, false, 2)))
        .then((blob) => {
        if (blob) {
          url = URL.createObjectURL(blob);
          setImgUrl(url);
        }
      });
      return () => {
        if (url) URL.revokeObjectURL(url);
      };
    }
    if (format == "text-list") {
      textRef.current?.select();
      textRef.current?.focus();
    }
  }, [format, sr, classes, out]);

  const copyTable = async () => {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([out], { type: "text/html" }),
          "text/plain": new Blob([htmlRef.current?.innerText ?? ""], { type: "text/plain" }),
        }),
      ]);
      toast(msg("Table copied — paste into Excel or Google Sheets"), "ok");
    } catch {
      const range = document.createRange();
      if (htmlRef.current) {
        range.selectNodeContents(htmlRef.current);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
        document.execCommand("copy");
        toast(msg("Table copied"), "ok");
      }
    }
  };

  return (
    <Modal
      title={msg("Export teams")}
      onClose={closeDialog}
      width={760}
      footer={
        <>
          {format == "text-list" && (
            <button className="btn" onClick={() => copyText(out)}>
              <IconCopy size={15} /> {msg("Copy text")}
            </button>
          )}
          {format == "html-table" && (
            <button className="btn" onClick={copyTable}>
              <IconCopy size={15} /> {msg("Copy table")}
            </button>
          )}
          {format == "image" && imgUrl && (
            <a className="btn" href={imgUrl} download="teams.png">
              <IconDownload size={15} /> {msg("Download PNG")}
            </a>
          )}
          <button className="btn btn-primary" onClick={closeDialog}>
            {msg("Done")}
          </button>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <Seg
          label={msg("Format")}
          value={format}
          onChange={setFormat}
          options={[
            ["text-list", msg("Text")],
            ["html-table", msg("Table")],
            ["image", msg("Image")],
          ]}
        />
        <label className="flex items-center gap-2 text-[14px]">
          <Toggle checked={sr} onChange={setSr} label={msg("Include SR")} /> {msg("SR / rank")}
        </label>
        <label className="flex items-center gap-2 text-[14px]">
          <Toggle checked={classes} onChange={setClasses} label={msg("Include roles")} /> {msg("Roles")}
        </label>
      </div>
      {format == "text-list" && <textarea ref={textRef} className="field" rows={14} value={out} readOnly aria-label={msg("Teams as text")} />}
      {format == "html-table" && <div ref={htmlRef} className="export-html" dangerouslySetInnerHTML={{ __html: out }} />}
      {format == "image" && (
        <div className="export-html grid min-h-[120px] place-items-center">
          {imgUrl ? <img src={imgUrl} alt={msg("Team compositions")} /> : <span className="text-[13px] text-gray-500">{msg("Rendering…")}</span>}
        </div>
      )}
      {format == "image" && <p className="mt-2 text-[12px] text-faint">{msg("Right-click the image to copy it, or download the PNG.")}</p>}
    </Modal>
  );
}

function clampSr(raw: string) {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, SR_MAX);
}

function RankPicker({ sr, onChange }: { sr: number; onChange: (sr: number) => void }) {
  const tier = rank_tier(sr);
  const division = rank_division(sr) || 5;
  return (
    <div className="flex items-center gap-1.5">
      <RankBadge sr={sr} size={30} />
      <select
        className="field !h-8 !w-[120px] !px-2 !text-[13px]"
        value={tier.key}
        aria-label={msg("Rank")}
        onChange={(e) => onChange(e.target.value == "unranked" ? 0 : sr_from_rank(e.target.value, division))}
      >
        {ow_ranks.map((t) => (
          <option key={t.key} value={t.key}>
            {tierLabel(t.title)}
          </option>
        ))}
      </select>
      <select
        className="field !h-8 !w-[52px] !px-2 !text-[13px]"
        value={tier.key == "unranked" ? "" : division}
        disabled={tier.key == "unranked"}
        aria-label={msg("Division")}
        onChange={(e) => onChange(sr_from_rank(tier.key, Number(e.target.value)))}
      >
        {tier.key == "unranked" && <option value="">–</option>}
        {[5, 4, 3, 2, 1].map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>
    </div>
  );
}

function EditPlayerDialog({ player, nonce }: { player: Player; nonce: number }) {
  const [name, setName] = useState(player.display_name);
  const [rows, setRows] = useState(() => A.edit_dialog_rows(player));
  const [flex, setFlex] = useState(player.flex === true);
  const needsRank = flex && !rows.some((row) => row.sr > 0);
  const [pinned, setPinned] = useState(S.pinned_players.has(player.id));
  const [checkin, setCheckin] = useState(S.checkin_list.has(player.id));
  const [, force] = useState(0);

  useEffect(() => {
    setName(player.display_name);
    setRows(A.edit_dialog_rows(player));
    setFlex(player.flex === true);
    setPinned(S.pinned_players.has(player.id));
    setCheckin(S.checkin_list.has(player.id));
  }, [nonce, player]);

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= rows.length) return;
    const next = rows.slice();
    [next[i], next[j]] = [next[j], next[i]];
    setRows(next);
  };
  const clearMark = (field: "ne" | "se" | "ce") => {
    A.clear_edited_mark(player, field);
    force((x) => x + 1);
    rerender();
  };
  const ok = () => {
    A.edit_player_ok(player, { display_name: name, rows, flex, pinned, checkin });
    closeDialog();
  };
  const careerUrl = `https://overwatch.blizzard.com/en-us/career/${encodeURIComponent(player.id)}/`;

  return (
    <Modal
      title={player.display_name || player.id}
      subtitle={
        <span className="flex flex-wrap items-center gap-2">
          {player.private_profile && (
            <span className="chip !h-5 text-muted" title={msg("Private profile")}>
              <IconLock size={12} /> {msg("Private")}
            </span>
          )}
          <a href={careerUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-t1 hover:underline">
            {player.id} <IconExternal size={12} />
          </a>
        </span>
      }
      onClose={closeDialog}
      width={720}
      footer={
        <>
          <button className="btn btn-ghost" onClick={closeDialog}>
            {msg("Cancel")}
          </button>
          <button className="btn btn-primary" onClick={ok} disabled={needsRank}>
            {msg("Save")}
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-[1fr_auto_auto]">
        <Field
          label={
            <span className="flex items-center gap-2">
              {msg("Name")}{player.ne === true && (
                <button className="chip !h-5 !text-[11px] text-brand-2" title={msg("Name was edited manually and won't be overwritten by stats. Click to allow updates.")} onClick={() => clearMark("ne")}>
                  <IconEdit size={11} /> {msg("edited")} <IconX size={11} />
                </button>
              )}
            </span>
          }
        >
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} aria-label={msg("Display name")} />
        </Field>
        <Field label={msg("Pinned")}>
          <div className="flex h-[38px] items-center" title={msg("Pinned players stay in their team when the team is cleared")}>
            <Toggle checked={pinned} onChange={setPinned} label={msg("Pinned")} />
          </div>
        </Field>
        <Field label={msg("Checked in")}>
          <div className="flex h-[38px] items-center">
            <Toggle checked={checkin} onChange={setCheckin} label={msg("Checked in")} />
          </div>
        </Field>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="hud-label">{msg("Roles & ranks")}</span>
        <label className="flex cursor-pointer items-center gap-2 text-[14px] font-semibold">
          <input type="checkbox" className="h-4 w-4 accent-[#ff9a1f]" checked={flex} onChange={(e) => setFlex(e.target.checked)} />
          {msg("Flex · any role")}
        </label>
        <span className="ml-auto flex gap-1.5">
          {player.se === true && (
            <button className="chip !h-5 !text-[11px] text-brand-2" title={msg("SR was edited manually. Click to allow stats updates.")} onClick={() => clearMark("se")}>
              {msg("SR edited")} <IconX size={11} />
            </button>
          )}
          {player.ce === true && (
            <button className="chip !h-5 !text-[11px] text-brand-2" title={msg("Roles were edited manually. Click to allow stats updates.")} onClick={() => clearMark("ce")}>
              {msg("Roles edited")} <IconX size={11} />
            </button>
          )}
        </span>
      </div>
      <p className={"mt-1 text-[13px] " + (needsRank ? "text-brand-2" : "text-muted")} aria-live="polite">
        {needsRank
          ? msg("Set a rank for at least one role to use Flex.")
          : flex
            ? msg("All roles count as main. Missing SR uses the average of known ranks (≈).")
            : msg("top row = main role · unchecked roles are ignored by the balancer")}
      </p>
      <div className="mt-2 flex flex-col gap-1.5">
        <AnimatePresence initial={false}>
          {rows.map((row, i) => (
            <motion.div
              layout
              key={row.class_name}
              className={"flex flex-wrap items-center gap-x-3 gap-y-2 border border-line bg-ink-900/60 px-3 py-2 transition-opacity" + (flex || row.enabled ? "" : " opacity-45")}
              style={{ clipPath: "polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)" }}
            >
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#ff9a1f]"
                checked={flex || row.enabled}
                disabled={flex}
                aria-label={msg("Use {role} role", { role: roleLabel(row.class_name) })}
                onChange={(e) => setRows(rows.map((r, k) => (k == i ? { ...r, enabled: e.target.checked } : r)))}
              />
              <span className="flex w-[104px] items-center gap-2">
                <RoleIcon role={row.class_name} size={20} />
                <span className="font-display text-[16px] font-bold uppercase">{roleLabel(row.class_name)}</span>
              </span>
              <RankPicker sr={Number(row.sr) || 0} onChange={(v) => setRows(rows.map((r, k) => (k == i ? { ...r, sr: v } : r)))} />
              <input
                className="field !h-8 !w-[78px] !px-2 !text-[14px]"
                type="number"
                min={0}
                max={SR_MAX - 1}
                value={row.sr}
                aria-label={`${roleLabel(row.class_name)} SR`}
                onChange={(e) => setRows(rows.map((r, k) => (k == i ? { ...r, sr: clampSr(e.target.value) } : r)))}
              />
              <span className="w-[70px] text-[12px] text-faint">{player.playtime_by_class[row.class_name] ?? 0} {msg("hrs")}</span>
              <span className="ml-auto flex" hidden={flex}>
                <button className="icon-btn !h-7 !w-7" aria-label={msg("Move role up")} onClick={() => move(i, -1)} disabled={i == 0}>
                  <IconArrowUp size={14} />
                </button>
                <button className="icon-btn !h-7 !w-7" aria-label={msg("Move role down")} onClick={() => move(i, 1)} disabled={i == rows.length - 1}>
                  <IconArrowDown size={14} />
                </button>
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {player.top_heroes.length > 0 && (
        <div className="mt-5">
          <div className="hud-label mb-2">{msg("Top heroes")}</div>
          <div className="flex flex-wrap gap-2">
            {player.top_heroes.map((h) => (
              <span key={h.hero} className="chip !h-7 !text-[14px]">
                {heroRole(h.hero) && <RoleIcon role={heroRole(h.hero)} size={14} />}
                {heroName(h.hero)}
                <span className="text-faint">{h.playtime} {msg("h")}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <div className="text-[13px] text-muted">
          {msg("Stats updated:")} <span className="text-text">{displayDate(player.last_updated)}</span>
          {player.level ? <span className="ml-3">{msg("Level")} {player.level}</span> : null}
        </div>
        <button className="btn btn-sm ml-auto" onClick={() => updatePlayerNow(player)} disabled={ui.stats.editorLoading}>
          <IconRefresh size={13} className={ui.stats.editorLoading ? "animate-spin" : ""} /> {ui.stats.editorLoading ? msg("Updating…") : msg("Update stats")}
        </button>
      </div>
      {ui.stats.editorMessages.length > 0 && (
        <p className="mt-2 whitespace-pre-line text-[13px] text-danger">{ui.stats.editorMessages.map(errorLabel).join("\n")}</p>
      )}
    </Modal>
  );
}

function SettingsDialog() {
  const [language, setLanguage] = useState<Language>(currentLanguage);
  const [form, setForm] = useState<SettingsShape>(() => JSON.parse(JSON.stringify(S.Settings)));
  const set = <K extends keyof SettingsShape>(k: K, v: SettingsShape[K]) => setForm((f) => ({ ...f, [k]: v }));
  const teamSize = Object.values(form.slots_count).reduce((a, b) => a + Number(b), 0);
  const [offroleMatches, setOffroleMatches] = useState(() => recent_matches().length);
  const problems: string[] = [];
  if (class_names.some((c) => !Number.isInteger(Number(form.slots_count[c])) || form.slots_count[c] < 0 || form.slots_count[c] > 12)) problems.push(msg("Role slots must be whole numbers from 0 to 12."));
  if (teamSize < 1) problems.push(msg("A team needs at least one slot."));
  if (form.adjust_sr && (["tank", "dps", "support"] as const).some((c) => !(form[`adjust_${c}`] >= 0 && form[`adjust_${c}`] <= 999))) problems.push(msg("Role weights must be between 0% and 999%."));
  if (!(form.update_picked_maxage >= 0)) problems.push(msg("Stats age must be 0 days or more."));
  const apply = () => {
    if (problems.length) return;
    if (JSON.stringify(form) !== JSON.stringify(S.Settings)) A.apply_settings(form);
    if (language !== currentLanguage()) saveLanguage(language);
    closeDialog();
  };
  return (
    <Modal
      title={msg("Settings")}
      onClose={closeDialog}
      width={820}
      footer={
        <>
          <button className="btn btn-ghost mr-auto" onClick={() => { setForm(get_default_settings()); setLanguage("en"); }}>
            {msg("Restore defaults")}
          </button>
          <button className="btn btn-ghost" onClick={closeDialog}>
            {msg("Cancel")}
          </button>
          {problems.length > 0 && <span className="mr-auto text-[13px] text-danger">{problems[0]}</span>}
          <button className="btn btn-primary" onClick={apply} disabled={problems.length > 0}>
            {msg("Apply")}
          </button>
        </>
      }
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
        <span className="hud-label">Language / Язык</span>
        <Seg label="Language / Язык" value={language} onChange={setLanguage} options={[["en", "English"], ["ru", "Русский"]]} />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="flex flex-col gap-4">
          <div className="hud-label !text-brand">{msg("Teams")}</div>
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="hud-label">{msg("Role slots per team")}</span>
              <span className="text-[13px] text-muted">
                {teamSize}v{teamSize}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {class_names.map((c) => (
                <label key={c} className="flex items-center gap-2 border border-line bg-ink-900/60 px-2 py-1.5">
                  <RoleIcon role={c} size={18} />
                  <input
                    className="w-full bg-transparent font-display text-[20px] font-bold focus:outline-none"
                    type="number"
                    min={0}
                    max={12}
                    value={form.slots_count[c]}
                    aria-label={msg("{role} slots", { role: roleLabel(c) })}
                    onChange={(e) => set("slots_count", { ...form.slots_count, [c]: Number(e.target.value) })}
                  />
                </label>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <button className="btn btn-sm" onClick={() => set("slots_count", { tank: 1, dps: 2, support: 2 })}>
                5v5 · 1-2-2
              </button>
              <button className="btn btn-sm" onClick={() => set("slots_count", { tank: 2, dps: 2, support: 2 })}>
                6v6 · 2-2-2
              </button>
            </div>
          </div>
          <Field label={msg("Balancer algorithm")}>
            <select className="field" value={form.balancer_alg} onChange={(e) => set("balancer_alg", e.target.value)}>
              <option value="rolelockfallback">{msg("Role lock, fall back to no-roles")}</option>
              <option value="rolelock">{msg("Role lock only")}</option>
              <option value="classic">{msg("No role lock (classic)")}</option>
            </select>
          </Field>
          <label className="flex items-center justify-between gap-3">
            <span className="text-[14px]">{msg("Keep one-tricks of the same hero in different teams")}</span>
            <Toggle checked={form.separate_otps} onChange={(v) => set("separate_otps", v)} label={msg("Separate one-tricks")} />
          </label>
          <div>
            <label className="flex items-center justify-between gap-3">
              <span className="text-[14px]">{msg("Weight player SR by role")}</span>
              <Toggle checked={form.adjust_sr} onChange={(v) => set("adjust_sr", v)} label={msg("Adjust SR by role")} />
            </label>
            <div className={"mt-2 grid grid-cols-3 gap-2 transition-opacity" + (form.adjust_sr ? "" : " pointer-events-none opacity-40")}>
              {(["tank", "dps", "support"] as const).map((c) => (
                <label key={c} className="flex items-center gap-1.5 border border-line bg-ink-900/60 px-2 py-1.5">
                  <RoleIcon role={c} size={16} />
                  <input
                    className="w-full bg-transparent font-display text-[17px] font-bold focus:outline-none"
                    type="number"
                    min={0}
                    max={999}
                    disabled={!form.adjust_sr}
                    value={form[`adjust_${c}`]}
                    aria-label={msg("{role} SR weight", { role: roleLabel(c) })}
                    onChange={(e) => set(`adjust_${c}`, Number(e.target.value))}
                  />
                  <span className="text-faint">%</span>
                </label>
              ))}
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <div className="hud-label !text-brand">{msg("Balance priority")}</div>
          <div>
            <div className="mb-1 text-[14px]">{msg("With role lock")}</div>
            <input className="range" type="range" min={0} max={100} value={form.balance_priority_rolelock} onChange={(e) => set("balance_priority_rolelock", Number(e.target.value))} aria-label={msg("Role lock balance priority")} />
            <div className="mt-1 flex justify-between text-[12px] text-faint">
              <span>{msg("Equal SR")}</span>
              <span>{form.balance_priority_rolelock}</span>
              <span>{msg("Players on main role")}</span>
            </div>
          </div>
          <div>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[14px]">{msg("Rotate off-roles (last 24 h)")}</span>
              <Seg
                label={msg("Off-role rotation")}
                value={String(form.offrole_rotation) as "0" | "0.5" | "1" | "2"}
                onChange={(v) => set("offrole_rotation", Number(v))}
                options={[
                  ["0", msg("Off")],
                  ["0.5", msg("Light")],
                  ["1", msg("Normal")],
                  ["2", msg("Strong")],
                ]}
              />
            </div>
            <p className="text-[12px] leading-snug text-faint">
              {msg("With role lock, players who already played an off-role in recorded matches are less likely to get one again. Stronger rotation accepts a bigger SR gap.")}
            </p>
            <div className="mt-1.5 flex items-center gap-2 text-[12px] text-muted">
              <span>
                {matchesIn24h(offroleMatches)}
              </span>
              {offroleMatches > 0 && (
                <button
                  className="text-danger underline decoration-dotted underline-offset-2"
                  onClick={() => {
                    reset_offrole();
                    setOffroleMatches(0);
                    rerender();
                  }}
                >
                  {msg("Reset")}
                </button>
              )}
            </div>
          </div>
          <label className="flex items-start justify-between gap-3">
            <span>
              <span className="block text-[14px]">{msg("Even out each role")}</span>
              <span className="block text-[12px] leading-snug text-faint">{msg("Prefer tanks, damage and supports of similar rank on both sides, even if the team average moves a little.")}</span>
            </span>
            <Toggle checked={form.role_balance > 0} onChange={(v) => set("role_balance", v ? 50 : 0)} label={msg("Even out each role")} />
          </label>
          <div>
            <div className="mb-1 text-[14px]">{msg("Without role lock")}</div>
            <input className="range" type="range" min={0} max={100} value={form.balance_priority} onChange={(e) => set("balance_priority", Number(e.target.value))} aria-label={msg("Classic balance priority")} />
            <div className="mt-1 flex justify-between text-[12px] text-faint">
              <span>{msg("Equal SR")}</span>
              <span>{form.balance_priority}</span>
              <span>{msg("Equal roles")}</span>
            </div>
          </div>
          <Field label={msg("Player SR without role lock")}>
            <select className="field" value={form.sr_calc_method} onChange={(e) => set("sr_calc_method", e.target.value)}>
              <option value="main">{msg("Main role")}</option>
              <option value="max">{msg("Highest role")}</option>
              <option value="average">{msg("Average of roles")}</option>
              <option value="weighted">{msg("Average weighted by playtime")}</option>
            </select>
          </Field>

          <div className="hud-label mt-2 !text-brand">{msg("Stats")}</div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[14px]">{msg("Ranks from platform")}</span>
            <Seg
              label={msg("Platform")}
              value={form.platform as "pc" | "console"}
              onChange={(v) => set("platform", v)}
              options={[
                ["pc", msg("PC")],
                ["console", msg("Console")],
              ]}
            />
          </div>
          {(
            [
              ["update_sr", msg("Update ranks")],
              ["update_class", msg("Update roles")],
              ["update_edited_fields", msg("Overwrite manually edited name, SR and roles")],
            ] as const
          ).map(([k, l]) => (
            <label key={k} className="flex items-center justify-between gap-3">
              <span className="text-[14px]">{l}</span>
              <Toggle checked={form[k]} onChange={(v) => set(k, v)} label={l} />
            </label>
          ))}
          <div className="flex items-center justify-between gap-3">
            <span className="flex flex-wrap items-center gap-1.5 text-[14px]">
              {msg("Refresh picked players older than")}
              <input
                className="field !h-7 !w-[64px] !px-2 !text-[14px]"
                type="number"
                min={0}
                max={9999}
                value={form.update_picked_maxage}
                onChange={(e) => set("update_picked_maxage", Number(e.target.value))}
                aria-label={msg("Max stats age in days")}
              />
              {msg("days")}
            </span>
            <Toggle checked={form.update_picked} onChange={(v) => set("update_picked", v)} label={msg("Refresh picked players")} />
          </div>
        </section>
      </div>
    </Modal>
  );
}

function convert_range_log_scale(raw_value: number, out_min: number, out_max: number, precision = 0, input_range = 100) {
  return round_to(Math.pow(2, Math.log2(out_min) + ((Math.log2(out_max) - Math.log2(out_min)) * raw_value) / input_range), precision);
}

function StatsUpdateDialog({ scope }: { scope: "all" | "active" }) {
  const [raw, setRaw] = useState(43);
  const days = convert_range_log_scale(raw, 1, 3000) - 1;
  const date = new Date(Date.now() - days * 24 * 3600 * 1000);
  return (
    <Modal
      title={msg("Update stats")}
      subtitle={scope == "all" ? msg("All players in lobby and teams") : msg("Players in both teams")}
      onClose={closeDialog}
      width={480}
      footer={
        <>
          <button className="btn btn-ghost" onClick={closeDialog}>
            {msg("Cancel")}
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              closeDialog();
              A.update_stats(scope, days);
              rerender();
            }}
          >
            {msg("Update")}
          </button>
        </>
      }
    >
      <div className="text-[15px]">
        {msg("Update stats older than")} <b className="font-display text-[20px] text-brand">{days}</b> {msg("days")}
      </div>
      <input className="range mt-3" type="range" min={0} max={100} value={raw} onChange={(e) => setRaw(Number(e.target.value))} aria-label={msg("Stats age")} />
      <p className="mt-3 text-[13px] text-muted">{msg("Stats fetched before {date} will be refreshed. Requests are spaced out to respect the API rate limit.", { date: date.toLocaleDateString(currentLanguage()) })}</p>
    </Modal>
  );
}

function StatsLogDialog() {
  return (
    <Modal
      title={msg("Stats log")}
      onClose={closeDialog}
      width={640}
      footer={
        <>
          <button className="btn btn-ghost" onClick={clearStatsLog}>
            {msg("Clear log")}
          </button>
          <button className="btn btn-primary" onClick={closeDialog}>
            {msg("Close")}
          </button>
        </>
      }
    >
      <textarea className="field" rows={14} readOnly value={ui.stats.log.map(({ playerId, message }) => `${playerId}: ${errorLabel(message)}`).join("\n")} aria-label={msg("Stats update log")} />
    </Modal>
  );
}

const CHECKIN_ROW = 40;

function CheckinDialog() {
  const [sort, setSort] = useState<{ col: 0 | 1; asc: boolean }>({ col: 1, asc: true });
  const [query, setQuery] = useState("");
  const [, force] = useState(0);
  const listRef = useRef<HTMLDivElement | null>(null);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = S.lobby
      .filter((p) => q == "" || p.id.toLowerCase().includes(q) || p.display_name.toLowerCase().includes(q))
      .map((p) => ({ id: p.id, tag: format_player_id(p.id), checked: S.checkin_list.has(p.id) }));
    const order = sort.asc ? 1 : -1;
    list.sort((a, b) => {
      const va = sort.col == 0 ? Number(a.checked) : a.tag.toLowerCase();
      const vb = sort.col == 0 ? Number(b.checked) : b.tag.toLowerCase();
      return order * (va < vb ? -1 : va > vb ? 1 : 0);
    });
    return list;
  }, [sort, query]);
  const { start, end } = useVirtualRows(listRef, rows.length, CHECKIN_ROW);
  const toggle = (id: string) => {
    A.set_checkin(id, !S.checkin_list.has(id));
    force((x) => x + 1);
    rerender();
  };
  const header = (col: 0 | 1, label: string, className: string) => (
    <button
      type="button"
      className={"hud-label flex items-center gap-1 text-left hover:text-text " + className}
      onClick={() => setSort((s) => ({ col, asc: s.col == col ? !s.asc : true }))}
      aria-label={msg("Sort by {label}", { label })}
    >
      {label}
      {sort.col == col && (sort.asc ? <IconArrowUp size={12} /> : <IconArrowDown size={12} />)}
    </button>
  );
  return (
    <Modal
      title={msg("Manual check-in")}
      subtitle={msg("Checked in: {checked} · In lobby: {total}", { checked: S.checkin_list.size, total: S.lobby.length })}
      onClose={closeDialog}
      width={520}
      footer={
        <button className="btn btn-primary" onClick={closeDialog}>
          {msg("Done")}
        </button>
      }
    >
      <input className="field mb-3 !h-9 !text-[14px]" placeholder={msg("Find a player")} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={msg("Find a player")} autoFocus />
      <div className="border border-line">
        <div className="flex h-9 items-center gap-3 border-b border-line bg-ink-800 px-3">
          {header(0, msg("In"), "w-10")}
          {header(1, "BattleTag", "flex-1")}
        </div>
        <div ref={listRef} className="h-[50vh] overflow-y-auto">
          <div className="relative" style={{ height: rows.length * CHECKIN_ROW }}>
            {rows.slice(start, end).map((r, i) => {
              const checked = S.checkin_list.has(r.id);
              return (
                <button
                  type="button"
                  key={r.id}
                  className={"absolute inset-x-0 flex items-center gap-3 border-b border-line/50 px-3 text-left hover:bg-white/5" + (checked ? " bg-ok/10" : "")}
                  style={{ top: (start + i) * CHECKIN_ROW, height: CHECKIN_ROW }}
                  onClick={() => toggle(r.id)}
                  aria-pressed={checked}
                >
                  <span className="w-10">
                    <input type="checkbox" tabIndex={-1} className="pointer-events-none h-4 w-4 accent-[#4be3a1]" checked={checked} readOnly aria-hidden="true" />
                  </span>
                  <span className="font-display text-[16px] font-semibold">{r.tag}</span>
                </button>
              );
            })}
          </div>
          {rows.length == 0 && <div className="p-6 text-center text-[14px] text-muted">{S.lobby.length ? msg("Nobody matches.") : msg("Lobby is empty.")}</div>}
        </div>
      </div>
    </Modal>
  );
}

function MatchesDialog() {
  const matches = recent_matches().reverse();
  return (
    <Modal
      title={msg("Matches")}
      subtitle={matchesIn24h(matches.length)}
      onClose={closeDialog}
      width={520}
      footer={
        <button className="btn btn-primary" onClick={closeDialog}>
          {msg("Done")}
        </button>
      }
    >
      {matches.length == 0 ? (
        <div className="p-6 text-center text-[14px] text-muted">{msg("No recorded matches.")}</div>
      ) : (
        <ul className="border border-line">
          {matches.map((m) => {
            const time = displayDate(new Date(m.at));
            return (
              <li key={m.at} className="flex items-center gap-3 border-b border-line/50 px-3 py-2 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] text-muted">{time}</div>
                  <div className="text-[14px] wrap-anywhere">
                    {m.off.length ? msg("Off-role: {names}", { names: m.off.map((id) => find_player_by_id(id)?.display_name || id).join(", ") }) : msg("Everyone was on their main role")}
                  </div>
                </div>
                {/* The next row slides under the cursor, so the second click of a double-click must not delete it too. */}
                <button className="icon-btn shrink-0 hover:!text-danger" aria-label={msg("Delete match from {time}", { time })} onClick={(e) => e.detail < 2 && deleteRecordedMatch(m)}>
                  <IconTrash size={17} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}

function ConfirmDialog({ title, message, confirmLabel, danger, onConfirm }: { title: string; message: string; confirmLabel: string; danger?: boolean; onConfirm: () => void }) {
  return (
    <Modal
      title={title}
      onClose={closeDialog}
      width={460}
      accent={danger ? "#ff5168" : undefined}
      footer={
        <>
          <button className="btn btn-ghost" onClick={closeDialog}>
            {msg("Cancel")}
          </button>
          <button
            className={"btn " + (danger ? "btn-danger !bg-[#a3132d]" : "btn-primary")}
            autoFocus
            onClick={() => {
              closeDialog();
              onConfirm();
            }}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-[15px] text-muted">{message}</p>
    </Modal>
  );
}

function guideSteps(): { title: string; body: React.ReactNode }[] {
  return [
    {
      title: msg("Add players"),
      body: (
        <>
          {msg("Type a BattleTag like")} <b>Name#1234</b> {msg("at the top. Ranks, role playtime and top heroes come from the OverFast API (public profiles only). If the lookup fails you can still add the player by hand. Big lists go through")} <b>{msg("Import")}</b> {msg("in the lobby.")}
        </>
      ),
    },
    {
      title: msg("Build the teams"),
      body: (
        <>
          {msg("Drag cards between the lobby and team slots, or double-click to send a player to the next free slot and back. While you drag, slots that fit the player's roles light up.")} <b>{msg("Fill")}</b> {msg("picks random players from the lobby, using only checked-in players if anyone is checked in.")}
        </>
      ),
    },
    {
      title: msg("Balance"),
      body: (
        <>
          <b>{msg("Balance")}</b> {msg("tries every split and picks one of the most even. Press it again for another variant. With role lock on, players are placed into tank, damage and support slots; the gap meter shows how close the teams are.")}
        </>
      ),
    },
    {
      title: msg("Edit a player"),
      body: (
        <>
          {msg("Right-click a card (or focus it and press")} <b>E</b>{msg(") to set rank and division per role, reorder roles (top is main), pin the player to their team or mark them checked in. Manually edited values are protected from stats updates until you clear the mark.")}{" "}
          <b>{msg("Flex · any role")}</b> {msg("lets the player fill any slot without recording an off-role. Turn it off to restore their preferences.")}
        </>
      ),
    },
    {
      title: msg("Rotate off-roles"),
      body: (
        <>
          {msg("When roles don't add up, someone has to play an off-role. After each match press")} <b>{msg("Record match")}</b>{msg(": the app remembers who was off-role, and for the next 24 hours the balancer prefers to give the off-role to someone else. Strength is in Settings;")} <b>{msg("Even out each role")}</b> {msg("there also keeps tank against tank close in rank.")}
        </>
      ),
    },
    {
      title: msg("Share the result"),
      body: (
        <>
          <b>{msg("Export")}</b> {msg("gives the teams as plain text for chat, a table you can paste into a spreadsheet, or a PNG. The lobby exports to JSON, a BattleTag list or CSV.")}
        </>
      ),
    },
    {
      title: msg("Settings"),
      body: (
        <>
          {msg("Switch between 5v5 and 6v6 or set any slot count, choose how strongly the balancer favors equal SR versus players on their main role, keep one-tricks apart, and pick PC or console ranks.")}
        </>
      ),
    },
  ];
}

function InfoDialog() {
  return (
    <Modal
      title={msg("How it works")}
      subtitle={msg("A team balancer for Overwatch custom games. Everything stays in this browser.")}
      onClose={closeDialog}
      width={860}
      footer={
        <button className="btn btn-primary" onClick={closeDialog}>
          {msg("Got it")}
        </button>
      }
    >
      <div className="grid gap-3 md:grid-cols-2">
        {guideSteps().map((g, i) => (
          <motion.div
            key={g.title}
            className="relative border border-line bg-ink-900/60 p-4 pl-[60px]"
            style={{ clipPath: "polygon(10px 0,100% 0,calc(100% - 10px) 100%,0 100%)" }}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.04 * i, duration: 0.3 }}
          >
            <span className="absolute left-4 top-4 grid h-9 w-8 place-items-center font-display text-[17px] font-extrabold text-[#1b0d00] [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)] bg-gradient-to-b from-brand-2 to-brand">
              {i + 1}
            </span>
            <div className="font-display text-[18px] font-bold uppercase tracking-[0.06em]">{g.title}</div>
            <p className="mt-1 text-[14px] leading-relaxed text-muted [&_b]:font-semibold [&_b]:text-text">{g.body}</p>
          </motion.div>
        ))}
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-[1.1fr_1fr]">
        <div>
          <div className="hud-label mb-2 !text-brand">{msg("Ranks and SR")}</div>
          <p className="text-[14px] leading-relaxed text-muted">
            {msg("The game shows ranks, not numbers, so the balancer converts them: each rank is 500 SR and each division 100 SR, from Bronze (500) to Champion (4999). Gold 3 is 1750, Diamond 1 is 3450. It is an approximation that keeps neighbouring ranks in the right order.")}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {ow_ranks.slice(1).map((t) => (
              <span key={t.key} className="flex items-center gap-1 text-[12px] text-muted">
                <RankBadge sr={t.min + 1} size={22} showDivision={false} />
                {tierLabel(t.title)}
              </span>
            ))}
          </div>
        </div>
        <div>
          <div className="hud-label mb-2 !text-brand">{msg("Shortcuts")}</div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
            {[
              [msg("Double-click"), msg("Move to a free slot or back to the lobby")],
              [msg("Right-click"), msg("Edit player")],
              ["Enter", msg("Move the focused player")],
              ["E", msg("Edit the focused player")],
              ["Esc", msg("Close a dialog or cancel a drag")],
            ].map(([k, v]) => (
              <div key={k} className="contents">
                <dt>
                  <kbd className="chip !h-6 !text-[12px]">{k}</kbd>
                </dt>
                <dd className="text-muted">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="mt-5 border-t border-line pt-4 text-[13px] leading-relaxed text-muted">
        <div className="hud-label mb-1.5">{msg("About & credits")}</div>
        {msg("Based on")}{" "}
        <a className="text-t1 hover:underline" href="https://github.com/adminimusRU/OWcustomBalancer" target="_blank" rel="noreferrer">
          OWcustomBalancer
        </a>{" "}{msg("by adminimusRU (MIT). This version adds Flex, off-role rotation and per-role balancing. Stats from the")}{" "}
        <a className="text-t1 hover:underline" href="https://overfast-api.tekrop.fr" target="_blank" rel="noreferrer">
          OverFast API
        </a>
        {msg(". Background photo “Ciudad de las artes y las ciencias” by Nan Palmero,")}{" "}
        <a className="text-t1 hover:underline" href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noreferrer">
          CC BY 2.0
        </a>
        {msg(", resized and color-graded. Fonts: Saira Condensed and Barlow (SIL OFL). Icons and badges are original. Not affiliated with or endorsed by Blizzard Entertainment; Overwatch is a trademark of Blizzard Entertainment, Inc.")}
      </div>
    </Modal>
  );
}

export function BalanceOverlay() {
  const b = ui.balance;
  return (
    <AnimatePresence>
      {b.visible && (
        <motion.div className="modal-backdrop flex flex-col overflow-y-auto p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="balance-status-title"
            className="panel m-auto flex w-full max-w-md shrink-0 flex-col items-center bg-ink-850 px-5 py-6 text-center"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.05, opacity: 0 }}
          >
            <div className="relative grid h-[200px] w-[200px] place-items-center">
              <svg width="200" height="200" viewBox="0 0 200 200" className="absolute inset-0" aria-hidden="true">
                <defs>
                  <linearGradient id="bo" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#2bb8ff" />
                    <stop offset="1" stopColor="#ff9a1f" />
                  </linearGradient>
                </defs>
                <circle cx="100" cy="100" r="88" fill="none" stroke="rgb(150 180 255 / .12)" strokeWidth="8" />
                <circle
                  cx="100"
                  cy="100"
                  r="88"
                  fill="none"
                  stroke="url(#bo)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 88}
                  strokeDashoffset={2 * Math.PI * 88 * (1 - b.progress / 100)}
                  transform="rotate(-90 100 100)"
                  style={{ transition: "stroke-dashoffset .3s" }}
                />
                <g className={b.phase == "running" ? "ring-busy" : undefined}>
                  <circle cx="100" cy="100" r="72" fill="none" stroke="rgb(255 255 255 / .25)" strokeWidth="1.5" strokeDasharray="10 16" />
                </g>
              </svg>
              {b.phase == "running" ? (
                <div>
                  <div className="font-display text-[48px] font-extrabold leading-none">{b.progress}%</div>
                  <div id="balance-status-title" className="hud-label mt-1">{msg("Searching")}</div>
                </div>
              ) : (
                <div id="balance-status-title" className="font-display text-[22px] font-extrabold uppercase leading-tight text-danger">{msg("No balance found")}</div>
              )}
            </div>
            {b.phase == "running" ? (
              <>
                <p className="mt-4 max-w-sm text-[14px] text-muted">{msg("Checking every split of players and roles. Big role pools in 6v6 can take a while.")}</p>
                <button className="btn mt-4" onClick={cancelBalance}>
                  {msg("Cancel")}
                </button>
              </>
            ) : (
              <>
                <p className="mt-4 max-w-sm text-[14px] text-muted">{msg("Both teams need enough players, and their roles must be able to fill every slot. Fill the teams or switch role lock off.")}</p>
                <button className="btn btn-primary mt-4" onClick={dismissBalance}>
                  OK
                </button>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Dialogs() {
  const d = ui.dialog;
  return (
    <AnimatePresence>
      {d.kind == "import" && <ImportDialog key="import" />}
      {d.kind == "exportLobby" && <ExportLobbyDialog key="exportLobby" />}
      {d.kind == "exportTeams" && <ExportTeamsDialog key="exportTeams" />}
      {d.kind == "settings" && <SettingsDialog key="settings" />}
      {d.kind == "edit" && <EditPlayerDialog key={"edit" + d.player.id} player={d.player} nonce={d.nonce} />}
      {d.kind == "statsUpdate" && <StatsUpdateDialog key="statsUpdate" scope={d.scope} />}
      {d.kind == "statsLog" && <StatsLogDialog key="statsLog" />}
      {d.kind == "checkin" && <CheckinDialog key="checkin" />}
      {d.kind == "matches" && <MatchesDialog key="matches" />}
      {d.kind == "confirm" && <ConfirmDialog key="confirm" {...d} />}
      {d.kind == "info" && <InfoDialog key="info" />}
    </AnimatePresence>
  );
}
