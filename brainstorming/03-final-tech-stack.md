# Final tech stack for v1

**TypeScript across the project, Next.js for the workspace, one NestJS API, and PostgreSQL for app data.** Start in a pnpm monorepo and deploy to AWS for the hosted release. Each tool owns its screens, API module, and database tables. Users share a launcher, sign-in, and one API endpoint.

| Layer | Selected technology |
| --- | --- |
| Language and runtime | TypeScript and Node.js 24 LTS. Use the latest patched 24.x release and pin it consistently in development, CI, and production. [Node.js release schedule](https://nodejs.org/en/about/previous-releases) |
| Web workspace | React with Next.js App Router and CSS Modules. Use shared components for navigation, tabs, and controls, with each tool owning its screens. |
| Backend | NestJS modular monolith. Expose a versioned REST API under `/api/v1` and use OpenAPI as the contract for the web app and future desktop client. [OpenAPI Specification](https://spec.openapis.org/oas/latest.html) |
| Database | PostgreSQL with Drizzle ORM and versioned SQL migrations. Use one database with separate schemas for the platform and each tool. Use Amazon RDS for hosted PostgreSQL. [Drizzle schemas](https://orm.drizzle.team/docs/schemas) · [Amazon RDS for PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_PostgreSQL.html) |
| Authentication | Amazon Cognito User Pools with OpenID Connect. Use the authorization code flow with PKCE. Enforce record and file access in the API. [Cognito authorization endpoint](https://docs.aws.amazon.com/cognito/latest/developerguide/authorization-endpoint.html) |
| Dictation | Browser microphone capture, private Amazon S3 for recordings, and Amazon Transcribe batch transcription. A separate Node.js worker uses pg-boss on PostgreSQL to track background jobs. [Amazon Transcribe input modes](https://docs.aws.amazon.com/transcribe/latest/dg/how-input.html) · [pg-boss](https://github.com/timgit/pg-boss) |
| Repository and local development | Git, pnpm workspaces, Docker Compose for local PostgreSQL, ESLint, and Prettier. |
| Testing and CI | Vitest for unit and API integration tests, Playwright for browser flows, and GitHub Actions for CI. |
| Hosted infrastructure | Docker containers on Amazon ECS with Fargate for the web app, API, and worker. Use AWS CDK in TypeScript for infrastructure and CloudWatch for logs and alarms. [ECS with Fargate](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate.html) |

## What makes this an industry-standard setup

Use HTTPS and OpenID Connect for sign-in and transport, OpenAPI for the shared API contract, SQL migrations for database changes, and containers for repeatable deployments. The frameworks and AWS services are our implementation choices. The interfaces give us a way to change a provider or add another client without reworking every tool.

## What we actually build first

Start with the workspace shell, sign-in, and Habit Tracker. Add S3, the worker, and Amazon Transcribe when building Dictation. Amazon Transcribe is the v1 provider choice. Before public release, test it with the languages and accents you expect, measure turnaround time on short recordings, and verify that its data handling fits the product.

The v1 plan assumes recording and editing in the browser. If system-wide Windows dictation becomes a launch requirement, add an Electron companion that uses the same API and validate the global shortcut and text insertion in your target apps. [Electron global shortcuts](https://www.electronjs.org/docs/latest/api/global-shortcut)
