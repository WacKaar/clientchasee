# Security Summary

**Reviewed Files**: 22
**Issues Resolved**: 3

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Image URL & SVG Script Risk | `firestore.rules` | 282 | `logoUrl` accepted any string up to 150 KB, allowing unsafe schemes or SVG data URIs (`data:image/svg+xml`). | Medium | Fixed | Restricted `logoUrl` in Firestore Rules and `sanitizeSafeImageUrl` (`src/utils/crmLogic.ts`, lines 489–499) to empty string, safe raster `data:image/(png\|jpeg\|webp);base64,...`, or `https://` URLs, and applied `sanitizeSafeImageUrl` before rendering in `Sidebar.tsx` and `SettingsView.tsx`. |
| Email Header Injection & Body Type Check | `server/emailProvider.ts` | 73 | `subject` and `to` were passed to Nodemailer/Resend without stripping CR/LF characters, and `POST /api/notifications/email` (`server.ts`, line 93) did not reject array JSON payloads explicitly. | Medium | Fixed | Stripped `[\r\n]+` sequences from `subject` and `to` before dispatch and added an explicit non-array object check on `req.body` returning HTTP `400`. |
| Cross-User Notification Creation Scope | `firestore.rules` | 998 | Any active member could create a notification document naming another member as `recipientUid` without verifying membership or client-assignment privileges. | Medium | Fixed | Required `recipientUid` to exist as a member in the same organization and restricted cross-member notification writes to callers authorized to create/assign clients for that recipient. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Tenant & Role Isolation | `firestore.rules` | Enforces default-deny across `/databases/{database}/documents`, requires verified Firebase Auth (`email_verified == true`), checks active `/members/{uid}` docs on every read/write, blocks privilege escalation on `/users` and `/invites`, and scopes restricted Consultants to their assigned records. |
| Email API Auth & Relay Protection | `server.ts` | Validates Firebase ID tokens on every `/api/notifications/email*` endpoint via `verifyFirebaseIdToken`, enforces per-user rate limiting, and restricts email delivery strictly to the caller's own verified account email (`403` otherwise). |
| Server Secret Handling | `server/emailProvider.ts` | Reads `RESEND_API_KEY`, `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM` strictly from server `process.env`; built client bundle (`dist/`) contains zero credential values. |
| Client Activity Audit Trail | `firestore.rules` | Client activity logs under `/organizations/{orgId}/clients/{clientId}/activities/{activityId}` are append-only (`allow update: if false`), bounded by enum and string length limits, and verified against parent client existence. |

## PoC Verification

### Unsafe Organization Logo URL Guard

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe Image URI / SVG Injection |
| Impact | Medium |
| Affected File | `firestore.rules:282`, `src/utils/crmLogic.ts:492` |
| Test Scenario | Attempt to persist and render `javascript:alert(1)` or `data:image/svg+xml;base64,PHN2Zz4=` as `organization.logoUrl`. |

#### How It Was Fixed
Added strict allowlist validation in both Firestore Security Rules (`isValidOrganization`) and client sanitization (`sanitizeSafeImageUrl`) permitting only raster `png`/`jpeg`/`webp` base64 data URIs or `https://` URLs.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Untrusted `logoUrl` (`data:image/svg+xml;base64,...` or `javascript:alert(1)`) is submitted via `updateOrganization` or direct Firestore SDK write. | Input reaches client sanitizer and Firestore write rules |
| 2 | `sanitizeSafeImageUrl` (`src/utils/crmLogic.ts:492-499`) evaluates `SAFE_DATA_IMAGE_REGEX` and `SAFE_HTTPS_IMAGE_REGEX`. | Returns `""` on mismatch |
| 3 | Direct Firestore API calls hit `isValidOrganization` (`firestore.rules:282-287`). | `PERMISSION_DENIED` returned |

#### Conclusion
**Fix Verified** - Unsafe URL schemes and active-content image formats are rejected at both the UI layer and database rule boundary.

### Email Header CR/LF Sanitization & Request Shape Check

#### Summary
| Field | Value |
|---|---|
| Issue Type | Email Header Injection / Invalid Request Shape |
| Impact | Medium |
| Affected File | `server/emailProvider.ts:73`, `server.ts:93` |
| Test Scenario | Send `POST /api/notifications/email` with an array JSON body `["bad"]` or invoke `sendEmailNotification` with `subject: "Follow-up Due\r\nBcc: attacker@evil.test"`. |

#### How It Was Fixed
Added explicit object/non-array JSON validation in `server.ts:93-96` and stripped `\r`/`\n` sequences from `subject` and `to` in `server/emailProvider.ts:73-75`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request reaches `POST /api/notifications/email` (`server.ts:78-96`). | Unauthenticated callers fail with `401`; non-object/array bodies fail with `400` |
| 2 | Validated payload reaches `sendEmailNotification` (`server/emailProvider.ts:73-75`). | `.replace(/[\r\n]+/g, ' ')` strips CR/LF sequences |
| 3 | Unit test (`server/emailProvider.test.ts:54-88`) asserts outgoing Resend payload contains no `\r` or `\n` in `subject` or `to`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Array bodies are rejected before field extraction and header-injection newline sequences are stripped prior to transport dispatch.

### Cross-User Notification Creation Guard

#### Summary
| Field | Value |
|---|---|
| Issue Type | Broken Object-Level Write Authorization |
| Impact | Medium |
| Affected File | `firestore.rules:998` |
| Test Scenario | Restricted Consultant in `org-a` attempts to create `/organizations/org-a/notifications/{notifId}` with `recipientUid` set to another member's UID (`owner-a`). |

#### How It Was Fixed
Updated `allow create` on `/organizations/{orgId}/notifications/{notifId}` so cross-user notifications require the target `recipientUid` to be a member of the same organization and require the caller to satisfy `canCreateOrgClient(orgId, incoming().recipientUid)`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Write targets `/organizations/org-a/notifications/not_1` with `recipientUid: 'owner-a'`. | Enters `allow create` rule (`firestore.rules:992-1007`) |
| 2 | `incoming().recipientUid == request.auth.uid` evaluates to `false`. | Falls through to `canCreateOrgClient` check |
| 3 | Restricted consultant cannot assign clients to `owner-a`. | `PERMISSION_DENIED` returned |

#### Conclusion
**Fix Verified** - Active members can no longer forge cross-user notifications targeting arbitrary users or unauthorized team members.
