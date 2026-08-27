import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Vercel's adapter owns its function output. Standalone tracing is retained
  // only for the repository's Docker image.
  output: process.env.VERCEL ? undefined : "standalone",
  poweredByHeader: false,
  allowedDevOrigins: ["127.0.0.1"],
  async headers() {
    const production = process.env.NODE_ENV === "production";
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          ...(production ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
          { key: "Content-Security-Policy", value: `default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'${production ? "" : " 'unsafe-eval'"}; font-src 'self'; connect-src 'self'${production ? "" : " ws: wss:"}; frame-ancestors 'none'; base-uri 'self'; form-action 'self'` }
        ]
      }
    ];
  }
};

export default nextConfig;
