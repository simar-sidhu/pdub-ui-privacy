# Privacy

PdubFantasy Custom UI changes how pdubfantasy.com looks. It is not affiliated with PdubFantasy.

**What it collects:** nothing. There is no analytics, no tracking, no account, no server of ours.

**Where it runs:** only on `pdubfantasy.com` and `www.pdubfantasy.com`. It asks the browser for no permissions
(no tabs, history, cookies, storage API, or access to other sites).

**Network requests:** the extension reads data from `api.pdubfantasy.com` — the same API the website itself uses —
so it can show season stats, game schedules and win probability. Requests carry your normal PdubFantasy session
the same way the site's own pages do, and the responses are used only in your browser. Nothing is sent to any other
address, and the extension never writes, trades, claims or changes anything on your account (trading and free agency
use the site's own screens).

**Stored data:** a little, in your browser only, on the pdubfantasy.com origin:
- `localStorage`: the link to your own team page, per league (so the tab bar works right away).
- `sessionStorage`: recently loaded player stats for a few minutes (cleared when the tab closes).
Both are ordinary public-site data, contain no passwords or tokens, and are shape-checked before use.

**Code:** `content.js` and `theme.css` are plain, readable files with no obfuscation, no remote code, and no
`eval`. You can read them before installing.
