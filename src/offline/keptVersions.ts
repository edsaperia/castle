// What the browser keeps of the site for use with no connection, in words, for a report of what went wrong.

/** `file` is one of the page's own, by its whole address. It tells which kept version the page is. */
export async function keptVersions(file: string): Promise<string> {
  if (!('serviceWorker' in navigator)) return 'this browser cannot keep the site';
  const names = (await caches.keys()).filter((name) => name.startsWith('castle '));
  const kept = await Promise.all(names.map(async (name) => {
    const isThis = await (await caches.open(name)).match(file);
    return `${name.slice('castle '.length)}${isThis ? ' (this page)' : ''}`;
  }));
  return `${navigator.serviceWorker.controller ? 'page came from the kept site' : 'page came from the network'}; kept: ${kept.join(', ') || 'nothing'}`;
}
