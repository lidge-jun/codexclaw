# Mobile Native UX Conventions

Applies to iOS, Android, and cross-platform (RN/Flutter/KMP) product UX decisions. Framework code lives in `dev-design/references/stacks/mobile-native.md`; push/offline APIs in `dev-backend/references/core/mobile-api.md`; mobile web in `dev-design/references/build/mobile-ux.md`; fields, keyboard, search, sheets and headers in use in [interaction craft](../build/interaction-craft.md).

## 1. Platform UX Conventions

| Convention | iOS (HIG) | Android (Material 3) | Cross-platform rule |
|---|---|---|---|
| Navigation | Bottom tab bar; swipe-right back | Bottom nav bar; system gesture/button back | Use platform-native nav; never force iOS tabs on Android |
| Primary action | Nav bar right or prominent button | FAB (`56dp`) or top app bar | Respect platform placement |
| Destructive confirm | Bottom action sheet | Centered dialog | Match platform confirmation pattern |
| Pull to refresh | `UIRefreshControl` | `SwipeRefresh` | Use native indicator |
| Permissions settings | Deep link to iOS Settings | In-app settings screen | Respect OS permission flow |
| Typography | SF Pro + Dynamic Type | Roboto + `sp` scaling | Always support system accessibility text scaling |
| Haptics | `UIImpactFeedbackGenerator` | `HapticFeedbackConstants` | Map semantic haptics; never skip on destructive actions |

Architecture choice: single adaptive UI for small MVPs; platform-specific shells + shared logic for production; fully native for finance/health/OS-deep apps.

## 2. Gestures & Conflict Resolution

| Gesture | iOS / Android | Rule |
|---|---|---|
| Swipe-to-dismiss | Sheet detent / `predictiveBackGesture` | Always provide a visible close button |
| Long press | `UIContextMenuInteraction` / context menu | Secondary actions only; mirror via visible menu icon |
| Pinch zoom | `UIPinchGestureRecognizer` / `ScaleGestureDetector` | Offer accessible zoom controls |
| Edge swipe | System back (left iOS, both edges Android) | Never override system back |

Conflicts: inset horizontal carousels `16dp` from edges so edge-back passes through; trigger pull-to-refresh only at `scrollY === 0`; lock bottom-sheet drag while inner list has `scrollY > 0`.

## 3. Deep Linking & Korean In-App Browsers

Host `/.well-known/apple-app-site-association` (`applinks.details[].appID` + `paths`) for iOS Universal Links and `/.well-known/assetlinks.json` (`delegate_permission/common.handle_all_urls`, `package_name`, `sha256_cert_fingerprints`) for Android App Links. For deferred first-install attribution use Branch/Adjust or explicit clipboard opt-in (iOS 16+ prompts; Firebase Dynamic Links is retired).

KakaoTalk and Naver in-app browsers frequently ignore Universal/App Links:

```js
function openAppOrStore(appUrl, iosStore, androidStore) {
  const ua = navigator.userAgent;
  const isAndroid = /android/i.test(ua);
  if (isAndroid && /kakaotalk|naver/i.test(ua)) {
    location.href = `intent://${appUrl}#Intent;scheme=myapp;package=com.example.app;S.browser_fallback_url=${encodeURIComponent(androidStore)};end`;
  } else {
    location.href = `myapp://${appUrl}`;
    setTimeout(() => { location.href = isAndroid ? androidStore : iosStore; }, 1500);
  }
}
```

For iOS Kakao/Naver in-app browsers, guide users to external Safari (`kakaolink://` or Naver JS bridge `openExternalBrowser()`).

## 4. Permissions & Korean Privacy Compliance (개인정보보호법)

- **Timing:** ask for push after first value delivery, camera/contacts on explicit action tap, location when showing map/nearby, ATT only after benefit explanation (never as first screen—iOS rejects).
- **개인정보보호법 consent screen:** separate required `[서비스 이용약관 (필수)]` and `[개인정보 수집·이용 (필수)]` checkboxes; opt-in (unchecked) optional `[마케팅 수신 동의 (선택)]` and `[위치정보 이용 (선택)]`; age gate + legal guardian consent for `<14`; explicitly list collected fields and retention period (`회원 탈퇴 시까지` or exact duration) with detail links (`[보기>]`).

## 5. App Store Assets

- **Screenshots:** App Store `1320×2868` (6.9", 3–10/locale); Google Play `1080×2400` (2–8/locale). First 2 screenshots carry core value (<=5 words, `60pt+` high-contrast overlay); localize per store (Korean UI for KR store).
- **App icons:** iOS `1024×1024` opaque (no alpha); Android adaptive `1024×1024` foreground (`66%` inner safe circle) + `512×512` background. Test at `29px`, `60px`, and `1024px`.

### Pre-flight Checklist

- [ ] Platform-native nav & confirmation patterns, no iOS tab bar on Android; button alternatives for every gesture
- [ ] Menus and sheets for choices, alerts for confirmation and for critical news that needs an action; no permission prompt at launch
- [ ] AASA + `assetlinks.json` validated; KakaoTalk/Naver in-app browser fallback tested
- [ ] 개인정보 수집·이용 separate from 이용약관; marketing opt-in separate; `<14` gate if applicable
- [ ] Localized store screenshots; icon checked at `29/60/1024px` + Android adaptive safe zone
- [ ] Dynamic Type (iOS) / `sp` (Android) verified at max accessibility size
