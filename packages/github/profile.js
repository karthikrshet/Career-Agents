/**
 * Reads a public GitHub profile. Shared by the CLI, the MCP server and the web app.
 * Every number comes from the GitHub API; when it cannot be read, this throws.
 */
const API = 'https://api.github.com';
const DETAIL_REPOS = 6;

export class GithubError extends Error {
  constructor(message, code, resetAt = null) {
    super(message);
    this.name = 'GithubError';
    this.code = code;
    this.resetAt = resetAt;
  }
}

/** Accepts "octocat", "@octocat" or a profile link. Returns '' when it is not a valid username. */
export function parseGithubUsername(value) {
  const text = String(value || '').trim();
  const name = text.replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
  return /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(name) ? name : '';
}

async function github(path, { token, fetchImpl = fetch }) {
  let response;
  try {
    response = await fetchImpl(`${API}${path}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'Career-Agents',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      signal: AbortSignal.timeout(15_000)
    });
  } catch {
    throw new GithubError('Could not reach GitHub.', 'NETWORK');
  }
  if (response.status === 404) return null;
  if (response.status === 401) throw new GithubError('GitHub rejected the token.', 'BAD_TOKEN');
  if ((response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0') || response.status === 429) {
    const reset = Number(response.headers.get('x-ratelimit-reset')) * 1000;
    const when = reset ? ` It resets at ${new Date(reset).toISOString().slice(11, 16)} UTC.` : '';
    throw new GithubError(`GitHub's hourly request limit is used up.${when}${token ? '' : ' A GitHub token raises the limit.'}`, 'RATE_LIMITED', reset || null);
  }
  if (!response.ok) throw new GithubError(`GitHub answered with status ${response.status}.`, 'HTTP_ERROR');
  return response.json();
}

async function repoDetails(repo, options) {
  const base = `/repos/${encodeURIComponent(repo.owner.login)}/${encodeURIComponent(repo.name)}`;
  const [community, workflows] = await Promise.all([
    github(`${base}/community/profile`, options),
    github(`${base}/contents/.github/workflows`, options)
  ]);
  return {
    // null means GitHub did not say, which is different from "missing".
    readme: community ? Boolean(community.files?.readme) : null,
    license: repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION' ? repo.license.spdx_id : null,
    contributing: community ? Boolean(community.files?.contributing) : null,
    ci: Array.isArray(workflows) && workflows.some((file) => /\.ya?ml$/.test(file.name))
  };
}

const percent = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** @param {{ token?: string, fetchImpl?: typeof fetch, now?: number }} [options] */
export async function fetchGithubProfile(input, options = {}) {
  const username = parseGithubUsername(input);
  if (!username) throw new GithubError(`"${input}" is not a GitHub username.`, 'BAD_INPUT');
  const profile = await github(`/users/${username}`, options);
  if (!profile) throw new GithubError(`There is no GitHub user called ${username}.`, 'NOT_FOUND');

  const all = [];
  for (let page = 1; page <= 3; page++) {
    const batch = (await github(`/users/${username}/repos?per_page=100&sort=pushed&page=${page}`, options)) || [];
    all.push(...batch);
    if (batch.length < 100) break;
  }
  const now = options.now ?? Date.now();
  const own = all.filter((repo) => !repo.fork);
  const ranked = [...own].filter((repo) => !repo.archived).sort((a, b) => b.stargazers_count - a.stargazers_count || Date.parse(b.pushed_at) - Date.parse(a.pushed_at));
  const details = await Promise.all(ranked.slice(0, DETAIL_REPOS).map((repo) => repoDetails(repo, options)));
  const toRepo = (repo, index) => ({
    name: repo.name,
    fullName: repo.full_name,
    url: repo.html_url,
    description: repo.description || '',
    language: repo.language,
    topics: repo.topics || [],
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    openIssues: repo.open_issues_count,
    homepage: repo.homepage || '',
    pushedAt: repo.pushed_at,
    createdAt: repo.created_at,
    archived: repo.archived,
    checks: index < details.length ? details[index] : null
  });
  const languageCounts = {};
  for (const repo of own) if (repo.language) languageCounts[repo.language] = (languageCounts[repo.language] || 0) + 1;
  const languages = Object.entries(languageCounts).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, repos: count, percent: percent(count, own.filter((repo) => repo.language).length) }));

  return {
    username: profile.login,
    name: profile.name || profile.login,
    bio: profile.bio || '',
    avatarUrl: profile.avatar_url,
    url: profile.html_url,
    company: profile.company || '',
    location: profile.location || '',
    blog: profile.blog || '',
    followers: profile.followers,
    following: profile.following,
    publicRepos: profile.public_repos,
    createdAt: profile.created_at,
    ownRepos: own.length,
    forkedRepos: all.length - own.length,
    stars: own.reduce((sum, repo) => sum + repo.stargazers_count, 0),
    forks: own.reduce((sum, repo) => sum + repo.forks_count, 0),
    activeRepos: own.filter((repo) => now - Date.parse(repo.pushed_at) < 90 * 86_400_000).length,
    languages,
    repos: ranked.map(toRepo)
  };
}

