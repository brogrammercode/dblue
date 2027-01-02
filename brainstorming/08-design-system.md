# Dblue Design System

This is the visual and interaction specification for Dblue's web workspace, admin panel, and tools. The supplied screenshots show Notion's proprietary interface, so this document uses them as references for hierarchy, density, and interaction patterns. Dblue uses its own typography, palette, navigation layout, and components. Exact font files, CSS values, and interaction states cannot be verified from flattened screenshots. The values below are the exact implementation targets for Dblue.

## Reference Review

All nine screenshots in the supplied folder were reviewed. Identifiers below are the timestamps at the end of the filenames.

| Reference | Design pattern carried into Dblue |
| --- | --- |
| `220356` | Compact navigation with clear group boundaries, an obvious current item, and secondary controls that sit quietly beside the primary task. |
| `220428`, `220453` | Action menus with separate icon, label, and shortcut columns. Submenus keep their alignment and emphasis distinct from their trigger. |
| `220517` | Permission controls grouped by decision, visible focus on input, and one primary action per section. |
| `220545`, `220626` | Context and creation menus stay near the triggering control. Items remain readable at compact sizes. |
| `220657` | Help and recent updates are easy to find without occupying the main working area. |
| `220807` | A quiet shell frames an independent tool canvas. Secondary assistance has a defined panel. |
| `220825` | A modal presents the current task in clear sections, with persistent actions and reduced emphasis on the background. |

## Color and Contrast

Use this light palette across the workspace, admin, and tools. A cool blue-gray shell, deep ink text, teal actions, and blue focus rings give Dblue its own visual identity. The token names below are the semantic CSS names to expose through Tailwind.

| Token | Value | Use |
| --- | --- | --- |
| `canvas` | `#F5F8FC` | App canvas and page background |
| `surface` | `#FFFFFF` | Cards, menus, inputs, and elevated content |
| `rail` | `#E7EFF8` | Workspace navigation rail and tool navigation panel |
| `muted` | `#EEF3F9` | Quiet panels, table headers, and stat backgrounds |
| `hover` | `#E9F1F9` | Neutral hover |
| `pressed` | `#DCE8F5` | Neutral pressed surface |
| `selected` | `#D9F0EB` | Current row, active navigation, and selected menu item |
| `text` | `#142438` | Headlines and primary copy |
| `text-secondary` | `#3D5168` | Body support, icons, and secondary labels |
| `text-muted` | `#54677D` | Metadata, descriptions, and placeholders |
| `border` | `#D4DFEA` | Decorative dividers and grouped surface boundaries |
| `border-strong` | `#7B8EA4` | Boundaries needed to identify interactive controls |
| `primary` | `#08665D` | Primary actions and accent text |
| `primary-hover` | `#07534C` | Primary action hover |
| `primary-pressed` | `#063F3B` | Primary action pressed |
| `on-primary` | `#FFFFFF` | Text and icons on primary or destructive fills |
| `focus` | `#275BB5` | Keyboard focus ring |
| `info-bg` / `info-fg` | `#E7F1FF` / `#214D91` | Information, links, and informational badges |
| `success-bg` / `success-fg` | `#E1F4E9` / `#17613A` | Confirmation and positive status |
| `warning-bg` / `warning-fg` | `#FFF1D8` / `#6A4300` | Warnings and pending attention |
| `danger-bg` / `danger-fg` | `#FCE8E7` / `#9A2925` | Errors and destructive descriptions |
| `danger-solid` / `danger-hover` / `danger-pressed` | `#A6322D` / `#8C2521` / `#72201D` | Destructive button states |
| `disabled-bg` / `disabled-fg` | `#E5ECF3` / `#52657A` | Unavailable controls |
| `overlay` | `rgb(20 36 56 / 28%)` | Modal backdrop |
| `skeleton-base` / `skeleton-highlight` | `#E2EBF5` / `#F2F6FB` | Loading placeholders |

