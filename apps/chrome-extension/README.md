# Career Agents for Chrome

Click the icon on a job posting. The side panel shows:

- how many of the job's skills are on your resume, and which are missing
- a button to save the job, in this browser or in your Career Agents account
- drafts of a cover letter and a note to the recruiter
- a button that fills empty name, email, phone and link fields in an application form with your details

It works in Chrome, Edge, Brave and other browsers based on Chromium 116 or newer.

## Install

It is not in the Chrome Web Store yet.

1. Download `career-agents-chrome-v19.1.0.zip` from the [latest release](https://github.com/karthikrshet/Career-Agents/releases/latest) and unpack it.
2. Open `chrome://extensions` and turn on Developer mode.
3. Choose "Load unpacked" and pick the unpacked folder.
4. Open the extension's settings and add your resume.

Or build it yourself:

```bash
cd apps/chrome-extension
npm install
npm run build
```

Then load the `dist` folder in the same way.

Comparing a job with your resume, saving jobs and filling forms need nothing else.

Drafts, PDF and Word files, and accounts use the Career Agents website, which runs on your own computer. Start it from the main folder of the repository, and leave it running:

```bash
docker build -t career-agents .
docker run -p 3000:3000 career-agents
```

The extension looks for it at http://localhost:3000. If your copy runs somewhere else, change the address in the extension's settings. To connect an account, open the website's Settings, create a token under Account, and paste it there too.

## What it can see

It reads a page only when you click the icon on it, and never in the background. It does not send forms. Your resume, details and keys stay in this browser. The resume goes to the website only when you upload a PDF or Word file, or ask for a draft.
