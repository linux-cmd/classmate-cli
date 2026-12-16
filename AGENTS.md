# ClassMate engineering

- Read BUILD_STATUS.md first. Keep the command engine shared by Ink and one-shot mode.
- Run npm run build before npm run check and npm test. Tests import dist. Format changed files with Prettier.
- Keep the DevKit in the ignored pinned checkout. Review its license and public API before changing the pin. Never add credential fallbacks, implicit provider changes or API billing.
- Validate model output and restored metadata. Use parameterized SQL and atomic writes for learning evidence. Preserve old databases with explicit migrations.
- Never execute generated programs. Treat imports, snippets and model output as untrusted. Keep test data, exports and authentication outside Git.
- Document mocked versus live results separately. Update BUILD_STATUS.md for handoff.

