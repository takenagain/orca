# Self-hosted Actions

This topic starts at `b5e3ab3f72537d0f2d43568658fc68757317538f` and targets `self-hosted` in `takenagain/orca`. It does not change `main`, account PR #1 or its signed `952e88b06c9ea7db28322ebff3b1d3e3a3f77231` head. The existing account verification and local golden proof remain separate and unchanged.

## Policy and dependency ownership

Keep repository Actions enabled with `allowed_actions=local_only` and `sha_pinning_required=true`. Every executable action edge in the retained workflows points either to an existing relative composite or to a full-SHA copy inside this same repository. Reusable workflows use relative paths and therefore the caller commit; relative composites use the checked-out commit. PR E2E and WSL callers now pass the tested merge SHA, so the checked-out local actions include the workflow patch even when an older PR head predates it.

The eleven copies under `.github/actions/vendor/` contain the upstream executable distributions, metadata, runtime support files, licenses and available bundled dependency notices. Source maps, upstream tests and build dependencies are omitted. `upstream.json` records the release URL, verified release commit and SHA-256 of every copied file. The copies preserve upstream bytes; they are excluded from application formatting and marked vendored in Git. About 53 MiB of runtime/support files avoids creating or maintaining additional owner repositories. No root/mobile application dependency versions or lockfiles change.

The action calls pin one signed, dependency-only commit of `takenagain/orca`. This bootstrap works before checkout and preserves existing sparse checkouts and artifact downloads that precede checkout. It does not depend on resolving an action through an unchecked-out relative path. The pin is recorded in `.github/self-hosted-workflows.json` and every executable remote reference.

Run `bun .github/scripts/check-self-hosted-actions.mjs /tmp/orca-workflow-graph.json` using the repository Bun pin. The audit walks every retained workflow, every reusable-workflow call, every composite and every vendored action manifest. It rejects external owners, floating or unexpected SHAs, missing runtime entry points, calls into retired workflows, changed upstream bytes and retired workflows with automatic events or missing repository guards. It runs in PR checks and before the new build path.

For an upgrade, verify the upstream stable release and peeled commit, extract that exact commit, update the execution/support files and license notices, regenerate the file hashes, and sign a dependency-only commit. Point all fork action references and `actionCommit` to that commit, then repeat the dependency audit and syntax checks. Do not edit compiled upstream files to address application lint rules.

## Build and download

`self-hosted-builds.yml` runs on pushes to `self-hosted`, `orca-self-hosted-actions` and `self-hosted-build/**`. To build an exact reviewed commit before merging, push it to a branch under `self-hosted-build/`. The pushed commit must contain this workflow. Push events discover their workflow from that branch, so this path works while `main` remains the default. The optional new `workflow_dispatch` entry is not independently discoverable until the workflow is on the default branch; it is not the bootstrap path.

The workflow has only `contents: read` and `actions: read`, receives no signing/publication secrets, and checks out the event SHA. Its policy job gates three independent target lanes: one Ubuntu 24.04 x64 AppImage job, one standard Apple Silicon `macos-15` arm64 archive job, and one Ubuntu 24.04 ARM64 headless server job. Desktop matrix fail-fast is disabled; neither Linux target depends on Mac allocation. No Windows, Mac Intel, x64 server, deb or rpm build is in this artifact graph.

Download from the run's **Artifacts** section:

| Artifact | Contents and limits |
| --- | --- |
| `validation-only-desktop-linux-x64-<source SHA>` | One shared AppImage for Ubuntu, Debian and Arch Linux, BUILD-COMMIT.txt and SHA256SUMS; retained 14 days. |
| `validation-only-desktop-macos-arm64-<source SHA>` | Existing electron-builder zip archive, BUILD-COMMIT.txt and SHA256SUMS; retained 14 days. Ad-hoc signed with `-`, without Apple credentials or notarization. |
| `orca-server-linux-arm64` | Headless server tarball for 64-bit Raspberry Pi OS, checksum and BUILD-COMMIT.txt; retained 7 days. |

Both desktops are **validation only: they still carry the upstream updater and must not enter self-hosted release distribution**. Uploaded files exclude updater feeds, blockmaps, builder metadata and unpacked applications; packaging uses `--publish never`. Updater changes remain a separate patch.

