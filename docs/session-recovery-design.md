# Dub session recovery: reliability gate (2026-12-31)

## Problem
An iPad user reported that a refresh after editing again left the workspace without the imported audio. The cause on that physical device is unverified. Local browser recovery must survive tab discard, a refresh during import, and loss of navigation pointers; browser eviction or device loss requires an independent backup.

## Existing foundation and this candidate
- Original selected files are staged in IndexedDB before decode, and the decoded manifest references immutable media blobs. Four prior draft revisions are retained. A lightweight edit checkpoint records state without duplicating audio on each edit.
- IndexedDB strict transactions now include the current workspace recovery pointer alongside original media and its manifest. Do not report a successful save before the transaction completes. Keep tab pointers for tab-specific navigation, but use the database pointer when those are lost. An intentional New/quit writes an explicit blank marker; never reopen an unrelated session after that marker.
- If the initial local media transaction fails, do not silently expose an unsecured import. Request persistent storage on an explicit Import gesture, but never imply that browser permission was granted or that local persistence survives deletion of origin data.
- The audio renderer, analysis cache, GPU/FFT history and waveform display are recomputable; do not store them as critical session state or delay recovery while rebuilding them. Keep realtime recording and transport off the persistence I/O path.

## Next stage: independent private cloud recovery (design, NOT implemented)
1. Authenticate the owner and isolate sessions by owner/account. Put original media in private object storage, using content-addressed SHA-256 manifests and bounded resumable multipart uploads for large takes. Never upload user audio without the authorized cloud-save workflow. Store only protected object identifiers in the project manifest; no public bucket URLs or permanent browser credentials.
2. Journal meaningful actions (clip moves/trims, tracks, fades, routing, plugin settings, presets, recording boundaries, undo/redo, selected project, transport position), not every unrelated click. Order events with monotonically increasing revision/sequence IDs. Consolidate continuous knob gestures at safe intervals. A journal plus full snapshots is for reconstruction, not telemetry.
3. A server manifest becomes current only after referenced media and revision have been verified; atomically compare-and-swap a project head against the expected revision. Do not delete the previous checkpoint on partial upload or network loss. Preserve separate local saved, uploading, cloud verified, and failed statuses. Conflict between devices must retain both versions rather than overwrite silently.
4. On open: authenticate, verify manifest and each original asset hash/length, recover newest valid snapshot, then replay committed journal entries in strictly ordered sequence. Rebuild optional caches afterward. Report any missing asset or reverted revision explicitly. Provide a portable .dub backup and user-readable recovery log as independent escape routes.
5. Production gates: refresh during selection/import/recording/edit; tab kill before and after transaction commit; forced save failure and insufficient quota; explicit New then reload; log out/in on another device; interrupted upload/retry; stale competing revision; owner isolation; physical iPad/Safari overnight/low-storage/reload test. Compare full asset checksums, clip placement/length, routing, presets, and automation state, and test audio continuity. Do not claim zero loss before a durable acknowledgement or after unverified physical Safari storage eviction.

## References
- W3C IndexedDB 3.0: atomic transactions and strict durability hint, https://www.w3.org/TR/IndexedDB/
- WebKit storage policies: origin quotas, eviction, persistent mode, https://webkit.org/blog/14403/updates-to-storage-policy/
- SQLite write-ahead journal/checkpoint design principle, https://www.sqlite.org/wal.html
- Cloudflare R2 multipart/resumable object upload considerations, https://developers.cloudflare.com/r2/objects/upload-objects/
- Cloudflare R2 short-lived signed object operations, https://developers.cloudflare.com/r2/api/s3/presigned-urls/
