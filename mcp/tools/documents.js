/** Files: DOCX, PDF and XLSX. The libraries load on first use to keep the server start fast. */
import fs from 'fs';
import { resumeToDocx } from '../../packages/documents/docx.js';
import { createPdfWriter, resumeToPdf } from '../../packages/documents/pdf.js';
import { tableToXlsx } from '../../packages/documents/xlsx.js';
import { slug, writeOutput } from '../../packages/core/output.js';
import { WRITES_LOCAL, outputFile, parseJsonList, required, resumeOrSaved, schema, text } from './shared.js';

const OUTPUT = text('File name. Files are written to the Career Agents exports folder.');
const warning = (unsupported) => (unsupported.length ? { warning: `The PDF font has no ${unsupported.slice(0, 10).join(' ')}. Use DOCX for this text.` } : {});

export const documentTools = [
  {
    name: 'generate_resume_docx',
    title: 'Resume as Word file',
    description: 'Write a resume as a single-column .docx with real headings.',
    annotations: WRITES_LOCAL,
    inputSchema: schema({ resume: text('Resume text or JSON. Leave out to use the saved resume.'), outputPath: OUTPUT }),
    run: async ({ resume, outputPath }) => {
      const data = (await resumeOrSaved(resume)).resume;
      const file = outputFile(outputPath, `${slug(data.header.name, 'resume')}.docx`, '.docx');
      writeOutput(file, await resumeToDocx(await import('docx'), data));
      return { success: true, path: file, bytes: fs.statSync(file).size };
    }
  },
  {
    name: 'generate_resume_pdf',
    title: 'Resume as PDF',
    description: 'Write a resume as a single-column PDF with selectable text.',
    annotations: WRITES_LOCAL,
    inputSchema: schema({ resume: text('Resume text or JSON. Leave out to use the saved resume.'), outputPath: OUTPUT }),
    run: async ({ resume, outputPath }) => {
      const data = (await resumeOrSaved(resume)).resume;
      const file = outputFile(outputPath, `${slug(data.header.name, 'resume')}.pdf`, '.pdf');
      const { bytes, pages, unsupported } = await resumeToPdf(await import('pdf-lib'), data);
      writeOutput(file, bytes);
      return { success: true, path: file, pages, ...warning(unsupported) };
    }
  },
  {
    name: 'generate_interview_prep_pdf',
    title: 'Interview notes as PDF',
    description: 'Write interview questions and answers as a PDF.',
    annotations: WRITES_LOCAL,
    inputSchema: schema({ candidateName: text('Name'), targetRole: text('Role'), company: text('Company'), qaPairs: { type: ['array', 'string'], description: 'List of { question, answer }' }, outputPath: OUTPUT }, ['qaPairs']),
    run: async ({ candidateName = '', targetRole = '', company = '', qaPairs, outputPath }) => {
      const pairs = parseJsonList(qaPairs, 'qaPairs');
      const title = `Interview notes${company ? `: ${company}` : ''}`;
      const pdf = await createPdfWriter(await import('pdf-lib'), { title, author: candidateName });
      pdf.text(title, { size: 18, style: 'bold' }).text([candidateName, targetRole].filter(Boolean).join(', '), { gap: 10 });
      pairs.forEach((item, index) => {
        pdf.heading(`${index + 1}. ${item?.question || 'Question'}`, { size: 11.5 });
        pdf.text(item?.answer || '[Your answer]', { gap: 8 });
      });
      const { bytes, pages, unsupported } = await pdf.save();
      const file = outputFile(outputPath, `interview-${slug(company, 'notes')}.pdf`, '.pdf');
      writeOutput(file, bytes);
      return { success: true, path: file, pages, ...warning(unsupported) };
    }
  },
  {
    name: 'generate_career_roadmap_xlsx',
    title: 'Roadmap as Excel file',
    description: 'Write phases with durations, tasks and status as an .xlsx file.',
    annotations: WRITES_LOCAL,
    inputSchema: schema({ candidateName: text('Name'), targetRole: required('Role'), phases: { type: ['array', 'string'], description: 'List of { phase, duration, tasks, status }. Status: planned, in progress or completed.' }, outputPath: OUTPUT }, ['targetRole', 'phases']),
    run: async ({ candidateName = '', targetRole, phases, outputPath }) => {
      const { default: ExcelJS } = await import('exceljs');
      const rows = parseJsonList(phases, 'phases').map((item) => ({ phase: item?.phase, duration: item?.duration, tasks: item?.tasks, status: item?.status || 'planned' }));
      const file = outputFile(outputPath, `roadmap-${slug(targetRole)}.xlsx`, '.xlsx');
      writeOutput(file, Buffer.from(await tableToXlsx(ExcelJS, { title: `${candidateName ? `${candidateName} ` : ''}${targetRole}`, colorBy: 'status', rows, columns: [{ header: 'Phase', key: 'phase', width: 28 }, { header: 'Duration', key: 'duration', width: 16 }, { header: 'Tasks', key: 'tasks', width: 60 }, { header: 'Status', key: 'status', width: 14 }] })));
      return { success: true, path: file, phases: rows.length };
    }
  }
];
