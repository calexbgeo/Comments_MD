import type { NextConfig } from "next";

// Every page and API route here is per-user and per-request (session cookie +
// live GitHub data), so Cache Components / prerendering are not used.
const nextConfig: NextConfig = {
  // The app was renamed from Comments MD to RemarkMD: the old production
  // domain sends everything (pages and API) to the new one.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "comments-md.vercel.app" }],
        destination: "https://remarkmd.vercel.app/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
