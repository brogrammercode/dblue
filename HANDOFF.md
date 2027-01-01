# Handoff

- Active plan: G3-DRAFT-01, authorized autonomous mode. G1, G2 and G3 approved.
- Local tasks DBL-T-001 through DBL-T-005 are verified. The owner confirmed both Google accounts work. DBL-T-006 awaits hosted preview validation.
- Branch strategy approved by the owner: `main` for development and hosted previews, `master` for default and production releases. The original staging commit `3d3a708` is preserved in `main` history. Production merge and deployment remain separately authorized.
- Hosted handoff: connect the three Vercel projects, set `master` as their Production Branch, and provide the three `main` preview hostnames.
- Production Neon was empty before applying foundation migration `20270101090000`. The API at `apidblue-one.vercel.app` returns 200 on both `/api/v1/health` and `/api/v1/bootstrap`. First-admin setup is available. The `main` Web rewrite targets this API only on `webdblue.vercel.app`. Release the rewrite through the normal production merge and verify same-origin routes afterward.
- After the owner connects the Vercel projects, link their actual hostnames to the stage-scoped rewrites, provision the isolated Neon target, and verify hosted routes, identity, and provider configuration. [README](README.md) and [test evidence](TEST_REPORT.md).
