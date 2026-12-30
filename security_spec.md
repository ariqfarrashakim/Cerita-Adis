# Security Spec — Kapsul Waktu Adis (Private Family Capsules)

## 1. Data Invariants
1. **Master Gate**: Every `Story` and `Place` lives under `/capsules/{capsuleId}/...`. Access requires verified Google Auth (`email_verified == true`) AND membership in the parent capsule (`memberUids` or verified lowercase `memberEmails`). Revoking membership immediately revokes all access to subcollections.
2. **Ownership & Immutability**: `ownerUid`, `createdByUid`, `createdByName`, and `createdAt` cannot be modified after creation.
3. **Strict Timestamps**: `createdAt` and `updatedAt` must equal `request.time`.
4. **No Shadow Fields**: `create` enforces `hasAll` + `hasOnly`; `update` enforces `affectedKeys().hasOnly(...)` wrapped by `isValid[Entity](incoming())`.
5. **Bounded Sizes & Lists**: Every string has a `size()` bound matching `firebase-blueprint.json`; `memberUids` and `memberEmails` are capped at 10 items.
6. **Path ID Hardening**: Single-document operations validate `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).
7. **No Unverified Email Spoofing**: All email-based membership checks require `request.auth.token.email_verified == true`.
8. **No Blanket Reads**: No `allow read: if isSignedIn()` anywhere; `list` on `/capsules` strictly requires membership.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/capsules/c1/stories/s1`.
2. Verified stranger (not in `memberUids` or `memberEmails`) reading `/capsules/c1`.
3. Unverified email spoof matching an invited email in `memberEmails` reading `/capsules/c1`.
4. Create capsule with `ownerUid` set to another user's UID.
5. Create capsule with an extra ghost field `isAdmin: true`.
6. Create capsule with `memberEmails` having 11 items (exceeds bound of 10).
7. Update capsule as invited member attempting to alter `childName` or `memberEmails`.
8. Update capsule as owner attempting to change `ownerUid` or `createdAt`.
9. Create story with `createdAt` set to a forged past timestamp (`!= request.time`).
10. Create story with invalid `tag` (`"Secret"`) or oversized `story` (>5000 chars).
11. Update story trying to inject ghost field `isVerified: true` or overwrite `createdByUid`.
12. Create place with malformed document ID (`bad id with spaces!`) or `photoUrl` using `javascript:alert(1)`.
