import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import tracks from "./tracks.json" with { type: "json" };
export function app(file) {
  const db = new DatabaseSync(file);
  db.exec(
    "CREATE TABLE IF NOT EXISTS reactions(owner TEXT, id TEXT, track TEXT, ms INTEGER, kind TEXT, created INTEGER, PRIMARY KEY(owner,id))",
  );
  const server = createServer(async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    try {
      if (!/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host))
        return send(403, {});
      if (req.url === "/" && req.method === "GET") {
        const html = readFileSync("dist/index.html");
        res.writeHead(200, {
          "Content-Type": "text/html;charset=utf-8",
          "X-Frame-Options": "DENY",
        });
        return res.end(html);
      }
      if (req.url != "/api/reactions") return send(404, {});
      const owner =
        req.headers.cookie?.match(/(?:^|; )sid=([a-f0-9-]{36})(?:;|$)/)?.[1] ||
        randomUUID();
      res.setHeader(
        "Set-Cookie",
        "sid=" +
          owner +
          "; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000",
      );
      if (req.method === "GET")
        return send(
          200,
          db
            .prepare(
              "SELECT id,track,ms,kind,created FROM reactions WHERE owner=? ORDER BY created DESC",
            )
            .all(owner),
        );
      if (
        req.method !== "POST" ||
        req.headers["content-type"] !== "application/json" ||
        req.headers.origin !== "http://" + req.headers.host
      )
        return send(403, {});
      let body = "";
      for await (const part of req) {
        body += part;
        if (body.length > 1024) return send(413, {});
      }
      const { track, ms, kind, id } = JSON.parse(body);
      if (
        !tracks.some((t) => t.id === track) ||
        !Number.isInteger(ms) ||
        ms < 0 ||
        ms > 3600000 ||
        !["Heat", "Intrigue", "Chills", "Replay"].includes(kind) ||
        typeof id !== "string" ||
        !/^[a-f0-9-]{36}$/.test(id)
      )
        return send(422, {});
      db.prepare("INSERT OR IGNORE INTO reactions VALUES(?,?,?,?,?,?)").run(
        owner,
        id,
        track,
        ms,
        kind,
        Date.now(),
      );
      send(200, { ok: true });
    } catch {
      send(400, { error: "Unable to process request" });
    }
  });
  server.once("close", () => db.close());
  return server;
}
if (import.meta.main)
  app("local.sqlite").listen(4173, "127.0.0.1", () =>
    console.log("http://127.0.0.1:4173"),
  );
