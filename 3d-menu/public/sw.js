// Lightweight Service Worker for Digital Food Menu Web Push & Follower Notifications
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Real-time OS Background Push Listener (Wakes up device when Chrome is closed / screen locked)
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    try {
      data = { title: '🔥 New Special Offer from Moneky Bhai!', body: event.data ? event.data.text() : '' };
    } catch (_) {}
  }

  const LIVE_ORIGIN = 'https://phonemenu.online';
  const origin = (self.location.origin && !self.location.origin.includes('vercel.app'))
    ? self.location.origin
    : LIVE_ORIGIN;
  const title = data.title || '🔥 New Special Offer from Moneky Bhai!';
  let targetUrl = data.url || '/';
  let parsedCampId = data.campaignId || '';
  let parsedToken = data.notifToken || '';
  let targetPath = '/';
  try {
    const u = new URL(targetUrl, origin);
    targetPath = u.pathname || '/';
    parsedCampId = parsedCampId || u.searchParams.get('notif_cid') || '';
    parsedToken = parsedToken || u.searchParams.get('notif_token') || '';
  } catch (_) {}

  const tokenQuery = `${parsedCampId ? `&notif_cid=${encodeURIComponent(parsedCampId)}` : ''}${parsedToken ? `&notif_token=${encodeURIComponent(parsedToken)}` : ''}`;
  if (data.sliderId && !targetUrl.includes('openSlide=')) {
    targetUrl = `${targetPath}?openSlide=${encodeURIComponent(data.sliderId)}${data.foodId ? `&foodId=${encodeURIComponent(data.foodId)}` : ''}${tokenQuery}`;
  } else if (tokenQuery && !targetUrl.includes('notif_token=') && parsedToken) {
    targetUrl += `${targetUrl.includes('?') ? '&' : '?'}${tokenQuery.replace(/^&/, '')}`;
  }

  // Construct absolute icon and badge URLs for bulletproof mobile delivery
  const iconUrl = (data.icon && !data.icon.startsWith('data:') && !data.icon.startsWith('/src/')) 
    ? (data.icon.startsWith('http') ? data.icon : `${origin}${data.icon.startsWith('/') ? '' : '/'}${data.icon}`)
    : `${origin}/monkey_bhai_logo.png`;

  let imageUrl = undefined;
  if (data.image && typeof data.image === 'string' && !data.image.startsWith('data:') && !data.image.startsWith('/src/')) {
    imageUrl = data.image.startsWith('http') ? data.image : `${origin}${data.image.startsWith('/') ? '' : '/'}${data.image}`;
  }

  const options = {
    body: data.body || 'Check out our newly published special dish on the 3D menu!',
    icon: iconUrl,
    badge: `${origin}/favicon.svg`,
    image: imageUrl,
    vibrate: [300, 100, 200, 100, 300],
    tag: data.tag || `dgm_${data.sliderId || Date.now()}`,
    renotify: true,
    requireInteraction: true,
    data: {
      url: targetUrl,
      sliderId: data.sliderId || '',
      foodId: data.foodId || '',
      campaignId: parsedCampId,
      notifToken: parsedToken
    }
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Notification Click Handler (Brings user directly to the offer dish)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const notifData = event.notification.data || {};
  const sliderId = notifData.sliderId || '';
  const foodId = notifData.foodId || '';
  let campaignId = notifData.campaignId || '';
  let notifToken = notifData.notifToken || '';

  const LIVE_ORIGIN = 'https://phonemenu.online';
  const baseOrigin = (self.location.origin && !self.location.origin.includes('vercel.app'))
    ? self.location.origin
    : LIVE_ORIGIN;

  let targetUrl = notifData.url || '/';
  let targetPath = '/';
  try {
    const u = new URL(targetUrl, baseOrigin);
    targetPath = u.pathname || '/';
    campaignId = campaignId || u.searchParams.get('notif_cid') || '';
    notifToken = notifToken || u.searchParams.get('notif_token') || '';
  } catch (_) {}

  const tokenQuery = `${campaignId ? `&notif_cid=${encodeURIComponent(campaignId)}` : ''}${notifToken ? `&notif_token=${encodeURIComponent(notifToken)}` : ''}`;
  if (sliderId && !targetUrl.includes('openSlide=')) {
    targetUrl = `${targetPath}?openSlide=${encodeURIComponent(sliderId)}${foodId ? `&foodId=${encodeURIComponent(foodId)}` : ''}${tokenQuery}`;
  }

  const fullTargetUrl = new URL(targetUrl, baseOrigin).href;
  const targetPathname = new URL(fullTargetUrl).pathname;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // 1. Prefer an existing customer tab already on the target restaurant menu (never hijack /superadmin!)
      const matchingClient = clientList.find((c) => {
        try {
          return new URL(c.url).pathname === targetPathname;
        } catch (_) {
          return false;
        }
      });

      if (matchingClient) {
        if ('postMessage' in matchingClient) {
          matchingClient.postMessage({
            type: 'DGM_NOTIFICATION_CLICK',
            data: { sliderId, foodId, campaignId, notifToken, url: fullTargetUrl }
          });
        }
        if ('focus' in matchingClient) {
          return matchingClient.focus();
        }
        return;
      }

      // 2. Otherwise open a new window directly at the target restaurant offer URL
      if (self.clients.openWindow) {
        return self.clients.openWindow(fullTargetUrl);
      }
    })
  );
});
