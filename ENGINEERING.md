# CodeScope: engineering guide

## Business requirements

Developers need to locate literal text and navigate definitions across a changing source tree.

**Required outcome**: Return exact matching lines and avoid stale results after an incremental update.

**Acceptance scenario**: Index two files containing the same term. Remove it from one file, refresh and compare results with a direct text search over both files.

## Architecture

```mermaid
flowchart LR
    A["Source files"] ==> B["Trigram postings"] ==> C["Candidate intersection"] ==> D["Literal verification"] ==> E["REST results"]
```

**Implementation and design references**: [src/ingest_pipeline.cpp](src/ingest_pipeline.cpp) · [src/query_engine.cpp](src/query_engine.cpp) · [docs/README.md](docs/README.md) · [docs/requirements/BRD.md](docs/requirements/BRD.md)

**Design tradeoff**: A trigram match alone can be a false positive. Verify the original string before displaying each hit.

## Software development lifecycle

This is a proposed change and release process. The checks below are acceptance criteria, not a historical test report.

1. **Plan**: Record the affected user journey and a reproducible example of the current behavior. Use the acceptance scenario above as the starting point.
2. **Design**: Identify the boundary that changes in the diagram. Describe the input, expected result and failure behavior before changing the implementation.
3. **Build**: Keep the change and its fixture together. Update the linked reference if the observable behavior changes.
4. **Verify**: Build with CMake, run CTest and compare a fresh index with a refreshed index on the same fixture tree.
5. **Release and maintain**: Record the revision, environment and observed results. Recheck the acceptance scenario after publication. If it regresses, restore the last verified revision and attach the failing example to the follow-up issue.

## Future enhancements

These proposals are outside the current release commitment.

* **Next**: Add a query explanation view showing candidate counts after each posting list.
* **Later**: Measure index build time and memory on a fixed public corpus across releases.

## Reuse

The [MIT license](LICENSE) covers original contributions by Rupeshwar Rao. Other contributors retain their rights. Third-party code, course materials, datasets, media and dependencies remain subject to their respective terms.
