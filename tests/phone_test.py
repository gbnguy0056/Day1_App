import subprocess, time
sh = lambda *a: subprocess.run(["adb", *a], capture_output=True)
sh("shell", "am", "start", "-n", "app.day1page.test/app.day1page.MainActivity"); time.sleep(8)
open("out/1.png", "wb").write(sh("exec-out", "screencap", "-p").stdout)
print(sh("shell", "dumpsys", "webviewupdate").stdout.decode()[:600])
