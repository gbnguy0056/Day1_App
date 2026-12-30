/* Old phones that never updated their web view can't run the page. This file sticks to old JavaScript so it can say so. */
if (typeof readBackup !== "function" || typeof render !== "function") {
  document.getElementById("app").innerHTML = "<h2>Your phone needs an update first</h2><p>Open the Play Store, search for Android System WebView, and tap Update. Then open Day 1 again.</p>";
  document.body.style.cssText = "background:#fff;color:#b3123f;font:18px/1.5 sans-serif;padding:20px";
}
