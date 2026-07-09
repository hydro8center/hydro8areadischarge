/* Service Worker — Cross Section PWA
   ศูนย์อุทกวิทยาชลประทานภาคใต้
   กลยุทธ์:
   - หน้าแอป (navigation): network-first → ได้เวอร์ชันใหม่เสมอเมื่อมีเน็ต, ออฟไลน์ใช้ตัวที่แคชไว้
   - ไฟล์อื่นของแอป + ฟอนต์: cache-first → เปิดเร็ว ใช้ออฟไลน์ได้
   - Google Sheets (docs.google.com): network-only → ข้อมูลสดเสมอ ไม่แคช */

const CACHE = 'crs-app-v1';   // เปลี่ยนเลขเวอร์ชันทุกครั้งที่อัปเดตแอป เช่น crs-app-v2
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;

  // ข้อมูลจาก Google Sheets ต้องสดเสมอ
  if (url.hostname === 'docs.google.com') return;

  // หน้าแอป: network-first
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // ไฟล์อื่น (ไอคอน ฟอนต์ ฯลฯ): cache-first แล้วเก็บลงแคชเมื่อโหลดสำเร็จ
  e.respondWith(
    caches.match(e.request).then((hit) => {
      if (hit) return hit;
      return fetch(e.request).then((res) => {
        if (res.ok && (url.origin === location.origin ||
            url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com')) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      });
    })
  );
});
