import type { Metadata } from "next";
import { Contact } from "@/components/layout/contact";
import { Article } from "@/components/layout/site";
import { EXTERNAL, REPO } from "@/lib/nav";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <Article title="Terms" intro="The short rules for using this site. Last changed on 24 December 2026.">
      <h2>What you get</h2>
      <p>The site is free. The code is under the <a href={`${REPO}/blob/main/LICENSE`} {...EXTERNAL}>MIT license</a>, so you can use, change and share it. Both come as they are, without a warranty. The site may change, have errors or be offline.</p>
      <h2>What the results mean</h2>
      <p>Scores and suggestions are help, not a promise. No score decides whether an employer invites you, and AI answers can be wrong. Check every fact before you send a resume, a letter or a message. This is not legal, tax or financial advice.</p>
      <h2>What we ask of you</h2>
      <ul>
        <li>Send only true information about yourself to employers.</li>
        <li>Use only text, files and keys that you are allowed to use.</li>
        <li>Do not try to break the site, get around its limits or reach other people&apos;s data. If you find a weakness, <a href={`${REPO}/security/policy`} {...EXTERNAL}>tell us privately</a>.</li>
      </ul>
      <p>We may block use that harms the site or other people.</p>
      <h2>Other sites and companies</h2>
      <p>Job postings belong to the companies and boards that publish them. Company names are used only to say which interview a guide is about. No company listed here takes part in or supports this project.</p>
      <h2>Contact</h2>
      <p>Send <Contact />.</p>
    </Article>
  );
}
