# Native mobile

Read for React Native, Flutter, Kotlin or Swift apps. Platform behavior, gestures, deep links and store assets
are in [mobile native UX](../direction/mobile-native-ux.md). Push, offline sync and mobile APIs are in
`dev-backend/references/core/mobile-api.md`. Mobile web is in [responsive viewport](../build/responsive-viewport.md).

## 1. Detect

| Project | Run |
|---|---|
| Expo or React Native | `npm ls expo react-native react --depth=0`, `npx expo-doctor`, `npx expo install --check` |
| Flutter | `flutter --version`, `flutter pub outdated`, `pubspec.yaml` |
| Kotlin | `gradle/libs.versions.toml`, `./gradlew --version` |
| Swift | `swift --version`, `SWIFT_VERSION` and the deployment target in the project |

Keep the project's framework and versions. The versions below were current on 2026-12-26. Check again before
starting a new app.

## 2. Choose, for a new app only

| Situation | Choice |
|---|---|
| Team knows React or TypeScript | Expo |
| One custom-drawn interface on every platform | Flutter |
| Kotlin team, shared logic with native screens | Kotlin Multiplatform |
| Kotlin team, shared screens too | Compose Multiplatform. Its iOS support is stable since 1.8 |
| One platform, or deep use of new system features | Swift with SwiftUI, or Kotlin with Jetpack Compose |

Write down the reason. The team's language usually decides.

## 3. Expo and React Native

An Expo SDK fixes its React Native and React versions. Install native packages with `npx expo install <package>`.

| Expo SDK | React Native | React |
|---|---|---|
| 57 | 0.86 | 19.2 |
| 58 (stable) | 0.88 | 19.3 |
| 59 (beta) | 0.89 | 19.3 |

- React Native 0.82 and Expo SDK 55 run only the New Architecture. `newArchEnabled: false` has no effect. A
  library without support for it must be replaced before upgrading from SDK 54.
- Hermes is the default engine. The built-in JavaScriptCore was removed in 0.81.
- Use `fetch` from `expo/fetch` for streaming responses.
- Expo Router maps files in `app/` or `src/app/` to screens. `_layout.tsx` defines a stack or tabs, and a
  `(group)` folder is not part of the URL.
- With Expo prebuild, `ios/` and `android/` are generated. Change native settings through the app config or a
  config plugin. Edit those folders only when the project commits them.
- Use `FlatList` or `FlashList` for long lists. Run gesture animation on the UI thread with Reanimated.
- Keep tokens in `expo-secure-store`. `EXPO_PUBLIC_` variables are visible in the app.

```sh
npx eas-cli@latest build --platform all --profile production
npx eas-cli@latest submit --platform ios --profile production   # uploads to the store: only when asked
```

## 4. Flutter

Flutter 3.50 with Dart 3.14 is current.

- From 3.44, iOS and macOS plugins use Swift Package Manager by default. The CocoaPods registry has been
  read-only since 2 December 2026. If the project switched it off, run
  `flutter config --enable-swift-package-manager` and check `pubspec.yaml` for the same setting.
- From 3.50, new projects import `package:material_ui` or `package:cupertino_ui`, and the bundled
  `package:flutter/material.dart` is deprecated. Migrate with
  `dart fix --apply --code=migrate_design_widgets`.
- Material 3 is the default. `useMaterial3: false` is a temporary way out.
- Keep state local with `setState` or `ValueNotifier`. For shared state, use what the project has. Riverpod 3 is
  a common choice.

```dart
@riverpod
class UserNotifier extends _$UserNotifier {
  @override
  Future<User> build() => ref.watch(userRepositoryProvider).getCurrentUser();

  Future<void> rename(String name) async {
    state = const AsyncLoading();
    state = await AsyncValue.guard(() => ref.read(userRepositoryProvider).rename(name));
  }
}
```

## 5. Kotlin and Compose

- Shared code is in `shared/src/commonMain`. Platform code is in `androidMain` and `iosMain`. Ktor needs an engine
  in each.
- From Kotlin 2.0, the Compose compiler is a Gradle plugin with the same version as Kotlin.
- Set AndroidX Compose versions through the BOM. Do not pin each artifact.
- Collect flows with `collectAsStateWithLifecycle()`. Move blocking work to `Dispatchers.IO`.
- Use `ListDetailPaneScaffold` or window size classes for tablets and foldables.

## 6. Swift and SwiftUI

- In Swift 6 language mode, data races are compile errors. A newer compiler can still build in Swift 5 mode,
  so check `SWIFT_VERSION`.
- Use `@Observable` from iOS 17. Use `ObservableObject` for older targets. Guard newer APIs with
  `if #available`.

```swift
@MainActor @Observable
final class UserModel {
    enum Phase { case loading, loaded(User), failed(String) }
    private(set) var phase = Phase.loading

    func load(using service: UserService) async {
        phase = .loading
        do { phase = .loaded(try await service.currentUser()) }
        catch is CancellationError { }
        catch { phase = .failed(error.localizedDescription) }
    }
}
```

Start it from the view with `.task { await model.load(using: service) }`, which cancels when the view goes away.

## 7. Defaults that cause interaction defects

The behavior is in [interaction craft](../build/interaction-craft.md). Defaults read in the official documentation on
2026-12-31:

| Stack | Default | Do |
|---|---|---|
| React Native | `keyboardDismissMode` is `none`, `interactive` exists only on iOS | Set it on every list with a field. On Android tap and back are enough |
| React Native | `keyboardShouldPersistTaps` is `never`: the first tap on a row only closes the keyboard | `handled` |
| React Native | `clearButtonMode` is `never` and only on iOS | Draw the button for Android |
| React Navigation | `tabBarHideOnKeyboard` is `false`. `replace` puts a new screen in place of the draft | `true`. `setParams` when the draft gets its id |
| SwiftUI | Lists close the keyboard at the first scroll | `.scrollDismissesKeyboard(.interactively)` in a chat |
| SwiftUI | `ignoresSafeArea()` includes the keyboard, which then covers the field | `ignoresSafeArea(.container)` |
| SwiftUI | A new `.id()` resets the state of the view | One local id from the draft on |
| UIKit | `keyboardDismissMode` is `.none`, `clearButtonMode` is `.never` | Set both |
| UIKit | A tap recognizer takes the tap away from the row | `cancelsTouchesInView = false` |
| Compose | `imeNestedScroll()` also opens the keyboard at the end of the list | Only where wanted. For taps `clearFocus()` |
| Flutter | `onTapOutside` keeps the focus on touch | Set it, with send and attach in a `TextFieldTapRegion` |
| Flutter | `SearchAnchor` opens a full-screen route on phones | Fine as a layer, if back closes it and the list keeps its position |

## 8. Verify

- Build and test: `npx tsc --noEmit` and the test script; `flutter analyze && flutter test`;
  `./gradlew check`; `xcodebuild test -scheme <name> -destination <device>`.
- Run on an iOS simulator and an Android emulator. Try the largest text size, dark mode, a screen reader,
  rotation, offline and a cold start from a deep link.
- Run the tests of [interaction craft](../build/interaction-craft.md) there. Detox `toBeVisible()` passes at 75% visible, so
  use `toBeVisible(100)` for a field above the keyboard.
- Name each platform you did not run.
