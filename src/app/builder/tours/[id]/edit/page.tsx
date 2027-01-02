import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EditTourForm, type EditInitial } from "@/components/builder/edit-tour-form";
import { getCurrentAccount } from "@/lib/builder/auth";
import type { ListingInput } from "@/lib/builder/service";
import { accountOwnsSubmission, getSubmission } from "@/lib/builder/service";

export const dynamic = "force-dynamic";

export default async function EditTourPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");
  const { id } = await params;
  const submission = await getSubmission(Number(id));
  if (!submission || !(await accountOwnsSubmission(account, submission))) notFound();

  if (submission.status !== "submitted") {
    return (
      <Card>
        <CardContent className="space-y-3 pt-6 text-center">
          <p className="font-semibold">This tour is {submission.status.replace("_", " ")}, so its facts are locked</p>
          <p className="text-sm text-muted-foreground">
            Facts and text can be edited while a tour is still in Submitted. Contact PropertyPilot for changes after that.
          </p>
          <Button asChild className="h-12">
            <Link href="/builder/dashboard">Back to My Tours</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const packet = submission.packet;
  const listing = packet.listing as ListingInput;
  const welcome = packet.welcome as { script: string };
  const rooms = (packet.rooms as { name: string; facts: string; script: string }[]) ?? [];
  const intro = packet.intro as { headline: string; subline: string };
  const outro = packet.outro as { headline: string; contactLine: string };
  const cta = packet.cta as EditInitial["cta"];
  const mls = packet.mls as EditInitial["mls"];
  const voiceAi = packet.voiceAi as { knowledgeSource?: string };

  const initial: EditInitial = {
    listing: {
      address: listing.address ?? "",
      city: listing.city ?? "",
      state: listing.state ?? "",
      zip: listing.zip ?? "",
      price: listing.price ?? null,
      beds: listing.beds ?? null,
      baths: listing.baths ?? null,
      sqft: listing.sqft ?? null,
      propertyType: listing.propertyType ?? "",
      yearBuilt: listing.yearBuilt ?? null,
      headline: listing.headline ?? "",
      description: listing.description ?? "",
      lotSize: listing.lotSize ?? "",
      hoaFees: listing.hoaFees ?? "",
      parking: listing.parking ?? "",
      pool: listing.pool ?? "",
      keyFeatures: listing.keyFeatures ?? "",
    },
    mls: mls ?? { pastedText: "", extractedJson: "", approved: false },
    welcomeScript: welcome?.script ?? "",
    rooms: rooms.map((r) => ({ name: r.name ?? "", facts: r.facts ?? "", script: r.script ?? "" })),
    intro: { headline: intro?.headline ?? "", subline: intro?.subline ?? "" },
    outro: { headline: outro?.headline ?? "", contactLine: outro?.contactLine ?? "" },
    cta: cta ?? {
      choice: "book-showing", customText: "", placement: "both",
      phone: "", email: "", link: "", spokenLine: "",
    },
    knowledgeSource: voiceAi?.knowledgeSource ?? "",
    promptSummary: (packet.promptSummary as string) ?? "",
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-1 text-2xl font-bold">Edit tour</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        {listing.address} · submission #{submission.id}
        {submission.revision > 0 ? ` · revision ${submission.revision}` : ""}
      </p>
      <EditTourForm id={submission.id} initial={initial} />
    </div>
  );
}
