# Publish a mix from your own Spotify account

Only the person running this command can publish. Visitors can send you a Trad Atlas mix link. You decide which ones to publish, then share the resulting Spotify playlist URL. There is no public endpoint that accepts playlist requests.

## One-time setup

1. Sign in with your Spotify Premium account at the [Developer Dashboard](https://developer.spotify.com/dashboard). Choose **Create app**.
2. Use **Trad Atlas Personal Publisher** for the name and **I review my own Trad Atlas mixes and create public playlists in my Spotify account** for the description. If asked, choose **Web API**. For the website, use `https://jamesowers.github.io/trad-atlas/`.
3. Add the exact redirect URI `http://127.0.0.1:3000/callback`. Keep the IP address, port and path as written. Review the developer terms and save if you agree.
4. Open the app settings and copy the **Client ID**. Keep the client secret private. This tool uses [PKCE](https://developer.spotify.com/personal/documentation/web-api/concepts/authorization-code-pkce-flow) and never needs the secret.

## Publish

On the [sound map](https://jamesowers.github.io/trad-atlas/), choose **Build playlist**, select acts and choose **Copy mix link**. Run this on the same computer as your browser, from the repository root with uv installed.

```sh
uv run --locked trad-atlas spotify
```

Paste the link when prompted. This previews the order locally. Check the mix before publishing, especially if someone else sent it to you.

The following command can create a **public** playlist. Spotify can associate it with your profile. The app requests permission to modify public playlists, not just the new one. This command only adds tracks to a playlist it has just created.

```sh
uv run --locked trad-atlas spotify --publish
```

Paste the same mix link and your Client ID when prompted. Check the account in the browser, authorise the app and return to the terminal within three minutes. Type **PUBLISH** to create the playlist. Share the Spotify URL printed in the terminal. Access tokens stay in memory for this run only.

## Recovery

The tool records attempts in `~/.trad-atlas/spotify/` on this computer. Repeating the same ordered mix shows the existing record instead of creating another playlist. The record contains the playlist URL when known and the number of tracks Spotify confirmed. There is no cross-device protection. A reshuffle counts as a different mix.

If a request fails, check your Spotify library before retrying. A timeout can happen after a write. If the playlist exists, compare the contents with the preview and complete it manually. Only move the indicated record aside for a fresh attempt after confirming there is no playlist to keep. Do not publish the records or send authentication codes, secrets or tokens to anyone.

See [Spotify access tiers](https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers) before considering wider use. This is a personal tool, separate from the public website.
