# PrayerX Mobile App — Build Summary & Next Steps

## 1. What Was Built

A Capacitor 8 native iOS and Android project wrapping the live PrayerX web app (`https://prayerx.grok.me/`) is ready in `/workspace/prayerx-app/` (and archived without `node_modules` at `/workspace/prayerx-app.zip`).

- **App ID (`appId`)**: `com.arroyograndecitizen.prayerx` *(changeable in `capacitor.config.json`, `android/app/build.gradle`, and Xcode before your first store upload)*
- **App Name**: `PrayerX`
- **Live Server Mode**: `server.url` points to `https://prayerx.grok.me` with `allowNavigation: ["prayerx.grok.me"]` and `errorPath: "offline.html"`.
  - **Why this matters for PrayerX features**: The streak counter, dove stats panel, Faithful/Devoted titles, 365-day animated dove, grace days, lifetime recognition section, color-coded year ribbons, and ribbon unlock celebration animation all live in the `prayerx.grok.me` web app (deployed via Grok Build). Because the native shell loads the live app, every web update appears inside the mobile app automatically without rebuilding the binary.
- **Offline Fallback (`www/offline.html` & `www/index.html`)**: Styled in the PrayerX palette (**Sky Blue `#4FA3D9`**, **Glimmering Gold `#D4AF37` / `#F7E08A`**, **White Marble `#F8F7F4`**) with the gold dove emblem and a one-tap Reconnect button.
- **Native Plugins Installed & Synced**:
  - `@capacitor/splash-screen` — Sky-blue branded splash screen (`launchShowDuration: 1800ms`)
  - `@capacitor/status-bar` — Sky-blue (`#4FA3D9`) status bar with light icons
  - `@capacitor/haptics` — Tactile feedback on praying-hands taps & ribbon celebrations (requires web-side JS hook below)
  - `@capacitor/push-notifications` — Ready for "so-and-so prayed for you" remote pushes once FCM / APNs keys are added
  - `@capacitor/local-notifications` — Ready for daily prayer streak reminders (requires web-side JS hook below)
  - `@capacitor/app` — Android hardware back-button and app lifecycle handling
- **Generated Icons & Splash Screens**:
  - Source icon: `/workspace/prayerx-app/assets/icon.png` (1024×1024 glimmering gold dove on sky blue)
  - Preview sheet: `/workspace/prayerx-app/assets/icon-preview.png`
  - Android adaptive icons, mipmaps, and splash drawables generated into `android/app/src/main/res/`
  - iOS `AppIcon.appiconset` and `Splash.imageset` generated into `ios/App/App/Assets.xcassets/`
- **Android Debug APK Built**: `/workspace/prayerx-app/PrayerX-debug.apk` (built with Gradle 8.14.3, OpenJDK 21, and Android SDK 36; ready to sideload onto an Android device for testing).

---

## 2. How to Open & Build Locally

### Android (Android Studio on macOS / Windows / Linux)
1. Unzip `prayerx-app.zip` and install Node dependencies:
   ```bash
   cd prayerx-app
   npm install
   npx cap sync android
   ```
2. Open in Android Studio:
   ```bash
   npx cap open android
   ```
3. To test right away on a USB-connected Android phone, enable Developer Options → USB Debugging and install `PrayerX-debug.apk` (`adb install PrayerX-debug.apk`), or press **Run** in Android Studio.
4. For Google Play release builds, generate a signed `.aab`: **Build → Generate Signed Bundle / APK → Android App Bundle**.

### iOS (Requires a Mac with Xcode 16+)
> **Note:** iOS binaries cannot be compiled on Linux. The Xcode project is already synced (`npx cap sync ios`) using Capacitor 8's Swift Package Manager (`ios/App/CapApp-SPM/Package.swift`).
1. Copy/unzip `prayerx-app.zip` onto a Mac and run:
   ```bash
   cd prayerx-app
   npm install
   npx cap sync ios
   npx cap open ios
   ```
2. In Xcode, select the **App** target:
   - Under **Signing & Capabilities**, choose your Apple Developer **Team** and confirm **Bundle Identifier** (`com.arroyograndecitizen.prayerx` or your chosen reverse-DNS ID).
   - Add the **Push Notifications** capability (and **Background Modes → Remote notifications** if desired).
   - Optionally restrict **Supported Destinations** to iPhone only if you don't want to supply iPad screenshots.
