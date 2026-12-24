import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy — PropertyPilot",
  description:
    "Privacy Policy for PropertyPilot, a service of SkillBinder LLC. How we collect, use and protect your information, including our SMS/text messaging practices.",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold">Privacy Policy</h1>
      <p className="mt-2 text-sm opacity-70">
        PropertyPilot is a service of SkillBinder LLC. Last updated: December 24, 2026.
      </p>

      <section className="mt-8 space-y-4">
        <h2 className="text-xl font-semibold">Who we are</h2>
        <p>
          PropertyPilot (&quot;PropertyPilot&quot;, &quot;we&quot;, &quot;us&quot;) is operated by
          SkillBinder LLC, 10865 Rose Quartz Ln, North Fort Myers, FL 33917, USA. You can contact
          us at hello@propertypilot.app or info@skillbinder.com.
        </p>

        <h2 className="text-xl font-semibold">Information we collect</h2>
        <p>
          We collect information you give us directly, such as your name, email address, phone
          number, brokerage or company name, and the property listing details, photos and facts
          you enter to build a tour. When a buyer uses a PropertyPilot tour, we collect the
          questions they ask, the contact details they choose to share (such as a name, email
          address or mobile phone number when they request a brochure or book a walkthrough),
          and basic usage and device information needed to run and improve the service.
        </p>

        <h2 className="text-xl font-semibold">How we use your information</h2>
        <p>
          We use your information to provide and operate PropertyPilot: building and hosting
          tours, answering buyer questions by voice AI using only the listing facts the agent
          approved, sending brochures and walkthrough confirmations you request, delivering
          leads to the listing agent, providing customer support, and keeping the service
          secure. We do not sell your personal information.
        </p>

        <h2 className="text-xl font-semibold">Text messaging (SMS)</h2>
        <p>
          If you give us your mobile phone number and opt in — for example by requesting a
          brochure or booking a walkthrough through a PropertyPilot tour, or by submitting a
          form on propertypilot.app with the text-messaging consent box checked — we may send
          you text messages about that request, including confirmations, reminders and
          follow-ups from the listing agent. Message frequency varies. Message and data rates
          may apply. You can opt out at any time by replying STOP to any message; reply HELP
          for help. Consent to receive text messages is not a condition of purchase.
        </p>
        <p>
          Mobile phone numbers and text-messaging consent are never shared with third parties
          or affiliates for their own marketing purposes.
        </p>

        <h2 className="text-xl font-semibold">Sharing</h2>
        <p>
          We share information only as needed to run the service: with the listing agent or
          brokerage whose tour you used (so they can follow up on your enquiry), and with
          service providers that host, process or deliver parts of PropertyPilot (such as
          hosting, email, text-messaging and voice providers) under agreements that limit
          their use of the data. We may disclose information if required by law.
        </p>

        <h2 className="text-xl font-semibold">Data retention and security</h2>
        <p>
          We keep personal information only as long as needed for the purposes above or as
          required by law, and we use reasonable administrative and technical safeguards to
          protect it. No system is perfectly secure, and we cannot guarantee absolute
          security.
        </p>

        <h2 className="text-xl font-semibold">Your choices</h2>
        <p>
          You may request access to, correction of, or deletion of your personal information
          by contacting us at hello@propertypilot.app. You can opt out of marketing emails
          using the unsubscribe link in any email, and out of text messages by replying STOP.
        </p>

        <h2 className="text-xl font-semibold">Changes to this policy</h2>
        <p>
          We may update this policy from time to time. The current version will always be
          posted on this page, with the date it was last updated.
        </p>

        <h2 className="text-xl font-semibold">Contact</h2>
        <p>
          SkillBinder LLC, 10865 Rose Quartz Ln, North Fort Myers, FL 33917, USA.
          Email: hello@propertypilot.app · info@skillbinder.com · Web: https://propertypilot.app
        </p>
      </section>
    </main>
  );
}
