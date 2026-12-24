import { EXTERNAL, REPO } from "@/lib/nav";
import { contactEmail } from "@/server/config";

/** The site owner's address when CONTACT_EMAIL is set, and GitHub's private report form when it is not. */
export function Contact() {
  const email = contactEmail();
  return email ? <a href={`mailto:${email}`}>{email}</a> : <a href={`${REPO}/security/advisories/new`} {...EXTERNAL}>a private message on GitHub</a>;
}
