// Local API that lists the PSN trophies of the NPSSO owner, used by the extension in ../extension.
// The NPSSO is sent by the UI on each request and is never stored or logged.
// Listens only on 127.0.0.1 so the token-accepting endpoints are not exposed on the network.
import path from "path";
import {
  getTitleTrophies,
  getUserTitles,
  getUserTrophiesEarnedForTitle,
  Trophy,
  TrophyTitle,
  AuthTokensResponse,
} from "psn-api";
import { AuthenticationService } from "./AuthenticationService";
import { MergeTrophyLists } from "./TrophyManager";

const express = require("express");

const PORT = Number(process.env.PORT) || 3001;
const HOST = "127.0.0.1";

const app = express();

// Firefox applies CORS to extension requests even with host permissions, so browser extensions
// are allowed explicitly. Ordinary websites still cannot call this API.
app.use((req: any, res: any, next: any) => {
  const origin = req.headers.origin ?? "";
  if (/^(moz|chrome)-extension:\/\/[\w-]+$/.test(origin)) {
    res.set({
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "Content-Type",
      Vary: "Origin",
    });
    if (req.method === "OPTIONS") return res.sendStatus(204);
  }
  next();
});

app.use(express.json({ limit: "10kb" }));

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function authFromBody(body: any): Promise<AuthTokensResponse> {
  const npsso = typeof body?.npsso === "string" ? body.npsso.trim() : "";
  if (npsso.length < 20) {
    throw new HttpError(400, "Informe um NPSSO válido.");
  }
  return new AuthenticationService(npsso).GetNewToken();
}

// Wraps a route so errors become JSON responses without echoing internals (which could include the token).
function route(handler: (req: any, res: any) => Promise<void>) {
  return async (req: any, res: any) => {
    try {
      await handler(req, res);
    } catch (err: any) {
      const status = err instanceof HttpError ? err.status : 502;
      const message =
        err instanceof HttpError ? err.message : "Falha ao consultar a PSN. Verifique o NPSSO (ele expira).";
      console.error(`[${req.path}] ${status}: ${err?.message ?? err}`);
      res.status(status).json({ error: message });
    }
  };
}

// Same UI as the browser extension, for use without installing it.
app.use(express.static(path.join(__dirname, "..", "extension"), { index: "popup.html" }));

// List of games (titles) with trophy counts and progress.
app.post(
  "/api/games",
  route(async (req, res) => {
    const auth = await authFromBody(req.body);

    const titles: TrophyTitle[] = [];
    let offset = 0;
    let total = Infinity;
    while (titles.length < total) {
      const page = await getUserTitles({ accessToken: auth.accessToken }, "me", { offset });
      total = page.totalItemCount;
      if (page.trophyTitles.length === 0) break;
      titles.push(...page.trophyTitles);
      offset += page.trophyTitles.length;
    }

    res.json({
      games: titles.map((t) => ({
        npCommunicationId: t.npCommunicationId,
        npServiceName: t.npServiceName,
        name: t.trophyTitleName,
        iconUrl: t.trophyTitleIconUrl,
        platform: t.trophyTitlePlatform,
        progress: t.progress,
        defined: t.definedTrophies,
        earned: t.earnedTrophies,
        lastUpdated: t.lastUpdatedDateTime,
      })),
    });
  })
);

// Full trophy list (earned and unearned) for one game.
app.post(
  "/api/games/trophies",
  route(async (req, res) => {
    const auth = await authFromBody(req.body);
    const { npCommunicationId, npServiceName } = req.body ?? {};
    if (typeof npCommunicationId !== "string" || !/^[\w-]+$/.test(npCommunicationId)) {
      throw new HttpError(400, "Jogo inválido.");
    }
    const service = npServiceName === "trophy2" ? "trophy2" : "trophy";

    const titleTrophies: Trophy[] = [];
    let offset: number | undefined = 0;
    while (offset !== undefined) {
      const page = await getTitleTrophies(auth, npCommunicationId, "all", { npServiceName: service, offset });
      titleTrophies.push(...(page.trophies as Trophy[]));
      offset = page.nextOffset;
    }

    const earnedTrophies: Trophy[] = [];
    offset = 0;
    while (offset !== undefined) {
      const page = await getUserTrophiesEarnedForTitle(auth, "me", npCommunicationId, "all", {
        npServiceName: service,
        offset,
      });
      earnedTrophies.push(...(page.trophies as Trophy[]));
      offset = page.nextOffset;
    }

    res.json({ trophies: await MergeTrophyLists(titleTrophies, earnedTrophies) });
  })
);

app.listen(PORT, HOST, () => {
  console.log(`Trophy page: http://${HOST}:${PORT}/`);
});
