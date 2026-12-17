# Compatibility

The development baseline is Claude Code **2.1.348**, not a claim about the earliest supported version. The native test host checks event handling, not terminal painting. CI also checks `latest` separately as an advisory job.

The mod needs a terminal layout that draws `AgentRow` entries. It does not add rows for the main session, collapsed groups, or tasks without a row. Keep progress summaries enabled if you want live updates. A custom row body from another plugin takes priority. A measured row narrower than seven columns is left alone.

If a badge is missing, check `/plugin`, reload plugins and start a new agent with a known alias. A resumed session may lack the original launch record. If neither field is known, the unmodified row is intentional. The middle dot is U+00B7; its cell width depends on the terminal font and locale.
