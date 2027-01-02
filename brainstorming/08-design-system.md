# Dblue Design System

This is the canonical, living design system for **Dblue Web**, **Dblue Admin**, and **`@dblue/ui`**.

> **Standing rule:** Every visual, layout, or interaction change across Web, Admin, and `@dblue/ui` must update this document in the same change. New modules, tools, CRUD flows, and inspection views must strictly reuse the zones, primitives, and tokens defined here.

---

## 1. Design Principles

1. **Neutral monochrome light mode:** Surfaces use crisp neutral cool-gray chrome (`#F5F6F8`), pure white working panels (`#FFFFFF`), subtle hairlines (`#EAECEE`), and solid near-black primary actions (`#18181B`). Use color for status and feedback, the GitHub green heatmap scale, provider marks, and the blue Web and red Admin dinosaur marks.

2. **Spatial separation of concerns:** Navigation, entity selection, primary reading/visualization, and contextual create/edit/inspect workflows each have a fixed architectural zone. Never pile inline edit forms onto primary canvases.
3. **Calm density & left alignment:** Main content aligns left directly beneath the top bar toggle (`w-full px-4 py-5 md:px-6 md:py-6`), never centered with wide drifting gutters (`mx-auto`).
4. **Pure-white inputs & exact control parity:** Every input (`text`, `number`, `date`, `password`, including `readOnly`) and every primary/secondary/ghost button shares the exact `40px` (`h-10` / `min-h-10`) height, `9px` corner radius, and `13.5px` medium typography.
5. **Accessible by default:** WCAG 2.1 AA contrast (`>= 4.5:1` for text), visible `#275BB5` focus rings, native keyboard navigation (`Escape`, arrow keys, `Tab`), and semantic landmarks.

### App branding

Use the shared `BrandMark` on sign-in and in app navigation. Web serves the blue dinosaur from `apps/web/public/dinosaur.png`. Admin serves the red dinosaur from `apps/admin/public/dinosaur.png`. The marks use a transparent square canvas with the dinosaur only. Use the 24px mark beside text and the app-specific 16px, 32px, and 48px favicon in browser tabs. Action and tool icons retain their own meaning.

The built-in image generator used the owner-supplied image as the edit target. The prompt requested the upright dinosaur silhouette and eyes, with text and background removed, a blue or red fill, and a transparent square canvas. The assets were sized for the app and browser icons.

---

## 2. Four-Zone Workspace Architecture (`WorkspaceShell`)

All authenticated Web and Admin screens — and every future tool or module — render inside [WorkspaceShell](../packages/ui/src/components/workspace-shell.tsx):

```text
┌────┬──────────────┬────────────────────────────────────────┬──────────────┐
│ Z1 │     Z2       │           Zone 3: Top Bar (52px)       │              │
│    │   Brand      ├────────────────────────────────────────┤   Zone 4:    │
│ I  │   (52px)     │   Optional ContextTabs (40px)          │  Full-Height │
│ c  ├──────────────┼────────────────────────────────────────┤    Right     │
│ o  │  Contextual  │                                        │  Inspector   │
│ n  │   Entity     │   Primary Workspace Canvas             │  (SidePanel) │
│    │   Sidebar    │   (left-aligned, scrollable,           │    380px     │
│ R  │   (272px)    │    px-4/6 py-5/6, gap-5)               │   optional   │
│ a  │              │                                        │              │
│ i  │              │                                        │              │
│ l  │              │                                        │              │
│    ├──────────────┤                                        ├──────────────┤
│ U  │  Footer      │                                        │ Sticky Footer│
└────┴──────────────┴────────────────────────────────────────┴──────────────┘
 52px     272px                      flex-1                       380px
```

### Outer Frame
- Viewport-locked on desktop (`md:h-svh md:overflow-hidden bg-[#F5F6F8]`). Zones 1 and 2 remain fixed while Zones 3 and 4 scroll independently.
- Zone 3 (+ Zone 4 when open) sits inside a single inset rounded white sheet (`md:my-2 md:mr-2 md:rounded-[12px] md:border md:border-[#EAECEE] bg-white overflow-hidden`). Flush full-width on `< md`.

### Zone Responsibilities (Strict)

