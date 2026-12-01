# Case Studies Studio

A dedicated repository for producing **UX case studies**, **accessibility audit case studies**, and **portfolio-ready showcases**, with **optional evidence-driven redesigns**.

## Scope
- Inspect source projects, Figma, code, screenshots, documentation, and other authorized materials.
- Produce evidence-based narratives, interactive static case studies, accessible visualizations, and standalone ZIP packages.
- When warranted, propose redesigns; keep the original-state evidence intact and label concepts accurately.
- Export case studies for the existing portfolio CMS. **Do not modify or replace the live portfolio.**

## Workflow
**UNDERSTAND → INSPECT → DOCUMENT → PLAN → APPROVAL → EXECUTE → VALIDATE → PACKAGE → HANDOFF.**

See [AGENTS.md](AGENTS.md) and [docs/WORKFLOW.md](docs/WORKFLOW.md).

## Quick start
1. Copy `projects/_template/` to `projects/<slug>/`.
2. Complete `project.json`, `discovery.md`, and the evidence register.
3. Propose a TOC, visuals, and optional redesign scope; obtain approval.
4. Produce `showcase/index.html`, `showcase/css/style.css`, `showcase/js/main.js`.
5. Run `npm run validate`, `npm run build`, then inspect `dist/<slug>.zip`.

Only project entries explicitly marked `publishable: true` can be packaged.

## Commands
```bash
npm run validate
npm run build
npm run preview
```

Node.js 20+ is recommended; Python 3 is used by the ZIP exporter. No database, secrets, paid AI services, or production deployment is required for the initial environment.

## Repository layout
- `AGENTS.md` — cross-agent rules
- `CLAUDE.md` — Claude Code entry point
- `docs/` — operating workflow, accessibility, redesign and QA standards
- `templates/` — project brief, TOC, finding, handoff templates
- `projects/` — each independent case-study workspace
- `scripts/` — validation, packaging, preview
- `.github/workflows/` — CI
- `dist/` — generated standalone packages (ignored)

## Non-negotiable
Never fabricate interviews, user metrics, compliance claims, testing or outcomes. Never expose protected employer data, secrets or PHI. Obtain approval for redesign and publication. Separate **original project**, **documented findings**, **proposed redesign**, and **shipped outcomes**.
