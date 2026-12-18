// Only replay reads. Never repeat submissions, sync operations or auth callbacks.
const safeRead = /^\/(?:$|admin\/studio$|api\/(?:health|shell|dashboard|inbox|auth\/(?:me|bootstrap)|studio\/config|staff\/me|sheets\/[^/]+|public\/table\/[^/]+)$)/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== "GET" || !safeRead.test(url.pathname)) {
      return env.APP.fetch(request);
    }
    let response;
    try {
      response = await env.APP.fetch(request);
      if (response.status < 500) return response;
    } catch {
      // A failed service binding can throw before returning a response.
    }
    // Same deployment through its public ingress. Never forward cookies on redirects.
    const target = new URL("https://cnb-depot.clickworld.workers.dev");
    target.pathname = url.pathname;
    target.search = url.search;
    const headers = new Headers(request.headers);
    headers.delete("host");
    try {
      const next = await fetch(target, { headers, redirect: "manual", cache: "no-store" });
      if (next.status < 300 || next.status >= 400) return next;
    } catch {}
    return response || new Response("Service temporarily unavailable", {
      status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "2" }
    });
  }
};
