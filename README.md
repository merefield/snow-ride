# Snow Ride

![Snow Ride, looking down the course from the starting flags](snow-ride.png)

Ski through a rolling alpine forest in this first-person Three.js game. Steer between the flags, dodge obstacles and collect presents. Every second is worth one point. Each present adds ten. Clear five race gates to level up, pick up speed and face more trees.

**Blue gates** launch you off a mogul. Look for **purple flags with three chevrons** on the rarer high jumps. They give you more airtime and a heavier landing. Line up with the painted arrows before takeoff. You have 22% of your usual steering in the air and full control as soon as you land. Fly through the gold hoop for 15 extra points. Missing the hoop is fine, but missing any gate ends the run.

**Teal flags with a bridge symbol** mark an occasional mountain stream. Line up between the lanterns before the first plank and stay inside the rails. The hump in the bridge lifts you into the air for just under half a second. The crossing counts as a gate and has no bonus hoop.

Watch for trees, snowmen, stopped skiers and parked snow groomers. Ski too close and the skier screams or the groomer sounds its horn. A grazing reindeer will raise its head and snort if you pass close to its patch of grass. A near miss is harmless. A collision ends the run.

Listen for a bark from either side of the piste. The bigger, slower Saint Bernard has a deep woof and a little rum cask swinging from his collar. A red fox sprints across with a sharp yip, a hare darts past in quick hops and a big brown bear bounds through the powder with a heavy thump. They all keep going in the same direction. Aim behind them and give the bear extra room.

Listen for the crack of an axe. An adventurer in a checked jacket is splitting firewood. Steer clear of him, the chopping block and the log pile. Pass close and he'll look up with an annoyed grunt.

From level four onwards, you might hear a low roar warning you that a yeti is lumbering across the piste. Sightings are very rare. Give it a wide berth. It moves much more slowly than the dog.

Watch out for a father and child in striped scarves. The child pushes a giant snowball across the slope. Follow the track it leaves and slip through the gap between the family and the rolling ball.

Look out for the rescue helicopter and the ski patrol chalet beyond the fence.

## Controls

| Action | Controls |
| --- | --- |
| Start, resume or restart | On-screen button, Space, Enter or gamepad A |
| Steer | Left/right arrows, A/D, left analogue stick or slide a thumb towards either edge |
| Pause or resume | Pause/resume button, P or Escape |
| Toggle sound | Speaker button or M |

With the game tab focused, press A on your Xbox controller and steer with the left stick. If several controllers are connected, press A or move the left stick on the one you want to use.

On a touchscreen, slide outwards for a tighter turn and inwards to ease off. Lift your thumb or slide into the middle to go straight. You can switch sides by putting your other thumb down. The last thumb you put down steers until you lift it.

For the tightest turns, slide close to either edge or push the left stick all the way over. The extra steering builds smoothly near the edge of the screen and through the last tenth of stick travel. Both reach the same maximum.

The view banks into turns and dips as the skis land in a burst of powder. The wind whistles louder the higher you fly. Supported controllers give a short rumble on landing. Enable reduced motion in your system settings to turn off the bank, landing dip and rumble.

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
