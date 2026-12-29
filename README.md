# Riff

Riff turns a subreddit’s newest posts into an RSS feed FreshRSS can subscribe to.

Reddit stopped serving subreddit RSS on 17 November 2026. `https://www.reddit.com/r/MUD/.rss` now answers Not Found, and the public `.json` listings are blocked. Riff reads [Arctic Shift](https://arctic-shift.photon-reddit.com/), a public archive of Reddit posts, and republishes each subreddit as a normal RSS 2.0 feed. A new post usually reaches that archive within a few seconds. Riff refreshes a feed about once a minute. When Arctic Shift is unavailable, Riff backs off exponentially (from 30 seconds up to 15 minutes) and serves recently cached posts from memory until a probe succeeds.

Vote counts in the archive stay incomplete for about a day and a half, so they are left out. Private and quarantined subreddits are not in the archive. Riff is not affiliated with Reddit.

## Use it

1. Open the app and enter a subreddit, for example `MUD`. Several names can be joined with `+` or commas.
2. Copy the feed address. It looks like `/r/MUD.rss`.
3. In FreshRSS, open Subscription management, choose Add, and paste the address. The feed title is `r/MUD`, which is the label beside each post.
4. To add several at once, keep them in the browser and download the OPML file, then use Import / export.

The old shape works too: `/r/MUD/.rss` and `/r/MUD/rss`. Add `?n=10` or `?n=40` to change how many posts are in the feed. The default is 25.

Saved subreddits are stored in the app’s database, so every browser that opens Riff sees the same list. Copy the dynamic OPML address once. In FreshRSS choose Add dynamic OPML, name the category, and paste that address. The address stays the same. Each subreddit you keep is added to the file, and each one you remove is dropped. FreshRSS refetches it about every 12 hours, or immediately if you press Refresh OPML. FreshRSS has to be able to open the address.

FreshRSS has to be able to open that address. A public URL works from any FreshRSS install. An address on your own machine only works when FreshRSS runs somewhere that can reach it.

## Run it on your own machine

Riff does not need a database or an API key. It does need outbound HTTPS to `arctic-shift.photon-reddit.com`. FreshRSS has to be able to open the address you copy, so run Riff on a machine FreshRSS can reach and open the app in your browser at that same address.

On Proxmox, a small Debian VM is the straightforward place. An LXC container works too if Docker is already happy there. From the project directory:

```bash
docker compose up -d --build
```

Then open `http://<that-machine>:3847`. Copy the feed or dynamic OPML address from that page and paste it into FreshRSS. The address will use the host you opened, including a LAN address such as `192.168.1.20`.

To put it behind the existing Caddy server, copy `caddy/riff.caddy` to `/etc/caddy/riff.caddy` and reload Caddy. It uses the same `protected_proxy` snippet as the other `dannyleiva.com` sites: only private addresses get through, and everyone else is dropped. The upstream is `debian-dockers:3847`, which matches a `docker compose` stack on that host. Change the host if Riff runs somewhere else. Open the app at `https://riff.dannyleiva.com` before copying an address into FreshRSS, and make sure FreshRSS resolves that name to Caddy’s LAN address. A hairpin through the public IP is dropped by `protected_proxy`.

Without Docker, Node.js 22 is enough:

```bash
npm install
npm run build
npm start
```

`npm start` listens on port 3847 on all interfaces. `PORT=8080 npm start` changes the port. `npm run dev` is only for working on the app, and it listens on `127.0.0.1:3847`. `npm test` checks name parsing, HTML cleanup, the RSS document, and archive error/backoff handling.
