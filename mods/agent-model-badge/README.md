# Agent Model Badge

Adds a short prefix such as `[O·x]` to the native terminal agent row. It keeps the live summary and controls intact. Install from the `claude-inlaybits` marketplace or run `claude --plugin-dir .` from this folder. No configuration or external runtime is needed.

- The first letter is the logical tier: Fable, Opus, Sonnet or Haiku. The first recognized model wins: latest answered request, current agent model, resolved launch model, then requested alias. A fallback can change the badge.
- Provider IDs are matched exactly against `ANTHROPIC_DEFAULT_FABLE_MODEL`, `ANTHROPIC_DEFAULT_OPUS_MODEL`, `ANTHROPIC_DEFAULT_SONNET_MODEL` and `ANTHROPIC_DEFAULT_HAIKU_MODEL`. Reload the mod after changing these variables. When multiple tiers share an ID, the highest configured tier wins (F > O > S > H), even if a lower tier was requested. Native Claude IDs and aliases are also supported.
- Forks and explicit inheritance can use the parent's effective model or recorded tier. `I` appears only when inheritance is confirmed and no tier is known. An omitted alias alone does not prove inheritance.
- The second letter is the latest reported effort, or the configured effort when unavailable: `l` low, `m` medium, `h` high, `x` xhigh, `M` max. A configured value does not prove it was sent. Numeric budgets are not converted.
- Missing values appear as `-`. A row with no usable information stays unchanged. Hidden rows, custom bodies, and other surfaces are not modified.

Only the launch tier letter is stored per agent in session state. No prompts or summaries are logged. The mod does not request additional inference or change the model or effort.
