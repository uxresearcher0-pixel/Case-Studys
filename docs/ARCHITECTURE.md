# Architecture

A lightweight, static content production monorepo:

Intake → Evidence → Plan → Approval → (Optional approved redesign) → Showcase → QA → ZIP → Portfolio CMS

No database or paid AI API is necessary in the initial setup. GitHub stores versioned instructions, sources permitted for publication, individual project workspaces and review history.

- projects/<slug>/ holds narrative/evidence/approved redesign and showcase
- scripts/validate.mjs checks metadata, required files and public readiness
- scripts/build.mjs copies publishable showcases to dist/ and zips them
- scripts/preview.mjs previews dist/ on local loopback
- GitHub Actions validates and builds on pull requests

Build outputs are not automatically published. Future gallery or CMS integration is optional, not part of MVP.
