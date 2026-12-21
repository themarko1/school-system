/** Waits until fonts and every image on the page have loaded, so photos and logos are never missing on paper. */
export async function whenPageReady(root: ParentNode = document) {
  await document.fonts?.ready;
  const imgs = Array.from(root.querySelectorAll('img'));
  await Promise.all(imgs.map(img => (img.complete ? Promise.resolve() : new Promise<void>(res => { img.addEventListener('load', () => res(), { once: true }); img.addEventListener('error', () => res(), { once: true }); }))
    .then(() => img.decode?.().catch(() => undefined))));
}

export async function printWhenReady() {
  await whenPageReady();
  window.print();
}