3. Run on a Simulator or connected iPhone, or use **Product → Archive** to upload to App Store Connect.

---

## 3. App Store (iOS) Submission Checklist

1. **Apple Developer Program**: Active membership ($99/year) at developer.apple.com.
2. **App ID & Bundle Identifier**: Register your Bundle ID with the **Push Notifications** capability enabled; match it in Xcode and App Store Connect.
3. **Code Signing**: Automatic signing in Xcode with your Distribution certificate / provisioning profile (or Xcode Cloud).
4. **Privacy Policy & Support URLs**: Host a public privacy policy URL (required even for free apps) explaining what user data, prayer posts, and notification tokens are stored.
5. **App Privacy ("Nutrition") Labels**: Declare data collected in App Store Connect (e.g., account info/email if applicable, user-generated prayer requests/comments, and device push tokens if notifications are enabled).
6. **Screenshots**: Required iPhone display sizes (6.9" / 6.7" and 6.5" / 6.1", plus 13" iPad if iPad is enabled).
7. **Apple App Review Guideline 4.2 (Minimum Functionality) Warning**:
   - Apple frequently rejects apps that only wrap a website in a WebView without native features.
   - **How to pass Guideline 4.2**: Wire up the web-side JS hooks (Section 6 below) before submitting so the app genuinely uses native **Push Notifications** ("so-and-so prayed for you"), **Local Notifications** (user-configurable daily prayer streak reminder), **Haptics** (praying-hands & celebration feedback), native **Share** / **StatusBar**, and a clean **offline experience**. Mention these native features explicitly in your App Review notes and provide a working demo account.

---

## 4. Google Play Store Submission Checklist

1. **Google Play Console Account**: Register a developer account ($25 one-time fee).
2. **Signed App Bundle (`.aab`)**: Build a release `.aab` signed with an upload keystore (store the `.jks` keystore and passwords safely; enroll in Google Play App Signing).
3. **Store Listing Assets**:
   - 512×512 PNG app icon (can export from `/workspace/prayerx-app/assets/icon.png`)
   - 1024×500 PNG/JPG feature graphic
   - At least 2–8 phone screenshots
   - Privacy Policy URL
4. **Policy Declarations**:
   - **Data Safety Form**: Match your backend/analytics/push token practices.
   - **Content Rating**: Complete the IARC questionnaire.
   - **App Access**: Provide demo credentials if any part of PrayerX requires sign-in.
5. **Closed Testing Requirement (New Personal Accounts)**:
   - For personal Google Play accounts created after November 2023, Google requires a **closed test with at least 12 testers opted-in continuously for 14 days** before you can apply for Production release. (Organization accounts with a D-U-N-S number are exempt.)

---

## 5. Push Notification Setup (Firebase + APNs)

The native shell already includes `@capacitor/push-notifications`, Android `POST_NOTIFICATIONS` permission, and iOS `AppDelegate.swift` APNs token forwarding. To activate live "someone prayed for you" pushes:

1. **Firebase Project (Android + optional unified relay for iOS)**:
   - Create a project in [Firebase Console](https://console.firebase.google.com/).
   - Add an Android app with package name `com.arroyograndecitizen.prayerx`.
   - Download `google-services.json` and place it at:
     `android/app/google-services.json`
     *(Note: `android/app/build.gradle` already auto-applies `com.google.gms.google-services` when `google-services.json` is present.)*
2. **Apple APNs Key (iOS)**:
   - In Apple Developer Portal → **Certificates, Identifiers & Profiles → Keys**, create a new key with **Apple Push Notifications service (APNs)** enabled and download the `.p8` file (note your Key ID and Team ID).
   - Upload the `.p8` key to Firebase Cloud Messaging (under Project Settings → Cloud Messaging → Apple app configuration) if sending pushes to both iOS and Android through FCM, or send directly to APNs from your backend.
3. **Backend Trigger**:
   - When a user taps the praying-hands button on someone's prayer request, save the recipient's registered device token(s) on the backend and send a push payload (`"[First name] prayed for you"`).

---

## 6. Web-Side Snippets for Grok Build (`https://prayerx.grok.me/`)

Add these guarded snippets inside the PrayerX web app so everything keeps working normally in desktop/mobile browsers while unlocking native features inside the Capacitor app (`window.Capacitor` is injected automatically by Capacitor's WebView).

### A. Haptics on Praying-Hands Tap & Ribbon Unlock Celebration
```js
// Safe helper — no-op in regular web browsers
export async function triggerPrayerHaptic(kind = 'pray') {
  const haptics = window.Capacitor?.Plugins?.Haptics;
  if (!haptics) return;
  try {
    if (kind === 'celebration') {
      // Ribbon unlock celebration: success notification + light follow-up pulse
      await haptics.notification({ type: 'SUCCESS' });
      setTimeout(() => haptics.impact({ style: 'LIGHT' }).catch(() => {}), 180);
    } else if (kind === 'heavy') {
      await haptics.impact({ style: 'HEAVY' });
    } else {
      // Standard praying-hands tap
      await haptics.impact({ style: 'MEDIUM' });
    }
  } catch (_) {
    // Ignore on unsupported devices
  }
}
```
Call `triggerPrayerHaptic('pray')` when tapping the praying-hands button, and `triggerPrayerHaptic('celebration')` when a new year-ribbon color celebration triggers!

### B. Daily Prayer Streak Reminder (Local Notifications)
```js
export async function scheduleDailyPrayerReminder(hour = 20, minute = 0) {
  const localNotifs = window.Capacitor?.Plugins?.LocalNotifications;
  if (!localNotifs) return;
  try {
    const perm = await localNotifs.requestPermissions();
    if (perm.display !== 'granted') return;

    // Clear previous reminder (id: 1001) before rescheduling
    await localNotifs.cancel({ notifications: [{ id: 1001 }] });

    await localNotifs.schedule({
      notifications: [
        {
          id: 1001,
          title: 'Keep your PrayerX streak alive',
          body: 'Take a moment today to lift up a brother or sister in prayer.',
          schedule: {
            on: { hour, minute },
            repeats: true,
            allowWhileIdle: true,
          },
          smallIcon: 'ic_launcher',
          iconColor: '#4FA3D9',
        },
      ],
    });
  } catch (_) {}
}
```

### C. Push Notifications Registration ("Prayed For You")
```js
export async function initPrayerPushNotifications(saveDeviceTokenToBackend) {
  const push = window.Capacitor?.Plugins?.PushNotifications;
  if (!push) return;
  try {
    let perm = await push.checkPermissions();
    if (perm.receive === 'prompt') {
      perm = await push.requestPermissions();
    }
    if (perm.receive !== 'granted') return;

    await push.addListener('registration', (token) => {
      // Send token.value + platform (window.Capacitor.getPlatform()) to PrayerX API
      if (typeof saveDeviceTokenToBackend === 'function') {
        saveDeviceTokenToBackend(token.value, window.Capacitor.getPlatform?.() || 'unknown');
      }
    });

    await push.addListener('pushNotificationActionPerformed', (action) => {
      // Navigate to /notifications or the specific prayer request
      const url = action?.notification?.data?.url;
      if (url) window.location.assign(url);
    });

    await push.register();
  } catch (_) {}
}
```

### D. Android Hardware Back Button + Status Bar
```js
export function initNativeShellBehavior() {
  const cap = window.Capacitor;
  if (!cap) return;

  // Android hardware back button navigates history before exiting
  cap.Plugins?.App?.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack || window.history.length > 1) {
      window.history.back();
    } else {
      cap.Plugins.App.exitApp();
    }
  });

  // Match native status bar to Sky Blue PrayerX header
  cap.Plugins?.StatusBar?.setBackgroundColor({ color: '#4FA3D9' }).catch(() => {});
  cap.Plugins?.StatusBar?.setStyle({ style: 'LIGHT' }).catch(() => {});
}
```

### E. CSS App-Like Polish (Safe Areas & Overscroll)
Also ensure `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />` is in `<head>`, and add:
```css
html, body {
  overscroll-behavior-y: none; /* Prevents WebView pull-to-refresh bounce */
  -webkit-tap-highlight-color: transparent;
}

/* Respect iPhone notch / Dynamic Island & bottom home indicator */
.app-header {
  padding-top: env(safe-area-inset-top);
}
.mobile-bottom-nav {
  padding-bottom: env(safe-area-inset-bottom);
}

/* Native button feel */
button, [role="button"] {
  user-select: none;
  -webkit-user-select: none;
  touch-action: manipulation;
}
```
