# Semantic color guide

This is the component-level companion to the [design contract](../AGENTS.md). The single source of color values is [appColors and createAppTheme](../src/ui/theme.ts). Use the same role in both modes; do not copy palette hex values into components or create a separate dark-only palette. The mode selected in `src/main.tsx` controls both MUI and the app's CSS variables via CssBaseline. Static PWA installation metadata and bundled brand assets are separate, not component color tokens.

| Role                        | Token                                                | Where to use it                                                                                                        |
| --------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| App canvas                  | `background.default`, `var(--app-canvas)`            | Page background, decorative illustration outline.                                                                      |
| Neutral surface             | `background.paper`                                   | Task tiles, dialogs, menu/options, navigation and toast paper.                                                         |
| Normal text and icons       | `text.primary`                                       | Content and labels on canvas/paper; do not invert arbitrarily.                                                         |
| Supporting text             | `text.secondary`                                     | Secondary labels, inactive navigation and hints.                                                                       |
| Primary action              | `primary.main`, MUI `color="primary"`                | Green action buttons and normal task icons; selected navigation.                                                       |
| Subtle action surface       | `var(--app-action-surface)`                          | Green-tinted selections, chips, secondary task action and illustration.                                                |
| Goal accent                 | `secondary.main`, MUI `color="secondary"`            | Violet repeat icon, progress and goal-specific actions.                                                                |
| Goal surface                | `var(--app-goal-surface)`                            | Goal tiles and editable unit stepper/selected number, with goal accent.                                                |
| Urgency                     | `error.main`                                         | Critical task icon/subtitle with symbol and words; not missed-goal or neutral history.                                 |
| Subtle structural separator | `var(--app-structural-divider)`                      | Existing navigation, tile details and list-row lines.                                                                  |
| Component border            | `divider`                                            | MUI control/notification borders; preserve this distinct existing contrast from structural lines.                      |
| Focus and disabled          | `currentColor` / relevant accent, MUI disabled state | Visible keyboard outline (including goal picker accent); rely on MUI disabled treatment and actual disabled semantics. |

`warning.main` identifies the TEST environment separately from urgent work. Use MUI's role-based contrast/interaction defaults for contained buttons and controls. Do not assign new colors or change approved visual semantics just to consolidate code. If a distinct role is warranted, define it in the central theme and review both modes.

## Component examples

- [Goal tile, picker and progress](../src/ui/controls.tsx), [UnitPicker/UnitProgress](../src/ui/GoalUnits.tsx): use the goal tint and secondary accent for the editable counter and goal card. Preserve native selection: the collapsed number uses the goal roles, native options use neutral paper/text and the active color scheme. Do not override disabled states with a hard-coded accent.
- [Notifications](../src/ui/Notifications.tsx): explicitly choose neutral paper/text rather than MUI's default inverse snackbar content. The Undo button is a normal action; do not encode failure/success or reorder/dismiss notifications by color.
- [Navigation and ordinary task actions](../src/ui/App.tsx): neutral navigation surface, muted inactive text and green selected/action roles. Structural borders retain their subtle dedicated role.
- [Focus, lines and decorative CSS](../src/ui/style.css): only the theme defines app color values. In plain CSS consume named role variables or inherited currentColor, not literals or parallel media-query color definitions.

## Verification

For changed UI, check the relevant computed colors in both Chromium and WebKit, narrow viewport, focus and disabled behavior; exercise the actual component rather than only testing tokens. The existing `tests/notifications.spec.ts` and `tests/periods.spec.ts` cover floating toasts, native counter, focus/disabled, safe Undo and persistence. `tests/theme.spec.ts` verifies the live color-mode switch for the shell, action and goal roles. `src/ui/theme.test.ts` verifies role bindings and representative contrast pairs for normal text and accents. These targeted checks do not certify every color pairing, OS-native picker chrome or accessibility compliance. Request actual iPhone evidence when a change affects appearance or interaction that browser tests cannot establish.
