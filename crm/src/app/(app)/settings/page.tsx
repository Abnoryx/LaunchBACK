import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { secretHints } from "@/lib/secrets";
import { listModels } from "@/lib/ai/openrouter";
import { AIRTABLE_TABLES } from "@/lib/airtable";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader } from "@/components/ui/card";
import { InstallApp } from "@/components/pwa/install";
import { AiKeyForm, ModelPicker } from "@/components/ai/ai-settings";
import { BusinessForm, PasswordForm, StageList, Openers, type Opener, PlansForm, WhopEndpoints, AirtableForm, CsvImport, MakeOut, MakeIn, McpKey, InstagramSettings, type EndpointRow } from "@/components/settings/forms";
import type { Stage } from "@/lib/types";

export const metadata: Metadata = { title: "Settings" };
export const maxDuration = 60; // the Airtable import can take a while on big bases

const SECTIONS = [["business", "Business"], ["account", "Account"], ["app", "Phone app"], ["stages", "Pipeline stages"], ["openers", "DM openers"], ["launch", "Launch plan"], ["ai", "AI"], ["whop", "Whop"], ["make", "Make.com"], ["mcp", "Claude (MCP)"], ["instagram", "Instagram"], ["import", "Import"]] as const;

export default async function SettingsPage() {
  const { sb, user, settings } = await requireUser();
  const [{ data: stages }, { data: eps }, { data: creators }, hints, models, { data: openers }] = await Promise.all([
    sb.from("stages").select("id, name, position, kind, auto_followup").order("position"),
    sb.from("whop_endpoints").select("id, label, has_secret, last_event_at, has_api_key, last_check_at, last_check_note, creators(name)").order("created_at"),
    sb.from("creators").select("id, name").order("name").limit(1000),
    secretHints(user.id),
    listModels(),
    sb.from("templates").select("id, name, audience, body, archived").order("archived").order("name"),
  ]);
  const counts = Object.fromEntries(await Promise.all((stages ?? []).map(async (s) =>
    [s.id, (await sb.from("creators").select("id", { count: "exact", head: true }).eq("stage_id", s.id)).count ?? 0] as const)));
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const rows: EndpointRow[] = (eps ?? []).map((e) => ({
    id: e.id, label: e.label, has_secret: e.has_secret, last_event_at: e.last_event_at, has_api_key: e.has_api_key, last_check_at: e.last_check_at, last_check_note: e.last_check_note,
    creator: (e.creators as unknown as { name: string } | null)?.name ?? "Deleted creator", url: `${base}/api/webhooks/whop/${e.id}`,
  }));
  const zones = Intl.supportedValuesOf("timeZone");
  if (!zones.includes(settings.timezone)) zones.unshift(settings.timezone);

  return (
    <div className="mx-auto flex max-w-[960px] flex-col gap-5">
      <PageHeader title="Settings" sub="Your business, pipeline and connections." />
      <nav aria-label="Settings sections" className="-mt-2 flex gap-2 overflow-x-auto pb-1">
        {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} className="state shrink-0 rounded-lg border border-outline-variant px-3 py-1.5 label-lg text-on-surface-variant">{label}</a>)}
      </nav>

      <Card id="business" className="scroll-mt-20">
        <CardHeader title="Business" sub="Name, money and time settings used everywhere." />
        <div className="px-5 pb-5"><BusinessForm s={settings} zones={zones} /></div>
      </Card>

      <Card id="account" className="scroll-mt-20">
        <CardHeader title="Account" sub={`Signed in as ${user.email}.`} />
        <div className="flex flex-col gap-4 px-5 pb-5"><PasswordForm email={user.email ?? ""} />
          <Link href="/settings/audit" className="self-start label-lg text-primary">See the audit log of every change</Link></div>
      </Card>

      <Card id="app" className="scroll-mt-20">
        <CardHeader title="Phone app" sub="Install launchback on your phone or computer. It opens full screen, like a normal app." />
        <div className="px-5 pb-5"><InstallApp /></div>
      </Card>

      <Card id="stages" className="scroll-mt-20">
        <CardHeader title="Pipeline stages" sub="The columns on your pipeline. A stage with creators in it can't be deleted." />
        <div className="px-5 pb-5"><StageList stages={(stages ?? []) as Stage[]} counts={counts} /></div>
      </Card>

      <Card id="openers" className="scroll-mt-20">
        <CardHeader title="DM openers" sub="The first messages you send. Pick one when you log a DM to see reply rates under Follow-ups → Gone quiet." />
        <div className="px-5 pb-5"><Openers list={(openers ?? []) as Opener[]} /></div>
      </Card>

      <Card id="launch" className="scroll-mt-20">
        <CardHeader title="Launch plan and onboarding" sub="Your 14-day story launch and the checklist each new creator goes through." />
        <div className="px-5 pb-5"><PlansForm s={settings} /></div>
      </Card>

      <Card id="ai" className="scroll-mt-20">
        <CardHeader title="AI" sub="Ask AI uses your own OpenRouter key. An adult may need to own the OpenRouter account and card." />
        <div className="flex flex-col gap-4 px-5 pb-5"><AiKeyForm hint={hints.openrouter} /><ModelPicker value={settings.ai_model} models={models} /></div>
      </Card>

      <Card id="whop" className="scroll-mt-20">
        <CardHeader title="Whop" sub="One webhook per creator store. Sales, refunds and disputes then arrive by themselves." />
        <div className="flex flex-col gap-4 px-5 pb-5">
          <ol className="body-sm list-decimal pl-5 text-on-surface-variant">
            <li>Add a webhook below and copy its URL.</li>
            <li>In the creator&apos;s Whop dashboard: Developer → Webhooks → add the URL, tick payment, refund and dispute events.</li>
            <li>Paste the signing secret Whop shows (starts with ws_) and save.</li>
          </ol>
          <p className="body-sm text-on-surface-variant">The Whop account that receives payouts must be owned by an adult (for you, a parent).</p>
          <WhopEndpoints rows={rows} creators={creators ?? []} />
        </div>
      </Card>

      <Card id="make" className="scroll-mt-20">
        <CardHeader title="Make.com" sub="Connect launchback to your Make scenarios, both ways." />
        <div className="flex flex-col gap-6 px-5 pb-5">
          <section aria-label="Send events to Make" className="flex flex-col gap-3">
            <h3 className="label-lg">Send events to Make</h3>
            <p className="body-sm text-on-surface-variant">Every new lead, stage change, DM, close, sale, refund, payment and follow-up done is sent as JSON to a Make &quot;Custom webhook&quot;.</p>
            <MakeOut hint={hints.make_out} />
          </section>
          <section aria-label="Add leads from Make" className="flex flex-col gap-3 border-t border-outline-variant pt-5">
            <h3 className="label-lg">Add leads from Make</h3>
            <MakeIn hint={hints.make_in} url={`${base}/api/hooks/make/${user.id}`} />
          </section>
        </div>
      </Card>

      <Card id="instagram" className="scroll-mt-20">
        <CardHeader title="Instagram DMs" sub="DMs to your Instagram show up in Conversations and update the lead. A parent may need to own the Meta developer app." />
        <div className="px-5 pb-5">
          <InstagramSettings hints={{ secret: hints.ig_app_secret, verify: hints.ig_verify_token, token: hints.ig_access_token }} url={`${base}/api/webhooks/instagram/${user.id}`}
            stages={(stages ?? []) as Stage[]} replyStage={settings.dm_reply_stage_id} />
        </div>
      </Card>

      <Card id="mcp" className="scroll-mt-20">
        <CardHeader title="Claude (MCP)" sub="Let Claude use launchback as a connector, with a key only you hold." />
        <div className="px-5 pb-5"><McpKey hint={hints.mcp} url={`${base}/api/mcp/${user.id}`} /></div>
      </Card>

      <Card id="import" className="scroll-mt-20">
        <CardHeader title="Import" sub="Bring your leads in from Airtable, directly or from a CSV export." />
        <div className="flex flex-col gap-6 px-5 pb-5">
          <section aria-label="Airtable" className="flex flex-col gap-3">
            <h3 className="label-lg">Airtable</h3>
            <AirtableForm hint={hints.airtable} baseId={settings.airtable_base_id} />
          </section>
          <section aria-label="CSV file" className="flex flex-col gap-3 border-t border-outline-variant pt-5">
            <h3 className="label-lg">CSV file</h3>
            <CsvImport tables={AIRTABLE_TABLES} />
          </section>
        </div>
      </Card>
    </div>
  );
}
