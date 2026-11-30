/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The live browser relay uses ws as-is: bundled, its masking helper breaks ("b.mask is not a function").
  serverExternalPackages: ["ws"],
};
export default nextConfig;
