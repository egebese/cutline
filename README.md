# Cutline / Sunset Run

[**Watch the interactive film**](https://egebese.github.io/cutline/) · [Download the 1080p MP4](https://egebese.github.io/cutline/sunset-run.mp4) · [Create with fal MCP](https://fal.ai/mcp) · [Explore the shot list](src/story.js)

[![Sunset Run on Palm Boulevard](public/stills/cover.webp)](https://egebese.github.io/cutline/)

A two-minute street film scored to *Lose Ourselves Tonight* you can pause and relight in your browser. Follow two characters and a muscle car from their reference images through the render passes into eighteen live shots. The player runs locally with the files in this repository. It has no generation service, accounts, analytics or API credentials.

## Made with [fal MCP](https://fal.ai/mcp)

The skyline, the two leads and the red muscle car started as prompts. We used **fal MCP** to generate location plates with Nano Banana 3, extract depth, normals and transparent layers, then turn character and car references into textured 3D models with Tripo H3.5.

[**Connect fal MCP**](https://fal.ai/mcp) · [Try the scene prompts](docs/fal-mcp.md#try-these-prompts) · [Browse all 21 requests](scripts/recipe.json)

| Palm Boulevard | Port Azure | Neon Diner |
| --- | --- | --- |
| ![Sunset street](public/media/0-thumb.webp) | ![Container port](public/media/1-thumb.webp) | ![Neon forecourt](public/media/2-thumb.webp) |

Ask your assistant to scout a new location with fal MCP, or run the [local generator](docs/fal-mcp.md#reproduce-the-recipe-from-a-terminal) from this checkout. The player works with the supplied artwork and needs no key.

## Watch and experiment

| Time | Chapter | What happens |
| --- | --- | --- |
| 00:00 | Overture | The finished boulevard, a neon close-up and a launch |
| 00:04.79 | The assets | Nico, Maya and the Viper GT, each shown as a source image, shaded mesh, textured turntable and close-up |
| 00:18.25 | Palm Boulevard | From the sunset street plate to a rain-soaked boulevard |
| 00:29.46 | Port Azure | Reconstruct the docks and light a storm |
| 00:38.43 | Neon Diner | Rebuild the forecourt and add planar water |
| 00:47.40 | Final cut | Eighteen editable shots with lyrics behind the cast and car |

Select **Reconstruction** to bring up a shortcut for each location. Every breakdown steps through the original plate, depth, normals, material IDs, background, midground, foreground, baked indirect light, projected mesh and live composite.

Use **Lyrics** to toggle the words in the live player. Animated lyrics start during Reconstruction at 00:19.24, leaving the model turntables clear. The [caption file](public/music/lose-ourselves-tonight.srt) also works in external players. The MP4 contains the animated text.

Select **Scene controls** to pause a shot. From the breakdown this takes you to the first live shot. Change the shot in the menu, then try these combinations.

- **Scene** lets you change location, weather, intensity, night lighting, depth and haze. Try rain on Palm Boulevard, then switch to the diner and raise the water.
- **Camera** controls motion, framing and the lens. Click the picture to focus. The depth view marks the focus region in green. Set focus to zero to track the nearest subject automatically.
- **Color** adjusts exposure, contrast, saturation, warmth, shadow and highlight response, clarity and grain.
- **Cast** includes paired poses and independent transforms. Scroll to Viper GT for travel, burnout, exhaust, headlights and tail lights. Zero travel keeps the engine running. The exhaust slider controls the two pipes independently of tyre smoke.
- Use the waveform to scrub. Space plays or pauses when the player has focus. Left and right step through the breakdown chapters and the eighteen shots. **Reset shot** restores one shot. Reloading restores the entire film.

The opening and breakdown use the original settings. Your changes affect the live final cut for this session. The MP4 download always contains the published edit. Browsers without WebGL 2 get that video with chapter controls.

## Run locally

Use Node.js 22.12+ and npm. All required models, maps, fonts and audio are included or installed from the lockfile.

```sh
git clone https://github.com/egebese/cutline.git
cd cutline
npm ci
npm run dev -- --host 127.0.0.1
```

Open [localhost on port 5173](http://127.0.0.1:5173/). To make a static build, run `npm run build` and `npm run preview`. Vite uses relative paths so the output also works under a project subdirectory. Serve the directory over HTTP so the browser can load modules and GLBs.

## Generate assets locally

After `npm ci`, preview the plan without an API key. For paid requests, copy [.env.example](.env.example) to `.env` and set `FAL_KEY` from the [fal dashboard](https://fal.ai/dashboard/keys).

```sh
npm run generate -- map:0 --take sunset
# Adding --run submits billable requests.
npm run generate -- map:0 --take sunset --run
# After review, replace just the local Palm Boulevard files.
npm run pack-media -- raw/fal/sunset map:0
```

See the [fal MCP and CLI guide](docs/fal-mcp.md) for single-image previews, character and vehicle generation, queue recovery and the full 21-request run. Keep the key in your shell or the ignored `.env` file. Never prefix it with `VITE_`.

## How it works

### 1. Prepare the artwork

The original assets were made through fal MCP. The checked-in [environment and model recipe](scripts/recipe.json) records the model IDs, prompts, resolutions, input references and texture settings for 21 requests. A string like `$plates/0/images/0/url` points to an earlier output. The [local runner](scripts/generation.mjs) resolves these references and saves the results under `raw/fal/`. The player never submits requests.

| Input | Tool | Data used in the film |
| --- | --- | --- |
| Palm Boulevard, Port Azure, Neon Diner | Nano Banana 3 | Three widescreen location plates |
| Each location | Nano Banana 3 dense perception, layer decomposition and image editing | Depth, normals, three RGBA layers and material masks |
| Nico, Maya, Viper GT | Nano Banana 3 then Tripo H3.5 image-to-3D | Three reference images and three textured GLBs |
| Head views | Nano Banana 3 edit | Two aligned portrait textures, with the [portrait prompts](scripts/portraits.json) |
| Road surface | ImageGen and GLSL | Asphalt texture, wear, tracks and wet highlights |
| Lose Ourselves Tonight | Supplied stereo recording | The vocal master drives playback. The [older music recipe](scripts/music.json) covers the previous score. |

Use [public/media](public/media) directly to skip all generation. The location IDs are 0 for the boulevard, 1 for the port and 2 for the diner. Actor IDs use a separate numbering system, 0 for Nico, 1 for Maya and 2 for the car.

### 2. Build a shot

[story.js](src/story.js) defines the cast and camera for each shot. [score.js](src/score.js) assigns its in and out points. [reel.js](src/reel.js) drives the same render function for live playback and offline capture. The HTML audio clock determines the frame, so a slow GPU can skip frames without stretching the song. The chapter cuts and punch-ins follow measured transients in the master, approximately 561 ms apart at 107 BPM. Replacing the track requires retiming the cues.

[studio.js](src/studio.js) clones the rigged meshes, lights them against a studio backdrop and animates the turntables. The reconstruction chapter displays the maps for all three locations. Each wireframe uses the same vertex projection and lens as the live world. Lightmaps, material masks and layer images come from the corresponding location.

[vocals.js](src/vocals.js) records 48 timed lines and their internal accents. [lyrics.js](src/lyrics.js) draws moving type to a transparent surface. A second camera pass isolates the skinned characters and vehicle geometry on layer 3, excluding shadows, smoke and light cards. The pass removes the silhouettes from the text before it is composited. The mask follows camera movements, poses, vehicle travel and zoom. Depth preview hides lyrics to keep focus measurements readable.

### 3. Render the world

| Stage | Implementation |
| --- | --- |
| Camera and surfaces | [engine.js](src/engine.js) runs Three.js and WebGL 2. [landscape.vert](src/landscape.vert) projects each plate onto a road and aligned façade planes. Vertical structures stay together as the camera moves. [landscape.frag](src/landscape.frag) adds depth and material cues. [streets.js](src/streets.js) builds street furniture. |
| Actors | [rig.js](src/rig.js) adds skin weights and upper-body bones. [poses.js](src/poses.js) arranges the pair. [portrait.js](src/portrait.js) samples face textures in bind space. |
| Vehicle | [drive.js](src/drive.js) evaluates distance, slip and brake pressure at any time. [vehicle.js](src/vehicle.js) lights the four front lenses and rear bars and tracks exhaust and tyre particles from their emission positions. The ground shader adds tread contact, cast shadows and light spill. |
| Indirect light | [bake.cpp](scripts/bake.cpp) traces diffuse paths against simplified geometry, with 384 samples per texel. Three 128 × 128 lightmaps ship with the player. The renderer samples these maps at runtime. |
| Materials and reflections | [materials.js](src/materials.js) adds GGX and Fresnel highlights. A mirrored camera supplies a half-resolution reflection texture. [water.glsl](src/water.glsl) distorts it for moving water. Flood height is calibrated per location. |
| Air and weather | [precipitation.js](src/precipitation.js) renders rain, snow and tyre spray. [storm.js](src/storm.js) synchronizes [lightning.js](src/lightning.js) with thunder. [atmosphere.frag](src/atmosphere.frag) marches 12 steps per half-resolution pixel, stopping at scene depth. |
| Camera finish | [weather.frag](src/weather.frag) applies screen-space occlusion and composites the atmosphere. [lens.glsl](src/lens.glsl) handles distance-dependent blur and foreground coverage. [finish.frag](src/finish.frag) adds highlight roll-off, grading, glow and the [film finish](src/film.glsl). |
| Sound | [foley.js](src/foley.js) synthesizes stereo weather, idle, engine acceleration, thunder and tyre slip at 48 kHz. [player.js](src/player.js) restarts the appropriate cue when you seek. |

The locations are single-view reconstructions. Camera travel is bounded because the images contain no geometry behind the visible façades. The people and car are full meshes. Their rigs, face alignment, wheel centres and lamp masks are calibrated for these three assets. The actors have subtle breathing and head motion with planted feet.

### 4. Make your own version

Start with [story.js](src/story.js) and change one shot. Use metres for distance and degrees for the cast angles. The shot index also appears in [score.js](src/score.js). To reorder the final cut, edit both the ordered shot list and its cue indices. Keep the duration, master audio, chapter times and transport in sync.

For replacement assets, back up the packaged files first. [pack.mjs](scripts/pack.mjs) writes to `public/media`. It converts spectral depth to a scalar map, keeps masks lossless and preserves alpha in the layers. Run `node scripts/pack.mjs raw` with the following files for each index `i` from 0 through 2.

| Expected filename | Contents |
| --- | --- |
| `plates{i}-0.jpg`, `cast{i}-0.png`, `models{i}-0.glb` | Plate, subject reference and textured mesh |
| `depth{2*i}-0.png`, `depth{2*i+1}-0.png` | Spectral depth and normal map |
| `mat{i}-0.png`, `layers{i}-{0,1,2}.png` | Material masks and three aligned layers |
| `asphalt.png`, `detail0-0.png`, `detail1-0.png` | Optional asphalt and edited portrait textures |

With the dev server running, `node scripts/portrait-views.mjs` exports neutral face views into `raw/`. Use those views with the portrait recipe if replacing faces. To rebake the lightmaps, install a C++17 compiler and FFmpeg and run `sh scripts/bake.sh`. Update the proxy geometry, camera horizon and projection planes for new locations.

### 5. Render and test

Install desktop Chrome and FFmpeg with H.264 and AAC support. Playwright uses the Chrome channel by default. The render script starts its own Vite server.

```sh
npm run render -- --preview
npm run render
npm run prepare-film
```

The preview writes 72 stills under `test-results/`. The full run captures 2,874 frames at 1920 × 1080 and 24 fps, mixes the score and procedural audio, and writes `deliverables/Sunset-Run-Lyrics.mp4`. The preparation script builds the smaller [web copy](public/sunset-run.mp4), extracts chapter stills and recomputes the waveform. Rebuild the site after changing these files.

With the dev server on port 5173, run `npm test` for the player, controls, idle exhaust, mobile layout and MP4 fallback. Run `node scripts/weather-check.mjs` to inspect the ten original setups and test depth falloff and vertical edges. To test the deployed player run `URL=https://egebese.github.io/cutline/ npm test`.

### 6. Publish on GitHub Pages

The source lives on `main`. The published `gh-pages` branch contains the contents of `dist/` plus an empty `.nojekyll` file. Build locally, copy the output into the root of your publishing branch and select that branch in **Settings → Pages**. For a fork, update the repository links in [ui.js](src/ui.js), package metadata and this file. Only publish the static build. Keep environment files, service receipts and raw work directories outside the deployment.

## Credits and reuse

- [Başak Özsoy’s video-edit-shaders](https://github.com/basakozsoy/video-edit-shaders/tree/d6f8b4ba4cae18e5e59dc232523f9d307eedd68c) supplied the starting point for the water shader. [NB3 Weather Machine](https://basakozsoy.github.io/nb3-weather-machine/?scene=street) inspired the layered weather controls.
- [gokayfem’s shader-skills](https://github.com/gokayfem/shader-skills/tree/b57fd269565ac76c9a53acea7cf9fced1c74ba43) supplied the vignette and film grain functions.
- The original player code and documentation use the [MIT license](LICENSE). Third-party code, icons and fonts retain their [respective notices](public/licenses). The artwork, supplied recording, lyrics and video are included for the working example and are outside the code license. Review the relevant provider terms before reusing those media independently.