/** Rates how well the profile presents the work. Popularity counts for a small part only. */
export function scoreGithubProfile(profile) {
  const top = profile.repos.filter((repo) => repo.checks);
  const has = (test) => top.filter(test).length;
  const described = profile.repos.filter((repo) => repo.description.length > 10).length;
  const categories = {
    profile: Math.round(([profile.bio, profile.location, profile.blog || profile.company].filter(Boolean).length / 3) * 100),
    documentation: top.length ? Math.round((has((repo) => repo.checks.readme) / top.length) * 60 + (described / profile.repos.length) * 40) : 0,
    engineering: top.length ? Math.round((has((repo) => repo.checks.ci) / top.length) * 60 + (has((repo) => repo.checks.license) / top.length) * 40) : 0,
    activity: Math.min(100, profile.activeRepos * 25),
    reach: Math.min(100, Math.round(Math.log10(1 + profile.stars + profile.followers) * 40))
  };
  const score = Math.round(categories.documentation * 0.3 + categories.engineering * 0.25 + categories.activity * 0.2 + categories.profile * 0.15 + categories.reach * 0.1);
  const strengths = [];
  const improvements = [];
  const names = (repos) => repos.slice(0, 3).map((repo) => repo.name).join(', ');

  if (profile.stars > 0) strengths.push(`${profile.stars} stars across ${profile.ownRepos} own repositories.`);
  if (profile.activeRepos > 0) strengths.push(`${profile.activeRepos} repositories updated in the last 90 days.`);
  else improvements.push('Nothing has been pushed in the last 90 days.');
  if (profile.languages.length) strengths.push(`Main languages: ${profile.languages.slice(0, 3).map((item) => item.name).join(', ')}.`);
  if (!profile.bio) improvements.push('Add a bio that says what you build.');
  if (!profile.blog) improvements.push('Link your portfolio or LinkedIn in the profile.');
  const noReadme = top.filter((repo) => repo.checks.readme === false);
  if (noReadme.length) improvements.push(`Add a README to ${names(noReadme)}.`);
  const noCi = top.filter((repo) => !repo.checks.ci);
  if (noCi.length) improvements.push(`Run tests with GitHub Actions in ${names(noCi)}.`);
  const noLicense = top.filter((repo) => !repo.checks.license);
  if (noLicense.length) improvements.push(`Add a license to ${names(noLicense)}.`);
  const bare = profile.repos.filter((repo) => repo.description.length <= 10);
  if (bare.length) improvements.push(`Write a one-line description for ${names(bare)}${bare.length > 3 ? ` and ${bare.length - 3} more` : ''}.`);
  if (profile.repos.length === 0) improvements.push('Publish one finished project with a README.');

  const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'E';
  return { score, grade, categoryScores: categories, strengths, improvements };
}
