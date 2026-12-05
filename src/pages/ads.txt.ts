import type { APIRoute } from 'astro';

// Authorizes the AdSense account to sell ads on this domain. Empty until the build has a publisher id.
const client = import.meta.env.PUBLIC_ADSENSE_CLIENT?.trim();

export const GET: APIRoute = () =>
  new Response(client ? `google.com, ${client.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n` : '', {
    headers: { 'Content-Type': 'text/plain' },
  });
