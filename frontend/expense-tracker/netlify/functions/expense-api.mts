export const config = { path: "/api/*" };

export default async function handler(request: Request) {
  const incoming = new URL(request.url);
  const { pathname } = incoming;
  const { method } = request;
  const supported =
    (method === "GET" && /^\/api\/monthly-expense-tracker\/(data|export)$/.test(pathname)) ||
    (method === "POST" && /^\/api\/monthly-expense-tracker\/(entries|items)$/.test(pathname)) ||
    ((method === "PUT" || method === "DELETE") &&
      /^\/api\/monthly-expense-tracker\/(entries|items)\/[a-zA-Z0-9_-]+$/.test(pathname));

  const headers = new Headers({ "cache-control": "no-store" });
  if (!supported) {
    return Response.json({ detail: "API route not found" }, { status: 404, headers });
  }

  const apiBase = process.env.VITE_API_URL;
  if (!apiBase) {
    return Response.json({ detail: "Expense API is unavailable" }, { status: 503, headers });
  }

  try {
    const upstream = new URL(apiBase);
    upstream.pathname = upstream.pathname.replace(/\/$/, "") + pathname;
    upstream.search = incoming.search;
    const requestHeaders = new Headers();
    for (const name of ["x-key", "content-type"]) {
      const value = request.headers.get(name);
      if (value !== null) requestHeaders.set(name, value);
    }

    const response = await fetch(upstream, {
      method,
      headers: requestHeaders,
      body: method === "GET" ? undefined : await request.arrayBuffer(),
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });

    for (const name of ["content-type", "content-disposition"]) {
      const value = response.headers.get(name);
      if (value !== null) headers.set(name, value);
    }
    return new Response(response.body, { status: response.status, headers });
  } catch {
    return Response.json({ detail: "Could not reach the expense API" }, { status: 502, headers });
  }
}
