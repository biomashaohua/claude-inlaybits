# Changelog

## Agent Model Badge 0.1.1 — 2026-12-20

- Resolve agent tiers from live requests, current models, and launch evidence, including agents with no explicit model override.
- Read the four configured model defaults once per plugin load. Shared IDs use the highest matching tier (F > O > S > H). An unavailable default no longer prevents other lookups.

## Agent Model Badge 0.1.0 — 2026-12-17

- Add Agent Model Badge to the InlayBits marketplace. Terminal agent rows show the requested model tier and reported or configured effort alongside the live summary.
