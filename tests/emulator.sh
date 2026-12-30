#!/bin/bash
# Boots a headless Android phone, installs the test build and runs tests/phone_test.py on it. Usage: tests/emulator.sh 34
API=${1:-34}
mkdir -p out
export ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME"
T=$ANDROID_HOME/cmdline-tools/latest/bin
IMG="system-images;android-$API;google_apis;x86_64"
yes 2>/dev/null | $T/sdkmanager --install "$IMG" emulator platform-tools > out/sdk.log 2>&1
echo no | $T/avdmanager create avd -f -n day1 -k "$IMG" -d pixel_5
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
adb start-server > /dev/null 2>&1
emulator -avd day1 -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 3072 > out/emulator.log 2>&1 < /dev/null &
EMU=$!
sleep 5; kill -0 $EMU || { cat out/emulator.log; exit 1; }
timeout 600 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done' || { echo "The phone never started"; tail -20 out/emulator.log; exit 1; }
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell input keyevent 82
adb install -r app/build/outputs/apk/debug/app-debug.apk || exit 1
sudo sysctl -qw net.ipv4.ip_unprivileged_port_start=0
timeout 900 python3 tests/phone_test.py "$API"
R=$?
adb logcat -d -s AndroidRuntime:E chromium:E > out/crashes.log
adb emu kill > /dev/null 2>&1
adb kill-server > /dev/null 2>&1
exit $R
