import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  GitHubApiError,
  fetchMultiYearGitHubStats,
  isValidGitHubLogin,
} from "../src/lib/github-stats.js";

function getSingleQueryParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const username = getSingleQueryParam(req.query.username).trim();
  if (!username || !isValidGitHubLogin(username)) {
    return res.status(400).json({
      error: "Please provide a valid GitHub username.",
      code: "INVALID_USERNAME",
    });
  }

  const rawYears = getSingleQueryParam(req.query.years).trim();
  const parsedYears = rawYears
    ? rawYears
        .split(",")
        .map((y) => Number(y.trim()))
        .filter((y) => Number.isInteger(y) && y >= 2008 && y <= 2100)
    : undefined;

  // Read optional BYO visitor PAT from header — NEVER log or persist this value
  const headerToken = req.headers["x-github-token"];
  const visitorToken =
    typeof headerToken === "string" && headerToken.trim().length > 0
      ? headerToken.trim()
      : null;

  const token = visitorToken ?? process.env.GITHUB_TOKEN?.trim() ?? null;

  try {
    const result = await fetchMultiYearGitHubStats({
      username,
      years: parsedYears,
      token,
      isVisitorToken: Boolean(visitorToken),
      useProxyAvatar: true,
    });

    if (visitorToken) {
      res.setHeader("Cache-Control", "no-store, private");
    } else {
      res.setHeader(
        "Cache-Control",
        "public, s-maxage=1800, stale-while-revalidate=3600",
      );
    }

    return res.status(200).json(result);
  } catch (err) {
    res.setHeader("Cache-Control", "no-store");
    if (err instanceof GitHubApiError) {
      return res.status(err.status).json({
        error: err.message,
        code: err.code,
      });
    }
    return res.status(500).json({
      error: "Unexpected error while fetching GitHub statistics.",
      code: "INTERNAL_ERROR",
    });
  }
}
