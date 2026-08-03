import type { NextConfig } from "next";

const repositoryName = process.env.GITHUB_REPOSITORY?.split("/")[1] ?? "";
const isGitHubProjectPage = Boolean(
  process.env.GITHUB_ACTIONS === "true" &&
    repositoryName &&
    !repositoryName.endsWith(".github.io"),
);

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath: isGitHubProjectPage ? `/${repositoryName}` : "",
};

export default nextConfig;
