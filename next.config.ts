import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	// AGENTS.md is hand-written; stop `next dev` from inserting its own blocks.
	agentRules: false,
	cacheComponents: true,
	// The floating dev badge sits on top of the full-screen timer.
	devIndicators: false,
	experimental: { agentUpgrade: false },
	partialPrefetching: true,
};

export default nextConfig;
