# Handoff

- Active plan: G3-DRAFT-01, authorized autonomous mode. G1, G2 and G3 approved.
- Local tasks DBL-T-001 through DBL-T-005 are verified. The owner confirmed both Google accounts work. DBL-T-006 is blocked on publishing the local implementation to GitHub and the owner's Vercel connection.
- Branch strategy approved by the owner: `main` for development and hosted previews, `master` for default and production releases. The original staging commit `3d3a708` is preserved in `main` history. Production merge and deployment remain separately authorized.
- Hosted handoff: connect the three Vercel projects, set `master` as their Production Branch, and provide the three `main` preview hostnames.
- API deployment retry: the owner reported an `npm install` failure on `master` at `7290c45`. Use the [API install override in the README](README.md#staging) for that revision. The checked-in equivalent is prepared locally in `apps/api/vercel.json` for a future approved release. Verify the hosted log and request `/api/v1/health` after a successful build.
- After the owner connects the Vercel projects, link their actual hostnames to the stage-scoped rewrites, provision the isolated Neon target, and verify hosted routes, identity, and provider configuration. [README](README.md) and [test evidence](TEST_REPORT.md).
