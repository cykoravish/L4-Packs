"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Megaphone, X } from "lucide-react";
import { saveSettings } from "@/app/admin/settings/actions";
import { Field, primaryBtn, Segmented } from "@/components/site/form-bits";
import { announceLook, announceTones, contrast, emailKeys, isHex, MIN_CONTRAST, socialKeys, type AnnounceTone, type SiteSettings } from "@/lib/site-settings";
import { cn } from "@/lib/utils";
import { Panel } from "./admin-bits";
import { Switch } from "./download-settings-form";
import { field } from "./form-steps";
import { DoneNote } from "./user-controls";

/** Har section ka apna Save: ek galti doosre section ko na roke */
function useSave(section: string) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const save = (raw: Record<string, unknown>) =>
    start(async () => {
      setDone(null);
      setError(null);
      const r = await saveSettings(section, raw).catch(() => ({ ok: false, message: "Couldn't reach the server. Try again." }) as const);
      if (!r.ok) return setError(r.message);
      setDone(r.message);
      router.refresh();
    });
  return { pending, done, error, save };
}

function Footer({ s, onSave, label = "Save", blocked = false }: { s: ReturnType<typeof useSave>; onSave: () => void; label?: string; blocked?: boolean }) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <button type="button" disabled={s.pending || blocked} onClick={onSave} className={cn(primaryBtn, "h-10 px-5")}>
        {s.pending ? "Saving…" : label}
      </button>
      {s.error && (
        <p role="alert" className="text-[13px] text-rose-200">
          {s.error}
        </p>
      )}
      <DoneNote text={s.done} />
    </div>
  );
}

export function SiteSettingsForm({ settings, owner }: { settings: SiteSettings; owner: boolean }) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
      <div className="grid min-w-0 gap-4">
        <AnnouncementPanel value={settings.announcement} />
        {owner && <MaintenancePanel value={settings.maintenance} />}
      </div>
      {owner && (
        <div className="grid min-w-0 gap-4">
          <ApprovalPanel approveAll={settings.approveAll} />
          <BrowsePanel hideEmpty={settings.hideEmpty} />
          <LinksPanel social={settings.social} emails={settings.emails} />
        </div>
      )}
    </div>
  );
}

function AnnouncementPanel({ value }: { value: SiteSettings["announcement"] }) {
  const [a, setA] = useState({ ...value, endsOn: value.endsOn ?? "" });
  const s = useSave("announcement");
  // Adha likha hex (#c3e) = preview purane sahi rang pe rehta hai, Save band
  const okBg = isHex(a.bg);
  const okFg = isHex(a.fg);
  const ratio = okBg && okFg ? contrast(a.bg, a.fg) : null;
  const custom = a.tone === "custom";
  const look = announceLook({ tone: a.tone, bg: okBg ? a.bg : value.bg, fg: okFg ? a.fg : value.fg });
  return (
    <Panel title="Announcement bar" text="A thin bar under the header on every page. Visitors can close it; a new text shows again.">
      <div className="space-y-4">
        <Switch on={a.on} label="Show the bar" text={a.on ? "On (after you save)" : "Off"} onChange={(on) => setA({ ...a, on })} />
        <Field label="Text">
          <input value={a.text} onChange={(e) => setA({ ...a, text: e.target.value })} maxLength={160} placeholder="e.g. New Jujutsu Kaisen S2 packs are live" className={field} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
          <Field label="Link (optional)" hint="https://… or a page like /new">
            <input value={a.href} onChange={(e) => setA({ ...a, href: e.target.value })} maxLength={300} inputMode="url" className={field} />
          </Field>
          <Field label="Link text">
            <input value={a.cta} onChange={(e) => setA({ ...a, cta: e.target.value })} maxLength={30} placeholder="Read more" disabled={!a.href} className={field} />
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <Field label="Colours">
            <Segmented value={a.tone} options={announceTones} onChange={(tone) => setA({ ...a, tone: tone as AnnounceTone })} />
          </Field>
          <Field label="Hide after (optional)" hint="India time. Empty = until you turn it off.">
            <input type="date" value={a.endsOn} onChange={(e) => setA({ ...a, endsOn: e.target.value })} className={field} />
          </Field>
        </div>
        {custom && (
          <div className="grid gap-4 sm:grid-cols-2">
            <ColorField label="Background" value={a.bg} onChange={(bg) => setA({ ...a, bg })} />
            <ColorField label="Text" value={a.fg} onChange={(fg) => setA({ ...a, fg })} />
          </div>
        )}
        {custom && (ratio === null || ratio < 4.5) && (
          <p role="status" className="text-[12.5px] text-amber-200">
            {ratio === null
              ? "Write the colour as # and 6 letters or numbers, like #c3ef2e."
              : ratio < MIN_CONTRAST
                ? "This text can't be read on that background. Pick colours that are further apart."
                : "This text is a bit hard to read on that background."}
          </p>
        )}
        <div>
          <p className="mb-1.5 text-[12.5px] font-medium text-white/75">Preview</p>
          <div className={cn("flex h-9 items-center gap-3 overflow-hidden rounded-lg px-4 text-[13px]", look.className)} style={look.style}>
            <Megaphone aria-hidden className="size-3.5 shrink-0 opacity-70" />
            <span className="min-w-0 flex-1 truncate font-medium">{a.text || "Your announcement"}</span>
            {a.href && (
              <span className="inline-flex shrink-0 items-center gap-1 font-semibold">
                {a.cta || "Read more"} <ArrowRight aria-hidden className="size-3.5" />
              </span>
            )}
            <X aria-hidden className="size-3.5 shrink-0 opacity-70" />
          </div>
        </div>
      </div>
      <Footer s={s} onSave={() => s.save(a)} blocked={custom && (ratio === null || ratio < MIN_CONTRAST)} />
    </Panel>
  );
}

