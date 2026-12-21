export class GitHubError extends Error {
  constructor(status) {
    super(`GitHub API returned ${status}`);
    this.status = status;
  }
}

const encodePath = (value) => value.split("/").map(encodeURIComponent).join("/");

export function github(env) {
  const repository = env.GITHUB_REPOSITORY;
  const branch = env.GITHUB_BRANCH;
  if (!repository || !/^[\w.-]+\/[\w.-]+$/.test(repository) || !branch || !env.GITHUB_TOKEN) return null;
  const endpoint = `https://api.github.com/repos/${repository}/`;
  const web = `https://github.com/${repository}`;
  const ref = `heads/${encodePath(branch)}`;

  async function request(path, method = "GET", body, raw = false) {
    const response = await fetch(endpoint + path, {
      method, redirect: "error", signal: AbortSignal.timeout(15_000),
      headers: {
        "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
        "Accept": raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "CyberSecPublisher",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) throw new GitHubError(response.status);
    return raw ? response.text() : response.json();
  }

  return {
    web,
    head: async () => (await request(`git/ref/${ref}`)).object.sha,
    read: (path, head) => request(`contents/${encodePath(path)}?ref=${head}`, "GET", undefined, true),
    fileCommit: async (path, head) => (await request(`commits?path=${encodeURIComponent(path)}&sha=${head}&per_page=1`))[0]?.sha,
    baseTree: async (head) => (await request(`git/commits/${head}`)).tree.sha,
    files: async (tree) => {
      const listing = await request(`git/trees/${tree}?recursive=1`);
      if (listing.truncated) throw new Error("Repository tree exceeds the API listing limit.");
      return new Set(listing.tree.map(({ path }) => path));
    },
    blob: async (content) => (await request("git/blobs", "POST", { content, encoding: "base64" })).sha,
    tree: async (base_tree, tree) => (await request("git/trees", "POST", { base_tree, tree })).sha,
    commit: async (parent, tree, message) => (await request("git/commits", "POST", { tree, message, parents: [parent] })).sha,
    advance: (sha) => request(`git/refs/${ref}`, "PATCH", { sha, force: false }),
    deployment: async (sha) => {
      const workflow = "publish-site.yml";
      const runs = await request(`actions/workflows/${workflow}/runs?head_sha=${sha}&per_page=1`);
      const run = runs.workflow_runs[0];
      if (!run) return { status: "waiting", url: `${web}/actions/workflows/${workflow}`, jobs: [] };
      const { jobs } = await request(`actions/runs/${run.id}/jobs`);
      return {
        status: run.status, conclusion: run.conclusion, url: `${web}/actions/runs/${run.id}`,
        jobs: jobs.map(({ name, status, conclusion }) => ({ name, status, conclusion })),
      };
    },
  };
}
