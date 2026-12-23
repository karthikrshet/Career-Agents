// packages/interview/engine.js
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import { hasNumber, startsWithStrongVerb } from '../resume/analyze.js';
import { c, scoreColor } from '../core/output.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '../..');

export function loadCompanyInterviewQuestions(company = 'google', mode = 'behavioral') {
  const companyDir = path.resolve(root, 'company-interviews');
  const sanitizedCo = (company || 'google').toLowerCase().trim().replace(/[^a-z0-9-_]/g, '');
  const filePath = path.resolve(companyDir, `${sanitizedCo}-interview-coach.md`);

  // Path traversal guard
  if (!filePath.startsWith(companyDir)) {
    return [
      `Explain how you architect scalable systems and maintain high availability under peak load.`,
      `Describe a time you solved a complex technical conflict with a teammate.`
    ];
  }

  const questions = [];

  if (fs.existsSync(filePath)) {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split('\n');

      let inRelevantSection = false;
      for (const line of lines) {
        if (line.startsWith('## ') || line.startsWith('### ')) {
          const lower = line.toLowerCase();
          if (mode === 'behavioral' && (lower.includes('behavioral') || lower.includes('googleyness') || lower.includes('leadership') || lower.includes('mission') || lower.includes('rules'))) {
            inRelevantSection = true;
          } else if (mode === 'technical' && (lower.includes('technical') || lower.includes('problem') || lower.includes('code') || lower.includes('system') || lower.includes('architecture'))) {
            inRelevantSection = true;
          } else {
            inRelevantSection = false;
          }
        }

        if (inRelevantSection && (line.startsWith('- **') || line.startsWith('1. **') || line.startsWith('2. **') || line.startsWith('3. **') || line.startsWith('4. **'))) {
          const clean = line.replace(/^[-0-9.* ]+/, '').trim();
          // The guides also hold rules for the coach. Only questions are asked.
          if (clean.length > 20 && clean.endsWith('?')) {
            questions.push(clean);
          }
        }
      }
    } catch (e) {
      console.error(`Failed to load dossier for ${company}:`, e.message);
    }
  }

  if (questions.length > 0) {
    return questions.slice(0, 4);
  }

  // General questions for a company without a guide.
  if (mode === 'technical') {
    return [
      `Explain how you would architect a high-throughput, low-latency distributed caching layer.`,
      `How do you evaluate time and space complexity trade-offs between a balanced BST and a hash map under heavy concurrent writes?`,
      `Describe your approach to detecting and resolving database connection pool exhaustion in a production microservice.`,
    ];
  }

  return [
    `Tell me about a complex technical decision at your previous role where you faced significant ambiguity. How did you navigate trade-offs?`,
    `Describe a project where you took leadership outside your core assignment to unblock team velocity. What were the measurable outcomes?`,
    `Share an example of a technical disagreement with a teammate or stakeholder. How did you arrive at consensus while maintaining high engineering standards?`,
  ];
}

/**
 * Checks the structure of an answer: length, own actions, a result and a number.
 * It cannot judge whether a technical answer is correct.
 */
export function evaluateInterviewAnswer(answer) {
  const wordCount = answer.split(/\s+/).filter(Boolean).length;
  if (wordCount === 0) return { score: 0, feedback: ['No answer given.'], checks: {} };
  const checks = {
    length: wordCount >= 60 ? 1 : wordCount / 60,
    ownActions: [...answer.matchAll(/\bI\s+(?:\w+ly\s+)?(\w+)/g)].some(([, verb]) => startsWithStrongVerb(verb) || /^(?:\w+ed|made|chose|ran|found|set|took|began|kept)$/.test(verb)) ? 1 : 0,
    result: /\b(result|resulted|so that|which meant|reduced|increased|improved|saved|cut|grew|led to|ended up|finally|outcome|impact|learned|learnt)\b/i.test(answer) ? 1 : 0,
    number: hasNumber(answer) ? 1 : 0
  };
  const score = Math.round(checks.length * 40 + checks.ownActions * 20 + checks.result * 20 + checks.number * 20);

  const feedback = [];
  if (checks.length < 1) feedback.push(`Only ${wordCount} words. Give the situation, what you did and the result.`);
  if (!checks.ownActions) feedback.push('Say what you did yourself, in the past tense: "I built", "I changed".');
  if (!checks.result) feedback.push('Finish with what happened because of it.');
  if (!checks.number) feedback.push('Add quantified metrics: a time, a count or a percentage.');
  if (feedback.length === 0) feedback.push('Has a clear action, a result and a number. Practise saying it in two minutes.');

  return { score, feedback, checks };
}

/**
 * Overall interview score: the rounded average of the answer scores (0 without answers).
 */
export function averageInterviewScore(evaluations) {
  return Math.round(evaluations.reduce((sum, ev) => sum + ev.score, 0) / (evaluations.length || 1));
}

export async function runMockInterview(company = 'google', mode = 'behavioral') {

  const pool = loadCompanyInterviewQuestions(company, mode);

  console.log(`\n${c.bold}Mock interview${c.reset}`);
  console.log(`Company  : ${c.bold}${company.toUpperCase()}${c.reset}`);
  console.log(`Mode     : ${c.cyan}${mode.toUpperCase()}${c.reset}`);
  console.log(`Questions: ${pool.length}\n`);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const answers = [];

  const askQuestion = (idx) => {
    return new Promise((resolve) => {
      console.log(`${c.bold}Q${idx + 1}:${c.reset} ${pool[idx]}`);
      rl.question(`\n${c.gray}Your Answer >${c.reset} `, (answer) => {
        answers.push({ question: pool[idx], answer });
        console.log('');
        resolve();
      });
    });
  };

  for (let i = 0; i < pool.length; i++) {
    await askQuestion(i);
  }

  rl.close();

  console.log(`${c.bold}Results${c.reset}`);
  const evaluations = answers.map(ans => ({ question: ans.question, ...evaluateInterviewAnswer(ans.answer) }));
  const avgScore = averageInterviewScore(evaluations);
  const finalColor = scoreColor(avgScore);

  console.log(`Answer structure: ${finalColor}${avgScore} / 100${c.reset}`);
  evaluations.forEach((ev, i) => {
    console.log(`  • Q${i+1} : Score: ${ev.score}% | Feedback: ${ev.feedback.join(' | ')}`);
  });
  console.log('');

  const { updateLocalProfileScore } = await import('../dashboard/profile-manager.js');
  updateLocalProfileScore('interview_score', avgScore);
}
