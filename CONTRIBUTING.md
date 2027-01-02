# Contributing

Bug reports, agents, fixes and better wording are all welcome. Please read these rules before you open a pull request. They are the same for everyone.

## Rules for a pull request

1. **Star this repository first.** Pull requests are merged only after the star. The star does not decide if a change is good enough: every one is reviewed by the same rules.
2. **Please follow the author,** [karthikrshet](https://github.com/karthikrshet), to see new projects and updates. That is a request, not a condition.
3. **Search first.** Look for the same idea in the open issues and pull requests.
4. **One subject per pull request.** Do not change anything else in it.
5. **Say who you are.** If you work for a company or product that the change is about, write that in the pull request.
6. **Run the checks yourself** and fill in the checklist honestly. Leave a box empty if you did not do it.
7. **AI tools are fine,** but read and test what you send. You answer for it.
8. **Reply to the review.** A pull request without a reply for 30 days can be closed. You can open it again.

## Report a problem

[Open an issue](https://github.com/karthikrshet/Career-Agents/issues/new/choose) with what you did, what you expected and what happened. Report security problems [privately](./SECURITY.md).

## Add or improve an agent

1. Read the [agent standard](./docs/agent-standard.md). An agent needs at least 300 words and its own point of view.
2. Write `<division>/<agent-id>.md`.
3. Add it to `agent-registry.json` and to its division in `divisions.json`.
4. Run `npm run generate` and `npm run validate`.

An agent must not promise results, invent statistics about employers, or tell people to say something untrue about themselves.

## Change the code

1. Follow [Development](./docs/DEVELOPMENT.md) to set up.
2. Add a test that fails without your change.
3. Run the checks for the part you changed. CI runs all of them.

Code here follows a few rules. They are in [Architecture](./docs/ARCHITECTURE.md#rules-the-code-follows). The main one: results come from the input or a live source, never from sample data.

## Add an AI provider or another service

People send their resumes through this project, so a new service needs more than working code:

- It has public terms and a privacy policy. The pull request links both, and says what is stored and for how long.
- If it passes the text on to other companies, the pull request and `docs/CONFIGURATION.md` say so.
- It is optional, it uses only its own key, and it goes after the services that are already here.
- You ran all tests with it, not only the new ones.
- The text has no adverts, no prices and no comparison with other services.

## Company names

Company guides describe publicly known interview formats. Do not add confidential questions, or text that suggests a company supports this project.

## Nobody can buy a merge

No payment, credit, sponsorship or favour gets a change merged or moves it up. Write about sponsorship outside the pull request.

## GitHub rules

Everyone here follows the [Acceptable Use Policies](https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies) and the [Community Guidelines](https://docs.github.com/en/site-policy/github-terms/github-community-guidelines) of GitHub. In short: no spam or adverts, no bought stars or fake accounts, no false names, no private information about other people, no malware, and respect for everyone.

## What is checked before a merge

1. The star, the subject and the checklist.
2. The code and its tests. All checks on GitHub have to pass.
3. What happens to personal data, such as a resume.

If something is missing, you get a comment that says what to change. After the fix, reply in the pull request and it is reviewed again.

By contributing you agree that your work is under the [MIT license](./LICENSE), and to follow the [code of conduct](./CODE_OF_CONDUCT.md).
