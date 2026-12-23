# Career Agents for Chrome

Click the icon on a job posting. The side panel shows:

- how many of the job's skills are on your resume, and which are missing
- a button to save the job, in this browser or in your Career Agents account
- drafts of a cover letter and a note to the recruiter
- a button that fills empty name, email, phone and link fields in an application form with your details

It works in Chrome, Edge, Brave and other browsers based on Chromium 116 or newer.

## Install

It is not in the Chrome Web Store yet.

```bash
cd apps/chrome-extension
npm install
npm run build
```

Open `chrome://extensions`, turn on Developer mode, choose "Load unpacked", and pick the `dist` folder. Then open the extension's settings and add your resume.

To connect your account, open the website's Settings, create a token under Account, and paste it in the extension's settings.

## What it can see

It reads a page only when you click the icon on it, and never in the background. It does not send forms. Your resume, details and keys stay in this browser. The resume goes to the website only when you upload a PDF or Word file, or ask for a draft.
