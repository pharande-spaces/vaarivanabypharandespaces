/**
 * Vaarivana landing page - Cloudflare Worker.
 *
 * Serves the static landing page from the ASSETS binding and accepts
 * enquiry form submissions on POST /api/enquiry. Submissions are written to
 * the Worker log (visible under Workers & Pages > Observability > Logs).
 * Point the form at a CRM or mail handler when one is available by setting
 * the form action in public/index.html.
 */

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=()'
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function json(body, status, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...SECURITY_HEADERS,
      ...extraHeaders
    }
  });
}

async function handleEnquiry(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...CORS_HEADERS, ...SECURITY_HEADERS } });
  }

  let payload = {};

  const contentType = request.headers.get('content-type') || '';
  try {
    if (contentType.includes('application/json')) {
      payload = await request.json();
    } else {
      const form = await request.formData();
      payload = Object.fromEntries(form.entries());
    }
  } catch (err) {
    return json({ ok: false, error: 'Could not read the submitted form.' }, 400, CORS_HEADERS);
  }

  const lead = {
    receivedAt: new Date().toISOString(),
    source: 'vaarivana-location-worker',
    name: payload.name || '',
    email: payload.email || '',
    phone: payload.phone || '',
    interest: payload.interest || '',
    message: payload.message || payload.note || ''
  };

  console.log('VAARIVANA_ENQUIRY', JSON.stringify(lead));

  return json({ ok: true, message: 'Enquiry received.' }, 202, CORS_HEADERS);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/enquiry') {
      return handleEnquiry(request);
    }

    if (url.pathname === '/health') {
      return json({ ok: true, site: env.SITE_NAME || 'Vaarivana' }, 200);
    }

    // Static assets: let the asset server handle it, then add security headers.
    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
      headers.set(key, value);
    }

    const isImmutable = /\.(css|js|jpg|jpeg|png|webp|avif|svg|ico)$/i.test(url.pathname);
    if (isImmutable && !headers.has('Cache-Control')) {
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }
};
