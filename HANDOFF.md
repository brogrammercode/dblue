# Handoff

- Active plan: G3-DRAFT-01, authorized autonomous mode. G1, G2 and G3 approved.
- Local tasks DBL-T-001 through DBL-T-005 are verified. The owner confirmed both Google accounts work. DBL-T-006 awaits hosted preview validation.
- Branch strategy approved by the owner: `main` for development and hosted previews, `master` for default and production releases. The original staging commit `3d3a708` is preserved in `main` history. Production merge and deployment remain separately authorized.
- Hosted handoff: connect the three Vercel projects, set `master` as their Production Branch, and provide the three `main` preview hostnames.
- API deployment retry: the pnpm override passed on `7290c45`, then Vercel failed to detect the NestJS entry point. `main` at `8c0d92f` imports NestJS directly in `src/main.ts`, pins Node 24 in the API manifest, and includes the install command. Validate that revision in a `main` Preview using the [API settings in the README](README.md#staging). Check the hosted build log and request `/api/v1/health` after a successful build.
- After the owner connects the Vercel projects, link their actual hostnames to the stage-scoped rewrites, provision the isolated Neon target, and verify hosted routes, identity, and provider configuration. [README](README.md) and [test evidence](TEST_REPORT.md).
