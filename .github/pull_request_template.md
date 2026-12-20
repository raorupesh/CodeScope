## Summary

<!-- What changes, and why. Link the issue: "Closes #123". -->

## Requirements and design

<!-- Which requirements does this add or change (BR-, FR-, NFR- IDs)? New ADR? Threat model change? Write "none" if not applicable. -->

## Testing

<!-- How you verified it: tests added, commands run, platforms, manual UI cases (TC-UI-…). -->

## Checklist (Definition of Done)

- [ ] Builds without warnings; tests pass locally
- [ ] New behavior has tests; a bug fix has a regression test that failed before the fix
- [ ] SRS and traceability matrix updated if behavior or interfaces changed
- [ ] ADR added for a significant design decision; threat model updated for a trust-boundary change
- [ ] README / LLD updated if a CLI option or API response changed
- [ ] `CHANGELOG.md` entry under `[Unreleased]` for user-visible changes
- [ ] Diagrams re-rendered (`node tools/render_docs_images.mjs`) if a source in `docs/diagrams/` changed
