/** Career-Agents Pipeline · interview tracks and STAR prompts. */
import { readCompany } from './company-intel.js';

const BEHAVIOURAL = [
  { category: 'Conflict', question: 'Tell me about a technical disagreement with a teammate. How was it settled?', listenFor: 'What you each wanted, how you decided, and what happened after.' },
  { category: 'Failure', question: 'Describe something you shipped that went wrong. What did you change afterwards?', listenFor: 'Your own part in it and one lasting change.' },
  { category: 'Ownership', question: 'Tell me about a problem you fixed that was not your job.', listenFor: 'Why you noticed, what you did and who benefited.' },
  { category: 'Ambiguity', question: 'Tell me about a project where the requirements were unclear.', listenFor: 'The questions you asked and the first thing you built.' },
  { category: 'Impact', question: 'What is the most useful thing you built, and how do you know?', listenFor: 'A number, and how it was measured.' }
];

export class InterviewCoach {
  static getCompanyTrack(company) {
    return readCompany(company);
  }

  /** Behavioural questions, plus one per skill the job asks for. */
  static generateSTARBank(skills = [], targetRole = '') {
    return {
      role: targetRole,
      questions: [
        ...skills.slice(0, 5).map((skill) => ({ category: skill, question: `Walk me through a real problem you solved with ${skill}.`, listenFor: 'The constraint, the option you rejected, and the result.' })),
        ...BEHAVIOURAL
      ].map((item) => ({ ...item, framework: 'Situation, Task, Action, Result' }))
    };
  }
}

export default InterviewCoach;
