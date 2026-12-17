import { serve, serveFile, build, parse, stringify } from "./deps.ts";

// Load environment variables from .env file into Deno.env
try {
  const envText = await Deno.readTextFile('.env');
  for (const line of envText.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    const idx = line.indexOf('=');
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    Deno.env.set(key, val);
  }
} catch (err) {
  if (!(err instanceof Deno.errors.NotFound)) console.error('Failed to load .env file:', err);
}

// Only the game and its public assets belong on the static file route.
// The project root also contains private configuration and score storage.
const publicFiles = new Set(['/index.html', '/style.css', '/snow-ride.png']);

type Score = { name: string; score: number; level: number };

function scoreEntry(value: unknown, defaultLevel?: number): Score | undefined {
  if (!value || typeof value !== 'object') return;
  const { name, score, level = defaultLevel } = value as Partial<Score>;
  if (typeof name === 'string' && typeof score === 'number' && typeof level === 'number') {
    return { name, score, level };
  }
}

async function readScores(): Promise<Score[]> {
  try {
    const rows = parse(await Deno.readTextFile('high-scores.yml'));
    // Older saved scores have no level field.
    if (!Array.isArray(rows)) return [];
    return rows.map(row => scoreEntry(row, 1)).filter((entry): entry is Score => !!entry);
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) return [];
    throw error;
  }
}

console.log("Server running on http://localhost:8000");
serve(async (req) => {
  const url = new URL(req.url);
  let path = url.pathname;
  // High-scores API: fetch top 3 via GET, submit new via POST
  if (path === "/api/high-scores") {
    if (req.method === "GET") {
      return Response.json(await readScores());
    }
    if (req.method === "POST") {
      // Require valid API key for write access
      const apiKey = req.headers.get('x-api-key') || '';
      const expectedKey = Deno.env.get('HIGH_SCORES_TOKEN') || '';
      if (!expectedKey || apiKey !== expectedKey) {
        return new Response('Unauthorized', { status: 401 });
      }
      let entry: Score | undefined;
      try {
        entry = scoreEntry(await req.json());
      } catch {
        return new Response("Invalid JSON", { status: 400 });
      }
      if (!entry) return new Response("Invalid data", { status: 400 });
      const { name, score, level } = entry;
      // Load existing top scores
      let scores = await readScores();
      // Update or insert player's score and level
      const existingIndex = scores.findIndex(s => s.name === name);
      if (existingIndex >= 0) {
        // Only overwrite if new score is higher
        if (score > scores[existingIndex].score) {
          scores[existingIndex].score = score;
          scores[existingIndex].level = level;
        }
      } else {
        scores.push({ name, score, level });
      }
      // Sort and retain top 3
      scores.sort((a, b) => b.score - a.score);
      scores = scores.slice(0, 3);
      // Persist updated high-scores
      try {
        // std@0.171 accepts YAML sequences but types the root as a mapping.
        const yaml = stringify(scores as unknown as Record<string, unknown>);
        await Deno.writeTextFile("high-scores.yml", yaml);
      } catch (err) {
        console.error("Failed to write high-scores.yml:", err);
        return new Response("Could not save score", { status: 500 });
      }
      return Response.json(scores);
    }
    return new Response("Method Not Allowed", { status: 405 });
  }
  // Suppress favicon requests
  if (path === "/favicon.ico") {
    return new Response(null, { status: 204 });
  }
  if (path === "/") path = "/index.html";
  // Bundle and serve client TypeScript modules as /bundle.js
  if (path === "/bundle.js") {
    try {
      // Bundle and inject URL from environment
      const result = await build({
        entryPoints: ["app.ts"],
        bundle: true,
        write: false,
        platform: "browser",
        format: "esm",
        define: {
          // Replace process.env.URL with actual URL from .env
          'process.env.URL': JSON.stringify(Deno.env.get('URL') || ''),
          // Replace process.env.HIGH_SCORES_TOKEN for client POST auth
          'process.env.HIGH_SCORES_TOKEN': JSON.stringify(Deno.env.get('HIGH_SCORES_TOKEN') || ''),
        },
      });
      const output = result.outputFiles[0];
      const jsCode = new TextDecoder().decode(output.contents);
      return new Response(jsCode, {
        status: 200,
        headers: { "Content-Type": "application/javascript" },
      });
    } catch (err) {
      console.error("Bundling error:", err);
      return new Response("Internal Server Error", { status: 500 });
    }
  }
  if (!publicFiles.has(path) && !path.startsWith('/assets/')) {
    return new Response("Not Found", { status: 404 });
  }
  try {
    const filePath = `.${path}`;
    return await serveFile(req, filePath);
  } catch {
    return new Response("Not Found", { status: 404 });
  }
}, {
  hostname: "0.0.0.0",
  port: 8000
});
