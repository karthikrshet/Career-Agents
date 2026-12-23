# API and library

## Library

```bash
npm install career-agents
```

```js
import { getAgent, matchResumeToJob, parseResumeFile, resumeToText, reviewBullet, searchJobs } from 'career-agents';

const resume = resumeToText(await parseResumeFile('resume.pdf'));
const { jobs } = await searchJobs({ query: 'backend engineer', remote: true, resumeText: resume });

matchResumeToJob(resume, jobs[0].description);           // { score, matched, missing, ... }
reviewBullet('Responsible for the checkout service');    // { issues, suggestion, ... }
getAgent('rag-architect').prompt;
```

The types are in [scripts/sdk.d.ts](../scripts/sdk.d.ts). Only the job and GitHub functions use the network.

## Web API

The full description is in [openapi.yaml](./openapi.yaml). Every error looks like this, with a matching status code:

```json
{ "error": "Too many requests. Try again in 12 seconds.", "code": "RATE_LIMITED" }
```

After a 429, wait for the seconds in the `Retry-After` header.

### Agents

Public and read-only, from any website, up to 120 requests a minute.

```bash
curl "https://career-agents.vercel.app/api/v1/agents?q=system+design&limit=5"
curl "https://career-agents.vercel.app/api/v1/agents/rag-architect"
```

### Applications

Create a token in the website's Settings, under Account. It can read your name and email address, and read and change your applications. It ends after 90 days, and you can delete it earlier.

```bash
curl https://career-agents.vercel.app/api/jobs/applications \
  -H "Authorization: Bearer ca_..." \
  -H "Content-Type: application/json" \
  -d '{"company": "Example Co", "role": "Backend Engineer", "status": "Applied", "url": "https://example.com/jobs/1"}'
```

`GET` lists them. `PATCH` and `DELETE` on `/api/jobs/applications/<id>` change and remove one. Sending the same `url` twice returns the application that is already there. The statuses are Wishlist, Applied, OA, Phone Screen, Onsite, Offer, Rejected and Withdrawn.
