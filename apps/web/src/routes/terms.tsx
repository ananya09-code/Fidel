import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalPage, Mail } from "@/components/legal-ui/LegalPage";
import { LEGAL_OWNER, LEGAL_UPDATED, legalHead } from "@/lib/legal";

export const Route = createFileRoute("/terms")({
  head: legalHead("/terms", "Terms of Use", "The terms for using Fidel, the website and Android app for learning Ethiopian languages."),
  component: Terms,
});

function Terms() {
  return <LegalPage title="Terms of Use" updated={LEGAL_UPDATED} current="/terms">
    <p>These terms apply when you use Fidel, the website at fidelapp.et and the Fidel Android app. Fidel is run by {LEGAL_OWNER}. By making an account or using Fidel, you agree to these terms and to the <Link to="/privacy">Privacy Policy</Link>.</p>

    <h2>Your account</h2>
    <ul>
      <li>You need to be 13 or older to make an account. Younger learners can use Fidel with a parent or guardian on the parent's account.</li>
      <li>Keep your sign-in details to yourself. You are responsible for what happens in your account.</li>
      <li>You can delete your account at any time. <Link to="/delete-account">See how</Link>.</li>
    </ul>

    <h2>Using Fidel fairly</h2>
    <p>Please don't:</p>
    <ul>
      <li>use a leaderboard name or send feedback that is offensive, hateful, or pretends to be someone else;</li>
      <li>try to break into Fidel, other people's accounts or our servers, or overload them;</li>
      <li>copy Fidel's lessons, recordings or word lists in bulk, or use automated tools to collect them;</li>
      <li>use Fidel for anything illegal.</li>
    </ul>
    <p>We may hide a leaderboard name, or suspend or close an account, that breaks these rules.</p>

    <h2>Lessons and recordings</h2>
    <p>Fidel's lessons, word lists, audio recordings, illustrations and characters belong to Fidel and the people who made them. You may use them for your own learning. Photos and fonts from other creators are used under their own licences, which are credited on the home page.</p>

    <h2>Your feedback</h2>
    <p>If you send us ideas or feedback, we may use them to improve Fidel without owing you anything. You keep ownership of anything you write.</p>

    <h2>Fidel is free and changes over time</h2>
    <p>Fidel is free to use. We work hard to keep translations and recordings accurate and the service running, but Fidel is provided as it is, without guarantees. Lessons can contain mistakes, and the service can sometimes be unavailable. We may add, change or remove features, and if we ever stop running Fidel we will try to tell you first.</p>

    <h2>Limits on responsibility</h2>
    <p>As far as the law allows, we are not responsible for indirect losses that come from using Fidel, such as lost progress during an outage. Nothing in these terms limits rights you have under the laws where you live that can't be limited.</p>

    <h2>Changes to these terms</h2>
    <p>If we change these terms, we will update the date at the top. If a change is important, we will tell you in the app or by email before it applies. If you keep using Fidel after that, you accept the new terms.</p>

    <h2>Contact</h2>
    <p>Questions about these terms: <Mail />.</p>
  </LegalPage>;
}
