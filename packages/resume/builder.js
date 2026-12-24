import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import { validateResume } from './validator.js';
import { generateResumeMarkdown, generateResumeText } from './generator.js';
import { saveResume } from './file-parser.js';
import { c, exportsPath, fail, slug, writeOutput } from '../core/output.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '../..');

export async function runInteractiveBuilder(templateId = null) {
  let initialData = {
    header: { name: '', phone: '', email: '', linkedin: '', github: '' },
    summary: '',
    experience: [],
    projects: [],
    skills: [],
    education: [],
    certifications: [],
    achievements: []
  };

  if (templateId) {
    const registryPath = path.join(root, 'resume-templates.json');
    if (fs.existsSync(registryPath)) {
      const reg = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
      const t = reg.templates.find(x => x.id === templateId);
      if (t) {
        const tFile = path.join(root, 'templates', t.slug, 'template.json');
        if (fs.existsSync(tFile)) {
          // Keep the template's structure, not its sample person.
          const template = JSON.parse(fs.readFileSync(tFile, 'utf8'));
          initialData.skills = template.skills || [];
          console.log(`${c.green}Using the skills list from: ${t.name}${c.reset}`);
        }
      }
    }
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const question = (query) => new Promise(resolve => rl.question(query, resolve));

  console.log(`\n${c.bold}=== ATS Resume Builder Console ===${c.reset}`);
  console.log(`${c.gray}Fill out details to compile your ATS-optimized resume formats.${c.reset}\n`);

  try {
    // 1. Header
    const name = await question(`Enter full name [${initialData.header.name}]: `);
    initialData.header.name = name.trim() || initialData.header.name ;

    const phone = await question(`Enter phone number [${initialData.header.phone}]: `);
    initialData.header.phone = phone.trim() || initialData.header.phone ;

    const email = await question(`Enter email address [${initialData.header.email}]: `);
    initialData.header.email = email.trim() || initialData.header.email ;

    const linkedin = await question(`Enter LinkedIn URL [${initialData.header.linkedin}]: `);
    initialData.header.linkedin = linkedin.trim() || initialData.header.linkedin ;

    const github = await question(`Enter GitHub URL [${initialData.header.github}]: `);
    initialData.header.github = github.trim() || initialData.header.github ;

    // 2. Summary
    console.log(`\nSummary current value: "${initialData.summary}"`);
    const summary = await question(`Enter professional summary (or press Enter to keep current): `);
    initialData.summary = summary.trim() || initialData.summary;

    // 3. Experience Loop (if empty, populate at least one)
    if (initialData.experience.length === 0) {
      console.log(`\nAdding Work Experience:`);
      const role = await question(`Enter job role: `);
      const company = await question(`Enter company: `);
      const duration = await question(`Enter duration (e.g. 2023 - Present): `);
      const bulletsStr = await question(`Enter achievements (semicolon-separated): `);
      const bullets = bulletsStr.split(';').map(x => x.trim()).filter(Boolean);
      if (role || company) initialData.experience.push({ role, company, location: '', duration, bullets });
    }

    // 4. Skills
    console.log(`\nSkills current value: [${initialData.skills.join(', ')}]`);
    const skillsStr = await question(`Enter skills (comma-separated list, or press Enter to keep current): `);
    if (skillsStr.trim()) {
      initialData.skills = skillsStr.split(',').map(s => s.trim()).filter(Boolean);
    }

    // 5. Education (if empty, populate at least one)
    if (initialData.education.length === 0) {
      console.log(`\nAdding Education:`);
      const degree = await question(`Enter degree (e.g. B.S. Computer Science): `);
      const institution = await question(`Enter university: `);
      const duration = await question(`Enter duration (e.g. 2018 - 2022): `);
      if (degree || institution) initialData.education.push({ degree, institution, location: '', duration });
    }

    rl.close();

    // Validate
    const check = validateResume(initialData);
    if (!check.valid) {
      console.error(`\n${c.red}Validation Errors detected:${c.reset}`);
      check.errors.forEach(e => console.error(`  - ${e}`));
      process.exitCode = 1;
      return;
    }

    const fileName = slug(initialData.header.name, 'resume');
    const files = [
      [`${fileName}.json`, JSON.stringify(initialData, null, 2)],
      [`${fileName}.md`, generateResumeMarkdown(initialData)],
      [`${fileName}.txt`, generateResumeText(initialData)]
    ].map(([file, content]) => writeOutput(exportsPath('resumes', file), content));
    saveResume(initialData);
    console.log(`\n${c.green}Resume saved.${c.reset} Other commands will use it from now on.`);
    files.forEach((file) => console.log(`  ${file}`));
  } catch (err) {
    fail(`The builder stopped: ${err.message}`);
  } finally {
    rl.close();
  }
}
