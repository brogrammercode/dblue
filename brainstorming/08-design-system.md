# Dblue Design System

This is the living design system for Web and Admin. **Standing rule:** every visual or component change across Web, Admin, and `@dblue/ui` must update this document in the same change so it always reflects the live UI exactly.

## Reference direction

Neutral monochrome light-mode SaaS design inspired by the centered auth card reference (`Signup UI with Multiple Auth Options`): crisp cool-gray canvas with a subtle faded square grid, pure white bordered cards with `16px` corners and soft elevation, a lightly tinted `#F8F8F8` card footer strip, **Inter** typography, crisp `40px` / `9px`-radius bordered inputs, matching `40px` / `9px`-radius `#FFFFFF` outline buttons, and flat solid `#18181B` primary buttons (no 3D gradient or bevel).

## Color & surface tokens

Defined in [theme.css](../packages/ui/src/theme.css).

| Role | Token | Value |
| --- | --- | --- |
| App & auth canvas | `--color-canvas`, `--color-auth-canvas` | `#F4F5F7` |
| Auth background grid | `--color-auth-grid` | `#E3E5E9` (`48px` square grid, radial vignette mask) |
| Card surface | `--color-surface` | `#FFFFFF` |
| Card footer strip | `--color-auth-footer` | `#F8F8F8` |
| Footer & divider hairline | `--color-auth-footer-border` | `#EEEEEE` |
| Primary text | `--color-text` | `#111113` |
| Secondary text | `--color-text-secondary` | `#52525B` |
| Muted / helper text | `--color-text-muted` | `#5E6470` (WCAG AA `>5.4:1` on `#F4F5F7`) |
| Placeholder text | `--color-placeholder` | `#A1A1AA` |
| Default border | `--color-border` | `#EAECEE` |
| Input & outline border | `--color-input-border`, `--color-btn-outline-border` | `#E6E6E6` |
| Strong border | `--color-border-strong` | `#D4D4D8` |
| Hover / pressed / selected | `--color-hover`, `--color-pressed`, `--color-selected` | `#F2F3F5`, `#E8EAED`, `#ECEEF1` |
| Primary accent (links, active states, completed cells) | `--color-primary` | `#18181B` |
| Focus ring | `--color-focus` | `#275BB5` |
| Danger surface / text | `--color-danger-bg`, `--color-danger-fg` | `#FCE8E7`, `#9A2925` |
| Skeleton | `--color-skeleton` | `#E9EBEE` |

## Typography

| Role | Spec |
| --- | --- |
| Sans font | `Inter Variable` (`@fontsource-variable/inter`) |
| Mono font | `IBM Plex Mono` (`400`, `500`) |
| Page H1 (authenticated) | `28px/34px`, weight `600`, tracking `-0.025em` |
| Auth card H1 | `18px/24px`, weight `600`, tracking `-0.02em` |
| Body | `14px/21px`, weight `400`, antialiased |
| Auth subtitle / footer | `13px/20px`, weight `400`, `#5E6470` |
| Field labels | `13px/16px`, weight `500`, `#18181B` |
| Input text | `13.5px`, `#111113`, placeholder `#A1A1AA` |
| Divider label (`OR`) | `11px`, weight `500`, uppercase, tracking `0.04em`, `#A1A1AA` |

## Shared components

### Buttons

| Variant | Spec |
| --- | --- |
| Primary (`variant="primary"`) | `min-h-10` (`40px`, matching inputs), `rounded-[9px]`, flat solid `#18181B` fill (hover `#27272A`, pressed `#09090B`), white `13.5px/20px` weight `500` text, no gradient or inner bevel, outer shadow `0 1px 2px rgba(15,18,25,0.22)`. |
| Secondary / outline (`variant="secondary"`) | `min-h-10` (`40px`, matching inputs), `rounded-[9px]`, `#FFFFFF` fill, `1px solid #E6E6E6` border, `#111113` `13.5px/20px` weight `500` text, subtle `0 1px 2px rgba(0,0,0,0.02)` shadow matching inputs. Hover `#F9FAFB` with `#D9D9D9` border. |
| Ghost (`variant="ghost"`) | `min-h-10` (`40px`), `rounded-[9px]`, `13.5px/20px` weight `500`, `#52525B`, hover `#F2F3F5` / `#111113`. |
| Google sign-in (`GoogleButton`) | Full-width `variant="secondary"` button with the official multicolor Google `G` mark (`18px`) and centered `Continue with Google` label. Triggers the server-side OpenID Connect flow (`POST /api/v1/auth/google/start`). |
| Heatmap day (`variant="day"`) | `14px` square cell (`rounded-sm`), `#F8F8F8` incomplete, `--color-primary` (`#18181B`) complete. |

### Inputs (`InputField`)

- Persistent top label (`13px/16px`, weight `500`, `#18181B`), `6px` gap to input.
- `h-10` (`40px`), `rounded-[9px]`, `1px solid #E6E6E6`, `#FFFFFF` fill, `shadow-[0_1px_2px_rgba(0,0,0,0.02)]`.
- Password inputs (`type="password"`) automatically render an accessible trailing eye / eye-off visibility toggle inside the field.

### Auth card (`AuthLayout`)

- Centered single column (`max-w-[436px]`) over `#F4F5F7` canvas with radial-masked `48px` `#E3E5E9` grid (no colored glow).
- `rounded-[16px]`, `1px solid #EAECEE`, `#FFFFFF` surface, `shadow-[0_1px_3px_rgba(0,0,0,0.03),0_12px_32px_-16px_rgba(0,0,0,0.09)]`.
- Centered monochrome brand chip (`rounded-[8px]`, `1px solid #EAECEE`, subtle shadow), centered `18px` title, centered `13px` subtitle.
- Optional footer strip: `bg-[#F8F8F8]`, `border-t border-[#EEEEEE]`, `px-6 py-4` (desktop `px-7`), centered `13px` muted text.

### Web and Admin auth states

| App | State | Content |
| --- | --- | --- |
| Web | Sign-in available | `GoogleButton` + footer: `Invite-only workspace. Ask your admin for access.` |
| Web | Platform setup required | Explain that first-time setup happens in Admin. |
| Admin | First-time setup | `Google client ID`, `Google client secret`, `Allowed origins`, `One-time setup secret` (with visibility toggles), flat `#18181B` `Continue to Google` submit + footer: `First-time setup closes automatically after completion.` |
| Admin | Setup complete | `GoogleButton` + footer: `Admin access is restricted to approved accounts.` |
| Both | Loading or error | Stable layout, shaped skeletons during initial load, circular spinner during pending actions, inline `Alert` (`#FCE8E7` / `#9A2925`) with fixed safe error messages. |

The [Web rulebook](07-web-rulebook.md) governs component reuse, loading, and state behavior.
