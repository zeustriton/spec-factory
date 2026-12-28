---
change_id: "<change-slug>"
status: draft
engine: spec-factory
---

# UX Specification: <Change Title>

> Load this template **only** for UI/UX changes (`spec-factory new-change <slug> --with-ux` or `spec-factory ux <slug>`). Non-UI backend/CLI repos carry zero extra token overhead.

## User Journeys
1. **Primary flow:** `<Actor>` wants to `<goal>` so that `<outcome>`.
   - Entry point: `<route / screen / trigger>`
   - Success path: `<step 1 -> step 2 -> confirmation>`
2. **Edge / recovery flow:** `<what happens on invalid input, timeout, or retry>`

## Information Architecture
- **Screens / views touched:** `<list views or components>`
- **Navigation / hierarchy:** `<primary action, secondary actions, back/cancel behavior>`

## UI States Matrix
| State | Trigger | User-Visible Feedback | Recovery / Next Action |
| :--- | :--- | :--- | :--- |
| **Loading** | `<async fetch / submit>` | `<skeleton / spinner / disabled CTA>` | `<cancel or wait>` |
| **Empty** | `<no records yet>` | `<clear empty copy + illustration>` | `<primary CTA to create first item>` |
| **Error** | `<network / validation / 4xx / 5xx>` | `<actionable inline message, no raw stack>` | `<retry / fix field>` |
| **Success** | `<completed action>` | `<toast / updated state / focus announcement>` | `<next step>` |

## Accessibility Checklist (WCAG 2.2 AA)
- [ ] **Keyboard navigation:** All interactive controls reachable and operable via keyboard only (`Tab`, `Enter`, `Space`, `Escape`).
- [ ] **Focus visibility:** Clear `:focus-visible` indicator and logical focus management on modals/dialogs.
- [ ] **Color contrast:** Text meets `>= 4.5:1` (normal) / `>= 3:1` (large text & UI components).
- [ ] **Semantics & labels:** Landmarks, headings order, form `<label>`/`aria-describedby`, and `aria-live` for dynamic feedback.
- [ ] **Reduced motion:** Honors `prefers-reduced-motion: reduce`.

## Responsive Breakpoints
- **Mobile (`< 640px`):** `<layout & touch target >= 44x44px>`
- **Tablet (`640px–1024px`):** `<layout adjustment>`
- **Desktop (`> 1024px`):** `<layout & max reading width>`

## QA Verification Criteria
- `<Measurable visual, interaction, and a11y checks verifier-qa will confirm>`
