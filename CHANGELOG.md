# Changelog

## 0.1.0-alpha.5

Syncs the host sidecar, shared transport core and Android transport source with `dsh-mobile` (including the unpublished `0.1.0-alpha.4` changes). All four Hosts (Windows x64, Linux x64, macOS Intel and macOS Apple Silicon) are built and verified in CI; the main DSH Mobile component catalog continues to pin `0.1.0-alpha.3` until updated separately.

### Host and shared transport core

- Accept `network-change` on stdin for in-place network recovery. The intermediate Host change now extends to `phone-sim`. Outside loopback-only mode, both watch for likely system resume and refresh endpoint network state.
- Add `--relay-policy` to `host` and `phone-sim`. The default `mixed` policy permits direct and relayed paths. `custom-only` restricts relay use to configured relays, and `relay-only` also disables direct paths. Both strict policies disable public discovery and n0 fallback.
- With `--relay-fallback-n0`, migrate eligible v1 peers that remain on a punch-only relay for 10 seconds to a lazily started n0 endpoint. The `dsh-mobile-iroh/1-drain` protocol routes new streams to the migrated connection while existing streams finish on the original connection.
- Add opt-in `--relay-probes` events with HTTPS, QUIC address discovery (QAD) and relay selection status. During multi-relay failover, temporarily quarantine the displaced relay to avoid switching back solely because its HTTPS probe succeeds. Restore candidates if all remaining relays fail.

### Android transport source

- Update the native transport and JNI bridge to parse strict relay policies and track endpoint cleanup across cancellation and session replacement. The npm candidate contains computer-side Hosts. Android APKs have a separate release process.

## 0.1.0-alpha.3

The published package includes Windows x64, Linux x64, macOS Intel and macOS Apple Silicon Hosts.

Syncs the host sidecar and shared core crates with `dsh-mobile` `main` (`f6666783`):

### Host sidecar and shared core

- Support repeatable `--relay-url` relay selection and opt-in `--relay-recovery` events for official/custom iroh relays, with concurrent relay reachability probing (`relay_probe.rs`, `relay_health.rs`).
- Enforce relay URL/host validation (refusing port `0` and bare `0x` labels), report `PAIR_DEVICE_LIMIT` when the paired-device cap is reached, and retry verified-safe unlinked `nlink == 0` targets on concurrent Unix replacement (`unix_private.rs`).

### Release verification

- Disable HTTP caching and extend post-publish npm verification retries to 30 attempts (300 s) in `verify-published-npm.mjs` and `.github/workflows/release.yml`.

## 0.1.0-alpha.2 — unreleased (preparation)

This preparation introduced macOS targets for the native Host distribution. The two darwin binaries were pending at this stage and shipped in `0.1.0-alpha.3`. For a manifest with `pendingTargets`, resolution fails with `iroh_native_artifact_pending` and `npm run check:release` rejects the candidate with `iroh_release_native_pending`.

### Desktop companion and distribution

- Add the `darwin-x64` (Intel) and `darwin-arm64` (Apple Silicon) Host targets as `native/dsh-mobile-iroh-host-darwin-x64` and `native/dsh-mobile-iroh-host-darwin-arm64`, and add both to the published file whitelist.
- Build both macOS Hosts natively in CI on `macos-15-intel` and `macos-15`. `macos-13` was retired on 2025-12-04 and the macOS 14 images on 2026-11-02, so the old Intel label cannot be used. Ad-hoc sign the Apple Silicon Host, then check Mach-O architecture, code signature and a real `id` invocation before uploading the artifact.
- Pack all four native platforms into one tarball, and run the installed-package runtime check on macOS arm64 and Intel as well, so a macOS artifact cannot ship without its own macOS runtime result.
- Require an explicit absolute artifact for every target (`--windows`, `--linux`, `--darwin-x64`, `--darwin-arm64`) when packing; a partially supplied set is rejected instead of silently shipping two platforms.
- Verify Mach-O CPU type, `MH_EXECUTE` file type and the arm64 `LC_CODE_SIGNATURE` in the release gate, and preserve the executable bit for every POSIX native binary in the archive.

### Validation

- Unit coverage for declared-pending manifests, malformed pending sets, four-target packing arguments, Mach-O header acceptance/rejection and executable-mode checks; the darwin job also runs the Host and core Rust test suites and Clippy on macOS.
- The macOS CI job introduced native build and runtime checks for the existing Unix private-storage adapter using `O_SEARCH`.

## 0.1.0-alpha.1 — 2026-10-23

Initial independent testing release. The npm companion uses the `alpha` channel; Android has its own release-signed package and release tag.

### Desktop companion and distribution

- Install an independent DSH bundle with a General settings action that opens the local iroh manager. Bind authorization to the current Desktop/Web process without requiring a copied login Token or registering another Mobile service.
- Accept the official Desktop's authenticated chunked JSON request while retaining strict framing, a 64-byte decoded body limit, loopback admission and request authorization.
- Reissue short-lived management links, replace expired management sessions and preserve the standalone CLI mode.
- Build the browser client in DSH's supported module format, verify it through the public ClientModuleRegistry and test actual installed tarballs.
- Bundle checksum-verified Windows/Linux x64 Host executables, preserve Linux execution permissions, and include original third-party notices.
- Establish an independent Android release signer, verify APK identity/ABIs/alignment, and include native and Maven dependency notices before signing.

