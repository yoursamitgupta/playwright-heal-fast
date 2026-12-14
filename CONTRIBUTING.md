# Contributing to playwright-heal-fast

Thanks for helping improve `playwright-heal-fast`! Feature requests, bug reports, docs improvements, and PRs are all welcome.

## Requesting a Feature or Playwright Integration
Have an idea for a new healing strategy, Playwright selector adapter, MCP filter, or framework integration?
- Open a **[Feature Request](https://github.com/yoursamitgupta/playwright-heal-fast/issues/new?template=feature_request.yml)**, or
- Start a thread in **[GitHub Discussions](https://github.com/yoursamitgupta/playwright-heal-fast/discussions)** to brainstorm first.

## Development Workflow
1. Fork the repository and create a branch (`feat/<short-name>` or `fix/<short-name>`).
2. Install dependencies and run tests + demo:

```bash
npm install
npm test
npm run demo
```

3. Keep runtime dependencies minimal/zero where possible.
4. Never commit secrets, API keys, or personal data.
5. Open a PR using the PR template and include unit tests for new behavior.

## Security Issues
Please **do not** open a public issue for security vulnerabilities — see [SECURITY.md](SECURITY.md).

## Developer Certificate of Origin & License
By submitting a pull request you certify that you have the right to submit the contribution under
this repository's Apache-2.0 [LICENSE](LICENSE).
