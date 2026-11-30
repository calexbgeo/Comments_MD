import type { NextConfig } from "next";

// Every page and API route here is per-user and per-request (session cookie +
// live GitHub data), so Cache Components / prerendering are not used.
const nextConfig: NextConfig = {};

export default nextConfig;
