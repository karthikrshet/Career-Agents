/** Career-Agents Pipeline · short messages to recruiters and hiring managers. */
import { normalizeResume } from '../resume/parse.js';
import { pickHighlights } from './cover-letter.js';

export const LINKEDIN_NOTE_LIMIT = 300;

export class OutreachGenerator {
  /**
   * LinkedIn cuts connection notes at 300 characters, so optional parts are dropped until it fits.
   * @param {{ candidateName?: string, recipientName?: string, company?: string, role?: string, resume?: object|null, strengths?: string[] }} [input]
   */
  static generateLinkedInNote({ candidateName = '', recipientName = '', company = '', role = '', resume = null, strengths = [] } = {}) {
    const data = resume ? normalizeResume(resume) : null;
    const name = candidateName || data?.header.name || '[Your name]';
    const skills = (strengths.length ? strengths : data?.skills || []).slice(0, 3).join(', ');
    const hello = recipientName.trim() ? `Hi ${recipientName.trim()}, ` : 'Hi, ';
    const base = `I applied for the ${role || '[role]'} role at ${company || '[company]'}.`;
    const about = skills ? ` I work with ${skills}.` : ' [One line on your most relevant work.]';
    const ask = ' Are you the right person to ask about it?';
    const options = [`${hello}${base}${about}${ask} ${name}`, `${hello}${base}${ask} ${name}`, `${hello}${base} ${name}`];
    return options.find((text) => text.length <= LINKEDIN_NOTE_LIMIT) || `${options[2].slice(0, LINKEDIN_NOTE_LIMIT - 1)}…`;
  }

  /** @param {{ candidateName?: string, company?: string, role?: string, appliedDate?: string, resume?: object|null }} [input] */
  static generateFollowUpEmail({ candidateName = '', company = '', role = '', appliedDate = '', resume = null } = {}) {
    const data = resume ? normalizeResume(resume) : null;
    const name = candidateName || data?.header.name || '[Your name]';
    const highlight = data ? pickHighlights(data, '', 1)[0]?.bullet : '';
    return `Subject: ${role || '[role]'} application, ${name}

Hello,

I applied for the ${role || '[role]'} role at ${company || '[company]'}${appliedDate ? ` on ${appliedDate}` : ''} and I am still interested.

${highlight ? `One result that may be relevant: ${highlight.replace(/[.\s]+$/, '')}.` : '[One recent result that fits the role.]'}

Is there anything else you need from me, and do you know when the next step will be decided?

Thank you,
${name}
`;
  }
}

export default OutreachGenerator;
