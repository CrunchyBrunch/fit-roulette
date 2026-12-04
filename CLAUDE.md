@AGENTS.md

## Claude Code notes

- AGENTS.md is the single source of truth. Its scope, data contracts, verification, and release rules apply to Claude Code.
- The Codex routing in AGENTS.md (Admin and specialist chats, chat IDs, `send_message_to_thread`, `wait_threads`, GPT model names) applies to Codex only. Claude Code does not message Codex chats. When the owner assigns work to Claude, Claude does the work on a task branch and returns the eight-field result to the owner.
- Independent review: use `/code-review` or a fresh-context subagent on the exact PR head. For high-risk PRs, the owner may also route the PR to the Codex PR Audits chat.
- Verification needs Node.js on PATH. Run `npm ci --ignore-scripts`, `npm run verify:install`, then `npm run verify`.