### Transport and host

- Add a first-party iroh host with one-time pairing, persisted identity and paired peers, reconnect, listing and targeted revocation.
- Preserve HTTPS/WSS bytes through an explicitly selected loopback backend. Bound control messages, connections, proxy streams and handshake deadlines; retire owned connections when the operator or parent exits.
- Add strict stdio supervision and a trusted in-process host operator for Gateway startup, combined pairing descriptors, peer management and explicit recovery.
- Persist the Host enabled preference through fixed, versioned native private storage and a separate operation lease. Add explicit restore across Host owners; an off preference stays off, and interrupted saves are not silently replayed.
- Add an authenticated loopback browser console and real runtime owner for configuration, start/stop/reconnect, short-lived QR pairing, transport peers and TLS status. Persist non-secret configuration separately; keep upstream authorization only in process memory.
- Provision a persistent native CA and exact EndpointId leaf, recover only validated interrupted transactions, and retain the native writer lease through public Gateway activation/refresh. Renew without dropping active HTTP sessions or WSS; retain the prior live context and explicit retry on failure.
- Attach an optional public Mobile extension service with explicit providers/local directory and ordered disposal; do not implicitly import a normal DSH profile or claim all-extension compatibility.
- Protect Windows state at creation with a private DACL, validate existing state without changing ACLs, reject reparse paths and prevent replacement of an active profile lock. Use descriptor-relative private storage on Unix without chmod of existing user directories.
- Reject hard-linked private Windows files/leases and retain failed Gateway-start cleanup ownership for explicit retry.
- Guard every host CLI identity-loading entry under the TLS lease so missing or mismatched identities associated with existing CA state cannot be silently regenerated. Preserve an active phone data path after a read-only control timeout; require explicit reconnect before further control commands.

### Android

- Connect the independent WebView app to the real JNI transport, with a fixed peer-derived HTTPS Origin, pinned CA/hostname verification, restricted CONNECT for Java HTTPS and persistent device records.
- Reuse the device list, naming, startup preference and cancellable connection flow. Retain existing HTTPS pairings and keep stale requests from taking ownership of a newer connection.
- Build arm64-v8a and x86_64 native libraries; check JNI exports, R8 output, ELF and APK alignment. Keep the app package, data and signing separate from production DSH Mobile.
- Restart transport monitoring after retained-page recovery, withdraw stale queued checks and preserve the distinction between revocation and network failure.
- Preserve an authenticated remote revocation reason after the actual proxy owner finishes; do not overwrite it with a cleanup-local close. A control EOF received first still remains an ordinary disconnection.
- Avoid recursive regex backtracking while validating certificate-bearing QR descriptors. Retain JSON syntax, duplicate/unknown-field, identity, CA and byte-budget rejection.
- Escape literal JSON braces for Android's ICU regex engine so descriptor validation does not crash during initialization.
- Keep one overall connection deadline across carrier retries, and require both restore-generation and connection ownership before processing a late result.
- Serialize complete Session/CSRF Cookie batches by computer host across Activity replacement; withdraw stale UI completions and queue revocation cleanup after earlier writes. Report rejected platform writes instead of entering a partially authenticated page.

### Validation and integration preparation

- Add real local QUIC, public Mobile Gateway, HTTP/WSS, TLS negative cases, Java HTTPS and Chromium Origin/Cookie checks without model requests or production-profile changes.
- Add a real DSH-profile/frontend regression with public plugin installation, owned Workspace/Session, an unsent draft, observed mux disconnect/reconnect and device revocation. Pin the same-PC browser fixture to its phone bridge instead of letting IPv6 resolve directly to the host Gateway; do not treat the earlier browser-path check as QUIC evidence.
- Exercise complete Host/Gateway recreation with persisted identities and device credentials, expired ephemeral Cookies, fresh authentication and the rejection of stale document views.
- Exercise public Mobile 0.6.16 with actual model selection, module dependency rules, non-empty authenticated extensions and extracted Session ZIP contents while asserting zero model requests. Keep UI-layout fixtures and real runtime acceptance separate.
- Add an optional public-discovery probe, Windows/Linux CI definitions and native Android build jobs. Public CI and physical-device acceptance remain separate from local results.
- Add a bounded read-only lookup driver that separates DNS results from signature-verified pkarr records without logging identities, pairing secrets or raw network errors.
- Document the provider registration, Android ABI/signing and unified revocation work needed before any future main-repository integration.
- Update the three certificate-trust dependencies covered by RUSTSEC-2026-0381/0382/0383; retain the separate upstream `paste` maintenance warning and exact scan receipts. Add a conservative source-license inventory without presenting it as binary-distribution approval.
- Move the early non-iroh identity-envelope demo into `experiments/identity`; retain reference-sidecar checks separately from first-party evidence and preserve imported licenses.

Executed results and remaining acceptance work live in [VERIFICATION](VERIFICATION.md), not in this change list.
