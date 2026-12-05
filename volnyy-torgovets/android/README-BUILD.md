# Building Вольный торговец APK

The HTML5 game in `../www` is copied into `app/src/main/assets/www` by the Gradle `copyWww` task (`from ../../www`) on every `preBuild`.

## Environment

- `ANDROID_HOME=/home/ubuntu/android-sdk` (platforms;android-34, build-tools;34.0.0)
- Gradle wrapper 8.4 (bootstrapped from `/home/ubuntu/gradle/gradle-8.4`)
- Android Gradle Plugin 8.2.2
- compileSdk / targetSdk 34, minSdk 24, Java 17
- Debug keystore: `keystore.jks` (alias `androiddebugkey`, password `android`)

## Debug APK

From this `android/` directory:

```bash
ANDROID_HOME=/home/ubuntu/android-sdk ./gradlew :app:assembleDebug
```

Output: `app/build/outputs/apk/debug/app-debug.apk`

## Release APK

From this `android/` directory:

```bash
ANDROID_HOME=/home/ubuntu/android-sdk ./gradlew :app:assembleRelease
```

Output: `app/build/outputs/apk/release/app-release.apk`

Both debug and release are signed with `keystore.jks`.

## Convenience script

From the game root (`volnyy-torgovets/`):

```bash
./scripts/build-apk.sh
```

That script exports `ANDROID_HOME` / `JAVA_HOME`, copies `www` into assets, runs `assembleRelease`, and copies the APK to:

- `/workspace/volnyy-torgovets/dist/volnyy-torgovets.apk`
- `/opt/cursor/artifacts/volnyy-torgovets.apk`
