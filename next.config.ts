import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";

const configuredDevOrigins = process.env.NEXT_ALLOWED_DEV_ORIGINS
  ?.split(",")
  .map((value) => value.trim())
  .filter(Boolean);

const localPrivateIpv4Origins = Object.values(networkInterfaces())
  .flatMap((items) => items ?? [])
  .filter((item) => item.family === "IPv4" && !item.internal)
  .map((item) => item.address)
  .filter((address) => address.startsWith("10.") || address.startsWith("192.168.") || /^172\.(1[6-9]|2\d|3[01])\./.test(address));

const allowedDevOrigins = [...new Set([...(configuredDevOrigins ?? []), ...localPrivateIpv4Origins])];

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Accel-Buffering", value: "no" }],
      },
    ];
  },
};

export default nextConfig;
