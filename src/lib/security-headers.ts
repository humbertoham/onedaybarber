type SecurityHeader = { key: string; value: string };

const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.mercadopago.com https://www.mercadopago.com",
  "connect-src 'self' https://api.mercadopago.com https://*.mercadopago.com",
  "frame-src https://*.mercadopago.com https://www.mercadopago.com",
].join("; ");

export function getSecurityHeaders(): SecurityHeader[] {
  return [
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value:
        "camera=(), microphone=(), geolocation=(), payment=(self \"https://www.mercadopago.com\" \"https://*.mercadopago.com\")",
    },
    { key: "Content-Security-Policy", value: csp },
  ];
}
