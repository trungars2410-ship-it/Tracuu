// Tra cứu cư trú – service worker
// Mỗi lần sửa app: tăng số phiên bản ở đây, trong version.json và APP_V trong index.html.
const VER = "tracuu-v27";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-512.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VER).then(c => c.addAll(CORE.map(u => new Request(u, {cache: "reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", e => { if (e.data === "skip") self.skipWaiting(); });
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  if (url.pathname.endsWith("version.json")) return; // luôn lấy từ mạng
  // Trang chính: lấy bản mới nếu mạng trả lời trong 3 giây, không thì mở bản đã lưu ngay (không treo màn hình trắng)
  if (req.mode === "navigate") {
    const net = fetch(req, {cache: "no-store"}).then(r => { if (r.ok) { const c = r.clone(); caches.open(VER).then(x => x.put("./index.html", c)); } return r; });
    e.respondWith(new Promise(resolve => {
      let done = false;
      const fallback = () => caches.match("./index.html").then(c => { if (!done && c) { done = true; resolve(c); } });
      const t = setTimeout(fallback, 3000);
      net.then(r => { if (!done) { done = true; clearTimeout(t); resolve(r); } }).catch(() => { clearTimeout(t); fallback().then(() => { if (!done) { done = true; resolve(new Response("Không có mạng và chưa có bản lưu.", {status: 503, headers: {"Content-Type": "text/plain; charset=utf-8"}})); } }); });
    }));
    return;
  }
  // Phông chữ Google: lưu lại để dùng khi không có mạng
  if (url.host === "fonts.googleapis.com" || url.host === "fonts.gstatic.com") {
    e.respondWith(caches.open(VER + "-fonts").then(c => c.match(req).then(hit => hit || fetch(req).then(r => { c.put(req, r.clone()); return r; }))));
    return;
  }
  if (url.origin === location.origin) e.respondWith(caches.match(req, {ignoreSearch: true}).then(hit => hit || fetch(req)));
});
