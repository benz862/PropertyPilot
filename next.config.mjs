/** @type {import('next').NextConfig} */
const nextConfig = {
  // Native binaries used by the follow-up end-card step
  // (src/lib/builder/endcard.ts): ffmpeg-static ships an ffmpeg binary
  // and @resvg/resvg-js a native .node binding. Both must stay out of
  // the server bundle so Node resolves them from node_modules at
  // runtime.
  serverExternalPackages: ["ffmpeg-static", "@resvg/resvg-js"],
};

export default nextConfig;
