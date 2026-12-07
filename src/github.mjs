// The only module that talks to the network. Thin wrapper over the REST API
// using the workflow's GITHUB_TOKEN; no third-party client.

const API = 'https://api.github.com';

/**
 * @param {string} token
 * @param {string} repo "owner/name"
 */
export function githubClient(token, repo) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error(`Invalid repo: ${repo}`);

  /**
   * @param {string} method
   * @param {string} path
   * @param {unknown} [body]
   */
  async function call(method, path, body) {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`GitHub ${method} ${path} -> ${res.status}`);
    return res.status === 204 ? null : res.json();
  }

  return {
    /** All issues (open and closed) with a label, without pull requests. */
    async issuesWithLabel(/** @type {string} */ label) {
      const all = [];
      for (let page = 1; ; page++) {
        const q = new URLSearchParams({ labels: label, state: 'all', per_page: '100', page: String(page) });
        const batch = await call('GET', `/repos/${repo}/issues?${q}`);
        all.push(...batch.filter((/** @type {any} */ i) => !i.pull_request));
        if (batch.length < 100) return all;
      }
    },
    addLabels: (/** @type {number} */ n, /** @type {string[]} */ labels) =>
      call('POST', `/repos/${repo}/issues/${n}/labels`, { labels }),
    comment: (/** @type {number} */ n, /** @type {string} */ body) =>
      call('POST', `/repos/${repo}/issues/${n}/comments`, { body }),
    close: (/** @type {number} */ n, /** @type {'completed' | 'not_planned'} */ reason) =>
      call('PATCH', `/repos/${repo}/issues/${n}`, { state: 'closed', state_reason: reason }),
  };
}