| Zone | Width / Breakpoint | Purpose & Contract |
| --- | --- | --- |
| **Zone 1 · Icon Rail** | `52px`, `hidden md:flex` | Global app switcher & top-level destinations (`All tools`, enabled tools on Web; `Settings`, `Audit history`, `Access` on Admin). Top slot = destinations; bottom slot (`mt-auto`) = utility/sign-out. Icons are `size-[18px]` (`strokeWidth={1.6}`) inside `size-9 rounded-[8px]` controls. Active state: `#E8EAED` fill + `#111113` icon (no colored side stripe). |
| **Zone 2 · Secondary Sidebar** | `272px` default, resizable `192–360px` on desktop; collapsible via `PanelLeft` | Shows contextual entities, such as tools on the launcher and trackers inside Consistency Tracker. The desktop right-edge divider is draggable. Arrow keys resize it by `16px`, Home and End go to the bounds, and double-click restores the default. The mobile drawer retains its fixed width. |
| **Zone 3 · Primary Canvas** | `flex-1 min-w-0` | Holds the `52px` integrated top bar (`PanelLeft` toggle, active view title, and `TagChip` context chip — **no duplicate user name or `Sign out` button**, since sign-out lives in Zone 1 rail bottom and profile lives in Zone 2 footer), optional `ContextTabs` sub-header (`40px`), and left-aligned scrollable content canvas (`w-full px-4 py-5 md:px-6 md:py-6 gap-5`). |
| **Zone 4 · Right Inspector (`SidePanel`)** | `380px`, docked `>= lg`; slide-over drawer `< lg` | **Full-height secondary view for ALL contextual create, edit, member management, and record/day inspection workflows.** Inside the white workspace sheet with `border-l border-[#EAECEE]`. Contains a `52px` header (`title`, optional `badge`/`description`, `X` close button), independently scrollable body (`p-5 gap-4`), and optional sticky footer bar (`border-t px-5 py-3.5`). Closes on `Escape`, close button, or `< lg` backdrop tap. |

### Responsive Breakpoints

| Viewport | Zone 1 (Rail) | Zone 2 (Sidebar) | Zone 4 (Right Inspector) |
| --- | --- | --- | --- |
| `< md` (`< 768px`) | Hidden (inside drawer / top bar) | Slide-over left drawer (`280px`, `max-w-[85vw]`) | Slide-over right drawer (`380px`, `max-w-[92vw]`) |
| `md`–`lg` (`768–1023px`) | Visible (`52px`) | Visible (resizable and collapsible) | Slide-over right drawer (`380px`, `max-w-[92vw]`) |
| `>= lg` (`>= 1024px`) | Visible (`52px`) | Visible (resizable and collapsible) | Docked full-height right pane (`380px`) |

---

## 3. Navigation, Tabs & Action Placement

### Context Tab Strip (`ContextTabs` / `ContextTab`)
- Rendered in `WorkspaceShell`'s `subHeader` slot (`h-10`, `border-b border-[#EAECEE]`, `bg-white`, `px-3 md:px-6`).
- **Rule:** Tabs NEVER represent "opened tool windows." Tabs represent **multi-entity scopes or sub-views inside the currently open entity**.
  - **Default tab:** Always **`All`**. Show the viewer's card first and the shared monthly cards of other active tracker members, including the owner, in a responsive grid.
  - **Entity/member tabs:** Individual scopes such as **`You`** (focused single-member heatmap + stats) and each member/collaborator, or status/category slices (e.g., `All`, `Open`, `Closed`).
  - **Future multi-entity tools:** Use `ContextTabs` for per-user views, per-environment views, per-project scopes, or channel views. Keep tab labels short with optional inline `count` badge.
- Active tab uses `border-b-2 border-[#18181B] text-[#111113]`; inactive tabs use `border-transparent text-[#5E6470] hover:text-[#111113]`.

### Top-Right Action Placement
- **Every view-level action belongs in the top-right of the main canvas page header row** (`flex flex-wrap items-start justify-between gap-3`):
  - Left: `<h1>` (`18px`), optional inline `TagChip` metadata (e.g., timezone, `Archived`), concise 1-line subtitle.
  - Right: **1** flat `#18181B` primary CTA (e.g., `+ New tracker`, `+ Add access`, `Save changes`) plus supporting secondary outline buttons (`Members`, `Edit`, `Filter`, `Export`).
- Clicking any create, edit, configure, manage-members, or inspect action opens **Zone 4 (`SidePanel`)** — or a **`Dialog` modal** only when the decision matrix below applies.

### Tool Slot Bridge (`useWorkspace` in Web)
- Tools mounted under `/apps/:toolId/*` inject their contextual UI into the unified `WorkspaceShell` via Zustand slots (`headerTitle`, `sidebar`, `subHeader`, `inspector`, `inspectorLabel`, `onCloseInspector`).
- On unmount (navigating back to `/`), tools call `clear()` so the launcher restores its default `TOOLS` sidebar and closes any active inspector.

---

## 4. Zone 4 `SidePanel` vs `Dialog` Modal Decision Matrix

