
const express = require("express");
const session = require("express-session");
const crypto = require("crypto");

const app = express();

const CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;
const SESSION_SECRET = process.env.SESSION_SECRET;
const BOT_TOKEN = process.env.DISCORD_TOKEN;
const DASHBOARD_URL = process.env.DASHBOARD_URL;

if (!CLIENT_ID || !CLIENT_SECRET || !SESSION_SECRET || !DASHBOARD_URL) {
  throw new Error("Dashboard-Umgebungsvariablen fehlen!");
}

app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 24 * 60 * 60 * 1000
  }
}));

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function page(content, user = null) {
  return `<!DOCTYPE html>
  <html lang="de">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>AVENIX Dashboard</title>
    <style>
      * { box-sizing: border-box; }
      body {
        margin: 0;
        background: #100b16;
        color: white;
        font-family: Arial, sans-serif;
      }
      header {
        padding: 22px;
        background: #1b1024;
        border-bottom: 2px solid #9410d1;
      }
      header h1 { margin: 0; color: #b94aff; }
      main {
        max-width: 900px;
        margin: 45px auto;
        padding: 20px;
      }
      .card {
        background: #21152b;
        border: 1px solid #54216e;
        border-radius: 14px;
        padding: 22px;
        margin: 15px 0;
      }
      a.button {
        display: inline-block;
        padding: 13px 20px;
        background: #9410d1;
        color: white;
        text-decoration: none;
        border-radius: 9px;
        font-weight: bold;
      }
      .muted { color: #c4b5cc; }
      .server { margin: 12px 0; }
    </style>
  </head>
  <body>
    <header><h1>AVENIX SERVICE</h1></header>
    <main>${content}</main>
  </body>
  </html>`;
}

app.get("/", (req, res) => {
  if (req.session.user) {
    return res.redirect("/dashboard");
  }

  res.send(page(`
    <div class="card">
      <h2>Willkommen bei AVENIX</h2>
      <p class="muted">Dein Discord-Service Dashboard.</p>
      <a class="button" href="/login">Mit Discord anmelden</a>
    </div>
  `));
});

app.get("/login", (req, res) => {
  const state = crypto.randomBytes(24).toString("hex");
  req.session.oauthState = state;

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: DASHBOARD_URL + "/auth/callback",
    response_type: "code",
    scope: "identify guilds",
    state
  });

  res.redirect(
    "https://discord.com/oauth2/authorize?" + params.toString()
  );
});

app.get("/auth/callback", async (req, res) => {
  try {
    const { code, state } = req.query;

    if (!code || !state || state !== req.session.oauthState) {
      return res.status(400).send("Ungültige Anmeldung.");
    }

    delete req.session.oauthState;

    const tokenResponse = await fetch(
      "https://discord.com/api/v10/oauth2/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          client_id: CLIENT_ID,
          client_secret: CLIENT_SECRET,
          grant_type: "authorization_code",
          code,
          redirect_uri: DASHBOARD_URL + "/auth/callback"
        })
      }
    );

    const tokens = await tokenResponse.json();

    if (!tokenResponse.ok || !tokens.access_token) {
      throw new Error("Discord-Anmeldung fehlgeschlagen.");
    }

    const headers = {
      Authorization: "Bearer " + tokens.access_token
    };

    const userResponse = await fetch(
      "https://discord.com/api/v10/users/@me",
      { headers }
    );

    const user = await userResponse.json();

    const guildResponse = await fetch(
      "https://discord.com/api/v10/users/@me/guilds",
      { headers }
    );

    const guilds = await guildResponse.json();

    if (!userResponse.ok || !guildResponse.ok) {
      throw new Error("Discord-Daten konnten nicht geladen werden.");
    }

    req.session.user = {
      id: user.id,
      username: user.username
    };

    req.session.guilds = guilds;

    res.redirect("/dashboard");
  } catch (error) {
    console.error("Login-Fehler:", error);
    res.status(500).send("Anmeldung fehlgeschlagen. Bitte erneut versuchen.");
  }
});

app.get("/dashboard", (req, res) => {
  if (!req.session.user) {
    return res.redirect("/");
  }

  const guilds = (req.session.guilds || [])
    .filter(guild => guild.owner === true);

  const serverHTML = guilds.length
    ? guilds.map(guild => `
        <div class="card server">
          <h3>${escapeHTML(guild.name)}</h3>
          <p class="muted">Serverbesitzer bestätigt</p>
          <p>Server-ID: ${escapeHTML(guild.id)}</p>
          <p>Weitere Einstellungen kommen als Nächstes.</p>
        </div>
      `).join("")
    : `<div class="card">Du besitzt aktuell keinen Server, der angezeigt werden kann.</div>`;

  res.send(page(`
    <h2>Willkommen, ${escapeHTML(req.session.user.username)}!</h2>
    <p class="muted">Deine Discord-Server</p>
    ${serverHTML}
    <a class="button" href="/logout">Abmelden</a>
  `, req.session.user));
});

app.get("/logout", (req, res) => {
  req.session.destroy(() => {
    res.redirect("/");
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log("AVENIX Dashboard läuft auf Port " + PORT);
});
