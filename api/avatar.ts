import type { VercelRequest, VercelResponse } from "@vercel/node";

const GITHUB_LOGIN_RE =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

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
  if (!username || !GITHUB_LOGIN_RE.test(username)) {
    return res.status(400).json({ error: "Invalid GitHub username." });
  }

  try {
    const upstream = await fetch(
      `https://github.com/${encodeURIComponent(username)}.png?size=256`,
      {
        redirect: "follow",
        headers: {
          "User-Agent": "github-wrapped-3d-studio",
        },
      },
    );

    if (!upstream.ok) {
      return res.status(404).json({ error: "Avatar not found." });
    }

    const contentType = upstream.headers.get("content-type") || "image/png";
    const buffer = Buffer.from(await upstream.arrayBuffer());

    res.setHeader("Content-Type", contentType);
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=86400, stale-while-revalidate=604800",
    );
    return res.status(200).send(buffer);
  } catch {
    return res.status(502).json({ error: "Failed to load avatar." });
  }
}
