// 앱 설치용 최소 서비스워커 (네트워크를 그대로 사용)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
