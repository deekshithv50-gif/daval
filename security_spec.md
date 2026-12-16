# GramaSeva Portal Firestore Security Specification

## 1. Data Invariants
1. A user profile at `/users/{userId}` can only be created or updated by `request.auth.uid == userId`, and `role` cannot be escalated to `official_pdo` unless the caller is a verified admin.
2. PII (`email`, `phoneNumber`) is strictly isolated in `/users/{userId}/private/info` and readable/writable only by the owning UID or verified admin.
3. Complaints at `/complaints/{complaintId}` never contain raw PII; they store only `citizenMaskedId`, `ownerUid == request.auth.uid` on creation, and `status == 'submitted'` on initial submission.
4. Only verified admins (`deekshithv50@gmail.com` with `email_verified == true` or `/admins/{uid}`) may transition complaint statuses, and terminal statuses (`resolved`, `rejected`) cannot be altered by non-admins.
5. All `createdAt` and `updatedAt` timestamps must equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated write to `/users/attacker`
2. Authenticated user attempting `role: "official_pdo"` self-escalation on `/users/{uid}`
3. Shadow field injection (`isVerified: true`) on `/users/{uid}`
4. Non-owner reading `/users/victim/private/info`
5. Spoofed admin email with `email_verified: false`
6. Unauthenticated complaint creation on `/complaints/c1`
7. Complaint creation with `ownerUid` belonging to another user
8. Complaint creation bypassing initial state (`status: "resolved"`)
9. Non-admin updating complaint `status` to `"resolved"`
10. Oversized 10KB `description` string exceeding 1000 characters
11. Malicious path ID (`../etc` or 200-char string) on `/complaints/{id}`
12. Fake client timestamp (`createdAt` != `request.time`)
