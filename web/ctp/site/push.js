// Runs in the browser's background, only to show the daily reminder
self.addEventListener('push', e => e.waitUntil(self.registration.showNotification('Today\u2019s CTP is up!', { body: 'One hole. One throw. Closest to the pin!', icon: 'icon.png', tag: 'today' })));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : self.clients.openWindow('/'))); });
