import { createFileRoute, Link } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { LegalPage } from "@/components/legal-ui/LegalPage";
import { androidRelease } from "@/lib/android-release";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/download")({
  head: () => ({
    meta: [
      { title: "Get Fidel for Android" },
      { name: "description", content: "Download the Fidel app for Android and learn Amharic, Afaan Oromoo and Tigrinya on your phone." },
      // Kept out of search results until the public launch.
      { name: "robots", content: "noindex, follow" },
      { property: "og:url", content: `${SITE_URL}/download` },
    ],
  }),
  component: DownloadPage,
});

function DownloadPage() {
  const { version, apkUrl, minAndroid } = androidRelease;
  return <LegalPage title="Get Fidel for Android" updated={`Version ${version}`} label="">
    <div className="legal-summary download-card">
      <p>Fidel for Android isn't on the Play Store yet, so you install it straight from this page. It's free, and it uses the same account and progress as the website.</p>
      {apkUrl
        ? <a className="download-button" href={apkUrl} download><Download size={20} aria-hidden="true" />Download Fidel {version}</a>
        : <p className="download-soon"><strong>The download opens soon.</strong> Until then, you can learn at <Link to="/">fidelapp.et</Link>.</p>}
      <p className="download-meta">Needs {minAndroid} or newer. iPhone: use <Link to="/">fidelapp.et</Link> in Safari for now.</p>
    </div>

    <h2>How to install</h2>
    <ol>
      <li><strong>Tap Download</strong> on your Android phone. If Chrome says the file might be harmful, tap <strong>Download anyway</strong>.</li>
      <li><strong>Open the file</strong> from the notification or from your Downloads.</li>
      <li>If your phone says it can't install apps from this source, tap <strong>Settings</strong>, turn on <strong>Allow from this source</strong>, then go back.</li>
      <li><strong>Tap Install</strong>, then <strong>Open</strong>, and sign in with your Fidel account or make a new one.</li>
    </ol>

    <h2>If Play Protect shows a warning</h2>
    <p>Google Play Protect may say the app is unknown or ask you to scan it, because Fidel isn't on the Play Store yet. Tap <strong>More details</strong> and then <strong>Install anyway</strong>, or let it scan the app and then install. Only install Fidel from this page, fidelapp.et/download.</p>

    <h2>Older phones (Android 7)</h2>
    <p>On Android 7, open <strong>Settings</strong>, then <strong>Security</strong>, and turn on <strong>Unknown sources</strong> before you open the file. You can turn it off again after Fidel is installed.</p>

    <h2>Updates</h2>
    <p>Fidel updates itself with small fixes when you open it. When a bigger update needs a new download, the app tells you and brings you back to this page. Installing a new version keeps your progress.</p>

    <h2>Your data</h2>
    <p>See the <Link to="/privacy">Privacy Policy</Link> for what Fidel stores, and <Link to="/delete-account">how to delete your account</Link>.</p>
  </LegalPage>;
}
