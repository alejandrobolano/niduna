# Care navigation and screen design review

The care shell shares the same session, active family and baby, header, and
navigation across the new section URLs. Existing root links with
`?section=…`, PWA shortcuts, and widget entry points remain supported. Settings
and Help keep their existing routes. No data or permission contracts change.

## Next design passes

| Screen | Prioritize | Keep visible or reachable |
| --- | --- | --- |
| Records | Recent entries first; make active filters legible on mobile. | Date and care filters, pagination, editing, export, and the care summary. |
| Baby | Separate the profile overview from editing and make the related modules easy to find. | Life stage, measurements, health, documents, contacts, expenses, medication, and role-based actions. |
| Family | Show who has access before administrative actions. | Relationship and role as separate concepts; invitations, join codes, ownership transfer, and family export. |
| Settings | Group profile, preferences, device, and privacy without making the page one long form. | Notifications, theme, install and update help, account data, and existing integrations. |
| Related modules | Align list, filters, add/edit sheets, and empty states across modules. | Each module's own permissions and fields; keep medication history distinct from managing medicines and vaccines. |

Review both themes at compact, intermediate and desktop widths. Before any
further redesign, check long labels, keyboard and safe areas on installed PWA
and native devices, plus loading, empty, error, and read-only states where
applicable. These are design proposals, not changes to those screens.
