# Security

## Report a problem

Please do not open a public issue. [Send a private report on GitHub](https://github.com/karthikrshet/Career-Agents/security/advisories/new) with the steps to repeat it and what someone could do with it.

We aim to answer within a week, and will tell you when it is fixed. Please give us time to release the fix before you write about it.

## Versions

Only the newest release gets fixes.

## What is protected, and how

- **Your data** stays in your browser, or on your computer with the command line program. An account is optional.
- **AI keys** are kept in your browser and used for one request at a time. The server does not store or log them.
- **Passwords** are stored as scrypt hashes. A new password signs out every other device.
- **Extension tokens** are stored as hashes, end after 90 days, and reach only your applications.
- **Requests to other sites** cannot reach private networks, also not through a redirect or a DNS change.
- **The MCP server** writes files only inside its own folder.

## Known limits

- Rate limits are counted per server instance.
- Anyone who can use your browser profile can read what the website saved in it.
- Text from a resume or a job posting can try to mislead an AI model. It is marked as data in the prompts, which lowers that risk but does not remove it. Read an answer before you act on it.
