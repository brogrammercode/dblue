# Handoff

- Active plan: G3-DRAFT-01, authorized autonomous mode. G1, G2 and G3 approved.
- Local tasks DBL-T-001 through DBL-T-005 are verified. The owner confirmed both Google accounts work. DBL-T-006 is blocked on publishing the local implementation to GitHub and the owner's Vercel connection.
- Staging release branch: `staging`, based on `3e19d81`. The owner authorized committing and pushing this branch. No production deployment authorization.
- Hosted handoff: once `staging` is published, the owner can connect the three Vercel projects and provide their assigned hostnames.
- After the owner connects the Vercel projects, link their actual hostnames to the stage-scoped rewrites, provision the isolated Neon target, and verify hosted routes, identity, and provider configuration. [README](README.md) and [test evidence](TEST_REPORT.md).
