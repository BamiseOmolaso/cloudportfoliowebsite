import Link from "next/link";
import CookieChoiceButton from "@/components/CookieChoiceButton";
import { COOKIE_DAYS } from "@/lib/cookie-choice";

// Change this date when the text below changes.
const LAST_UPDATED = "23 December 2026";

export const metadata = {
  title: "Privacy Policy | Dr. Oluwabamise David Omolaso",
  description:
    "Privacy policy and cookie information for Dr. Oluwabamise David Omolaso&apos;s portfolio website.",
};

export default function PrivacyPolicy() {
  return (
    <div className="container mx-auto px-4 py-12 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6">Privacy Policy</h1>

      <section className="mb-8">
        <h2 className="text-2xl font-semibold mb-4">Introduction</h2>
        <p className="mb-4">
          This Privacy Policy explains how Dr. Oluwabamise David Omolaso
          (&quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) collects, uses,
          and shares your personal information when you visit our portfolio
          website.
        </p>
        <p className="mb-4">
          We respect your privacy and are committed to protecting your personal
          data. This privacy policy will inform you about how we look after your
          personal data when you visit our website and tell you about your
          privacy rights and how the law protects you.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-2xl font-semibold mb-4">Information We Collect</h2>
        <p className="mb-4">
          We may collect, use, store and transfer different kinds of personal
          data about you, including:
        </p>
        <ul className="list-disc pl-6 mb-4 space-y-2">
          <li>Identity Data: name, username</li>
          <li>Contact Data: email address</li>
          <li>
            Technical Data: internet protocol (IP) address, browser type and
            version, time zone setting and location, browser plug-in types and
            versions, operating system and platform, and other technology on the
            devices you use to access this website
          </li>
          <li>Usage Data: information about how you use our website</li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="text-2xl font-semibold mb-4">
          How We Use Your Information
        </h2>
        <p className="mb-4">
          We use your personal data for the following purposes:
        </p>
        <ul className="list-disc pl-6 mb-4 space-y-2">
          <li>To provide and maintain our website</li>
          <li>To notify you about changes to our website</li>
          <li>To provide customer support</li>
          <li>
            To gather analysis or valuable information so that we can improve
            our website
          </li>
          <li>To monitor the usage of our website</li>
          <li>To detect, prevent and address technical issues</li>
        </ul>
      </section>

      <section className="mb-8 scroll-mt-20" id="cookies">
        <h2 className="text-2xl font-semibold mb-4">Cookies</h2>
        <p className="mb-4">
          A cookie is a small file a website keeps in your browser. This site
          has no advertising cookies. It asks before setting the one optional
          cookie, and works the same if you say no.
        </p>
        <h3 className="text-xl font-semibold mb-2">Essential: always on</h3>
        <ul className="list-disc pl-6 mb-4 space-y-2">
          <li>
            <strong>cookie_choice:</strong> remembers your answer to the cookie
            banner for {COOKIE_DAYS} days.
          </li>
          <li>
            <strong>site_view:</strong> set only if you open a link such as
            /for/devops. It holds the word &quot;cloud&quot; or
            &quot;data&quot;, so the site keeps showing that side of my work,
            and goes when you close the browser.
          </li>
          <li>
            <strong>auth-token:</strong> keeps the site&apos;s owner signed in.
            Visitors never get it.
          </li>
          <li>
            <strong>Google reCAPTCHA:</strong> the &quot;I&apos;m not a
            robot&quot; check on the contact and newsletter pages. It loads from
            Google, which receives your IP address and may set its own cookie.
            It keeps automated spam out.
          </li>
        </ul>
        <p className="mb-4">
          If you switch between the dark and light colours, your browser also
          remembers that. It is not sent to the site.
        </p>
        <h3 className="text-xl font-semibold mb-2">
          Analytics: only if you allow it
        </h3>
        <ul className="list-disc pl-6 mb-4 space-y-2">
          <li>
            <strong>visitor_id:</strong> a random number that shows a later
            visit came from the same browser. It lasts {COOKIE_DAYS} days. Only
            a scrambled form of it is stored with your visits, and that is
            deleted after {COOKIE_DAYS} days too.
          </li>
        </ul>
        <p className="mb-4">
          You can change your mind at any time. Choosing &quot;Essential
          only&quot; deletes the visitor_id cookie.
        </p>
        <div className="mb-6">
          <CookieChoiceButton />
        </div>
        <h3 className="text-xl font-semibold mb-2">How visits are counted</h3>
        <p className="mb-4">
          To see which pages are read and how fast they load, this site counts
          page views itself, whatever you choose. This needs no cookie, stores
          no IP address, and does not follow you across sites. Each visit
          records the page, the site you came from, your country, the kind of
          device and the page&apos;s load time. A visitor is a one-way scrambled
          value that changes every day. A browser set to &quot;Do Not
          Track&quot; is not counted.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-2xl font-semibold mb-4">Your Rights</h2>
        <p className="mb-4">
          Under certain circumstances, you have rights under data protection
          laws in relation to your personal data, including the right to:
        </p>
        <ul className="list-disc pl-6 mb-4 space-y-2">
          <li>Request access to your personal data</li>
          <li>Request correction of your personal data</li>
          <li>Request erasure of your personal data</li>
          <li>Object to processing of your personal data</li>
          <li>Request restriction of processing your personal data</li>
          <li>Request transfer of your personal data</li>
          <li>Right to withdraw consent</li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="text-2xl font-semibold mb-4">Contact Us</h2>
        <p className="mb-4">
          If you have any questions about this Privacy Policy, please use the{" "}
          <Link href="/contact" className="text-purple-500 hover:underline">
            contact form
          </Link>
          .
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-2xl font-semibold mb-4">
          Changes to This Privacy Policy
        </h2>
        <p className="mb-4">
          We may update our Privacy Policy from time to time. We will notify you
          of any changes by posting the new Privacy Policy on this page and
          updating the &quot;Last Updated&quot; date.
        </p>
        <p className="mb-4">Last Updated: {LAST_UPDATED}</p>
      </section>
    </div>
  );
}