Desktop lanes use the existing local validation packaging path, with host-specific native preparation and the normal afterPack native/signature checks. They omit the optional prebuilt cross-platform remote-deployment template, which otherwise requires every foreign platform. Shared application JavaScript resources remain intact. This is a validation package, not the full offline multi-platform deployment bundle. Normal PR checks, qualified release templates and other callers retain their existing behavior. The server reusable workflow defaults to both architectures; only this caller selects `arm64_only: true`. Linux format packaging defaults to AppImage/deb/rpm for existing callers; this workflow selects only AppImage.

Linux desktop native binaries retain the Ubuntu 20.04 / glibc 2.31 floor. CI extracts the actual shared AppImage, smokes its CLI and uses the existing Ubuntu 20.04 container native-PTY floor check. The Pi server retains target `linux-arm64-glibc`, pinned Node and verified native prebuilds with the glibc 2.28 server floor, then runs the existing host and minimal Ubuntu/Debian/AlmaLinux container smokes. This ABI floor is compatible with 64-bit Raspberry Pi OS Bullseye (glibc 2.31) and Bookworm (glibc 2.36); no physical Pi or desktop Ubuntu/Debian/Arch GUI testing is claimed by those hosted architecture/container checks.

Mac packaging uses the existing non-release ad-hoc path: host arm64 Swift/Rust/native inputs, explicit arm64 zip target, signature/architecture checks and packaged CLI smoke. Hardened runtime and notarization stay off for this credential-free validation path. Production Mac distribution still needs a fork-owned Developer ID identity, appropriate bundle identity, notarization and stapling verification. No upstream signing credentials, updater publication, GitHub Release, tag or deployment is used.

## Retired workflows and the default branch

The policy file lists 31 retired workflows and a reason for each. On this topic their automatic events are removed, their reusable/manual definitions remain as reference for upstream contract fixtures, and every job is guarded to `stablyai/orca`. They cover upstream release/channel publishing, Apple/Windows/mobile signing, documentation deployment, R2/Homebrew publication, review/issue automation and optional cache production/accounting. Cache consumers retain their existing build-on-miss behavior. Application tests, typechecks, unit sharding, E2E, Linux/Windows packaging, mobile validation, security and server qualification remain enabled.

This source patch does not retire the copies still on `main`. Every schedule is evaluated from the default branch; even a retained scheduled E2E workflow will continue using `main`'s old source and old external action references. Existing manual workflows are discoverable from `main`, and choosing an old source ref can still select policy-incompatible action definitions. A repository-level disable would affect that default-branch workflow and requires a separate owner decision. Changing the default branch, altering `main`, removing or disabling its schedules, or relaxing the repository-wide allow/SHA policy is outside this patch.

## Verification and admission

Local validation is distinct from GitHub execution. The original account E2E dispatch was refused with HTTP 422, `Actions has been disabled for this repository`, even though the read API reported Actions enabled. The owner sees no restriction message. An owner-only action policy does not prove event admission has resumed. Do not repeat that refused dispatch under the same conditions; use the new topic push/PR events and report only runs actually admitted, with their run URL and tested SHA.

The installed actionlint 1.7.12 is the verified latest stable release, but it does not understand the upstream `background`, `wait` and `cache-mode` keys. GitHub's current workflow syntax documents all three; the WSL read-only cache boundary is preserved. YAML parsing, exact retirement-condition comparison, dependency closure and the new build workflow's actionlint result are separate checks; legacy-key diagnostics must not be reported as a successful hosted run or as proof of a GitHub syntax rejection.

## Workflow inventory

Original triggers are from the fixed self-hosted base; complete branch/path/input filters remain in those versioned workflow files. `retired` means this topic removes automatic triggers and guards all jobs.

