# Docus

Private implementation repository for the Sneat Docus extension. It owns the
Angular host app and `@sneat/extension-docus` runtime library. Its public data
and integration contract is published separately from
[`ext-docus`](../ext-docus) as `@sneat/extension-docus-contract`.

## Frontend

```sh
cd frontend
pnpm install
pnpm exec nx run-many -t lint test build
```

The host app imports the runtime; extension integrations import only the public
contract. The runtime remains private and is not released from this repository.

## Standards

This is a **Sneat extension** — build it against the shared platform standards:

- **[Sneat extension standards](https://github.com/sneat-co/sneat-libs/blob/main/docs/extension-standards/README.md)** — backend wiring, frontend apps, and UX conventions.
- **[Frontend UX standards](https://github.com/sneat-co/sneat-specs/blob/main/standards/frontend-ux/README.md)** — cards, buttons, lists, page layout, forms, modals, and loading/empty/error states.
- **[Screen flows & the UI component checklist](https://github.com/sneat-co/sneat-specs/blob/main/standards/frontend-ux/flows.md)** — read **before** building any form, page, or wizard: it covers how screens connect (entry → action → exit) so they don't end up orphaned.
