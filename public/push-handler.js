self.addEventListener("push", (event) => {
  const promise = (async () => {
    let title = "Track Birthdays";
    let body = "You have a birthday coming up!";
    let birthdayId = null;

    if (event.data) {
      try {
        const data = event.data.json();
        if (data.title) title = data.title;
        if (data.body) body = data.body;
        if (data.birthdayId) birthdayId = data.birthdayId;
      } catch (e) {
        body = event.data.text();
      }
    }

    await self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: birthdayId ? `birthday-${birthdayId}` : "birthday-notification",
      renotify: true,
      data: { birthdayId },
    });
  })();

  event.waitUntil(promise);
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const birthdayId = event.notification.data?.birthdayId;

  const promise = (async () => {
    const windows = await self.clients.matchAll({
      type: "window",
      includeUncontrolled: true,
    });
    const open = windows[0];
    if (open) {
      await open.focus().catch(() => {});
      if (birthdayId)
        open.postMessage({ type: "open-birthday", birthdayId });
      return;
    }
    await self.clients.openWindow(
      birthdayId ? `/?birthday=${encodeURIComponent(birthdayId)}` : "/",
    );
  })();

  event.waitUntil(promise);
});
