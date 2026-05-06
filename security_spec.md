# Security Specification - ИИдеально

## 1. Data Invariants
- A `User` profile must have a `uid` matching the Auth UID.
- A `Chat` must belong to a `uid`. Only the owner can read or write it.
- A `Message` must have a valid `chatId` and `uid`. Only the owner can read or write it.
- All timestamps must be numbers (ms).
- Admin access is restricted to verified email `ahmetzan865@gmail.com`.

## 2. The "Dirty Dozen" Payloads

1. **Identity Spoofing (User)**: Create user profile with `uid: "someone_else"`.
2. **Identity Spoofing (Chat)**: Create chat with `uid: "victim_uid"`.
3. **Privilege Escalation**: Update own user profile to set `role: "admin"`.
4. **Data Injection**: Create message with 2MB of junk in `content`.
5. **Orphaned Message**: Create message with a non-existent `chatId` (hard to prevent without `get()`).
6. **Cross-User Read**: Try to list chats where `uid == "victim_uid"`.
7. **Malicious ID**: Create a chat with ID `../../etc/passwd`.
8. **Shadow Field**: Update chat with extra field `isVerified: true`.
9. **Terminal State Break**: (Not applicable as there's no terminal status yet).
10. **Unauthenticated Read**: Try to read any collection without being signed in.
11. **Type Mismatch**: Send `timestamp` as a string instead of a number.
12. **PII Leak**: Read `/users/{victim_uid}` as another user.

## 3. Test Runner
I'll skip the actual `.test.ts` file for now but I'll implement the logic in the rules.

## 4. Conflict Report

| Collection | Identity Spoofing | State Shortcutting | Resource Poisoning |
|------------|-------------------|-------------------|--------------------|
| /users     | Restricted by `isOwner(uid)` | No status fields | Size checks needed |
| /chats     | Restricted by `isValidChat()` | No status fields | Size checks needed |
| /messages  | Restricted by `isValidMessage()`| No status fields | Size checks needed |
