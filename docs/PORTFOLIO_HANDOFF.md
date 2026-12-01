# Portfolio Handoff

This repository produces **self-contained HTML/CSS/JS case-study packages**, not a second portfolio CMS.

- Run npm run build after project review, then inspect dist/<slug>/ and dist/<slug>.zip.
- Each package has index.html with local css/, js/ and assets/ as applicable.
- Use the existing portfolio's HTML package import, with the requested route from project.json.
- Keep CSS scoped, avoid host-page assumptions and do not add uncontrolled third-party scripts.
- Validate after importing. This repository does not deploy or modify the live portfolio.
- Publishing and integration require explicit approval. Include handoff, provenance and QA notes.
