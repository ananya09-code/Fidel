import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalPage, Mail } from "@/components/legal-ui/LegalPage";
import { LEGAL_UPDATED, legalHead } from "@/lib/legal";

export const Route = createFileRoute("/delete-account")({
  head: legalHead("/delete-account", "Delete your Fidel account", "How to delete your Fidel account and its data from the Android app, the website or by email."),
  component: DeleteAccount,
});

function DeleteAccount() {
  return <LegalPage title="Delete your Fidel account" updated={LEGAL_UPDATED} current="/delete-account">
    <p>You can delete your Fidel account and its data at any time, in three ways. Deleting can't be undone.</p>

    <h2>In the Android app</h2>
    <ol>
      <li>Open Fidel and go to <strong>Profile</strong>.</li>
      <li>Tap <strong>Settings</strong>.</li>
      <li>Scroll to <strong>Account</strong>, tap <strong>Delete account</strong>, and confirm.</li>
    </ol>

    <h2>On the website</h2>
    <ol>
      <li>Sign in at <Link to="/sign-in">fidelapp.et</Link>.</li>
      <li>Open <strong>Settings</strong>.</li>
      <li>Under <strong>Account</strong>, choose <strong>Delete account</strong> and confirm.</li>
    </ol>

    <h2>By email</h2>
    <p>If you can't sign in, email <Mail /> from the address you use for Fidel and ask us to delete your account. We delete it within 30 days and reply when it's done.</p>

    <h2>What gets deleted</h2>
    <p>Deleting your account straight away removes your sign-in account and everything Fidel stores about you: your name and email address, settings, lesson progress, answers, review history, streak, Fidel Quest progress, leaderboard entry, reminders and the feedback you sent.</p>
    <p>Website usage events and app crash reports are not linked to your name or email address. They are deleted automatically after a limited time and are not kept because of your account.</p>
  </LegalPage>;
}
