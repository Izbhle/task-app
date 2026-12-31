// Embed the same guard in each generated worker. Root and nested workers have
// overlapping URL scopes; only actual app entry points identify our clients.
export function safeWorkerUpdate(path) {
  return `
self.addEventListener("message", event => {
  if (event.data?.type !== "TASK_APP_SAFE_UPDATE" || !event.source?.id) return;
  const sourceId = event.source.id;
  event.waitUntil((async () => {
    const clients = (await self.clients.matchAll({
      type: "window", includeUncontrolled: true
    })).filter(client => {
      const url = new URL(client.url);
      return url.origin === self.location.origin &&
        [${JSON.stringify(path)}, ${JSON.stringify(path + "index.html")}].includes(url.pathname);
    });
    if (clients.length === 1 && clients[0].id === sourceId)
      await self.skipWaiting();
  })());
});
`;
}
