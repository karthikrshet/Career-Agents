# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [19.1.0] - 2027-01-02

### Fixed

- The browser extension used a website that is no longer online. It now uses the one on your own computer, and you can set another address.
- The resume check read "2000 requests" as a year, and said that the line has no number.
- The commands in the README started version 18 from npm, where some of them do not exist. They now start the current version from GitHub.
- Security reports went to an address that does not exist. They now go to GitHub.

### Changed

- The release page has the browser extension and the VS Code extension ready to install.
- A release is published to npm by GitHub itself, without a stored key.

## [19.0.0] - 2026-12-24

A rebuild of the whole project. Results now come from your input or a live source, never from sample data.

### Changed

- **Website:** rebuilt on Next.js 16 and React 19. It works without an account or any setting. Data from version 18 is carried over, except scores, because some of them were made up.
- **Resume checks:** one scorer for the website, the command line, the MCP server and the browser extension. Rewrites point out every number that was not in the original.
- **MCP server:** 36 tools with checked input, 167 prompts, and files written only inside its own folder. The old tool names still work.
- **Command line:** rewritten. `resume save` keeps your resume, so the other commands do not ask for it again.
- **Browser extension:** rewritten. It reads a page only when you click the icon, and no longer asks for access to every website.
- **VS Code extension:** works offline, for nine assistants, and adds the MCP server to Copilot.
- **Library:** `import from 'career-agents'` has types and works offline.
- Node.js 22 or newer is needed.

### Added

- Live job search on Remotive, Arbeitnow, RemoteOK and Himalayas, and on company pages at Greenhouse, Lever, Ashby, Workable and SmartRecruiters.
- A check whether a posting is still open.
- 20 coding problems with tests that run in the browser, in JavaScript, TypeScript and Python.
- `career-agents use <agent> <tool>` for Claude Code, Cursor, Copilot, Codex, Gemini CLI, Windsurf, OpenCode, Qwen Code and Aider.
- Accounts with password reset, export and deletion, and tokens for the browser extension.
- Backups of everything saved in the browser.
- Light theme, search with Ctrl K, and pages that work on a phone.
- Tests for all parts, including a real browser, and a Docker setup.

### Fixed

- Eleven agents had descriptions that were cut off.
- PDF resumes came out with words joined and lines in the wrong order.
- The app icons were empty squares.

### Security

- Requests to other sites cannot reach private networks, also not through redirects or DNS changes.
- One person's applications can no longer be read or changed by another.
- A new password signs out every other device.
- Text from resumes and job postings is escaped in HTML, LaTeX, CSV and Excel files.
- AI keys do not appear in errors or logs. An old service worker that kept copies of API answers removes itself.
- Packages with known vulnerabilities are gone.

### Removed

- Pages and features that showed invented data: testimonials, success stories, careers, enterprise and pricing pages, the demo cockpit, telemetry, and simulated AI answers.
- Duplicate and outdated documents. They are in the git history.

## [18.2.0] - 2026-09-29

### Fixed
- Re-release the MCP CLI with its current `packages/core/executor.js` runtime path, replacing the broken 1.1.0 package that referenced an unpublished `runtime/executor.js`.
- Include `skill-taxonomy.json` in the npm tarball so installed MCP tools retain their fuzzy skill matching data.
- Add a package-level MCP regression test that builds, packs, installs, and starts the installed CLI, then verifies `initialize` and `tools/list` over stdio before publication.

## [10.0.0] - 2026-07-29

### Added
- **System Diagnostics Cockpit**: Implemented a comprehensive `/demo` control center for QA diagnostics and system health monitoring.
- **AI Provider Failover Chain**: Robust fallback routing in `router.ts` that gracefully degrades across 15+ LLM providers.
- **RAG Vector Search Integration**: Integrated semantic document searching inside the AI brain engine.
- **Mock Validation Assets**: Bundled `test_prep.pdf`, `test_resume.docx`, and `test_roadmap.xlsx` to support integration testing.

### Changed
- **Landing Page Redesign**: Radically redesigned `page.tsx` introducing a fully immersive 18-point flow, neural network background, real product mockups, and dynamic Framer Motion animations.
- **Mobile UX Enhancements**: Refactored `topbar.tsx` and `sidebar.tsx` drawer logic, ensuring perfect 320px viewport compatibility.
- **Core API Enhancements**: Upgraded logic inside the Job Hub, GitHub Analyzer, Interview Lab, and Resume Studio routing endpoints for massive throughput gains.
- **Unified Footer**: Consolidated the marketing footer into a clean, 5-column enterprise layout containing a newsletter form and active service status indicators.

### Security
- **SSRF Hardening**: Introduced comprehensive validation and strict local path escaper logic across file parsing APIs.
- **Rate Limiters**: Configured `middleware.ts` to strictly enforce request quotas and drop abusive IPs.

### Fixed
- **Auth Edge Cases**: Addressed missing `DATABASE_URL` routing fallbacks, rendering a safe mock state instead of a hard crash.
- **PDF/DOCX Parsing Issues**: Improved native binary stream conversions in `file-parser.js` resolving unicode chunk failures.
