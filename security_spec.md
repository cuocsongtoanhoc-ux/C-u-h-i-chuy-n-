# Security Specification: Multi-School Isolated Thematic Quiz Sessions

## 1. Data Invariants & School Privacy Isolation
- Default school (THPT Võ Thị Sáu, `thpt_vo_thi_sau`) stores sessions in `/sessions/{sessionId}` (preserving backward compatibility with existing VTS sessions).
- Every other school stores sessions strictly inside its own isolated subcollection `/schools/{schoolId}/sessions/{sessionId}`.
- A session inside `/schools/{schoolId}/sessions/{sessionId}` MUST carry `schoolId == {schoolId}` on create, read, list, update, and delete — making cross-school data access or mutation impossible.
- `id` MUST strictly match `{sessionId}` and pass `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).
- `schoolId` MUST pass `isValidId()` and remain immutable after creation (`incoming().schoolId == existing().schoolId`).
- `createdAt` and `id` MUST remain immutable after creation.
- `title` MUST be a non-empty string (`1..300` chars).
- `questions` MUST be a list of `<= 200` items.
- Only explicitly allowlisted keys may be stored (`hasOnly(...)`), blocking shadow/ghost field injection.
- Unmatched collections are denied by default (`match /{document=**} { allow read, write: if false; }`).

## 2. The "Dirty Dozen" Payloads
1. Create custom-school session with mismatched `schoolId != path.schoolId` -> REJECT
2. Update custom-school session attempting to transfer `schoolId` to another school -> REJECT
3. Create session with a ghost/shadow field (e.g. `isAdmin: true`) -> REJECT
4. Create session where `id != sessionId` -> REJECT
5. Create session with `title` empty or > 300 chars -> REJECT
6. Create session with non-numeric `createdAt` or `updatedAt` -> REJECT
7. Create session with > 200 questions -> REJECT
8. Create session with oversized or invalid-character `sessionId` or `schoolId` -> REJECT
9. Update session attempting to mutate `createdAt` or `id` -> REJECT
10. Write to an undeclared collection path (e.g. `/admins/x` or `/schools/x`) -> REJECT
11. Delete session without authentication or mismatched `schoolId` -> REJECT
12. List `/schools/{schoolId}/sessions` for documents whose `resource.data.schoolId != schoolId` -> REJECT
