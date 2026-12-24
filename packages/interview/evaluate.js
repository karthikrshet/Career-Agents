/** Structure checks for interview answers. No Node APIs, so the web app uses it too. */
import { hasNumber, startsWithStrongVerb } from '../resume/analyze.js';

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
