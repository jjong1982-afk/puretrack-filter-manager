# Security Specification — Water Purifier Filter Manager

## 1. Data Invariants
1. Every document in `purifiers`, `replacementLogs`, and `userSettings` is strictly owned by a verified authenticated user (`ownerId == request.auth.uid` and `request.auth.token.email_verified == true`).
2. A `replacementLogs` document cannot exist without a valid parent `purifiers/{purifierId}` document owned by the same user (`exists(...)` and `get(...).data.ownerId == request.auth.uid`).
3. `ownerId` and `createdAt` are immutable once created; `createdAt` and `updatedAt` must always equal `request.time`.
4. All strings have explicit bounded `.size()` checks; all dates match `^[0-9]{4}-[0-9]{2}-[0-9]{2}$`; all stage numbers are integers `1..4`; all cycle months are integers `1..36`; all inventory counts are integers `0..9999`.
5. `allow list` rules strictly evaluate `resource.data.ownerId == request.auth.uid` and never perform `get()`/`exists()` calls or delegate filtering to the client.

## 2. The "Dirty Dozen" Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Unauthenticated read/write**: Request without `request.auth` on `/purifiers/{id}`.
2. **Unverified email write**: Authenticated user with `email_verified: false` attempting to create `/purifiers/{id}`.
3. **Owner spoofing on create**: Authenticated user A creating `/purifiers/{id}` with `ownerId: "userB"`.
4. **Shadow field injection**: Creating `/purifiers/{id}` with all valid fields plus an extra `"isAdmin": true` field.
5. **Cross-user list scraping**: Authenticated user A calling `list` on `/purifiers` without matching `ownerId == userA` filter.
6. **ID poisoning**: Creating `/purifiers/{150_char_invalid_id!@#}` violating `isValidId()`.
7. **Orphaned replacement log**: Creating `/replacementLogs/{logId}` pointing to a non-existent `purifierId`.
8. **Cross-tenant replacement log**: User A creating `/replacementLogs/{logId}` pointing to User B's `purifierId`.
9. **Client timestamp forgery**: Creating `/purifiers/{id}` with `createdAt` in the past instead of `request.time`.
10. **Immutable field mutation**: Updating `/purifiers/{id}` to change `ownerId` or `createdAt`.
11. **Value poisoning on update**: Updating `stage1CycleMonths` to `"three"` (string) or `999` (out of range).
12. **UserSettings list enumeration**: Attempting `list` on `/userSettings` to enumerate other users' stock/settings.
