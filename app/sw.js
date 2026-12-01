self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(_){d={title:'Y Axis Tuition',body:e.data?e.data.text():''}}
 e.waitUntil(self.registration.showNotification(d.title||'Y Axis Tuition',{body:d.body||'',icon:'/assets/images/logo.png',badge:'/assets/images/logo.png',data:{url:d.url||'/app/'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const u=(e.notification.data&&e.notification.data.url)||'/app/';
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l){if(c.url.indexOf('/app')>-1&&'focus' in c){try{c.postMessage({yxgo:u})}catch(_){}return c.focus()}}return self.clients.openWindow(u)}))});
self.addEventListener('fetch',()=>{});