The specified primary text on white measures **15.68:1**, white on primary **6.84:1**, muted text on muted surfaces **5.21:1**, and strong input borders on white **3.36:1**. Check actual adjacent colors for each component state. Target 4.5:1 for standard text and 3:1 for essential control boundaries and graphical cues. Reinforce statuses with readable labels or meaningful icons. [WCAG text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Typography and Icons

Use **Instrument Sans** for interface text and **IBM Plex Mono** for code, shortcut keys, IDs, and technical values. Self-host WOFF2 with the license notices and `font-display: swap`. Load the upright variable sans at normal width with its 400–700 weight range. Load mono weights 400 and 500. Use `system-ui, "Segoe UI", sans-serif` as the sans fallback and `ui-monospace, Consolas, monospace` as the mono fallback. Use actual font weights and real italics when needed. [Instrument Sans font project](https://github.com/Instrument/instrument-sans) · [IBM Plex typeface](https://www.ibm.com/design/language/typography/typeface/)

| Style | Size / line height | Weight | Tracking | Use |
| --- | --- | --- | --- | --- |
| Display | `44px / 50px` | `700` | `-0.040em` | Launcher headline or top-level landing screen |
| Page | `32px / 38px` | `700` | `-0.030em` | Main page and tool titles |
| Section | `24px / 30px` | `650` | `-0.022em` | Primary section headings |
| Panel | `18px / 24px` | `650` | `-0.012em` | Modal, drawer, and card headings |
| Body | `15px / 23px` | `400` | `0` | Paragraphs, guidance, and empty states |
| Control | `14px / 20px` | `600` | `0` | Buttons, field labels, and selected navigation |
| UI | `14px / 20px` | `400` | `0` | Menu items, list rows, inputs, and default navigation |
| Metadata | `12px / 16px` | `500` | `0.010em` | Timestamps, supplementary labels, and refresh cue |
| Eyebrow | `11px / 16px` | `650` | `0.065em` | Short navigation group labels only |
| Code | `13px / 20px` | `400` | `0` | Code blocks, IDs, and technical values |
| Keycap | `11px / 16px` | `500` | `0` | Keyboard shortcut hints |

Use Title Case for product and tool names and sentence case for actions, titles, messages, and labels. Use tabular numerals in aligned metric and numeric table columns. Use a single `h1` and a logical heading order. Use Lucide icons at `16px` for controls and menus, `20px` for the rail and toolbar, and `24px` for feature cards. Standard stroke is `1.75px` with round caps and joins. Use accessible names for icon-only actions. Use authored or licensed artwork in the asset system and use a neutral icon tile when artwork adds no information.

## Geometry, Spacing, and Motion

| Foundation | Exact rule |
| --- | --- |
| Spacing scale | `2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64px`. Start with `8px` between icon and label, `12px` between related fields, `16px` inside compact groups, and `24px` between content sections. |
| Curves | `4px` keycaps and small inset marks, `8px` controls and rows, `12px` cards and floating panels, `16px` modal and drawer shells, `999px` semantic badges, toggles, and avatars. Use square edges where panels meet the screen. |
| Borders | `1px` by default, with a `3px` rail selection marker. Use the strong token where a border communicates an interactive boundary. |
| Focus | `2px` solid `focus`, offset `2px`. Use `:focus-visible` and keep outlines visible on clipped or scrolling surfaces. |
| Floating shadow | `0 2px 4px rgb(20 36 56 / 5%), 0 10px 24px rgb(20 36 56 / 12%)`. Use for menus, popovers, and combobox results. |
| Modal shadow | `0 6px 16px rgb(20 36 56 / 8%), 0 24px 64px rgb(20 36 56 / 18%)`. Ordinary cards use a border and no shadow. |
| Layer order | Base `0`, sticky chrome `10`, dropdowns `20`, modal backdrop `30`, dialog and sheet `40`, overlays inside a modal `50`, and toasts `60`. Use shadcn/ui primitives for consistent portal and focus behavior. |
| Motion | `120ms` state transitions, `160ms` popovers, and `220ms` drawers. Enter easing `cubic-bezier(0.2, 0.8, 0.2, 1)`, exit easing `cubic-bezier(0.4, 0, 1, 1)`. Popover travel is `4px`. Turn off decorative movement with reduced motion. |

## Responsive Workspace and Page Templates

| Template | Specification |
| --- | --- |
| Desktop shell, `≥1200px` | `64px` blue-gray tool rail, optional `232px` secondary navigation, and a flexible content canvas. Use a `56px` top bar and a `40px` horizontal tool tab bar. The selected rail item has a teal indicator and a tinted tile. Keep account and help at the bottom of the rail. |
| Medium shell, `768–1199px` | Keep the `64px` rail. Open secondary navigation and inspectors on demand in a sheet. Keep tool tabs scrollable with visible controls for overflow. |
| Compact shell, `<768px` | Use a `48px` top bar with a named workspace-menu button and current tool title. Move rail items and open-tool switching into an accessible drawer. Use one content column. Keep touch targets at least `44 × 44px`. |
| Standard tool page | Constrain main content to `1248px` with gutters of `32px` desktop, `24px` medium, and `16px` compact. Use `32px` top padding on desktop and `20px` on compact screens. Set `min-width: 0` on flexible columns. |
| Launcher | Use a title, search, and enabled tool cards. Cards use `minmax(240px, 1fr)` with `16px` gaps when space permits. Keep exactly one column on compact screens. Show favorites and recents when data exists. |
| Detail and settings | Use a title, optional description, and grouped sections. Constrain reading content to `68ch` and typical settings forms to `640px`. Allow wide data tables to scroll inside their own region with accessible overflow. Group Admin Settings by Platform and owning module. |
| Web and admin | Share tokens, inputs, dialogs, tables, and feedback. Admin uses its own section names and task flows. Tool-specific content stays within its feature while shared controls retain the same visual grammar. |

## Component Specifications

Apply the same state order to interactive components. Base, hover, active, focus, disabled, and pending each have an explicit treatment. Combine selection with focus when both apply. It should always be possible to identify where the keyboard is focused.

| Component | Dimensions and behavior |
| --- | --- |
| Button | `36px` default height, `32px` compact desktop, `44px` touch. `12px` horizontal padding, `8px` radius, `16px` icon. Primary uses teal fill. Secondary uses surface and strong border. Ghost uses neutral hover and pressed fills. Destructive uses danger fills. Icon buttons use square geometry and an accessible name. |
| Pending button | Use a `14px`, `2px`-stroke circular progress indicator in the icon slot or in a reserved inline slot. Keep the label and button size stable, set `aria-busy`, and prevent repeat activation while pending. |
| Text field and search | `36px` default, `44px` touch, `12px` horizontal padding, `8px` radius. Keep a visible label for forms and a persistent accessible label for search. Leave `4px` between field and help or error text. Use `danger-fg` for errors and associate the message with the input. |
| Textarea and editor region | `96px` minimum textarea height with `12px` padding. Permit vertical growth. Keep tool-specific editor actions in a toolbar using shared button and menu components. |
| Select and combobox | Match field height. Keep search, options, and empty states visually distinct. Use `36px` options on desktop and `44px` on touch. Highlight the active keyboard option and show a check for the chosen value. |
| Checkbox, radio, and switch | Visible checkbox `16px`, radius `4px`. Radio `16px` round. Switch track `32 × 18px` with a `14px` thumb. Use the full labeled row as the target where possible. Mark mixed selection, keyboard focus, and disabled state explicitly. |
| Tabs and segmented controls | Tool tabs are `36px` tall inside the tab bar with `12px` padding. Use a `2px` teal underline and selected label for the current tab. Place the close control after the label. Segmented choices use `32px` segments in a muted frame, with surface fill on the selected segment. |
| Menus and submenus | Width `224–320px`, `6px` surface inset, `34px` desktop action rows, `44px` touch action rows, `8px` item corners. Reserve columns for icons, text, and shortcut or arrow. Offset from the anchor by `6px`; flip when space runs out. Group actions with subtle separators. Support arrows, Escape, and return focus to the trigger. |
| Tooltip and popover | Tooltip uses ink fill and white `12px` text, `6px 8px` padding, and `4px` radius. Show on focus and pointer hover. Popovers use surface fill, a border, `12px` radius and `12–16px` padding. Use a popover for interactive content. |
| Command palette | Use a modal shell up to `640px` wide, a top search field, grouped results, inline shortcuts, and an empty-results message. Open with a visible command and a documented keyboard shortcut. Restore focus to the trigger on close. |
| Dialog, confirmation, and sheet | Default dialog width `480px`, wide variant `640px`, `24px` padding desktop and `16px` compact. Label title and description, constrain height to viewport, and keep actions visible. Use surface, modal shadow, and backdrop. Move focus into the dialog, keep it inside while open, and restore it on close. Use a compact bottom sheet or full-height drawer when appropriate. |
| Cards and inspectors | Cards use `12px` radius, `1px` border, `16px` padding for compact and `20px` for standard. Give a linked card a visible focus outline. Desktop inspector width `352px` with `16px` padding. On smaller screens use the shared sheet pattern. |
| Lists, tables, and disclosure | Standard rows `44px` tall, compact desktop rows `36px`. Tables use muted headers, `12px` horizontal cell padding, subtle dividers, and right-aligned numeric columns. Use explicit field projections and cursor-based scroll loading from the API rules. Keep disclosure controls labeled and keyboard-operable. |
| Badges, avatars, and keycaps | Badge minimum height `22px`, `8px` horizontal padding, semantic color pair plus text. Avatars `24`, `32`, or `40px` round, with initials fallback. Keycaps use the mono style, `4px` corners, `4px` horizontal padding, and a subtle border. |
| Inline feedback and toasts | Inline alerts use `12px` padding, `8px` radius, semantic colors, concise copy, and an optional action. Toasts use surface or semantic fill, a close control, and a polite live region. Keep required actions and unresolved errors visible in the relevant page region. |
| Empty, unavailable, and offline | Use a concise heading, a sentence when it helps, and a primary recovery action when one exists. Keep the tool shell mounted. Distinguish empty data, access denial, offline service, and missing routes. |
| Skeletons and refreshes | Build a shape-matched skeleton for each page, card, table, and widget. Keep it visible only while no usable data exists, or in the new rows being fetched. Existing data remains visible during refresh with a small **Refreshing…** label beside the relevant heading. Update values in place. |
| Upload and notification preferences | Use a labeled file picker with a keyboard alternative to drag and drop, per-file name and size, progress, and cancel or retry actions. Use a determinate progress bar for byte transfer progress. Offer browser push permission after an explicit enable action. |
| Breadcrumb and overflow | Use `14px` UI text, `16px` chevrons, and `8px` item gaps. Mark the current item. On compact screens retain the current item and nearest parent, with a labeled overflow menu for earlier ancestors. |
| Accordion and settings rows | Use a `44px` header row with `12px` inline padding, title on the left and a `16px` chevron on the right. Use `aria-expanded` on the trigger. Align toggles and other trailing controls consistently in settings rows. |
| Chips and filters | Use an `8px` radius and `28px` visible chip height, with a `44px` touch target where applicable. Selected filters use the selected background and an accessible checked or pressed state. Use a named removal action for removable chips. |
| Date and time controls | Match standard form fields. Use a calendar popover with a `7`-column grid and `36px` day targets on desktop, or a touch-friendly sheet. Show selected and current-day states distinctly. Format visible dates for the user's locale and label the timezone when it affects the task. |
| Progress and dividers | Progress tracks are `6px` high with round ends, muted track, and primary fill. Expose the value and label where the total is known. Use `1px` border-token separators with `8px` inset in menus and `16px` minimum vertical separation in content groups. |
| Charts and metrics | Put metrics in the standard card layout, use tabular numerals, and reserve dimensions while loading. Use the semantic palette with direct labels, shapes, or line styles for distinctions. Provide accessible data or a textual summary alongside charts. |

## Implementation and Consistency Checks

| Area | Rule |
| --- | --- |
| Source of truth | Implement tokens in shared CSS under `packages/ui` and expose semantic Tailwind 4 utilities. Theme the shared shadcn/ui catalogue with those tokens and use the catalogue in both apps. Use the canonical constants module for named behavioral constants and Admin Settings for adjustable application behavior. [Web rulebook](07-web-rulebook.md#mandatory-shadcnui-components) · [Tailwind theme variables](https://tailwindcss.com/docs/theme) |
| Component APIs | Build shared typed variants for size, intent, and state. Reuse existing variants before adding one. Keep colors, spacing, radius, shadows, and icon geometry on tokens. Use one shared specimen screen to exercise every supported component state. |
| Visual checks | Compare changes to the Dblue specimen at desktop, medium, and compact widths. Capture stable states for new or changed shared components in Playwright, including keyboard focus, menus, dialogs, skeletons, pending buttons, and cached refresh. Use deterministic fixtures and wait for fonts before capture. |
| Accessibility checks | Test keyboard navigation, screen reader names and state announcements, visible focus, text zoom, contrast, and reduced motion. Include long names, wrapped labels, empty screens, and error responses. |
| Change control | Before implementing a screen, find the closest existing page and reuse its patterns. When a new token or component state is needed, add it here and to the shared specimen in the same change. Check impact on both frontends. |
