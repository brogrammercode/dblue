# Final Platform Tech Stack on Free Tiers

| Decision | Platform baseline |
| --- | --- |
| Core stack | **React + TypeScript + Vite + Tailwind CSS for web and admin, NestJS for the shared API, and raw PostgreSQL on Neon Free.** |
| Hosting | **Vercel Hobby** for the web app, admin app, and NestJS API. This assumes personal, non-commercial use within Hobby limits. [Vercel Hobby terms](https://vercel.com/legal/terms) |
| Platform services | **Sign in with Google**, **Gmail SMTP** for outbound email, and **Firebase Cloud Messaging** for push notifications. |
| File storage and delivery | **Google Drive** for user uploads and **Cloudflare Free CDN** in front of Vercel for public web and admin assets. |
| Architecture | One **Turborepo monorepo**, two frontend deployments initially, and one shared REST API. Each tool owns its screens, backend module, and database tables. |

## Web, Admin, and Workspace

| Layer | Selected technology | How we use it |
| --- | --- | --- |
| Frontend and routing | React, TypeScript, Vite, React Router | Build static single-page apps in `apps/web` and `apps/admin`. Give tools direct URLs. Configure Vercel's SPA fallback so nested routes work on reload. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) |
| Styling and components | Tailwind CSS 4, `@tailwindcss/vite`, shadcn/ui, Lucide | Use Tailwind for both apps. Share theme tokens and reusable dialogs, menus, form controls, and icons through `packages/ui`. Build tool-specific screens inside their own feature modules. [Tailwind with Vite](https://tailwindcss.com/docs/installation/using-vite) · [shadcn/ui with Vite](https://ui.shadcn.com/docs/installation/vite) |
| Shared client state | Zustand | Use Zustand for open workspace tabs, the active tab, and sidebar preferences. Keep component-local state in React and shareable filters and navigation in the URL. |
| API data and caching | TanStack Query | Use TanStack Query for API data, loading states, and cache invalidation after updates. [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview) |
| Forms | React Hook Form and native form controls | Reuse form patterns across workspace and admin. Display field errors and keep API validation authoritative. Add TanStack Table when admin screens need sortable, filterable data grids. |
| Catalog and search | TypeScript app registry, PostgreSQL | Register app IDs, routes, icons, and categories in code. Store favorites and recent apps in PostgreSQL. Add PostgreSQL full-text search when the catalog needs server-side ranking. [PostgreSQL full-text search](https://www.postgresql.org/docs/current/textsearch-intro.html) |

## API, Data, and Platform Services

| Layer | Selected technology | How we use it |
| --- | --- | --- |
| API | NestJS, Node.js 24 LTS, REST, OpenAPI | Deploy `apps/api` as a Vercel Node.js Function. Use NestJS feature modules, request validation, and authorization guards. Document the shared `/api/v1` contract with `@nestjs/swagger` and generate TypeScript client types for both frontends. [NestJS on Vercel](https://vercel.com/docs/frameworks/backend/nestjs) · [Node.js 24 on Vercel](https://vercel.com/changelog/node-js-24-lts-is-now-generally-available-for-builds-and-functions) |
| Validation and API errors | NestJS `ValidationPipe`, `class-validator`, `class-transformer`, exception filters | Validate request bodies and query parameters at the API boundary. Return consistent error codes and field errors so both frontends can handle them. |
| PostgreSQL | Neon Free, `pg` (`node-postgres`) | Write parameterized SQL directly through `pg`. Keep database access and transaction boundaries in NestJS modules. Use Neon's pooled connection for API requests and a direct connection for migrations. [Neon connection pooling](https://neon.com/docs/connect/connection-pooling) |
| Schema and migrations | PostgreSQL schemas, dbmate, versioned `.sql` files | Keep platform and tool tables in dedicated schemas within one database. Run migrations as an explicit release step with a separate migration credential. Every schema change is reviewable in Git. [dbmate](https://github.com/amacneil/dbmate) |
| Sign-in and sessions | Google Identity Services, `google-auth-library`, PostgreSQL-backed sessions | Request basic identity scopes. Verify Google ID tokens on the API and link users by Google's stable `sub` value. Issue a secure, HTTP-only session cookie and enforce admin roles in the API. [Google token verification](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token) |
| Browser-to-API routing | Vercel rewrites | Proxy `/api/*` from each frontend origin to the same NestJS deployment. Apply the API rewrite before the SPA fallback. Keep authenticated responses uncached, check origins on state-changing requests, and use stable frontend URLs for Google sign-in and push testing. [Vercel rewrites](https://vercel.com/docs/routing/rewrites) |
| Permissions and API protection | NestJS guards, PostgreSQL roles and ownership checks, Helmet, Vercel Firewall | Enforce user and admin permissions on protected routes. Use least-privilege database roles and security headers on the frontends and API. Set rate limits for login and notification endpoints within Hobby limits. [Vercel Firewall limits](https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing) |
| Admin audit trail | PostgreSQL audit records | Record the actor, action, affected record, and timestamp for privileged changes. Keep audit records separate from application logs and restrict who can read them. |
| Email | Gmail SMTP, Nodemailer | Send low-volume transactional mail from the NestJS API using `smtp.gmail.com` over TLS on port `465`. Use a dedicated Gmail account with 2-Step Verification and an app password stored in Vercel. Set timeouts and await the send within the function request. [SMTP on Vercel](https://vercel.com/kb/guide/sending-emails-from-an-application-on-vercel) · [Google app passwords](https://support.google.com/accounts/answer/185833) |
| Push notifications | Firebase Cloud Messaging on Spark, Firebase Web SDK, Firebase Admin SDK | Request permission in the browser and use an HTTPS service worker to receive push. Store device tokens in PostgreSQL under the signed-in account. Send through FCM from NestJS using server-side credentials. [FCM pricing](https://firebase.google.com/products/cloud-messaging) · [FCM web setup](https://firebase.google.com/docs/cloud-messaging/web/get-started) |

## File Storage and Access

| Requirement | Selected technology | How we use it |
| --- | --- | --- |
| File storage and ownership | Google Drive API v3, user-owned Drive storage | Store uploads in the Google Drive account the user connects. Keep the Drive file ID, platform account ID, and app metadata in PostgreSQL. |
| Drive authorization | Google Identity Services, OAuth `drive.file` scope | Ask for Drive access when the user first uploads or attaches a file. Use a short-lived browser access token kept in memory, and prompt again when access expires or is revoked. [Drive OAuth scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) · [Google browser token flow](https://developers.google.com/identity/oauth2/web/guides/use-token-model) |
| Uploads and downloads | Direct browser-to-Drive requests, resumable uploads | Send the file directly to Drive so the upload stays outside Vercel Function body limits. Use resumable uploads for larger files or unstable connections. Download through the authorized Drive session or open the file in Drive. [Drive uploads](https://developers.google.com/workspace/drive/api/guides/manage-uploads) · [Vercel Function limits](https://vercel.com/docs/functions/limitations) |
| Access and file lifecycle | Drive permissions, NestJS authorization | Check ownership of file records in the API and rely on Drive permissions for access to the file itself. Keep uploads private by default. Show a reconnect or missing-file state when the user revokes access or removes a file in Drive. Distinguish unlinking a file in the workspace from deleting it in Drive. |

## CDN, DNS, and Delivery

| Requirement | Selected technology | How we use it |
| --- | --- | --- |
| CDN | Cloudflare Free, proxied DNS, Vercel origin | Add the web and admin custom hostnames to their Vercel projects and proxy their DNS records through Cloudflare. Vercel continues to host and deploy the apps and API. [Cloudflare proxy configuration](https://developers.cloudflare.com/dns/proxy-status/) · [Vercel reverse proxy setup](https://vercel.com/docs/security/reverse-proxy) |
| Domains and HTTPS | An existing custom domain, Cloudflare DNS and TLS, Vercel origin certificates | Use stable hostnames such as `app.example.com` and `admin.example.com`. Validate each hostname on Vercel, use Cloudflare **Full (strict)** TLS, and allow Vercel's certificate-validation path through without redirects or caching. Register the public origins for Google sign-in and FCM as needed. Use `vercel.app` for previews and initial development until a custom domain is available. [Vercel custom domains](https://vercel.com/docs/domains/working-with-domains/add-a-domain) · [Cloudflare Full (strict)](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/) |
| Static caching | Vite content-hashed assets and Cloudflare Cache Rules | Enable edge caching for versioned public assets such as hashed JS, CSS, fonts, and images. Respect the origin's cache headers. Bypass Cloudflare cache for SPA HTML and the push service worker so clients pick up new releases. [Cloudflare Cache Rules](https://developers.cloudflare.com/cache/how-to/cache-rules/) |
| API and private data | Cloudflare cache bypass, Vercel rewrites, `Cache-Control: private, no-store` | Bypass Cloudflare cache for `/api/*`, including sign-in and admin API traffic. Keep authenticated responses and private file metadata out of shared caches. Downloads stay permission-gated in Google Drive. |
| Load performance | Route-level code splitting, optimized static assets, regional API placement | Split tool screens into lazy-loaded bundles, ship appropriately sized images, and choose a Vercel Function region close to the Neon database. [Vercel Function regions](https://vercel.com/docs/functions/limitations) |

## Development and Release

| Layer | Selected technology | How we use it |
| --- | --- | --- |
| Package manager | pnpm workspaces | Install dependencies, link internal packages, and maintain a single dependency lockfile. Turborepo uses those workspace relationships to decide which tasks to run. [Turborepo dependency management](https://turborepo.dev/docs/crafting-your-repository/managing-dependencies) |
| Source and deployment | Git, personal GitHub repository, Vercel Git integration | Connect each app directory as its own Vercel project in the same repository. Add future frontend deployments only when they need their own entry point. Vercel Hobby excludes private repositories owned by GitHub organizations. [Vercel monorepos](https://vercel.com/docs/monorepos) · [Vercel Git limits](https://vercel.com/docs/git) |
| Task orchestration | Turborepo, pinned in the root workspace | Run builds, lint, type checks, and deterministic unit tests through the Turbo task graph. Build shared packages before apps that import them. Keep one root `turbo.json` and one pnpm lockfile. [Turborepo tasks](https://turborepo.dev/docs/crafting-your-repository/configuring-tasks) |
| Build cache | Turborepo local cache and Vercel Remote Cache | Reuse deterministic task outputs and logs across trusted development, CI, and Vercel builds when their inputs and cache scopes match. Cache build artifacts such as `dist/`. Run database migrations, live integration and browser tests, and deployment checks every time those steps are invoked. [Vercel Remote Cache](https://vercel.com/docs/monorepos/remote-caching) |
| Development and CI | Vite and NestJS dev servers, ESLint, Prettier, GitHub Actions Free | Run formatting, lint, type checks, tests, and production builds on pull requests. Use Vercel remote caching for Turbo tasks on Vercel and configure trusted GitHub Actions jobs for external cache access. Use local-only caching on untrusted runs. Keep preview and live databases and secrets separate. [Remote Cache in external CI](https://vercel.com/docs/monorepos/remote-caching/external-ci-cd) |
| Testing | Vitest, React Testing Library, Playwright, axe-core | Test frontend components and API behavior against a test database. Cover sign-in, admin access, routing, and account isolation. Check keyboard navigation manually and run automated accessibility checks on shared flows. |
| Logs and health | NestJS JSON logger, request IDs, Vercel Runtime Logs, Neon Console | Correlate errors by request ID, expose a minimal API health endpoint, and monitor function failures and database usage. Keep credentials, session tokens, and notification contents out of logs. |
| Secrets and recovery | Vercel environment variables, `pg_dump`, `pg_restore` | Store database, SMTP, and Firebase credentials on the server. Keep encrypted database exports outside Git and rehearse restoring one to a test database. [PostgreSQL export tooling](https://www.postgresql.org/docs/current/app-pgdump.html) |
| First milestone | Web shell, admin shell, sign-in, and database migrations | Deploy the three projects and verify direct routes, sign-in, and admin access. Then test one email and one browser push on the deployed stack before relying on either channel. |
| Delivery checks | Browser DevTools, Playwright, Cloudflare response headers | Verify HTTPS and SPA deep links through the public hostnames. Use `CF-Cache-Status` to check that repeat requests for versioned assets can hit the cache and that API routes bypass it. Verify fresh HTML after a deployment and test private file access with another account. |

## Add When the Platform Needs It

| Capability | Free-tier choice | When to use it |
| --- | --- | --- |
| Scheduled maintenance | Vercel Cron Jobs on Hobby, protected NestJS endpoint | Add for daily cleanup, such as removing expired sessions. Make each run safe to repeat and plan for Hobby's daily cadence and flexible start time. [Vercel Cron limits](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs) |

## Free-Tier Boundaries

| Service | What affects the platform |
| --- | --- |
| Vercel Hobby | Usage caps apply. Use the included `vercel.app` domains for previews and development. A commercial launch requires revisiting the hosting plan. Keep API work bounded by function duration and payload limits. [Vercel pricing](https://vercel.com/pricing) · [Function limits](https://vercel.com/docs/functions/limitations) |
| Vercel Remote Cache | Available on Hobby under fair-use limits. Cache misses are expected when inputs change, artifacts expire, or scopes differ across jobs. Treat Cloudflare CDN caching and application data caching as separate runtime concerns. [Remote Cache usage and scope](https://vercel.com/docs/monorepos/remote-caching) |
| Cloudflare Free | DNS and CDN are free on a domain you control. The public Cloudflare setup requires a custom domain. Reuse an existing one to avoid a new registration cost. [Cloudflare DNS pricing](https://developers.cloudflare.com/dns/faq/) · [Cloudflare Free Cache Rules](https://developers.cloudflare.com/cache/how-to/cache-rules/) |
| Neon Free | Storage, compute, and transfer quotas apply. Hitting the storage cap can block writes. Exhausting compute or transfer can pause database access until the quota resets. [Neon Free limits](https://neon.com/docs/introduction/plans) |
| Gmail SMTP | Personal Gmail enforces sending limits and can temporarily block sends. Keep email volume low and test delivery from the deployed API. [Gmail sending limits](https://support.google.com/mail/answer/22839) |
| Firebase Spark | FCM has no usage charge. Use Spark for push and keep paid Firebase products outside the baseline. [Firebase pricing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) |
| Google Drive | A free personal Google account has up to 15 GB shared across Drive, Gmail, and Photos. Use the no-cost Drive API Standard Tier and handle quota errors and full accounts in the upload UI. [Google account storage](https://support.google.com/drive/answer/6374270) · [Drive API tiers and quotas](https://developers.google.com/workspace/drive/api/guides/quotas) |
