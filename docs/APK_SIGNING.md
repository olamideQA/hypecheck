# Android APK Signing & Release Guide

## Security Rules
- **NEVER** commit `.jks`, `.keystore`, or `keystore.properties` to Git (already excluded in `.gitignore`).
- **NEVER** ship a release APK with `CAPACITOR_APP_URL` pointing to `http://`, `localhost`, or `10.0.2.2`. Setting `CAPACITOR_RELEASE=1` enforces HTTPS in `capacitor.config.ts`.

## 1. Generate a Release Keystore (Outside the Repo)
Run once and store the keystore + passwords securely in a password manager / backup drive:
```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.android-keys"
keytool -genkeypair -v `
  -keystore "$env:USERPROFILE\.android-keys\fan-competition-release.jks" `
  -alias release-key `
  -keyalg RSA -keysize 2048 -validity 10000
```

Extract the SHA-256 fingerprint for Android App Links (`ANDROID_SHA256_CERT_FINGERPRINT` in Vercel):
```powershell
keytool -list -v -keystore "$env:USERPROFILE\.android-keys\fan-competition-release.jks" -alias release-key
```

## 2. Configure `android/keystore.properties` (Gitignored)
```properties
storeFile=C:/Users/Admin/.android-keys/fan-competition-release.jks
storePassword=YOUR_STORE_PASSWORD
keyAlias=release-key
keyPassword=YOUR_KEY_PASSWORD
```

## 3. Sync & Build Release APK
```powershell
$env:CAPACITOR_RELEASE="1"
$env:CAPACITOR_APP_URL="https://your-production-domain.vercel.app"
npx cap sync android
cd android
.\gradlew.bat assembleRelease
```

Verify the signature before distributing:
```powershell
& "$env:LOCALAPPDATA\Android\Sdk\build-tools\35.0.0\apksigner.bat" verify --verbose android\app\build\outputs\apk\release\app-release.apk
```
