# Seed of Affirmation | Antigravity handoff
Prepared 2 December 2026. Speak it. Grow it. Plant it.

## Windows quick start
1. Extract this ZIP into your existing Desktop/Antigravity Data folder. Open the folder containing AGENTS.md in Antigravity. Do not open only the HTML file.
2. Install Node.js 24 LTS and Git for Windows from their official websites; restart the IDE. In its PowerShell terminal run `node -v`, `npm -v`, `git --version`, `Get-Location`, `Get-ChildItem`.
3. Open reference/approved-mvp.html in Chrome or Edge. Read docs/01_PRODUCT.md through docs/05_TEST_RELEASE.md.
4. Optional baseline local server from the project root: `npx --yes http-server reference/prototype -p 8080 -c-1` (review npm package before approving installation). Open http://localhost:8080. Stop with Ctrl+C.
5. Initialize Git if not already present: `git init`, `git add .`, `git commit -m "Preserve approved MVP and project handoff"`. Configure your own Git identity if requested. Never commit credentials.
6. In Antigravity's agent panel select Planning mode if available. Paste prompts/01_AUDIT.md. Review its plan and baseline screenshots. Approve subsequent phases individually by pasting their files from prompts/ in numerical order. Do not run them all at once.
7. New application lives in app/. Run npm commands there after scaffolding, not in the reference folder. Reference files are immutable.

## Folder roles
- AGENTS.md: persistent workspace instructions, read first.
- docs/: product, visual system, architecture, roadmap, test/release criteria.
- reference/: original standalone HTML, original archive contents, user-provided images, previous preview screenshots. Original archive's index differs from standalone only by manifest/service-worker integration; both retained.
- prompts/: staged agent tasks, ready to paste in order.
- app/: empty placeholder for production implementation. This handoff is NOT a new production build.

No credentials, real cloud project, paid services, native builds or deployment are included. Use original visuals as inspiration; do not ship third-party images without rights. See docs/06_SOURCES.md for official reference links.
