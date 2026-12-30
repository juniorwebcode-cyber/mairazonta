# Security Specification — Isa Baby Store (`firestore.rules`)

## 1. Data Invariants
1. Every document ID matches `^[a-zA-Z0-9_\\-]+$` and is at most 128 characters.
2. Public catalog collections (`/products/{productId}`, `/settings/{settingId}`) allow public reads (`get`, `list`) for storefront visitors, and strictly forbid writes unless `isAdmin()` is true.
3. Orders (`/orders/{orderId}`) contain customer PII (`customerName`, `customerPhone`, `customerAddress`). Only verified `isAdmin()` accounts may `read`, `list`, `update`, or `delete` orders.
4. No user can self-assign admin privileges (`/admins/{adminId}` is read-only for the matching owner or admin and write-forbidden from clients).
5. All string fields enforce explicit `.size()` boundaries matching `firebase-blueprint.json`.
6. Timestamp fields (`createdAt`, `updatedAt`) are verified against `request.time`.

## 2. Dirty Dozen Attack Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated client writes a product to `/products/fake-item`.
2. Non-admin signed-in user updates price on `/products/bunda-rica-melancia` to `0.01`.
3. Spoofed admin token with `email: "juniorwebcode@gmail.com"` and `email_verified: false` deletes `/products/bunda-rica-melancia`.
4. Shadow field injection: admin payload includes unexpected key `isHacked: true`.
5. Oversized ID poisoning: document ID longer than 128 chars or containing spaces.
6. Non-admin reads `/orders/order-1` to harvest customer phone/address PII.
7. Non-admin runs `list` query on `/orders`.
8. Non-admin creates `/admins/{ownUid}` to escalate privileges.
9. Value poisoning: admin updates `priceRetail` with a string `"100"`.
10. Oversized description (>1200 chars) on `/products/{id}`.
11. Unauthenticated user updates `/settings/store` announcement or WhatsApp number.
12. Client creates `/orders/{id}` with tampered status `"concluido"` or negative total `-50`.
