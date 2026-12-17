# Contributing

Use English for repository content. Keep the mod limited to `agent.spawn` and terminal `AgentRow` decoration. Add a failing native test before changing behavior. From the repository root:

```sh
claude plugin validate . --strict
claude plugin validate mods/agent-model-badge --strict
claude plugin test mods/agent-model-badge
```

For editor types, load the local plugin in a trusted interactive session with `claude --plugin-dir ./mods/agent-model-badge`. Once the host writes `.claude-plugin/types` in the plugin directory, run `tsc --noEmit -p mods/agent-model-badge` with TypeScript 5.4 or newer. Never commit generated host declarations.

## Release checks

1. Update the plugin manifest version and changelog. Do not duplicate the version in the marketplace entry.
2. Check baseline CI and review advisory results. Test a clean user install, update, disable and uninstall. Avoid loading a second development copy.
3. Verify live summaries, narrow rows, selection, opening and stopping in a real terminal. Capture a sanitized screenshot for the README. Use only synthetic tasks and remove identifying information.
4. Review tracked files, history, commit identity and screenshots for secrets or personal data. Confirm the installation command names the public owner.
5. For an approved release, tag `agent-model-badge/v<version>` and publish release notes. No binary artifacts are required.
