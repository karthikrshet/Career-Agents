/**
 * Career-Agents Pipeline · Health Diagnostics & Doctor
 * Copyright (c) 2026 Karthik Rajesh Shet · MIT License
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { ApplicationTracker } from './tracker.js';
import { resolveDataPath } from '../core/data-dir.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '../..');

export class PipelineDoctor {
  static runDiagnostics() {
    const results = {
      passed: true,
      checks: []
    };

    // Check 1: Registry files
    const registries = ['career-agents.json', 'agent-registry.json', 'divisions.json', 'workflow-registry.json'];
    for (const reg of registries) {
      const p = path.join(root, reg);
      const exists = fs.existsSync(p);
      results.checks.push({ name: `Registry: ${reg}`, passed: exists });
      if (!exists) results.passed = false;
    }

    // Check 2: Pipeline tracker
    const trackerPath = resolveDataPath('pipeline-tracker.md');
    let trackerProblem = '';
    let count = 0;
    try {
      count = ApplicationTracker.load(trackerPath).entries.length;
      fs.mkdirSync(path.dirname(trackerPath), { recursive: true });
      fs.accessSync(path.dirname(trackerPath), fs.constants.W_OK);
    } catch (err) {
      trackerProblem = err.message;
      results.passed = false;
    }
    results.checks.push({
      name: `Application tracker, ${trackerProblem || `${count} saved`} (${trackerPath})`,
      passed: !trackerProblem
    });

    // Check 3: Mode prompts
    const modesDir = path.join(root, 'modes');
    const modesExist = fs.existsSync(modesDir);
    results.checks.push({ name: 'Modes Directory (modes/)', passed: modesExist });
    if (!modesExist) results.passed = false;

    return results;
  }
}

export default PipelineDoctor;
