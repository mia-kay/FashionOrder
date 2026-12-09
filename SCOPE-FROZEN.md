# FashionOrder — Frozen MVP Scope

## Purpose
A digital workspace for independent dressmakers and tailors to organise customer information, standalone garment orders, multi-garment customer requests, and production progress.

## Workflow
Customer → Garment Order / Customer Request → Production → Completion

## Sections
- **Dashboard:** Simple overview of active garments, customer count, completed orders, and production stages.
- **Customers:** Independent customer profiles, contact details, current standard and custom measurements (with independent units), customer/measurement notes, and linked orders/requests.
- **Orders:** Garment order details (`FO-XXXX`), garment type/specifications, fabric details, design references, dates (editable `orderDate`, optional `fittingDate`, delivery `deadline`), manual status, order-specific measurement snapshot, and append-only specification-change history.
- **Multi-Garment Customer Requests (`OrderGroup`):**
  - A parent `OrderGroup` (`REQ-XXXX`) represents a multi-garment customer request and must be linked to an existing `Customer` profile (`primaryCustomer`).
  - Newly created multi-garment requests require a minimum of two child garment orders and are created atomically (rolling back the group and any created children if creation fails).
  - Existing standalone garment orders remain valid with `orderGroup: null` and do not require a parent group.
  - Deleting an `OrderGroup` is blocked (`409 Conflict`) while child garment orders remain attached.
  - Deleting a `Customer` is blocked (`409 Conflict`) while referenced by either an `Order` or an `OrderGroup` (`primaryCustomer`).

## Recipient Rules
- Standalone orders link to an existing `Customer` profile.
- Individual child garments within an `OrderGroup` may either link to an existing `Customer` profile OR record recipient details directly (`recipient.name`, optional `phone`/`notes`) without creating a full customer profile.
- Every garment order retains its own independent recipient, specifications, measurement snapshot, fabric details, dates, production status, and specification-change history.

## Production Statuses
1. `preparing` — Preparing
2. `in_progress` — In Progress
3. `fitting_adjustments` — Fitting / Adjustments
4. `completed` — Completed

Statuses are manually controlled per individual garment order.

## Measurement & History Behaviour
- A customer profile holds current measurements. Each garment order stores an isolated `measurementSnapshot`, so later customer profile edits never alter historical order measurements.
- Linked-customer garments capture their snapshot from the linked recipient's `Customer` profile; non-profile recipient garments store measurements directly on the order without inheriting `primaryCustomer` measurements.
- `specificationHistory` is append-only; adding a new specification change must never overwrite or erase prior entries, and routine edits without specification changes must not auto-generate history entries.

## Excluded
AI, hours/capacity planning, working-day settings, finance/invoicing, inventory, team/payroll, customer portal, integrations, notifications, calendar, pattern drafting, and cutting optimisation.

## Security Caveat
Authentication and ownership isolation are not yet implemented. Real customer information should not be stored until security is addressed.
