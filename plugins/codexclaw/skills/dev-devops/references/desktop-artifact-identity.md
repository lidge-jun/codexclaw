# Desktop artifact identity and QA receipts

When a desktop row depends on a built artifact, set `desktopArtifact: true` in
its `verdict.json`, list its goalplan IDs in `criterionIds` (for example
`["c-3"]`), and include exactly one `artifact-identity.json` in `artifactRefs`.
The identity file uses `version: 1` and these fields:

- Required `bundlePath` (the `.app` path) and `bundleExecutable` (the
  `CFBundleExecutable` value); optional non-empty `bundleIdentifier`. The
  executable component path must derive from
  `<bundlePath>/Contents/MacOS/<bundleExecutable>`. The validator checks path
  consistency; it does not read `Info.plist` to verify that value.
- `components` contains exactly one record each for `app`, `executable`,
  `archive`, `dmg`, and `updater`, plus any `sidecar` and `extension` records.
  Each has a unique non-empty `id` and a `kind`. An applicable `app` has a path
  to a `.app` directory containing `Contents/Info.plist` and a lowercase
  `sha256` bundle tree digest. Compute it with
  `node "<pluginRoot>/skills/qa/scripts/validate-evidence.mjs" --bundle-digest <path.app>`.
  The tree digest covers file bytes, paths, directories and symlink targets;
  bundle symlinks must resolve inside the bundle. Applicable executable and
  archive records carry file SHA-256 digests; every other applicable file
  component also carries a lowercase SHA-256 digest. Applicable executable,
  sidecar and extension records additionally carry non-empty `architectures`.
  An unavailable component uses `{ "applicable": false, "reason": "..." }`
  and needs no path, digest or architectures. An applicable app requires an
  applicable executable and archive.
- `signing.mode` is `ad-hoc` or `Developer ID`. A Developer ID identity needs
  non-empty `signing.teamId`; ad-hoc requires it absent or null.
  `signing.entitlements` is a normalized object of boolean, string, finite
  number or string-array values. Record values from the signature inspection.
- `toolchain.xcodeSelectPath`, `toolchain.sdk` and
  `toolchain.swiftcVersion` are required non-empty strings; `rustVersion` and
  `bunVersion` are optional when those tools were used. `coveredRowIds` must
  include the verdict's desktop scenario ID.

`validate-evidence.mjs --emit-receipt` validates referenced identities and
hashes each verdict and identity file into typed QA receipt `artifactManifest`
entries (`path`, `sha256`, `kind`, optional `criterionIds`). It copies the
validated verdict's IDs to its identity entry; receipt parsing rechecks bytes
and that binding. A schemaVersion 2+ recorded final gate requires a matching
identity entry for every non-native desktop criterion. Default v1 plans use QA
ingress validation only. A `presented: "native"` criterion uses the soft native
observation advisory and has no artifact-manifest requirement from this gate.
An ad-hoc single-architecture `.app` does not satisfy a universal Developer
ID, DMG or updater row. The archive hash binds its bytes but the validator
does not unpack it to prove the app is inside.

For scenario selection see the [acceptance matrix](native-desktop-acceptance.md#2-acceptance-matrix-desktop-matrix-01).
