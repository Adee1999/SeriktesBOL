# SeriktesBol Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Default-Deny Catch-All**: All unspecified paths are denied for both reads and writes.
2. **Admin-Only Writes**: Only verified administrators (`request.auth != null && request.auth.token.email_verified == true` and either `request.auth.token.email.lower() in ['tedem.yt@gmail.com', 'aeafury@gmail.com', 'serikbolsyn9400@gmail.com']` or an existing `/admins/{uid}` document) may create, update, or delete `/templates`, `/categories`, `/materials`, `/settings`, or `/admins`.
3. **Public Storefront Reads Without Client Trust**:
   - Storefront visitors (unauthenticated or authenticated) can read `templates`, `categories`, and `materials` ONLY where `resource.data.isPublic == true` (enforced inside `allow get, list` on `resource.data`).
   - Storefront visitors can `get` `/settings/public` ONLY when `resource.data.isPublic == true`. Listing `/settings` is restricted to admins.
4. **No Secrets or PII in Public Collections**: `adminPassword` is never stored in `/settings/public`; admin authentication uses Google Sign-In (`email_verified == true`).
5. **Path Variable & Payload Integrity**:
   - Every single-document operation (`get`, `create`, `update`, `delete`) validates `isValidId(...)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
   - Every `create` enforces exact required/allowed keys (`hasAll` + `hasOnly`), `data.id == pathId`, string `.size()` limits matching `firebase-blueprint.json`, numeric bounds, and `createdAt == request.time` / `updatedAt == request.time`.
   - Every `update` invokes `isValid[Entity](incoming())`, uses `incoming().diff(existing()).affectedKeys().hasOnly(...)`, protects immutable fields (`id`, `createdAt`), and enforces `updatedAt == request.time`.
6. **Referential Integrity on Templates**: Creating or updating a template verifies `exists(/databases/$(database)/documents/categories/$(incoming().categoryId))` or `existsAfter(...)` (supporting atomic batch seeding of categories and templates).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Template Create**: Anonymous visitor tries `setDoc(/templates/tpl-hack, ...)` -> `PERMISSION_DENIED`.
2. **Non-Admin Signed-In User Update**: Authenticated non-admin user tries updating `/materials/banner` `pricePerSqm` to `1` -> `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: Token with `email: 'tedem.yt@gmail.com'` and `email_verified: false` tries to write `/settings/public` -> `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection on Create**: Admin creates template with extra key `isVerified: true` or `adminSecret: 'x'` -> `PERMISSION_DENIED` (`hasOnly` rejects).
5. **Shadow Field Injection on Update**: Admin updates `/settings/public` adding `adminPassword: '1234'` -> `PERMISSION_DENIED` (`affectedKeys().hasOnly` & `isValidPublicSettings` reject).
6. **Path ID Poisoning**: Request uses document ID `../../etc/passwd` or 200-char string -> `PERMISSION_DENIED` (`isValidId` rejects).
7. **ID Mismatch Spoofing**: Document at `/templates/tpl-1` sets `data.id = 'tpl-2'` -> `PERMISSION_DENIED`.
8. **Type / Value Poisoning on Price**: Admin tries setting `pricePerSqm: -500` or `"free"` -> `PERMISSION_DENIED`.
9. **Oversized String Exhaustion**: Admin tries writing `title` of 500 chars (> 200) or `imageUrl` > 900,000 chars -> `PERMISSION_DENIED`.
10. **Client-Forged Timestamp**: Payload sets `createdAt` or `updatedAt` to a client `Timestamp` instead of `request.time` -> `PERMISSION_DENIED`.
11. **Immutable `createdAt` Tampering on Update**: Update modifies `createdAt` on an existing template or category -> `PERMISSION_DENIED`.
12. **Blanket List / Private Settings Scrape**: Unauthenticated visitor queries `/settings` (`list`) or `/admins` (`get`/`list`) -> `PERMISSION_DENIED`.
13. **Promo Code Balance Leak**: Unauthenticated or non-admin user tries `get` or `list` on `/promoCodes` -> `PERMISSION_DENIED` (only `/activePromoCodes/{code}` supports single-doc `get` without balances or `list`).
14. **Promo Order Privacy & State Forgery**: Non-admin tries to `list`/`get`/`update` `/promoOrders`, or attempts to `create` an order with `status: 'confirmed'`, non-zero `cashbackAmount`, or an inactive/non-existent `promoCode` -> `PERMISSION_DENIED`.
15. **Lowercase Promo Code Poisoning**: Request uses lowercase promo code ID `asanov` in `/promoCodes`, `/activePromoCodes`, or `/promoOrders` -> `PERMISSION_DENIED` (`isValidPromoCodeId` requires `^[A-Z0-9_\-]{2,32}$`).

