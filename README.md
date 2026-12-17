# InlayBits

**More signal. Less clutter.** Independent, native-first mods for Claude Code.

## Agent Model Badge

See the requested model tier and effort next to each live progress summary. The mod adds no panel, status line, or settings.

![Two general-purpose agents in Claude Code: Haiku with low effort [H·l] and Sonnet with high effort [S·h]](docs/img/agent-model-badge.png)

## Install

In Claude Code, run:

```text
/plugin install agent-model-badge --marketplace biomashaohua/claude-inlaybits
```

Press `y` to add the marketplace and choose **User** for all projects.

Or install from a shell:

```sh
claude plugin install agent-model-badge --marketplace biomashaohua/claude-inlaybits
```

Reload plugins or restart Claude Code. To try a checkout instead, run `claude --plugin-dir ./mods/agent-model-badge` from the repository root. Use one method at a time.

## Read the badge

| Position | Letters |
| --- | --- |
| Model | `F` Fable, `O` Opus, `S` Sonnet, `H` Haiku, `I` inherited but unresolved |
| Effort | `l` low, `m` medium, `h` high, `x` xhigh, `M` max |

`-` means unknown. Two unknowns leave the original row untouched. A fork follows a known parent's requested tier. The badge does not identify a provider's backing model. Effort comes from the latest request that began receiving a response, falling back to the agent's configuration. It can change after launch. See [behavior](mods/agent-model-badge/README.md) and [compatibility](docs/compatibility.md).

## Manage an installation

Run the relevant command in a shell, then restart the session:

```sh
# Update
claude plugin marketplace update claude-inlaybits
claude plugin update agent-model-badge@claude-inlaybits

# Disable without uninstalling
claude plugin disable agent-model-badge@claude-inlaybits

# Remove
claude plugin uninstall agent-model-badge@claude-inlaybits
```

## Privacy

The mod stores only agent IDs and single-letter tiers in session state. It passes spawn events through without inspecting prompts, changing model selection, or saving summaries. No network calls, file scans, shell commands, environment lookups, additional model requests, or background processes. The host manages its own plugin downloads and cache.

[Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE)
