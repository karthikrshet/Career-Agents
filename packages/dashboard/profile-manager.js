/** Scores from earlier checks, kept on this computer for `career-agents dashboard`. */
import fs from 'fs';
import path from 'path';
import { resolveDataPath } from '../core/data-dir.js';

const SCORES = ['resume_score', 'github_score', 'linkedin_score', 'interview_score'];
const file = () => resolveDataPath('.career-profile.json');

function emptyProfile() {
  return { name: '', resume_score: null, github_score: null, linkedin_score: null, interview_score: null, overall_career_score: null, updated: {} };
}

export function loadProfile() {
  try {
    return { ...emptyProfile(), ...JSON.parse(fs.readFileSync(file(), 'utf8')) };
  } catch {
    return emptyProfile();
  }
}

export function saveProfile(profile) {
  try {
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    fs.writeFileSync(file(), JSON.stringify(profile, null, 2), 'utf8');
    return true;
  } catch {
    return false;
  }
}

/** The overall score is the average of the checks that have been run. */
export function updateLocalProfileScore(type, score) {
  const profile = loadProfile();
  if (!SCORES.includes(type)) return profile;
  profile[type] = score;
  profile.updated = { ...profile.updated, [type]: new Date().toISOString() };
  // Older profiles stored 0 for checks that were never run.
  const done = SCORES.map((name) => profile[name]).filter((value) => typeof value === 'number' && value > 0);
  profile.overall_career_score = done.length ? Math.round(done.reduce((sum, value) => sum + value, 0) / done.length) : null;
  saveProfile(profile);
  return profile;
}
