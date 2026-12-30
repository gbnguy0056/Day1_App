#!/bin/bash
# Boots a headless Android phone, installs the test build and runs tests/phone_test.py on it.
set -e
API=${1:-34}
T=$ANDROID_HOME/cmdline-tools/latest/bin
IMG="system-images;android-$API;google_apis;x86_64"
yes | $T/sdkmanager --install "$IMG" emulator platform-tools > /dev/null
echo no | $T/avdmanager create avd -f -n day1 -k "$IMG" -d pixel_5 > /dev/null
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
emulator -avd day1 -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 3072 > out/emulator.log 2>&1 &
adb wait-for-device
timeout 420 bash -c 'until [ "$(adb shell getprop sys.boot_completed | tr -d "\r")" = 1 ]; do sleep 3; done'
adb shell settings put global window_animation_scale 0
adb shell input keyevent 82
adb install -r app/build/outputs/apk/debug/app-debug.apk
sudo -E env "PATH=$PATH" python3 tests/phone_test.py
