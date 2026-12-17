# Agent Model Badge

Adds a short prefix such as `[O·x]` to the native terminal agent row. It keeps the live summary and controls intact. Install from the `claude-inlaybits` marketplace or run `claude --plugin-dir .` from this folder. No configuration or external runtime is needed.

- The first letter is the requested alias: Fable, Opus, Sonnet or Haiku. The mod remembers it by agent ID at launch, before provider mapping. It never infers a tier from a backend ID.
- Forks and explicit inheritance use the recorded parent tier, including through nested forks. `I` means inheritance is certain but the original tier is not, for example a fork from the main session. An omitted alias alone does not prove inheritance.
- The second letter is the latest reported effort, or the configured effort when unavailable: `l` low, `m` medium, `h` high, `x` xhigh, `M` max. A configured value does not prove it was sent. Numeric budgets are not converted.
- Missing values appear as `-`. A row with no usable information stays unchanged. Hidden rows, custom bodies, and other surfaces are not modified.

Only the alias letter is stored per agent in session state. No prompts or summaries are logged. The mod does not request additional inference or change the model or effort.
