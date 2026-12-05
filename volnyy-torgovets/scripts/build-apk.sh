#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ANDROID_DIR="$ROOT/android"
DIST_DIR="$ROOT/dist"
ARTIFACTS_DIR="/opt/cursor/artifacts"

export ANDROID_HOME="${ANDROID_HOME:-/home/ubuntu/android-sdk}"
export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$ANDROID_HOME}"

if [ -z "${JAVA_HOME:-}" ]; then
  if [ -d /usr/lib/jvm/java-21-openjdk-amd64 ]; then
    export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
  elif [ -d /usr/lib/jvm/java-17-openjdk-amd64 ]; then
    export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
  fi
fi

if [ -n "${JAVA_HOME:-}" ]; then
  export PATH="$JAVA_HOME/bin:$PATH"
fi
export PATH="$ANDROID_HOME/platform-tools:$PATH"

echo "ANDROID_HOME=$ANDROID_HOME"
echo "JAVA_HOME=${JAVA_HOME:-}"

ASSETS_WWW="$ANDROID_DIR/app/src/main/assets/www"
mkdir -p "$ASSETS_WWW"
cp -a "$ROOT/www/." "$ASSETS_WWW/"
echo "Copied www -> $ASSETS_WWW"

cd "$ANDROID_DIR"
./gradlew :app:assembleRelease --no-daemon

APK="$ANDROID_DIR/app/build/outputs/apk/release/app-release.apk"
if [ ! -f "$APK" ]; then
  APK="$(find "$ANDROID_DIR/app/build/outputs/apk/release" -name '*.apk' | head -n 1)"
fi
if [ -z "$APK" ] || [ ! -f "$APK" ]; then
  echo "assembleRelease did not produce an APK" >&2
  exit 1
fi

mkdir -p "$DIST_DIR" "$ARTIFACTS_DIR"
cp "$APK" "$DIST_DIR/volnyy-torgovets.apk"
cp "$APK" "$ARTIFACTS_DIR/volnyy-torgovets.apk"
echo "Copied APK to $DIST_DIR/volnyy-torgovets.apk"
echo "Copied APK to $ARTIFACTS_DIR/volnyy-torgovets.apk"
