# Mobile apps (Android & iOS)

The phone apps are the same React app packaged with **Capacitor**, so every feature works the same on phones, tablets and laptops.

## Android – ready-made APK

The GitHub workflow builds `CommunityNest-1.0.0-android.apk` on every push.
- Share the APK with residents (website, email, WhatsApp). On the phone: tap it → allow *Install unknown apps* once → **Install**.
- First launch asks for your **server address** (e.g. `community.example.com`), then sign in.

### Signed release & Google Play
1. Create a keystore once: `keytool -genkey -v -keystore release.jks -alias communitynest -keyalg RSA -keysize 2048 -validity 10000`
2. GitHub repo → *Settings → Secrets → Actions*: `ANDROID_KEYSTORE_BASE64` (`base64 -w0 release.jks`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`.
3. The workflow then produces a signed APK. For Google Play, open `web/android` in Android Studio → *Build → Generate Signed Bundle (AAB)* and upload in the Play Console.

To pre-set your server so residents never type it, change the default in `web/src/lib/api.ts → serverUrl()` (return your URL) and rebuild.

## iPhone & iPad

**No developer account:** residents open your community address in Safari → *Share* → **Add to Home Screen**. It installs as a full-screen app with its own icon (PWA).

**App Store / TestFlight** (needs an Apple Developer account, $99/year, and a Mac):
```bash
cd web
npm install
npm run build
npx cap add ios
npx cap open ios      # opens Xcode
```
In Xcode: set your Team and bundle id → *Product → Archive* → *Distribute App* → TestFlight / App Store.

## Push notifications (optional)

1. Create a Firebase project → add an Android app with id `app.communitynest.mobile` → download `google-services.json` into `web/android/app/`.
2. iOS: enable *Push Notifications* capability in Xcode and create an APNs key in your Apple account.
3. In Amazon SNS create platform applications for FCM and APNs and set `SNS_ANDROID_APP_ARN` / `SNS_IOS_APP_ARN` on the server.
4. In the app code set `localStorage.setItem('cn.pushEnabled','1')` at startup (see `web/src/lib/native.ts`) and rebuild.

Without push, residents still get in-app notifications, email and SMS.

## Camera QR scanning

The gate console scans guest QR codes with the phone camera (Chrome / Edge / Android WebView). On devices without camera scanning, the guard types the short code shown under the QR.