/** Rang chuno (browser ka picker) ya hex likho: dono ek hi value */
function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <div className="flex gap-2">
        <input type="color" aria-label={`${label} colour`} value={isHex(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value)} className="h-10 w-12 shrink-0 cursor-pointer rounded-xl border border-white/10 bg-transparent p-1" />
        <input
          aria-label={`${label} colour code`}
          value={value}
          maxLength={7}
          spellCheck={false}
          onChange={(e) => {
            const v = e.target.value.trim();
            onChange(v && !v.startsWith("#") ? `#${v}`.slice(0, 7) : v);
          }}
          className={cn(field, "font-mono")}
        />
      </div>
    </Field>
  );
}

function ApprovalPanel({ approveAll }: { approveAll: boolean }) {
  const [on, setOn] = useState(approveAll);
  const s = useSave("approval");
  return (
    <Panel title="Upload approval" text="Creators with “Publish without approval” go live right away. Turn that on per person in Users. Everyone else always waits for you.">
      <Switch on={on} label="Approve every upload" text={on ? "Every creator waits for you, also the trusted ones (after you save)" : "Trusted creators publish on their own"} onChange={setOn} />
      <Footer s={s} onSave={() => s.save({ approveAll: on })} />
    </Panel>
  );
}

function MaintenancePanel({ value }: { value: SiteSettings["maintenance"] }) {
  const [m, setM] = useState(value);
  const s = useSave("maintenance");
  return (
    <Panel title="Maintenance mode" text="Replaces the whole public site with a short message. Downloads, requests and reports stop. This admin panel keeps working.">
      <div className="space-y-4">
        <Switch on={m.on} label="Site under maintenance" text={m.on ? "Visitors see only the message (after you save)" : "The site is open"} onChange={(on) => setM({ ...m, on })} />
        <Field label="Message">
          <textarea value={m.message} onChange={(e) => setM({ ...m, message: e.target.value })} rows={3} maxLength={300} className={cn(field, "h-auto resize-none py-2.5")} />
        </Field>
        {value.on && <p className="rounded-xl bg-amber-300/10 px-3.5 py-2.5 text-[13px] text-amber-100">Maintenance is on right now: the public site is closed.</p>}
      </div>
      <Footer s={s} onSave={() => s.save(m)} label={m.on !== value.on ? (m.on ? "Turn maintenance on" : "Open the site again") : "Save"} />
    </Panel>
  );
}

function BrowsePanel({ hideEmpty }: { hideEmpty: boolean }) {
  const [on, setOn] = useState(hideEmpty);
  const s = useSave("browse");
  return (
    <Panel title="Empty categories" text="Categories without a published pack. Their pages keep working for anyone with the link, and tell visitors to request a pack.">
      <Switch on={on} label="Hide empty categories" text={on ? "Not shown in the menu, footer and category tabs (after you save)" : "Shown everywhere"} onChange={setOn} />
      <Footer s={s} onSave={() => s.save({ hideEmpty: on })} />
    </Panel>
  );
}

function LinksPanel({ social, emails }: { social: SiteSettings["social"]; emails: SiteSettings["emails"] }) {
  const [so, setSo] = useState(() => Object.fromEntries(socialKeys.map(([k]) => [k, social[k] ?? ""])) as Record<string, string>);
  const [em, setEm] = useState<Record<string, string>>({ ...emails });
  const s = useSave("links");
  return (
    <Panel title="Links and emails" text="Used in the header, footer, Contact, Support, DMCA and the policy pages.">
      <div className="grid gap-4 sm:grid-cols-2">
        {socialKeys.map(([k, label, hint]) => (
          <Field key={k} label={label} hint={k === "discord" ? "Empty = the Discord buttons open the Support page." : undefined}>
            <input value={so[k]} onChange={(e) => setSo({ ...so, [k]: e.target.value })} maxLength={300} inputMode="url" placeholder={hint} className={field} />
          </Field>
        ))}
      </div>
      <p className="mt-6 text-[12.5px] leading-relaxed text-white/50">
        Emails must exist in Cloudflare Email Routing first (support@, contact@ and dmca@ forward to the L4 Gmail), otherwise mail to them is lost.
      </p>
      <div className="mt-3 grid gap-4 sm:grid-cols-3">
        {emailKeys.map(([k, label, hint]) => (
          <Field key={k} label={label} hint={hint}>
            <input type="email" value={em[k]} onChange={(e) => setEm({ ...em, [k]: e.target.value })} maxLength={120} className={field} />
          </Field>
        ))}
      </div>
      <Footer s={s} onSave={() => s.save({ social: so, emails: em })} />
    </Panel>
  );
}
