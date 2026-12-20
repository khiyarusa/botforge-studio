# Deployment and observability

- One-click paths: run locally, Docker, VPS over SSH with systemd, and templates for common PaaS hosts; webhook wizard with domain/SSL checks; BotFather token wizard with live `getMe` validation.
- Generated bots ship structured logging, metrics, optional OpenTelemetry tracing, error reporting hooks and an admin panel (web) with users, orders, broadcasts and health.
- Broadcasts are segmented, rate-limited, resumable and measured; feature flags and A/B tests are blocks, not code.
- Backups: scheduled database + project backups, restore drills in the simulator, export/import of everything in open formats.
- Updates: studio auto-update from GitHub Releases; generated bots get a safe update path that never overwrites user data or secrets.
