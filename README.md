# Gamer Stats

See your PSN games and trophies in the browser, with progress, search and a list of what you still need in each game.

There are two ways to use it:

- **Browser extension:** uses the PSN session you already have open and loads everything by itself.
- **Local page:** works without installing the extension, but you paste in a code from your session.

| Game list | Game trophies |
| --- | --- |
| <img src="docs/lista.png" width="360" alt="Game list with progress and trophies by type"> | <img src="docs/trofeus.png" width="360" alt="Trophies still missing in a game"> |

<sub>Screenshots use made-up data. The interface is in Brazilian Portuguese.</sub>

> **Tested on Firefox only.**

## Login and privacy

**Gamer Stats never asks for your email or password.** You log in yourself, on the official PlayStation website.

The project only uses the **NPSSO**, a code Sony generates for the session you are already logged in to:

- It is sent only to the server running on your computer, and from there to Sony, to look up your trophies.
- It is kept in memory only. It is not saved to disk and does not appear in the logs.
- The extension stores only your latest game list in the browser, so it opens faster.

**Do not share your NPSSO.** It gives access to your account, just like a password.

## Installation

You need [Node.js](https://nodejs.org/) 20 or later and a PSN account.

```bash
git clone https://github.com/rodrigorf/gamer-stats.git
cd gamer-stats
npm install
npm run trophies
```

When you see `Trophy page: http://127.0.0.1:3001/`, the server is ready. Keep the terminal open: both the extension and the local page depend on it.

## Using the extension (Firefox)

1. Log in to your account at [playstation.com](https://www.playstation.com/).
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…** and select the file `extension/manifest.json`.
4. Click the extensions icon (puzzle piece) and open **Gamer Stats**.

Your games load automatically. Click one to see its trophies.

The installation is temporary: after closing Firefox, repeat steps 2 and 3. Do not use "Install Add-on From File", which only accepts packaged extensions.

## Using the local page

1. Log in to your account at [playstation.com](https://www.playstation.com/).
2. In the same browser, open <https://ca.account.sony.com/api/v1/ssocookie>. The response looks like this:
   ```json
   {"npsso":"YOUR_CODE","expires_in":5183999}
   ```
3. Open <http://127.0.0.1:3001/>, paste the code and click **Carregar jogos** (Load games).

If you reload the page, you need to paste the code again, because it is not saved.

<img src="docs/pagina-local.png" width="480" alt="Local page with the field for pasting the NPSSO">

## Troubleshooting

| Message | What to do |
| --- | --- |
| Servidor local desligado (Local server is off) | Run `npm run trophies` and click **Tentar de novo** (Try again). |
| Entre na PSN para ver seus troféus (Log in to PSN to see your trophies) | Log in to your account in the same browser and click **Já entrei** (I'm logged in). |
| Falha ao consultar a PSN (Could not reach PSN) | Your session may have expired. Log out of your PlayStation account and log in again. On the local page, copy a new NPSSO. |

## Project structure

- `extension/`: the interface, used by both the extension and the local page.
- `src/`: the local server, which queries PSN through the [psn-api](https://github.com/achievements-app/psn-api) library.

Unofficial project, not affiliated with Sony or PlayStation.
