# Snow Ride

![Snow Ride, looking down the course from the starting flags](snow-ride.png)

Ski through a rolling alpine forest in this first-person Three.js game. Steer between the flags, dodge obstacles and collect presents. Every second is worth one point. Each present adds ten. Clear five race gates to level up, pick up speed and face more trees.

**Blue gates** launch you off a mogul. Look for **purple flags with three chevrons** on the rarer high jumps. They give you more airtime and a heavier landing. Line up with the painted arrows before takeoff. You have 22% of your usual steering in the air and full control as soon as you land. Fly through the gold hoop for 15 extra points. Missing the hoop is fine, but missing any gate ends the run.

Watch for trees, snowmen, stopped skiers and parked snow groomers. Ski too close and the skier screams or the groomer sounds its horn. A grazing reindeer will raise its head and snort if you pass close to its patch of grass. Listen for barking and watch for a loose dog running across the slope from either side. It keeps running in the same direction, so aim behind it. A near miss is harmless. A collision ends the run.

Look out for the rescue helicopter and the ski patrol chalet beyond the fence.

## Controls

| Action | Controls |
| --- | --- |
| Start, resume or restart | On-screen button, Space, Enter or gamepad A |
| Steer | Left/right arrows, A/D, left analogue stick or hold either side of the screen |
| Pause or resume | Pause/resume button, P or Escape |
| Toggle sound | Speaker button or M |

With the game tab focused, press A on your Xbox controller and steer with the left stick. If several controllers are connected, press A or move the left stick on the one you want to use.

The view banks into turns and dips as the skis land in a burst of powder. Supported controllers give a short rumble on landing. Enable reduced motion in your system settings to turn off the bank, landing dip and rumble.

The marker points to the next gate and matches its colour. The first pair of flags marks the start. The game pauses if you leave the tab. Your best score and sound preference are saved in the browser when storage is available.

## Run locally

From the project directory, run the server with [Deno](https://deno.land/).

```sh
deno run --allow-net --allow-read --allow-env --allow-write --allow-run server.ts
```

Open [localhost:8000](http://localhost:8000) in a WebGL 2 browser. The server builds the client bundle with esbuild. The browser loads Three.js from jsDelivr. With [Denon](https://github.com/denoland/denon) installed, `denon start` also restarts the server on source changes.

No configuration is required to play. The optional `URL` environment variable sets the link shown for a new personal best. Setting `HIGH_SCORES_TOKEN` enables submissions to the top three in `high-scores.yml`. Both values can also be set in a local `.env`.

**Leaderboard caveat** — the browser receives the configured token and submits its own score. Use a game-specific value and treat leaderboard entries as unverified.

## Development

The course, camera and scenery share the height function in `course.ts`. The alpine panorama is original generated artwork stored in `assets/alps.webp`. Three.js builds the models and snow surface locally. Web Audio synthesises the wind, skis and event sounds after a user gesture.

```sh
deno test
deno check app.ts
```
