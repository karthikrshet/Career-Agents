# Contributing

Bug reports, agents, fixes and better wording are all welcome.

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
2. Keep a pull request to one subject, and add a test that fails without your change.
3. Run the checks for the part you changed. CI runs all of them.

Code here follows a few rules. They are in [Architecture](./docs/ARCHITECTURE.md#rules-the-code-follows). The main one: results come from the input or a live source, never from sample data.

## Company names

Company guides describe publicly known interview formats. Do not add confidential questions, or text that suggests a company supports this project.

By contributing you agree that your work is under the [MIT license](./LICENSE), and to follow the [code of conduct](./CODE_OF_CONDUCT.md).
