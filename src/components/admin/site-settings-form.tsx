"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveSettings } from "@/app/admin/settings/actions";
import { Field, primaryBtn, Segmented } from "@/components/site/form-bits";
import { announceTones, emailKeys, socialKeys, type AnnounceTone, type SiteSettings } from "@/lib/site-settings";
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

function Footer({ s, onSave, label = "Save" }: { s: ReturnType<typeof useSave>; onSave: () => void; label?: string }) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <button type="button" disabled={s.pending} onClick={onSave} className={cn(primaryBtn, "h-10 px-5")}>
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
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <AnnouncementPanel value={settings.announcement} />
      {owner && <MaintenancePanel value={settings.maintenance} />}
      {owner && <LinksPanel social={settings.social} emails={settings.emails} />}
    </div>
  );
}

function AnnouncementPanel({ value }: { value: SiteSettings["announcement"] }) {
  const [a, setA] = useState({ ...value, endsOn: value.endsOn ?? "" });
  const s = useSave("announcement");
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Colour">
            <Segmented value={a.tone} options={announceTones} onChange={(tone) => setA({ ...a, tone: tone as AnnounceTone })} />
          </Field>
          <Field label="Hide after (optional)" hint="India time. Empty = until you turn it off.">
            <input type="date" value={a.endsOn} onChange={(e) => setA({ ...a, endsOn: e.target.value })} className={field} />
          </Field>
        </div>
      </div>
      <Footer s={s} onSave={() => s.save(a)} />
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
