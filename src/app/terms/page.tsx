import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service — PropertyPilot",
  description:
    "Terms of Service for PropertyPilot, a service of SkillBinder LLC, including our text messaging terms.",
};

export default function TermsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold">Terms of Service</h1>
      <p className="mt-2 text-sm opacity-70">
        PropertyPilot is a service of SkillBinder LLC. Last updated: December 24, 2026.
      </p>

      <section className="mt-8 space-y-4">
        <h2 className="text-xl font-semibold">The service</h2>
        <p>
          PropertyPilot, operated by SkillBinder LLC, 10865 Rose Quartz Ln, North Fort Myers,
          FL 33917, USA, provides voice-AI property tour tools for real estate listing agents,
          brokerages and builders. By using propertypilot.app or a PropertyPilot tour, you
          agree to these terms.
        </p>

        <h2 className="text-xl font-semibold">Accounts and listings</h2>
        <p>
          Agents are responsible for the accuracy of the listing facts, photos and materials
          they provide. PropertyPilot&apos;s voice AI answers buyer questions only from the
          facts the agent approved; it does not verify listing information, and nothing it
          says is an offer, valuation, or legal, tax or financial advice. Buyers should
          confirm all property details with the listing agent.
        </p>

        <h2 className="text-xl font-semibold">Packs, billing and done-for-you</h2>
        <p>
          Listing packs are billed at the prices shown at checkout. Monthly packs bill flat
          for the whole pack whether or not every listing slot is used; unused listings are
          not refunded, discounted or carried over. Tour slots activate only after payment is
          confirmed. Optional add-ons (Voice AI, white label, and done-for-you building) are
          billed as shown at checkout.
        </p>

        <h2 className="text-xl font-semibold">Text messaging terms</h2>
        <p>
          By opting in to text messages from PropertyPilot (for example by requesting a
          brochure or booking a walkthrough and providing your mobile number, or by checking
          the text-messaging consent box on our forms), you agree to receive text messages
          about your request, including confirmations, reminders and follow-ups. Message
          frequency varies. Message and data rates may apply. Reply STOP to end messages at
          any time; reply HELP for help. Consent is not a condition of purchase. Mobile
          numbers are never shared with third parties for their marketing.
        </p>

        <h2 className="text-xl font-semibold">Acceptable use</h2>
        <p>
          Do not misuse the service: no unlawful content, no infringing material, no attempts
          to disrupt or reverse-engineer the service, and no use of PropertyPilot to send
          unsolicited or unlawful messages.
        </p>

        <h2 className="text-xl font-semibold">Availability and liability</h2>
        <p>
          The service is provided &quot;as is&quot; and may change or be unavailable from time
          to time. To the extent permitted by law, SkillBinder LLC&apos;s liability arising
          from the service is limited to the amounts you paid for the service in the twelve
          months before the claim.
        </p>

        <h2 className="text-xl font-semibold">Changes and contact</h2>
        <p>
          We may update these terms; the current version will always be posted on this page.
          Questions: SkillBinder LLC, 10865 Rose Quartz Ln, North Fort Myers, FL 33917, USA.
          Email: hello@propertypilot.app · info@skillbinder.com · Web: https://propertypilot.app
        </p>
      </section>
    </main>
  );
}