| Workflow | Original events | Topic disposition |
| --- | --- | --- |
| adhoc-mac-build.yml | workflow_dispatch | retired: Publishes upstream adhoc desktop channels. |
| agent-state-rules-publish.yml | workflow_dispatch | retired: Publishes upstream hosted agent rules. |
| azure-signing-smoke.yml | workflow_dispatch | retired: Consumes upstream Azure signing identity. |
| backfill-bun-aot-runtime.yml | workflow_dispatch | retired: Writes upstream release assets. |
| bot-app-catalog-smoke.yml | workflow_dispatch, schedule (23 13 * * 1) | retained |
| ci-branch-cache-sweep.yml | schedule (23 */3 * * *), workflow_dispatch | retired: Deletes Actions caches; unnecessary for initial fork validation. |
| ci-cache-warmup-platform-jobs.yml | workflow_call | retired: Upstream cache producer; consumers build on misses. |
| ci-cache-warmup-platforms.yml | push, pull_request | retired: Upstream cache producer; consumers build on misses. |
| ci-cache-warmup-unit-transforms.yml | push, pull_request | retired: Optional upstream transform-cache producer. |
| ci-cache-warmup.yml | schedule (41 */6 * * *), workflow_dispatch, push, pull_request | retired: Optional scheduled upstream cache producer. |
| ci-runner-demand.yml | schedule (23 4 * * *), workflow_dispatch | retired: Upstream runner demand accounting. |
| ci-typecheck-cache.yml | schedule (41 * * * *), workflow_dispatch, push | retired: Optional hourly upstream typecheck cache producer. |
| ci-xterm-cache.yml | push, schedule (17 5 * * *), workflow_dispatch | retired: Optional scheduled upstream xterm cache producer. |
| claude-keychain.yml | pull_request | retained |
| cloud-verify.yml | pull_request, push | retained |
| computer-e2e.yml | pull_request, workflow_dispatch, schedule (0 6 * * *) | retained |
| computer-macos-native.yml | pull_request, workflow_dispatch, schedule (0 6 * * *) | retained |
| computer-task-benchmark.yml | pull_request, workflow_dispatch | retained |
| dependency-security.yml | pull_request, workflow_call, workflow_dispatch | retained |
| dev-channel-linux-build.yml | workflow_call, workflow_dispatch | retired: Builds and publishes upstream development channels. |
| dev-channel-linux-publish.yml | workflow_call | retired: Publishes upstream Linux development channels. |
| dev-channel-win-build.yml | workflow_call, workflow_dispatch | retired: Builds and publishes upstream development channels. |
| dev-channel-win-publish.yml | workflow_call | retired: Publishes upstream Windows development channels. |
| docs.yml | release, pull_request, workflow_dispatch | retired: Deploys the upstream documentation site. |
| e2e.yml | workflow_call, workflow_dispatch, schedule (0 17 * * *) | retained |
| homebrew-bump.yml | workflow_call, workflow_dispatch | retired: Pushes upstream Homebrew tap updates. |
| hourly-mac-build.yml | schedule (0 * * * *), workflow_dispatch | retired: Signs and publishes upstream hourly desktop channels. |
| issue-os-labeler.yaml | issues | retired: Upstream issue triage automation. |
| journal-file-lock.yml | pull_request, workflow_dispatch | retained |
| main-blocking-work.yml | push, workflow_dispatch | retained |
| main-push-lint.yml | push, workflow_dispatch | retained |
| mobile-android-dependency-submission.yml | push, schedule (0 6 * * 1), workflow_dispatch | retired: Writes a dependency submission; separate fork decision. |
| mobile-android-release.yml | push, workflow_dispatch | retired: Signs and publishes upstream Android releases. |
| mobile-ios-release.yml | push, workflow_dispatch | retired: Signs and uploads upstream iOS/TestFlight releases. |
| mobile-native-fingerprint.yml | pull_request | retained |
| mobile.yml | pull_request, push | retained |
| node-next-compat.yml | schedule (0 10 * * *), workflow_dispatch | retained |
| node-server-tests.yml | pull_request, workflow_dispatch, workflow_call, schedule (30 11 * * *) | retained |
| orca-server-artifact.yml | pull_request, schedule (45 11 * * *), workflow_dispatch, workflow_call | retained |
| performance-contracts.yml | schedule (15 9 * * *), workflow_dispatch, pull_request | retained |
| pi-owner-runtime.yml | pull_request, workflow_dispatch | retained |
| pi-provider-runtime.yml | pull_request | retained |
| pr-description.yml | pull_request | retained |
| pr.yml | pull_request | retained |
| pullfrog.yml | workflow_dispatch | retired: Runs an upstream review service with upstream credentials. |
| qualified-orcad-template.yml | workflow_call | retained |
| readme-downloads-badge.yml | workflow_dispatch, schedule (17 */6 * * *), release | retired: Writes the upstream downloads badge. |
| release-cut.yml | workflow_dispatch | retired: Pushes tags, signs and publishes upstream releases. |
| release-javascript.yml | workflow_call | retained |
| release-mac-build.yml | workflow_dispatch | retired: Signs, notarizes and publishes upstream macOS assets. |
| release-mirror-r2.yml | workflow_call, workflow_dispatch | retired: Deploys release assets to upstream R2. |
| release-policy.yml | release | retired: Mutates upstream release publication. |
| release-windows-azure-twin.yml | workflow_dispatch | retired: Consumes upstream Azure signing identity. |
| rust-native.yml | push, pull_request, workflow_dispatch | retained |
| self-hosted-builds.yml | New | push builds and optional dispatch |
| unit-plan.yml | workflow_call | retained |
| unit-selection-evidence.yml | workflow_call | retained |
| unit-tests.yml | workflow_call | retained |
| win-orcad-serve-switch-e2e.yml | pull_request, workflow_dispatch | retained |
| windows-signing-rehearsal.yml | workflow_dispatch | retired: Consumes upstream SignPath signing quota. |
| windows-typecheck-parity.yml | pull_request, workflow_dispatch | retained |
| windows-wsl-e2e.yml | workflow_dispatch, workflow_call | retained |
| zcode-credential-contract.yml | pull_request, workflow_dispatch | retained |

