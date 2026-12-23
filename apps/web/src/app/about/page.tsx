import type { Metadata } from "next";
import Image from "next/image";
import { Contact } from "@/components/layout/contact";
import { Article } from "@/components/layout/site";
import { EXTERNAL, REPO } from "@/lib/nav";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <Article title="About" intro="Career Agents is a free, open source toolkit for finding a job.">
      <p>Good career advice is specific: which line of your resume is weak, which skill this posting really asks for, what to say in this interview. Career Agents puts that kind of help in one place, as tools that check facts and as agents that know one subject well.</p>
      <h2>Rules it follows</h2>
      <ul>
        <li>It never invents achievements, numbers, jobs or companies. A missing fact stays a [placeholder].</li>
        <li>It says when something is a guess, and when a check was done without AI.</li>
        <li>Your data stays with you. An account is optional.</li>
      </ul>
      <h2>Who makes it</h2>
      <div className="mt-4 flex items-center gap-4"><Image src="/images/karthik_shet.jpg" alt="Karthik Rajesh Shet" width={64} height={64} className="size-16 rounded-full object-cover" /><p><strong>Karthik Rajesh Shet</strong><br /><a href="https://karthikshet.com" {...EXTERNAL}>karthikshet.com</a> · <a href="https://github.com/karthikrshet" {...EXTERNAL}>GitHub</a> · <a href="https://www.linkedin.com/in/karthik-rajesh-shet" {...EXTERNAL}>LinkedIn</a></p></div>
      <p>And everyone who <a href={`${REPO}/graphs/contributors`} {...EXTERNAL}>contributed on GitHub</a>.</p>
      <h2>Join in</h2>
      <ul>
        <li><a href={`${REPO}/issues`} {...EXTERNAL}>Report a problem or suggest something</a></li>
        <li><a href={`${REPO}/blob/main/CONTRIBUTING.md`} {...EXTERNAL}>Write an agent or fix a bug</a></li>
      </ul>
      <p>For anything private, send <Contact />.</p>
    </Article>
  );
}
