# Plugin and block-pack system

- Packs are versioned, signed and sandboxed (WASM where code runs), each declaring permissions: network, files, secrets, Telegram scopes.
- A pack can add blocks, templates, export targets, tutorials and themes. A broken or malicious pack cannot crash or compromise the core.
- Custom block builder: users compose blocks into a new named block (macro) with its own icon, color and explanation — no code needed.
- Marketplace later: review, ratings, security scanning and reproducible builds for published packs.
