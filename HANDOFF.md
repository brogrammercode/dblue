# Handoff

- Active plan: G3-DRAFT-01, authorized autonomous mode. G1, G2 and G3 approved.
- Local tasks DBL-T-001 through DBL-T-005 are verified. The owner confirmed both Google accounts work. DBL-T-006 awaits hosted preview validation.
- Branch strategy approved by the owner: `main` for development and hosted previews, `master` for default and production releases. The original staging commit `3d3a708` is preserved in `main` history. Production merge and deployment remain separately authorized.
- Hosted handoff: connect the three Vercel projects, set `master` as their Production Branch, and provide the three `main` preview hostnames.
- The owner supplied `apidblue-one.vercel.app` as the API Production domain. Direct health returned 200, and `/api/v1/me` returned the expected 401 without a session. The Web rewrite in `apps/web/vercel.json` targets this API only on `webdblue.vercel.app`. Production `/api/v1/bootstrap` returns 500 directly on the API. Check the API runtime logs before approving a production release and verify the same-origin endpoints after deployment.
- After the owner connects the Vercel projects, link their actual hostnames to the stage-scoped rewrites, provision the isolated Neon target, and verify hosted routes, identity, and provider configuration. [README](README.md) and [test evidence](TEST_REPORT.md).
