# Dblue Web Design System

This is the living design system for Web and Admin. Each new reference updates the relevant screen specification. The first reference covers authentication. Other screens will be documented as their references arrive.

## Authentication reference

| Reference | Screen | Design direction |
| --- | --- | --- |
| Centered sign-up card reference | Web and Admin authentication | Light canvas, compact centered card, soft border and shadow, and subtle background grid. |

Dblue uses a blue-gray canvas with a mint glow, a faint square grid, and its own mark at the top of the card. Keep the card centered and the heading and form labels left-aligned.

## Shared button system

All platform-owned buttons across Web and Admin share the crisp rounded reference style:

| Variant | Spec |
| --- | --- |
| Primary (`variant="primary"`) | `min-h-11` (`44px`), `rounded-[9px]`, white text, `14px/20px` Instrument Sans weight `500`, vertical dark gradient (`#32353f` → `#23262f` → `#11141c`), `1px solid #0e1017` border, inner top highlight `inset 0 1px 0 rgba(255,255,255,0.14)`, subtle drop shadow `0 1px 2px rgba(15,18,25,0.22)`. |
| Secondary / outline (`variant="secondary"`) | `min-h-10` (`40px`), `rounded-[9px]`, `#FFFFFF` fill, `1px solid #E6E6E6` border, `#142438` text weight `500`, subtle shadow `0 1px 2px rgba(0,0,0,0.03)`. Hover `#F9FAFB` with `#D9D9D9` border. |
| Ghost (`variant="ghost"`) | Transparent background, `rounded-[9px]`, weight `500`, hover `#E9F1F9`. |
| Google sign-in (`GoogleButton`) | Dblue-owned full-width `variant="secondary"` button (`min-h-10`, `rounded-[9px]`) with the official Google multicolor `G` mark (`18px`) and centered `Continue with Google` label. Triggers the server-side OpenID Connect flow. |
| Heatmap day (`variant="day"`) | `14px` square cell retaining `--color-primary` (`#08665d`) for completed days. |

Links and active navigation accents retain `--color-primary` (`#08665d`).

## Shared authentication layout

- Use the same shadcn/ui form, card, alert, button, and skeleton patterns across Web and Admin, including the Dblue-owned `GoogleButton`.
- Keep an obvious heading, persistent field labels, and inline validation. Use the shared Dblue light tokens for readable text, input boundaries, visible focus, and error states.
- Display one primary action per step. Use shaped skeletons during initial loading and the circular pending indicator during submissions.
- Support keyboard navigation, regular and high zoom, and narrow mobile widths.

| Token or layout | Value |
| --- | --- |
| Canvas and card | `#F2F6FA` canvas, `#FFFFFF` card, and `#E4F2EE` glow with a faded 32px grid. |
| Primary and secondary text | `#142438` and `#54677D` |
| Buttons | Shared button system above. Focus uses `#275BB5`. |
| Field border and error | `#7B8EA4` border, `#FCE8E7` error surface and `#9A2925` error text |
| Card layout | Up to `408px` wide with `24px` corners. Use one centered column on desktop and mobile. |
| Typography | Instrument Sans. Auth headings are capped at `18px` across all viewport widths. |

## Web and Admin states

| App | State | Screen content |
| --- | --- | --- |
| Web | Sign-in available | Show Google sign-in in the shared layout. |
| Web | Platform setup required | Explain that first-time setup happens in Admin. |
| Admin | First-time setup | Show the setup fields and Google continuation within the shared sign-in screen. Keep filled nonsensitive fields available when returning to setup details. |
| Admin | Setup complete | Show regular Google sign-in on the same route. |
| Both | Loading or error | Keep the screen layout stable. Show the corresponding skeleton, field error, or retry action. |

The [Web rulebook](07-web-rulebook.md) governs component reuse, loading, and state behavior. The [auth migration plan](../MASTER_PLAN.md#authentication-ui-refresh) records implementation and verification.
