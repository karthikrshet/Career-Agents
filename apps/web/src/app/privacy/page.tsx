import type { Metadata } from "next";
import { Contact } from "@/components/layout/contact";
import { Article } from "@/components/layout/site";
import { EXTERNAL, REPO } from "@/lib/nav";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <Article title="Privacy" intro="What Career Agents stores, what it sends, and to whom. Last changed on 24 December 2026.">
      <h2>In your browser</h2>
      <p>Your resume, scores, chats, interviews, applications, settings and API keys are saved in this browser&apos;s storage. We cannot see them there. You can download or delete them in Settings. Anyone who can use this browser profile can read them, so delete them on a shared computer.</p>
      <h2>On our server, for a moment</h2>
      <p>When you use a tool, its text is sent to our server, worked on, and dropped. That covers files you upload, your resume text when you check it, export it or search for jobs with it, and your messages to an agent. We do not write this text to a database or a log.</p>
      <h2>Other services</h2>
      <ul>
        <li><strong>AI providers.</strong> Chat, rewrites and interview feedback are sent to the provider you choose in Settings, or to the one this site shares. Their own rules say how long they keep it and whether they train on it.</li>
        <li><strong>Your API keys</strong> pass through our server on the way to the provider. They are used for that request only and are not stored or logged.</li>
        <li><strong>Job boards.</strong> Searches go to Remotive, Arbeitnow, RemoteOK, Himalayas and the career pages you add. They get your keywords, not your resume.</li>
        <li><strong>GitHub.</strong> The profile check asks GitHub for public data about the username you enter.</li>
        <li><strong>Speech.</strong> In a voice interview your browser turns speech into text. Some browsers send the sound to their maker for that. We never receive the sound.</li>
      </ul>
      <h2>In an account</h2>
      <p>Accounts are optional. We store your name, email address, a protected form of your password that cannot be turned back into it, links to your GitHub, Google, LinkedIn or Microsoft sign-in, and your applications. You can download everything or delete the account in Settings. Deleting it removes the data at once from the live database.</p>
      <h2>Cookies and counting</h2>
      <p>We set cookies only to keep you signed in. There are no ads and no trackers from other companies. If you turn on &quot;Count which features I use&quot; in Settings, we store the feature name and the page.</p>
      <h2>Other copies of this site</h2>
      <p>Career Agents is open source, and anyone can run a copy. This page describes the code as it is published. Someone who runs a copy for others can change it, and is responsible for it.</p>
      <h2>Contact</h2>
      <p>Send <Contact />. You can also <a href={`${REPO}/tree/main/apps/web/src/server`} {...EXTERNAL}>read the server code</a> that does this.</p>
    </Article>
  );
}