## Reviewed action releases

| Upstream | Stable release | Verified upstream commit |
| --- | --- | --- |
| actions/checkout | [v7.0.1](https://github.com/actions/checkout/releases/tag/v7.0.1) | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| actions/setup-node | [v7.2.0](https://github.com/actions/setup-node/releases/tag/v7.2.0) | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` |
| actions/cache | [v6.1.0](https://github.com/actions/cache/releases/tag/v6.1.0) | `55cc8345863c7cc4c66a329aec7e433d2d1c52a9` |
| actions/upload-artifact | [v7.0.2](https://github.com/actions/upload-artifact/releases/tag/v7.0.2) | `cf430e030ddbb5b0abf93d22962f4752f3646cd9` |
| actions/download-artifact | [v8.0.2](https://github.com/actions/download-artifact/releases/tag/v8.0.2) | `9000827ccba6bdab643e8b6fd33ac0654aef8333` |
| actions/github-script | [v9.0.0](https://github.com/actions/github-script/releases/tag/v9.0.0) | `3a2844b7e9c422d3c10d287c895573f7108da1b3` |
| nick-fields/retry | [v4.0.0](https://github.com/nick-fields/retry/releases/tag/v4.0.0) | `ad984534de44a9489a53aefd81eb77f87c70dc60` |
| oven-sh/setup-bun | [v2.2.0](https://github.com/oven-sh/setup-bun/releases/tag/v2.2.0) | `0c5077e51419868618aeaa5fe8019c62421857d6` |
| pnpm/setup | [v3.2.0](https://github.com/pnpm/setup/releases/tag/v3.2.0) | `731dfb6463bbd11c11fd0ee11fe00ed0e36d48a1` |
| ruby/setup-ruby | [v1.349.0](https://github.com/ruby/setup-ruby/releases/tag/v1.349.0) | `d04e0ade5751d863a3a446549819cebffb0a6973` |
| actions/setup-python | [v7.1.0](https://github.com/actions/setup-python/releases/tag/v7.1.0) | `6d4fd22b20465ccc0f7354476588e8df7c9ca0e0` |

Checkout 6 to 7, setup-node 6 to 7, cache 5 to 6, github-script 8 to 9, pnpm/setup 2 to 3, setup-python 6 to 7 and Ruby 1 to its current stable release were reviewed. Upload/download retain their current major with stable patch pins; retry 4.0.0 and setup-bun 2.2.0 remain the verified stable releases. All execute with Node 24 (runner 2.327.1 or newer; authenticated Git from Docker additionally needs 2.329.0). Setup-node ESM packaging retains package metadata and matcher files; cache restore/save retain their shared distribution and subaction metadata. pnpm setup 3 retains the deprecated package-json-file input used by the existing wrapper and its install:false behavior. Repository tool pins stay Node 24, pnpm 12.18.0 and Bun 1.5.0. cargo-deny upgrades from 0.20.2 to stable 0.22.3 at verified release commit `ad2e4bfa0993badcdc05f40041a967f181494886` (source-pinned install and cache key); application compatibility/runtime fixture versions are unchanged.

## Complete retained action and reusable-workflow edges

`vendor/<name>` means `takenagain/orca/.github/actions/vendor/<name>@<actionCommit>` from the policy file. Every listed vendored manifest is a Node 24 JavaScript leaf with no further action or reusable-workflow edges. Relative paths resolve in the source/caller commit.

| Caller | Direct dependencies |
| --- | --- |
| `.github/workflows/claude-keychain.yml` | `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit` |
| `.github/workflows/performance-contracts.yml` | `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit`, `vendor/actions-upload-artifact@actionCommit` |
| `.github/workflows/computer-macos-native.yml` | `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit` |
| `.github/workflows/mobile-native-fingerprint.yml` | `./.github/actions/setup-pnpm`, `vendor/actions-checkout@actionCommit`, `vendor/actions-setup-node@actionCommit` |
| `.github/workflows/pr.yml` | `./.github/actions/build-mobile-web-bundle`, `./.github/actions/check-mobile-web-session`, `./.github/actions/check-windows-titlebar`, `./.github/actions/desktop-rust-cache`, `./.github/actions/install-mobile-dependencies`, `./.github/actions/install-node-dependencies`, `./.github/actions/prepare-linux-package-fixture`, `./.github/actions/prepare-native-runtime`, `./.github/actions/prepare-wayland-clipboard`, `./.github/actions/prepare-windows-package-rust`, `./.github/actions/prepare-xterm-dependencies`, `./.github/actions/setup-pnpm`, `./.github/workflows/e2e.yml`, `./.github/workflows/unit-plan.yml`, `./.github/workflows/unit-selection-evidence.yml`, `./.github/workflows/unit-tests.yml`, `./.github/workflows/windows-wsl-e2e.yml`, `vendor/actions-cache/restore@actionCommit`, `vendor/actions-checkout@actionCommit`, `vendor/actions-download-artifact@actionCommit`, `vendor/actions-setup-node@actionCommit`, `vendor/actions-upload-artifact@actionCommit`, `vendor/nick-fields-retry@actionCommit`, `vendor/oven-sh-setup-bun@actionCommit` |
| `.github/workflows/main-push-lint.yml` | `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit` |
| `.github/workflows/windows-typecheck-parity.yml` | `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit`, `vendor/actions-upload-artifact@actionCommit`, `vendor/oven-sh-setup-bun@actionCommit` |
| `.github/workflows/release-javascript.yml` | `./.github/actions/check-mobile-web-session`, `./.github/actions/check-windows-titlebar`, `./.github/actions/install-mobile-dependencies`, `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit`, `vendor/actions-download-artifact@actionCommit`, `vendor/actions-upload-artifact@actionCommit`, `vendor/nick-fields-retry@actionCommit` |
| `.github/workflows/self-hosted-builds.yml` | `./.github/actions/install-mobile-dependencies`, `./.github/actions/install-node-dependencies`, `./.github/actions/prepare-wayland-clipboard`, `./.github/workflows/orca-server-artifact.yml`, `vendor/actions-checkout@actionCommit`, `vendor/actions-upload-artifact@actionCommit`, `vendor/oven-sh-setup-bun@actionCommit` |
| `.github/workflows/qualified-orcad-template.yml` | `./.github/workflows/node-server-tests.yml`, `vendor/actions-cache/restore@actionCommit`, `vendor/actions-cache/save@actionCommit`, `vendor/actions-checkout@actionCommit`, `vendor/actions-download-artifact@actionCommit`, `vendor/actions-upload-artifact@actionCommit` |
| `.github/workflows/mobile.yml` | `./.github/actions/install-node-dependencies`, `vendor/actions-cache/restore@actionCommit`, `vendor/actions-checkout@actionCommit`, `vendor/oven-sh-setup-bun@actionCommit`, `vendor/ruby-setup-ruby@actionCommit` |
| `.github/workflows/computer-task-benchmark.yml` | `vendor/actions-checkout@actionCommit`, `vendor/actions-setup-python@actionCommit`, `vendor/actions-upload-artifact@actionCommit` |
| `.github/workflows/unit-tests.yml` | `./.github/actions/install-node-dependencies`, `./.github/actions/prepare-unit-transforms`, `vendor/actions-cache/restore@actionCommit`, `vendor/actions-cache/save@actionCommit`, `vendor/actions-checkout@actionCommit`, `vendor/actions-download-artifact@actionCommit`, `vendor/actions-upload-artifact@actionCommit`, `vendor/oven-sh-setup-bun@actionCommit` |
| `.github/workflows/cloud-verify.yml` | `./.github/actions/setup-pnpm`, `vendor/actions-checkout@actionCommit`, `vendor/actions-setup-node@actionCommit`, `vendor/actions-upload-artifact@actionCommit` |
| `.github/workflows/journal-file-lock.yml` | `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit` |
| `.github/workflows/win-orcad-serve-switch-e2e.yml` | `./.github/actions/desktop-rust-cache`, `./.github/actions/install-mobile-dependencies`, `./.github/actions/install-node-dependencies`, `./.github/actions/prepare-orcad-prebuilds`, `./.github/actions/prepare-windows-cli-launcher`, `./.github/actions/prepare-windows-package-rust`, `vendor/actions-checkout@actionCommit`, `vendor/actions-upload-artifact@actionCommit`, `vendor/oven-sh-setup-bun@actionCommit` |
| `.github/workflows/pi-provider-runtime.yml` | `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit` |
| `.github/workflows/windows-wsl-e2e.yml` | `./.github/actions/install-node-dependencies`, `./.github/actions/setup-wsl-test-runtime`, `vendor/actions-checkout@actionCommit`, `vendor/actions-upload-artifact@actionCommit` |
| `.github/workflows/zcode-credential-contract.yml` | `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit`, `vendor/oven-sh-setup-bun@actionCommit` |
| `.github/workflows/computer-e2e.yml` | `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit` |
| `.github/workflows/bot-app-catalog-smoke.yml` | `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit`, `vendor/actions-upload-artifact@actionCommit` |
| `.github/workflows/orca-server-artifact.yml` | `./.github/actions/build-mobile-web-bundle`, `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit`, `vendor/actions-download-artifact@actionCommit`, `vendor/actions-upload-artifact@actionCommit`, `vendor/oven-sh-setup-bun@actionCommit` |
| `.github/workflows/pi-owner-runtime.yml` | `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit` |
| `.github/workflows/unit-plan.yml` | `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit`, `vendor/actions-upload-artifact@actionCommit` |
| `.github/workflows/pr-description.yml` | `vendor/actions-checkout@actionCommit` |
| `.github/workflows/dependency-security.yml` | `./.github/actions/install-node-dependencies`, `./.github/actions/prepare-dependency-audit`, `vendor/actions-cache@actionCommit`, `vendor/actions-checkout@actionCommit`, `vendor/actions-upload-artifact@actionCommit` |
| `.github/workflows/e2e.yml` | `./.github/actions/download-pinned-orca-release`, `./.github/actions/install-node-dependencies`, `./.github/actions/prepare-native-runtime`, `vendor/actions-cache/save@actionCommit`, `vendor/actions-checkout@actionCommit`, `vendor/actions-download-artifact@actionCommit`, `vendor/actions-upload-artifact@actionCommit` |
| `.github/workflows/main-blocking-work.yml` | `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit` |
| `.github/workflows/node-server-tests.yml` | `./.github/actions/build-mobile-web-bundle`, `./.github/actions/install-node-dependencies`, `./.github/actions/prepare-headless-compiler`, `./.github/actions/prepare-orcad-prebuilds`, `./.github/actions/prepare-windows-cli-launcher`, `./.github/actions/restore-pnpm-verification`, `vendor/actions-cache/restore@actionCommit`, `vendor/actions-cache/save@actionCommit`, `vendor/actions-checkout@actionCommit`, `vendor/actions-download-artifact@actionCommit`, `vendor/actions-github-script@actionCommit`, `vendor/actions-setup-node@actionCommit`, `vendor/actions-upload-artifact@actionCommit`, `vendor/oven-sh-setup-bun@actionCommit` |
| `.github/workflows/rust-native.yml` | `vendor/actions-cache/restore@actionCommit`, `vendor/actions-cache/save@actionCommit`, `vendor/actions-checkout@actionCommit` |
| `.github/workflows/node-next-compat.yml` | `./.github/actions/install-node-dependencies`, `./.github/workflows/unit-plan.yml`, `./.github/workflows/unit-tests.yml`, `vendor/actions-checkout@actionCommit` |
| `.github/workflows/unit-selection-evidence.yml` | `./.github/actions/install-node-dependencies`, `vendor/actions-checkout@actionCommit`, `vendor/actions-download-artifact@actionCommit`, `vendor/actions-github-script@actionCommit`, `vendor/actions-upload-artifact@actionCommit` |
| `.github/actions/vendor/actions-checkout/action.yml` | leaf |
| `.github/actions/install-node-dependencies/action.yml` | `./.github/actions/prepare-native-runtime`, `./.github/actions/restore-pnpm-verification`, `./.github/actions/setup-pnpm`, `vendor/actions-cache/restore@actionCommit`, `vendor/actions-cache/save@actionCommit`, `vendor/actions-cache@actionCommit`, `vendor/actions-setup-node@actionCommit` |
| `.github/actions/vendor/actions-upload-artifact/action.yml` | leaf |
| `.github/actions/vendor/actions-setup-node/action.yml` | leaf |
| `.github/actions/setup-pnpm/action.yml` | `vendor/actions-setup-node@actionCommit`, `vendor/pnpm-setup@actionCommit` |
| `.github/actions/vendor/oven-sh-setup-bun/action.yml` | leaf |
| `.github/actions/check-windows-titlebar/action.yml` | `vendor/actions-upload-artifact@actionCommit` |
| `.github/actions/install-mobile-dependencies/action.yml` | leaf |
| `.github/actions/vendor/actions-cache/restore/action.yml` | leaf |
| `.github/actions/build-mobile-web-bundle/action.yml` | `./.github/actions/install-mobile-dependencies` |
| `.github/actions/prepare-xterm-dependencies/action.yml` | `vendor/actions-cache/restore@actionCommit` |
| `.github/actions/vendor/nick-fields-retry/action.yml` | leaf |
| `.github/actions/check-mobile-web-session/action.yml` | `vendor/actions-upload-artifact@actionCommit`, `vendor/nick-fields-retry@actionCommit` |
| `.github/actions/prepare-linux-package-fixture/action.yml` | `vendor/actions-cache/restore@actionCommit`, `vendor/actions-cache/save@actionCommit` |
| `.github/actions/desktop-rust-cache/action.yml` | `vendor/actions-cache/restore@actionCommit`, `vendor/actions-cache/save@actionCommit` |
| `.github/actions/prepare-wayland-clipboard/action.yml` | `vendor/actions-cache/restore@actionCommit`, `vendor/actions-cache/save@actionCommit` |
| `.github/actions/vendor/actions-download-artifact/action.yml` | leaf |
| `.github/actions/prepare-windows-package-rust/action.yml` | `vendor/actions-cache/restore@actionCommit`, `vendor/actions-cache/save@actionCommit` |
| `.github/actions/prepare-native-runtime/action.yml` | `vendor/actions-cache/restore@actionCommit`, `vendor/actions-cache@actionCommit` |
| `.github/actions/vendor/actions-cache/save/action.yml` | leaf |
| `.github/actions/vendor/ruby-setup-ruby/action.yml` | leaf |
| `.github/actions/vendor/actions-setup-python/action.yml` | leaf |
| `.github/actions/prepare-unit-transforms/action.yml` | `vendor/actions-cache/restore@actionCommit`, `vendor/actions-cache/save@actionCommit` |
| `.github/actions/prepare-orcad-prebuilds/action.yml` | `vendor/actions-cache/restore@actionCommit` |
| `.github/actions/prepare-windows-cli-launcher/action.yml` | `vendor/actions-cache/restore@actionCommit`, `vendor/actions-cache/save@actionCommit` |
| `.github/actions/setup-wsl-test-runtime/action.yml` | leaf |
| `.github/actions/prepare-dependency-audit/action.yml` | leaf |
| `.github/actions/vendor/actions-cache/action.yml` | leaf |
| `.github/actions/download-pinned-orca-release/action.yml` | leaf |
| `.github/actions/prepare-headless-compiler/action.yml` | `vendor/actions-cache/restore@actionCommit`, `vendor/actions-cache/save@actionCommit` |
| `.github/actions/vendor/actions-github-script/action.yml` | leaf |
| `.github/actions/restore-pnpm-verification/action.yml` | `vendor/actions-cache/restore@actionCommit` |
| `.github/actions/vendor/pnpm-setup/action.yml` | leaf |
