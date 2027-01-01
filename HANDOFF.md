# Handoff

- Active plan: G3-DRAFT-01, authorized autonomous mode. G1, G2 and G3 approved.
- Local tasks DBL-T-001 through DBL-T-005 are verified. The owner confirmed both Google accounts work. DBL-T-006 awaits hosted preview validation.
- Branch strategy approved by the owner: `main` for development and hosted previews, `master` for default and production releases. The original staging commit `3d3a708` is preserved in `main` history. Production merge and deployment remain separately authorized.
- Hosted handoff: connect the three Vercel projects, set `master` as their Production Branch, and provide the three `main` preview hostnames.
- Production Neon has foundation migration `20270101090000`. The API at `apidblue-one.vercel.app` returns 200 for health and bootstrap. The Web production rewrite is released. Admin's `/api/v1/me` returned Vercel `NOT_FOUND` at `admindblue.vercel.app`. The Admin production rewrite targets the same API and must be verified after release. First-admin setup is available once the Admin rewrite is live.
- After the owner connects the Vercel projects, link their actual hostnames to the stage-scoped rewrites, provision the isolated Neon target, and verify hosted routes, identity, and provider configuration. [README](README.md) and [test evidence](TEST_REPORT.md).
