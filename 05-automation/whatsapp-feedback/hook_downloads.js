// Capture files WhatsApp Web hands to the browser as downloads (blob URL + <a download>), so Node can save them.
(() => {
  if (window.__dlHook) return { hook: "already on", captured: (window.__dl || []).length };
  window.__blobs = new Map();
  window.__dl = [];
  const mk = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (obj) => { const u = mk(obj); if (obj instanceof Blob) window.__blobs.set(u, obj); return u; };
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download || (this.href || "").startsWith("blob:")) {
      window.__dl.push({ name: this.download || "", href: this.href, at: Date.now() });
      return; // swallow: Node saves it from __blobs
    }
    return click.call(this);
  };
  window.__dlHook = true;
  return { hook: "on" };
})()
