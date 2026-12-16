import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalPage, Mail } from "@/components/legal-ui/LegalPage";
import { LEGAL_OWNER, LEGAL_UPDATED, legalHead } from "@/lib/legal";

export const Route = createFileRoute("/privacy")({
  head: legalHead("/privacy", "Privacy Policy", "What Fidel collects when you learn with the website or the Android app, why, who helps run it, and how to delete your data."),
  component: PrivacyPolicy,
});

function PrivacyPolicy() {
  return <LegalPage title="Privacy Policy" updated={LEGAL_UPDATED} current="/privacy">
    <div className="legal-summary">
      <p><strong>In short:</strong> Fidel keeps what it needs to run your account and save your learning. It doesn't show ads and doesn't sell your data. You can delete your account and its data at any time.</p>
    </div>

    <h2>Who runs Fidel</h2>
    <p>Fidel (the website at fidelapp.et and the Fidel Android app) is run by {LEGAL_OWNER}. In this policy, "we" means Fidel and its operator. For any privacy question or request, email <Mail />.</p>

    <h2>What we collect</h2>
    <ul>
      <li><strong>Your account.</strong> Your email address and name. If you sign in with Google, Google shares your name, email address and profile picture with us.</li>
      <li><strong>Your learning.</strong> The language you study, your level, your reasons for learning, your daily goal, your settings, the lessons you finish, your answers, your review results, Fidel Quest progress, your streak and the time zone used to count your days.</li>
      <li><strong>Leaderboard.</strong> To rank learners, we count the words you learn. You appear on the leaderboard under your first name and last initial unless you choose another name or hide yourself in the leaderboard settings.</li>
      <li><strong>Feedback you send.</strong> Your message, its category, the screen you sent it from, and whether we may contact you about it.</li>
      <li><strong>Reminders.</strong> If you turn on reminders on the website, your browser gives us a push address for that device. Phone alarms in the Android app are set on your phone and are not sent to us.</li>
      <li><strong>Website usage.</strong> On the website we count page views and learning events, such as finishing a lesson, linked to your account ID. We don't record your screen, and we remove search terms from addresses. We also use privacy-friendly page counts that don't use cookies.</li>
      <li><strong>App crash reports.</strong> When the Android app crashes or hits an error, it sends a report with the error, your phone model, Android version and app version. For one in ten app sessions it also sends timings for how fast screens load. Crash reports don't include your name, email address or IP address.</li>
    </ul>
    <p>We don't use your microphone, contacts, location or photos, and we don't show ads.</p>

    <h2>Why we use it</h2>
    <ul>
      <li>To sign you in and keep your account secure.</li>
      <li>To save your progress, schedule reviews, keep your streak and show your progress on every device.</li>
      <li>To run the leaderboard, send the reminders you turn on, and answer feedback.</li>
      <li>To find and fix bugs and to learn which parts of Fidel help people learn.</li>
    </ul>

    <h2>Who helps us run Fidel</h2>
    <p>These services process data for us, only to provide their part of Fidel:</p>
    <ul>
      <li><strong>Clerk</strong>: sign-in and account security.</li>
      <li><strong>Neon</strong>: the database that stores your learning.</li>
      <li><strong>Render</strong>: the server that runs Fidel's API.</li>
      <li><strong>Vercel</strong>: hosts the website and counts page views.</li>
      <li><strong>PostHog</strong>: website usage events.</li>
      <li><strong>Sentry</strong>: app crash reports, stored in the European Union.</li>
      <li><strong>Expo</strong>: builds the Android app and delivers its updates.</li>
      <li><strong>Google</strong>: only if you choose to sign in with Google.</li>
    </ul>
    <p>Some of these services store data in the United States or the European Union. We don't sell or rent your data to anyone.</p>

    <h2>How long we keep it</h2>
    <p>We keep your account and learning data until you delete your account. Crash reports and usage events are kept for a limited time by Sentry and PostHog and are then deleted.</p>

    <h2>Your choices and rights</h2>
    <ul>
      <li>Change your name, settings, reminders and leaderboard name at any time in Settings.</li>
      <li>Delete your account and all of its learning data yourself. <Link to="/delete-account">See how to delete your account</Link>.</li>
      <li>Ask us for a copy of your data, or ask us to correct it, by emailing <Mail />. We answer within 30 days.</li>
    </ul>

    <h2>Children</h2>
    <p>Fidel is meant for people aged 13 and over. Younger learners should use Fidel with a parent or guardian, using the parent's account. If you think a child under 13 has made an account, email us and we will delete it.</p>

    <h2>Security</h2>
    <p>Data travels over encrypted connections, and only you can read or change your learning data. Our administrators can see feedback you send, to answer it.</p>

    <h2>Changes to this policy</h2>
    <p>If we change this policy, we will update the date at the top. If a change affects how we use your data in an important way, we will tell you in the app or by email first.</p>

    <h2>Contact</h2>
    <p>{LEGAL_OWNER}, <Mail />.</p>
  </LegalPage>;
}