| Use **Zone 4 Right `SidePanel` (Inspector)** when… | Use **`Dialog` Modal** when… |
| --- | --- |
| Creating or editing an entity belonging to the current tool (`New tracker`, `Edit tracker`, `New task`, `Edit record`). | Blocking global/admin action requiring explicit focus across the whole app (`Add access` / workspace invite modal). |
| Inspecting details of an item clicked inside the main canvas (e.g., clicking a heatmap **day**, table row, timeline event, or chart point). | High-stakes destructive confirmation (`Delete workspace`, `Revoke admin`, `Restore setting` override). |
| Managing sub-resources while keeping the main view visible for reference (`Members` roster, comments, activity trail, properties). | Focused single-step share/access picker (`Dblue Workspace` invite & copy-link modal). |
| Workflows that benefit from switching the selected item directly in the main canvas without closing the pane (e.g., arrow-keying across heatmap days updates `Day details` live!). | One-off wizard step that should not share screen space with background controls. |

---

## 5. Component Specifications

### Tool Launcher Cards (Compact, Data-Rich)
Used on **`All tools`** (`/`):
- Responsive grid: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3`.
- Card container: `rounded-[12px] border border-[#EAECEE] bg-white p-3.5 hover:border-[#D4D4D8] hover:bg-[#FAFAFB]`.
- Top row: `size-8 rounded-[8px] border border-[#EAECEE] bg-[#F8F8F8]` icon tile + `13.5px` semibold title + right `ArrowUpRight` hover cue + concise 1–2 line muted description (`12.5px`).
- Bottom metadata strip (`border-t border-[#EAECEE] pt-2.5`): compact `TagChip` tags on the left (cadence, sharing mode, category) + live status indicator on the right (dot + `Active` / `Paused` / `Disabled`, optional item count).

### Stats Strip (`CompactCard`)
- Used above primary visualizations/tables (e.g., Consistency Tracker streaks & completed days):
- `grid-cols-1 sm:grid-cols-3 gap-3` (or `grid-cols-2 lg:grid-cols-4` for dense metrics).
- Each tile: `CompactCard` (`rounded-[12px] border border-[#EAECEE] bg-white p-4`) with `12px` muted label and `22px/28px` semibold `tabular-nums` metric.

### Heatmaps & Calendars (Compact GitHub Contribution Style)
- Displays **exact 1st of the month to last of the month** in a **compact GitHub-style contribution grid**: **7 weekday rows (`Mon`–`Sun`, labeled `Mon` / `Wed` / `Fri` on the left)** × **week columns**, crisp **`18px × 18px` rounded squares (`rounded-[3px]`, `gap-[6px]` for WCAG 2.2 AA `24px` target spacing, `1px solid rgba(27,31,36,0.08)` border)** with month navigation (`← Prev`, `Month YYYY`, `Next →`, `Today`) and an inline right-side summary breakdown (`Active days`, `Tasks done`, `Perfect days`, `Longest streak`).
- Exact official GitHub green intensity colors based on `completed_tasks / total_tasks` percentage for that day:
  - Level 0 (`0%` / none): `#EBEDF0` (`--color-heatmap-0`)
  - Level 1 (`1–25%`): `#9BE9A8` (`--color-heatmap-1`)
  - Level 2 (`26–50%`): `#40C463` (`--color-heatmap-2`)
  - Level 3 (`51–75%`): `#30A14E` (`--color-heatmap-3`)
  - Level 4 (`76–100%`): `#216E39` (`--color-heatmap-4`)
- Tiny visibility indicators: `4px` corner dot for `Shared with members`, subtle `Lock` icon on neutral `#F4F5F7` for another member's `Private` day; rich tooltip & `aria-label` show day number, date, ratio, percentage, and visibility.
- Use the same Shared and Private group for month visibility on the viewer's card and day visibility in the day dialog. Default new choices to Shared and preserve existing private activity. A Private month hides the card from other members. A Shared month still locks Private days. Announce the current choice with `aria-pressed`.
- Keyboard navigation: `ArrowLeft`/`ArrowRight` (±7 days), `ArrowUp`/`ArrowDown` (±1 day), `Home`/`End` (month bounds).
- **Click any day** → opens the consistent **`Dialog` Day Modal** (`max-w-[520px]`, `rounded-[20px]`) with exact green progress bar, **per-day visibility toggle** (`Private` / `Shared`), bulk `Complete all` / `Reset day`, day checklist (repeatable tasks on top with `Repeated` badge, completed items greyed out with line-through, per-day `Skip day` on repeatable tasks), and inline `Add task` form (adds unchecked for that day). All mutations require `ConfirmDialog`.
- **Zone 4 `SidePanel` (`My tasks` & `Day details`):** Full per-member task manager (repeatable tasks first with `Repeated` badge, `Turn off repeat` / `Make repeatable` toggle keeping prior days and checked entries intact, assigned/completed dates, delete via `ConfirmDialog`), and day task status breakdown synced with the active day.
- Include a clean legend footer (`Less [0][1][2][3][4] More` + `Shared` / `Private` key + `Inspect details` button).

### Buttons (`Button` & `GoogleButton`)

| Variant | Spec |
| --- | --- |
| Primary (`variant="primary"`) | `min-h-10` (`40px`, matching inputs), `rounded-[9px]`, flat solid `#18181B` fill (hover `#27272A`, pressed `#09090B`), white `13.5px/20px` weight `500` text, no gradient or inner bevel, outer shadow `0 1px 2px rgba(15,18,25,0.22)`. |
| Secondary / outline (`variant="secondary"`) | `min-h-10` (`40px`, matching inputs), `rounded-[9px]`, `#FFFFFF` fill, `1px solid #E6E6E6` border, `#111113` `13.5px/20px` weight `500` text, subtle shadow `0 1px 2px rgba(0,0,0,0.02)`. Hover `#F9FAFB` / `#D9D9D9` border. |
| Ghost (`variant="ghost"`) | `min-h-10` (`40px`), `rounded-[9px]`, `13.5px/20px` weight `500`, `#52525B`, hover `#ECEDF0` / `#111113`. |
| Compact toolbar / row actions | Override height cleanly to `h-8 min-h-8 rounded-[7px] px-2.5 text-[12.5px]` inside top bars, table rows, and sidebars. |
| Google sign-in (`GoogleButton`) | Full-width `variant="secondary"` button with official multicolor Google `G` mark (`18px`) and centered `Continue with Google` label. Triggers the server-side PKCE S256 OpenID Connect flow. |
| Heatmap day (`variant="day"`) | `14px` square cell (`rounded-sm`). |

### Inputs (`InputField`)
- Persistent top label (`13px/16px`, weight `500`, `#18181B`), `6px` gap to input.
- Always pure white fill (`#FFFFFF`, never grey filled — including `readOnly` inputs).
- `h-10` (`40px`), `rounded-[9px]`, `1px solid #E6E6E6`, `shadow-[0_1px_2px_rgba(0,0,0,0.02)]`.
- Password inputs (`type="password"`) automatically render an accessible trailing eye / eye-off visibility toggle.

### Forms & Settings Grids (Admin & Future Config Screens)
- Smart responsive **2-column grids** (`grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4`) inside bordered white `Panel` cards with a single top divider under the section heading (no nested horizontal row borders per field).
- Wide values (comma-separated lists, long OAuth IDs, boolean toggle rows) span both columns (`md:col-span-2`).
- Display revisions inline immediately after each label as compact `v1`, `v2` badges (`h-[18px] rounded-[5px] border border-[#EAECEE] bg-[#F8F8F8] px-1.5 text-[10.5px] font-medium text-[#5E6470] tabular-nums`).
- Use **one centralized `Save changes` button** (`40px`, `9px` radius, flat `#18181B` with outer shadow) in a bottom action bar with `Discard draft` when dirty — never repeat a `Save` button under every field.

### Hairline-Divided Rows (Audit Logs, Access Lists, Future Tables/Streams)
- Full-width rows inside a `Panel` using `-mx-5 divide-y divide-[#EAECEE] border-t border-[#EAECEE]` (no nested boxed card per row), `min-h-[56px]`, `#FAFAFB` hover.
- Include crisp circular neutral initial avatars (`size-7 rounded-full border border-[#EAECEE] bg-[#F8F8F8] text-[11px] font-semibold`), tabular relative timestamps (`Today, 3:52 PM` / `Yesterday, 8:21 AM` / full date), bold subjects inside readable event sentences, monospace technical identifiers (`IBM Plex Mono`, `12px`), and compact right-aligned `h-8` actions.
- Stack cleanly on `< md` with zero horizontal overflow.

### Modals (`Dialog`)
- **Standing rule:** Every dialog and modal across Web and Admin — current and future — MUST use [Dialog](../packages/ui/src/components/dialog.tsx):
  - Native `<dialog>` over `bg-black/20`, `max-w-[492px]`, `rounded-[20px]`, `border border-[#EAECEE]`, `#FFFFFF` surface, `shadow-[0_18px_48px_-16px_rgba(0,0,0,0.16)]`.
  - Borderless header (`px-6 pt-6 pb-4`) with `18px` semibold title, optional `13px` muted description, and `TopBarButton` close (`X`).
  - Body `px-6 pb-6 gap-5`. Optional footer strip `border-t border-[#EAECEE] pt-4`.
  - Closes on `Escape`, backdrop click, or close button.
  - Inline invite / share pattern: combined white input + hairline separator + role label paired with flat `#18181B` `Invite` button, bordered 2-row `General access` radio summary (`#F5F6F8` active row), count-badged hairline list with `size-9` circular avatars, and footer strip with URL + `#F8F8F8` `Copy link` button.

### Confirmation Dialogs (`ConfirmDialog` — Mandatory Before Every CRUD Action)
Built strictly on the shared `Dialog` primitive (`rounded-[20px]`, borderless header, `bg-black/20` backdrop, `max-w-[440px]`–`max-w-[492px]`):
- **Required for ALL CRUD operations** — both **positive** (Create, Save/Update, Restore, Add member, Grant access, Invite) and **negative/destructive** (Archive, Delete, Remove member, Revoke access).
- **Never** execute the mutating API request before explicit confirmation. Closing via `Escape`, backdrop click, or **Cancel** aborts cleanly with zero side effects.
- **Structure:**
  - Header: concise verb-object title (`"Create tracker?"`, `"Save changes?"`, `"Delete tracker?"`, `"Remove member?"`) + 1–2 line summary naming the exact target record and consequence.
  - Footer (right-aligned, `gap-2`, `pt-4 border-t border-[#EAECEE]`):
    - **Cancel:** `variant="secondary"` (`h-10`, `rounded-[9px]`, pure white `#FFFFFF` with `#E6E6E6` border).
    - **Positive confirm:** `variant="primary"` (`h-10`, `rounded-[9px]`, flat `#18181B` fill, outer shadow `0 1px 2px rgba(15,18,25,0.22)`).
    - **Negative / destructive confirm:** `h-10`, `rounded-[9px]`, solid semantic red `#D92D20` fill (hover `#B91C1C`), white `13.5px` weight `500` text, matching outer shadow `0 1px 2px rgba(15,18,25,0.18)`.
  - **Pending state:** Confirmation button locks dimensions, sets `aria-busy`, fades label, and shows the centered circular `Spinner` until settled.
  - **Failure handling:** Never render inline errors inside the dialog; surface failures via the **bottom-right error toast**.

### Toast Notifications (`Toast` & `ToastViewport` — Exact Reference)
Exact match to the compact white pill reference toast, enforcing **zero inline errors across the UI**:

```text
╭────────────────────────────────────────────────────────────────╮
│  (✓)  Tea Break started                                    ×   │   ← Toast #1 (front, newest)
╰────────────────────────────────────────────────────────────────╯
╭────────────────────────────────────────────────────────────────╮
│  (×)  Could not save changes                               ×   │   ← Toast #2 (second visible)
╰────────────────────────────────────────────────────────────────╯
 ╰──────────────────────────────────────────────────────────────╯    ← Toast #3 (left/right/bottom peek)
  ╰────────────────────────────────────────────────────────────╯     ← Toast #4 (deeper deck peek)
```

- **Exact card visual spec:**
  - Surface: `#FFFFFF` (pure white)
  - Border: `1px solid #EAECF0`
  - Corner radius: `14px` (`rounded-[14px]`)
  - Elevation shadow: `0 8px 24px -6px rgba(15, 18, 25, 0.08), 0 2px 6px -1px rgba(15, 18, 25, 0.04)`
  - Height & padding: `min-h-[48px]`, `px-4 py-3` (`16px` horizontal, `12px` vertical), `gap-3` (`12px`)
  - Width: `w-[340px] max-w-[calc(100vw-32px)]`
- **Internal anatomy (left → right):**
  1. **Leading status icon (`size-[20px] shrink-0`, `strokeWidth={1.75}`):**
     - **Success:** Outlined emerald circle with check (`CheckCircle2`), stroke `#05C46B`
     - **Error:** Outlined red circle with cross/alert (`XCircle` / `AlertCircle`), stroke `#D92D20`
     - **Warning:** Outlined amber circle (`AlertCircle`), stroke `#D97706`
     - **Info:** Outlined neutral circle (`Info`), stroke `#5E6470`
  2. **Message (`flex-1 min-w-0`):** `Inter Variable`, `14px/20px`, weight `450` (medium-regular), color `#27272A`, crisp concise phrasing (no multi-paragraph prose, optional inline `Retry` button for recoverable errors).
  3. **Close button (`×`):** Lucide `X` (`size-4`, `strokeWidth={1.6}`), color `#8C919A`, hover `#18181B`, inside a `size-6 rounded-[6px]` hit target with `aria-label="Dismiss notification"` and hover fill `#F4F5F7`.
- **Viewport anchoring & auto-dismiss:**
  - Anchored bottom-right: `fixed right-4 bottom-4 z-[60] pointer-events-none` (toast cards `pointer-events-auto`). When Zone 4 `SidePanel` is docked open on desktop (`>= lg`), `WorkspaceShell` sets `--toast-bottom: 88px` so toasts lift cleanly above sticky footer CTAs (`Check in`, `Create tracker`, `Save name`) while staying bottom-right.
  - Short-lived auto-dismiss: `4000ms` default (`5000ms` max for error toasts), pauses on pointer hover or keyboard focus inside the toast viewport.
- **Exact 2-visible + overlapped deck stacking rule:**
  - **At most 2 toasts are fully visible/expanded at any time** (`#1` newest/front, `#2` second visible, separated by `10px` vertical gap).
  - **All remaining toasts (`#3`, `#4`, …) stack directly behind/under the 2nd toast**, with **left, right, and bottom edges peeking out overlapped layer-by-layer** like a stacked card deck:
    - Let `depth = index - 1` for `index >= 2` (capped visually at `3` peeking layers behind toast #2):
    - **Vertical peek (bottom):** `translateY(${depth * 6}px)` downward behind toast #2.
    - **Horizontal peek (left & right):** `width: calc(100% - ${depth * 14}px)` centered horizontally (`left: 50%; transform: translate(-50%, ${depth * 6}px)`), so both the left and right rounded edges step inward cleanly below toast #2 while remaining visibly distinct.
    - **Layering & fade:** `z-index: ${40 - index}`, subtle opacity stepping (`0.94`, `0.86`, `0.78`), background `#FFFFFF`, same `1px solid #EAECF0` border so every peeking edge stays crisp.
  - **Accessibility:** Success/info use `role="status"` (`aria-live="polite"`); errors use `role="alert"` (`aria-live="assertive"`). Honor `prefers-reduced-motion` by removing slide/scale transitions.

### Menu List & Items (`ActionMenu` — Exact Reference)
Exact match to the grouped popover/context menu reference with full-width hairlines, fixed icon/shortcut/chevron columns, and hold-to-delete bar:

```text
╭──────────────────────────────────────────────────────────╮
│  [Icon]  Share                             ⌘⇧⌫   [   ]   │
│  [Icon]  Get link                           ⌘L   [   ]   │
│  [Icon]  Move to                            ⌘M   [ › ]   │
│  [Icon]  Rename                             ⌘↵   [   ]   │
├──────────────────────────────────────────────────────────┤
│  [Icon]  View details                       ⌘I   [   ]   │
│  [Icon]  Download                           ⌘D   [   ]   │
├──────────────────────────────────────────────────────────┤
│ ╭──────────────────────────────────────────────────────╮ │
│ │████████ [Trash] Hold to delete                ⌘⇧⌫    │ │
│ ╰──────────────────────────────────────────────────────╯ │
╰──────────────────────────────────────────────────────────╯
```

- **Outer menu container:**
  - Surface: `#FFFFFF`
  - Border: `1px solid #E5E7EB`
  - Corner radius: `16px` (`rounded-[16px]`)
  - Width: `min-w-[232px] max-w-[280px]`
  - Padding: `p-0 overflow-hidden` (zero horizontal inset on section dividers so hairlines bleed edge-to-edge)
  - Shadow: `0 12px 32px -8px rgba(15, 18, 25, 0.12), 0 2px 8px -2px rgba(15, 18, 25, 0.06)`
- **Section groups & dividers:**
  - Each group has vertical padding `py-1.5` (`6px`).
  - Between groups: **edge-to-edge `1px solid #ECEEF1` divider** (`h-px w-full bg-[#ECEEF1]`) touching both outer vertical borders cleanly.
- **Standard menu item row (exact 4-column alignment):**
  - Container: `mx-1.5 flex h-[38px] items-center gap-3 rounded-[10px] px-2.5 text-left transition-colors`
  - Hover / active keyboard focus: background `#F3F4F6`; focus-visible ring `outline-2 outline-offset-[-2px] outline-[#275BB5]`.
  - **Column 1 · Leading icon:** Lucide outline icon, `size-[17px] shrink-0`, `strokeWidth={1.6}`, color `#3F444E`.
  - **Column 2 · Label:** `flex-1 min-w-0 truncate`, `Inter Variable`, `14px/20px`, weight `450`–`500`, color `#262930`.
  - **Column 3 · Keyboard shortcut:** `shrink-0`, `12px/16px`, weight `400`, tracking `0.02em`, color `#6B7280` (symbol style `⌘⇧⌫`, `⌘L`, `⌘M`, `⌘↵`, `⌘I`, `⌘D` on macOS; platform-aware `Ctrl` equivalents on Windows/Linux when bound).
  - **Column 4 · Submenu chevron gutter:** Fixed `flex w-3.5 shrink-0 items-center justify-center` column reserved on **every row** so shortcuts align vertically regardless of submenus. Submenu items render `ChevronRight` (`size-3.5`, `strokeWidth={2}`, `#18181B`); standard rows leave this column blank.
- **Destructive "Hold to delete" item (exact reference):**
  - Lives in its own final section beneath a full-width `#ECEEF1` divider, wrapped in `p-1.5`.
  - Inner pill button: `relative flex h-[40px] w-full items-center gap-3 overflow-hidden rounded-[10px] bg-[#F6E3E3] px-3 text-left transition-colors`.
  - **Progress fill overlay (left → right):** `absolute inset-y-0 left-0 bg-[#E8A0A0] pointer-events-none`, animating width `0% → 100%` linearly while held via pointer down or keyboard (`Space`/`Enter`) for `1200ms`–`1500ms`; resets cleanly to `0%` on early release/blur/escape.
  - **Foreground content (`relative z-10 flex w-full items-center gap-3`):**
    - Leading icon: `Trash2`, `size-[17px] shrink-0`, `strokeWidth={1.7}`, color `#D92D20`.
    - Label: `Hold to delete`, `flex-1 min-w-0`, `14px/20px`, weight `500`, color `#D92D20`.
    - Shortcut hint: right-aligned (`⌘⇧⌫`), `12px`, color `#52525B`, aligned with the shortcut column above.
  - **Rule alignment:** Under Dblue's mandatory CRUD confirmation policy, destructive menu actions (or completion of a hold) must still satisfy explicit confirmation before issuing any `DELETE` API request (either by opening `ConfirmDialog` on completion or using the hold solely as the gate for opening/confirming the modal).
- **Submenus & keyboard:** Support `ArrowUp`/`ArrowDown` roving focus, `ArrowRight` to open submenus, `ArrowLeft`/`Escape` to close, `Home`/`End` bounds, and automatic flip/collision clamping inside the viewport.

### Authentication Screen (`AuthLayout`)
- Centered single column (`max-w-[436px]`) over `#F4F5F7` canvas with radial-masked `48px` `#E3E5E9` square grid (no colored glow).
- `rounded-[16px]`, `1px solid #EAECEE`, `#FFFFFF` surface, `shadow-[0_1px_3px_rgba(0,0,0,0.03),0_12px_32px_-16px_rgba(0,0,0,0.09)]`.
- Centered monochrome brand chip, `18px` heading, `13px` subtitle, `GoogleButton` (or Admin setup fields with eye toggles + flat `#18181B` `Continue to Google`), and `#F8F8F8` footer strip with `#EEEEEE` hairline.

### Empty, Loading & Error States
- **Initial loading:** Shaped `Skeleton` / `SkeletonBlock` matching final layout (never generic spinners covering blank pages).
- **Pending mutations:** Keep button dimensions locked; fade label and center circular `Spinner`.
- **Stale background refresh:** Keep existing data visible and show subtle inline `Refreshing…` status in the `Panel` header.
- **Errors (Toast-only — zero inline UI errors):** Never show API, network, validation, or runtime error banners inside the page canvas, cards, panels, forms, or dialogs. Route **all** errors to the **bottom-right `ToastViewport`** (max 2 visible, `3rd+` stacked overlapped behind toast #2 with left, right, and bottom edges peeking out), auto-dismissing with `Retry` where recoverable while keeping existing data and drafts intact.

---

## 6. Design Token Reference

Defined in [theme.css](../packages/ui/src/theme.css).

| Role | Token | Value |
| --- | --- | --- |
| App shell chrome (Zones 1 & 2) | `--color-shell-bg`, `--color-rail` | `#F5F6F8` |
| Auth canvas | `--color-canvas`, `--color-auth-canvas` | `#F4F5F7` |
| Auth background grid | `--color-auth-grid` | `#E3E5E9` |
| Panel, card & workspace surface | `--color-surface` | `#FFFFFF` |
| Card footer / subtle muted tint | `--color-muted`, `--color-auth-footer` | `#F8F8F8` |
| Footer & divider hairline | `--color-auth-footer-border` | `#EEEEEE` |
| Primary text | `--color-text` | `#111113` |
| Secondary text | `--color-text-secondary` | `#52525B` |
| Muted text (WCAG AA `>5.4:1`) | `--color-text-muted` | `#5E6470` |
| Placeholder / shortcut hint | `--color-placeholder` | `#A1A1AA` |
| Default border | `--color-border` | `#EAECEE` |
| Input & outline border | `--color-input-border`, `--color-btn-outline-border` | `#E6E6E6` |
| Strong border | `--color-border-strong` | `#D4D4D8` |
| Hover / pressed / selected | `--color-hover`, `--color-pressed`, `--color-selected` | `#ECEDF0`, `#E3E5E9`, `#E8EAED` |
| Primary action & active accent | `--color-primary`, `--color-btn-primary` | `#18181B` |
| Primary hover / pressed | `--color-btn-primary-hover`, `--color-btn-primary-pressed` | `#27272A`, `#09090B` |
| Focus ring | `--color-focus` | `#275BB5` |
| Danger surface / text | `--color-danger-bg`, `--color-danger-fg` | `#FCE8E7`, `#9A2925` |
| Toast border / success / error | `--color-toast-border`, `--color-toast-success`, `--color-toast-error` | `#EAECF0`, `#05C46B`, `#D92D20` |
| Toast warning / close | `--color-toast-warning`, `--color-toast-close` | `#D97706`, `#8C919A` |
| Menu border / divider / hover | `--color-menu-border`, `--color-menu-divider`, `--color-menu-hover` | `#E5E7EB`, `#ECEEF1`, `#F3F4F6` |
| Menu icon / label / shortcut | `--color-menu-icon`, `--color-menu-label`, `--color-menu-shortcut` | `#3F444E`, `#262930`, `#6B7280` |
| Menu hold-delete base / fill / fg | `--color-menu-danger-bg`, `--color-menu-danger-progress`, `--color-menu-danger-fg` | `#F6E3E3`, `#E8A0A0`, `#D92D20` |
| Heatmap GitHub green scale (0–4) | `--color-heatmap-0` … `--color-heatmap-4` | `#EBEDF0`, `#9BE9A8`, `#40C463`, `#30A14E`, `#216E39` |
| Skeleton | `--color-skeleton` | `#E9EBEE` |

### Typography Scale

| Role | Spec |
| --- | --- |
| Sans font | `Inter Variable` (`@fontsource-variable/inter`) |
| Mono font | `IBM Plex Mono` (`400`, `500`) |
| Page H1 | `18px/24px`, weight `600`, tracking `-0.02em` |
| Modal H2 | `18px/24px`, weight `600`, tracking `-0.02em` |
| Panel / SidePanel H2 | `14px/20px`, weight `600`, tracking `-0.01em` |
| Stat KPI value | `22px/28px`, weight `600`, tracking `-0.02em`, `tabular-nums` |
| Body | `13.5px/20px`, weight `400`, antialiased |
| Sidebar nav item / tab | `13px/16px`, weight `500` |
| Sidebar section header | `11px/16px`, weight `500`, uppercase, tracking `0.04em`, `#5E6470` |
| Version / meta badge | `10.5px/16px`, weight `500`, `tabular-nums` |
| Auth subtitle / footer | `13px/20px`, weight `400`, `#5E6470` |
| Field labels | `13px/16px`, weight `500`, `#18181B` |
| Input text | `13.5px`, `#111113`, placeholder `#A1A1AA` |

### Reusable `@dblue/ui` Primitives
- **Shell & layout:** `WorkspaceShell`, `SidePanel`, `ContextTabs`, `ContextTab`, `SidebarSection`, `BrandMark`, `TopBarButton`, `AuthLayout`, `Dialog`
- **Data & chrome:** `Panel`, `CompactCard`, `Avatar`, `ProfileCard`, `ProfileDialog`, `TagChip`, `SidebarBadge`, `SidebarCount`, `ShortcutHint`, `Badge`
- **Controls & inputs:** `Button`, `GoogleButton`, `InputField`, `Checkbox`, `Label`, `AuthDivider`
- **Feedback:** `ToastViewport` / `toast`, `ConfirmDialog`, `ActionMenu` (`ActionMenuGroup`, `ActionMenuItem`, `ActionMenuSeparator`, `HoldToDeleteItem`), `Skeleton`, `SkeletonBlock` (`Alert` retained as legacy export only — never use for errors)

---

## 7. Pattern Checklist for Future Tools & Modules

When adding a new tool or screen to Dblue Web or Admin:
1. Mount inside `WorkspaceShell` — never create a bespoke layout shell.
2. Put **the tool's entities** (projects, trackers, lists, pipelines) inside **Zone 2 secondary sidebar** using `SidebarSection` + `sidebarItemClassName`.
3. Put **multi-entity scope views** (`All` default + per-user/status/environment filters) inside **`ContextTabs` (`subHeader`)**.
4. Place **create/edit/manage buttons** in the **top-right header row** of the primary canvas.
5. Open **create/edit forms and clicked-item details** inside **Zone 4 right `SidePanel`**, keeping the primary canvas calm and scannable.
6. Use **`Dialog`** for global/blocking modals and **`ConfirmDialog` before every CRUD action** (both positive and negative/destructive), following the exact `rounded-[20px]` spec.
7. Route **all errors and transient notifications** to the **bottom-right `ToastViewport`** (never inline on the UI) — max 2 visible, `3rd+` stacked overlapped behind toast #2 with left, right, and bottom edges peeking out.
8. Use **`ActionMenu`** (edge-to-edge `#ECEEF1` dividers, fixed 4-column icon/label/shortcut/chevron layout, `#F6E3E3`→`#E8A0A0` hold-to-delete sweep) for all contextual dropdowns and row menus.
9. Use **smart 2-column grids**, pure-white `#FFFFFF` inputs, inline `v{n}` badges, and **one centralized `Save changes`** button on configuration forms.
10. Use **hairline-divided horizontal rows** with circular initial avatars for audit logs, activity streams, and account lists.
11. Update this document with any new token, primitive, or variant introduced.
## Inbox and floating chat

- Mount the Web Inbox above Profile and keep it accessible in the mobile navigation drawer. Use a compact bordered container with category disclosures, branch lines, and independent overflow links. Cap the preview at three types and two points per type.
- The floating chat uses a soft gray message area with white rounded cards, a circular avatar to the left, and sender name above message text. Preserve the open workspace on desktop. Use the shared dialog when expanded and on compact screens.
- Use the shared button and textarea for the composer. Shape the loading skeletons like message cards, retain the last authorized transcript during background refresh, and clear it when authorization is denied.
