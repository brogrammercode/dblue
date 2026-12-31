# Final Platform Tech Stack

| Decision | Platform baseline |
| --- | --- |
| Core stack | **TypeScript, Node.js 24 LTS, React with Next.js App Router, NestJS, and PostgreSQL.** |
| Architecture | **One web workspace and one versioned backend API.** Build the backend as a modular monolith. Each tool has its own screens, API module, business logic, and tables within the platform. |
| Repository | **One Git repository with pnpm workspaces.** Start with `apps/web` and `apps/api`. Add shared packages when both applications use them. |
| Hosting | **AWS for the hosted release.** Start development locally with Docker Compose for PostgreSQL. |

## Application and Data

| Layer | Technology | Role |
| --- | --- | --- |
| Runtime | TypeScript, Node.js 24 LTS | Use TypeScript across the web app and API. Pin the Node.js version consistently in local development, CI, and production. [Node.js release schedule](https://nodejs.org/en/about/previous-releases) |
| Web frontend | React, Next.js App Router, CSS Modules | Build the launcher, navigation, and open-app tabs in the shared shell. Give each tool its own route and screen layout. |
| App catalog | TypeScript registry | Register built-in tools with a stable ID, name, icon, and route. Use the registry to populate the launcher and look up app routes. |
| Backend | NestJS modules | Keep shared platform services and individual tool logic in separate modules within one deployable API. Access another module's functionality through an explicit interface. |
| API contract | REST over HTTPS, JSON, OpenAPI | Expose the shared API under `/api/v1`. Keep one documented contract and generate TypeScript client types from it. [OpenAPI Specification](https://spec.openapis.org/oas/latest.html) |
| Database | PostgreSQL, Amazon RDS for hosted environments | Use one PostgreSQL database with separate schemas for platform data and individual tools. Each module owns its tables. [Amazon RDS for PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_PostgreSQL.html) |
| Database access | Drizzle ORM and versioned SQL migrations | Keep schema definitions and migrations in Git. Apply migrations through a controlled deployment step. [Drizzle schemas](https://orm.drizzle.team/docs/schemas) |
| Identity and access | Amazon Cognito User Pools, OpenID Connect | Provide one sign-in across the workspace using the authorization code flow with PKCE. The API checks permissions and record ownership on protected operations. [Cognito authorization endpoint](https://docs.aws.amazon.com/cognito/latest/developerguide/authorization-endpoint.html) |

## Development and Hosting

| Layer | Technology | Role |
| --- | --- | --- |
| Local development | pnpm workspaces, Docker Compose | Run Next.js and NestJS locally and start PostgreSQL through Compose. |
| Code quality | TypeScript, ESLint, Prettier | Check types, enforce code rules, and format consistently across the repository. |
| Testing | Vitest, Playwright | Use Vitest for unit and API integration tests against PostgreSQL. Use Playwright for browser flows such as sign-in, navigation, and switching between apps. |
| Continuous integration | GitHub Actions | Run formatting, lint, type checks, tests, and production builds on pull requests. |
| Hosted runtime | Docker, Amazon ECS with Fargate | Deploy the web app and API as separate container services. [ECS with Fargate](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate.html) |
| Infrastructure and operations | AWS CDK in TypeScript, Amazon CloudWatch | Define infrastructure in code and collect service logs, metrics, and alarms. |

## Starting Scope

| Decision | What we do |
| --- | --- |
| First milestone | Build the shared shell, app registration, sign-in, one API endpoint, and the PostgreSQL migration workflow. Verify routing and access control before implementing individual tools. |
| Future infrastructure | Choose background jobs, file storage, dedicated search, and additional client runtimes when a platform requirement calls for them. |
