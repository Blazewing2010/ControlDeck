# Control Deck

A stream deck of your own for OBS, Twitch and Windows. It runs on the streaming PC, and any screen can be the deck: the PC itself, a touch monitor, a tablet or a phone.

- **OBS:** scenes, sources, sound, profiles, scene collections, streaming, recording, replays, or any OBS command.
- **Twitch:** clips, highlight markers, chat, title and game, shout-outs, ads, shield mode, or any Twitch command.
- **PC:** open apps and websites, press keys, type text, media and volume, switch windows, run commands.
- **Chat screen:** chat fills most of the window, with the picture, scenes, sources and sound beside it. Choose which scenes and sources show there.
- **Thirty-five looks:** Academic, Gothic, Cyberpunk, Vampiric, Fae, Horror, Wasteland, Sci-fi, Boardwalk, Witchy, Deep sea, Steampunk, Pixel arcade, Cozy autumn, Celestial, Haunted carnival, Cozy cottage, Frost, VHS, Noir, Pirate, Dragon’s hoard, High contrast, Spring, Summer, Fall, Winter, Enchanted forest, Art deco, Synthwave, Ancient Egypt, Cherry blossom, Tarot, Halloween and Winter holidays. Turning year moves through the four seasons by itself. Each screen picks its own.
- **Make your own look:** choose the colors, font, button shape and background picture, and the deck keeps the text readable.
- **Your own buttons:** build them on screen in a few taps, chain several steps, or write your own code. Buttons light up when the thing they control is on.

## Install

1. Download the zip from [itch.io](https://mxblazewing.itch.io/control-deck) and extract all of it somewhere permanent, such as Documents.
2. Double-click **Control Deck**. It includes Node.js, so there is nothing else to download.
3. Press the gear to connect OBS and Twitch and to pair other screens.

[Read me first.txt](Read%20me%20first.txt) has the full steps, including the OBS and Twitch settings.

## Security

- Deck traffic is plain HTTP on your home network. Do not open port 4747 to the internet.
- A paired screen can control the PC. Pair only your own devices.
- `%LOCALAPPDATA%\Control Deck` (or `app/data` in older copies) holds sign-ins and device keys. Do not share it.

## Press a button from another program

Make a key in Setup under Other programs, then:

```
POST http://localhost:4747/api/press
Authorization: Bearer YOUR-KEY

{ "id": "Clip that" }
```

`id` is a button's name or its id.

## Layout

| Folder | What it holds |
| --- | --- |
| `app/server` | The server: OBS, Twitch, pairing, and the PowerShell helper that controls Windows |
| `app/web` | The deck itself, plus the built Android app |
| `android` | Source for the Android app |
| `test` | Tests that use a simulated OBS and Twitch |
| `download` | An older 1.0.1 package |
| `windows` | The Windows launcher and the script that builds the public download |

The server has no packages to install. It needs Node.js 24 or newer:

```
node app/server/main.js
```

## Test

```
cd test
npm install
npm test
npm run ui
```

The `ui` test drives Google Chrome. If it is not at `/usr/bin/google-chrome`, set `CHROME` to its path.

## Build the Android app

On Debian or Ubuntu, install `aapt apksigner dalvik-exchange zipalign libandroid-23-java openjdk-21-jdk-headless`, then run `sh android/build.sh`.

The signing key is not in this repository. Put `deck.keystore` and `deck.pass` in `android/` first. Without them the script makes a new key, and Android will refuse to install that build over an app signed with the old one.

## Not yet tested

Twitch buttons on a live stream, and the Android app on a real device.

## Credits

Fonts under the SIL Open Font License or the Apache License 2.0; each one is listed in [app/licenses](app/licenses/README.txt). QR codes by Kazuhiko Arase's qrcode-generator (MIT).
