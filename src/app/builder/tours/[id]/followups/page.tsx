import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { getCurrentAccount } from "@/lib/builder/auth";
import { listingAddressLine } from "@/lib/builder/config";
import {
  followupStatusDisplay,
  followupWatchUrl,
  getFollowupSetting,
  heygenConfigured,
  listFollowupJobsForSubmission,
} from "@/lib/builder/followups";
import {
  accountOwnsSubmission,
  getSubmission,
  listLeadsForAccount,
  type ListingInput,
} from "@/lib/builder/service";
import { FollowupControls } from "@/components/builder/followup-controls";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Guest follow-ups — PropertyPilot Tour Builder" };

/**
 * Per-listing follow-up view: every guestbook sign-in is a row with the
 * guest's submitted details and a status dot — green when the welcome
 * email really went out (with the sent time), amber while waiting,
 * red when failed with the reason. From a row the agent can open the
 * exact watch page the guest received and read the email and script
 * that went with it.
 */
export default async function TourFollowupsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const account = await getCurrentAccount();
  if (!account) redirect("/builder/login");
  const { id } = await params;
  const submission = await getSubmission(Number(id));
  if (!submission || !(await accountOwnsSubmission(account, submission))) notFound();
  const listing = submission.packet.listing as ListingInput;
  const setting = await getFollowupSetting(submission.id);
  const jobs = await listFollowupJobsForSubmission(submission.id);
  const leads = (await listLeadsForAccount(account)).filter(
    (l) => l.source === "guestbook" && l.submission_id === submission.id,
  );
  const jobByLead = new Map(jobs.filter((j) => j.lead_id).map((j) => [j.lead_id as number, j]));
  const orphanJobs = jobs.filter((j) => !j.lead_id || !leads.some((l) => l.id === j.lead_id));

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10">
      <div className="space-y-1">
        <Link href="/builder/dashboard" className="text-sm text-primary underline">
          ← Back to your tours
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Guest follow-ups</h1>
        <p className="text-sm text-muted-foreground">{listingAddressLine(listing)}</p>
      </div>

      <FollowupControls
        submissionId={submission.id}
        initialEnabled={setting.enabled}
        initialTiming={setting.sendTiming}
        generationConfigured={heygenConfigured()}
      />

      <Card>
        <CardHeader>
          <CardTitle>Open-house guests ({leads.length + orphanJobs.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {leads.map((lead) => {
            const job = jobByLead.get(lead.id) ?? null;
            const display = followupStatusDisplay(job);
            return (
              <div key={lead.id} className="rounded-lg border p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-block size-2.5 shrink-0 rounded-full ${display.dotClass}`}
                    aria-hidden
                  />
                  <span className="font-semibold">
                    {lead.first_name} {lead.last_name}
                  </span>
                  <span>
                    {display.label}
                    {job?.status === "sent" && job.sent_at
                      ? ` · ${new Date(job.sent_at).toLocaleString()}`
                      : ""}
                  </span>
                </div>
                <p className="pt-1 text-muted-foreground">
                  {lead.email || "no email"} · {lead.phone || "no phone"} · signed in{" "}
                  {new Date(lead.created_at).toLocaleString()}
                </p>
                {job ? (
                  <div className="space-y-2 pt-2">
                    <p className="flex flex-wrap gap-3">
                      <a
                        href={followupWatchUrl(account.personal_subdomain, job.watch_token)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-primary underline"
                      >
                        Watch what {lead.first_name || "the guest"} received
                      </a>
                      <span className="text-muted-foreground">
                        Video: {job.video_url ? "ready" : "not generated yet"}
                        {job.cost_cents != null ? ` · est. cost $${(job.cost_cents / 100).toFixed(2)}` : ""}
                      </span>
                    </p>
                    <details className="rounded-md bg-muted/50 p-3">
                      <summary className="cursor-pointer font-medium">The email that went with it</summary>
                      <p className="pt-2 font-medium">{job.email_subject}</p>
                      <p className="whitespace-pre-wrap pt-1">{job.email_body}</p>
                      <p className="pt-2 text-xs text-muted-foreground">
                        Email delivery: {job.email_status}
                        {job.email_detail ? ` — ${job.email_detail}` : ""}
                      </p>
                    </details>
                    <details className="rounded-md bg-muted/50 p-3">
                      <summary className="cursor-pointer font-medium">The video script</summary>
                      <p className="whitespace-pre-wrap pt-2">{job.script}</p>
                    </details>
                  </div>
                ) : (
                  <p className="pt-1 text-muted-foreground">
                    No follow-up video for this sign-in (follow-ups were off, or the
                    sign-in predates the follow-up system).
                  </p>
                )}
              </div>
            );
          })}
          {orphanJobs.map((job) => {
            const display = followupStatusDisplay(job);
            return (
              <div key={job.id} className="rounded-lg border p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-block size-2.5 shrink-0 rounded-full ${display.dotClass}`}
                    aria-hidden
                  />
                  <span className="font-semibold">
                    {job.guest_first_name} {job.guest_last_name}
                    {job.is_sample ? " · SAMPLE" : ""}
                  </span>
                  <span>{display.label}</span>
                </div>
                <p className="pt-1 text-muted-foreground">
                  {job.guest_email || "no email"} · {job.guest_phone || "no phone"}
                </p>
              </div>
            );
          })}
          {leads.length === 0 && orphanJobs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No guestbook sign-ins for this listing yet. When a guest signs the
              walkthrough guestbook, their follow-up appears here.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
