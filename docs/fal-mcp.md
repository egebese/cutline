# Direct a Cutline scene with fal MCP

[**Connect fal MCP**](https://fal.ai/mcp) · [Setup for your assistant](https://fal.ai/docs/documentation/setting-up/mcp) · [Original shot recipes](../scripts/recipe.json)

Start with a street, a time of day and a camera angle. Ask your assistant to use fal MCP to make a single frame. Once you like the composition, use that same image for every lighting and depth pass. This keeps the road, buildings and signs aligned as the camera moves.

| Location plate | Depth | Surface normals | Material IDs |
| --- | --- | --- | --- |
| ![Palm Boulevard](../public/media/0-photo.webp) | ![Depth](../public/media/0-depth.webp) | ![Normals](../public/media/0-normal.webp) | ![Materials](../public/media/0-mask.webp) |

## Connect your assistant

Use the [fal MCP setup guide](https://fal.ai/docs/documentation/setting-up/mcp) for your client. In Codex CLI, run the commands below and sign in through the browser.

```sh
codex mcp add fal --url https://mcp.fal.ai/mcp-relay
codex mcp login fal
```

MCP uses browser sign-in. Keep API keys out of prompts. Generations can incur charges. The local command-line runner below uses a separate fal API key.

## Try these prompts

### Scout a replacement for Palm Boulevard

> Use fal MCP to check the Nano Banana 3 model and its price. Show me the cost for a single 2K image before running it. Keep the lens, camera height and empty foreground from plates[0] in scripts/recipe.json. Replace the motel with an all-night laundromat under a pink sky. Keep the vanishing point just left of center. After approval, generate one 16:9 plate and show it to me before making any passes.

### Reconstruct the location

> Use the approved plate for both dense-perception tasks in depth[0] and depth[1]. In layers[0], put the clean background first, the laundromat and its sign second, and the palms and poles last. Use mat[0] for the material IDs. Check all four requests and report the cost before running. Save the approved outputs under raw/fal/laundry using the filenames in scripts/pack.mjs. Keep the foreground layers transparent.

### Cast the car

> Use the composition in cast[2] to create one isolated cobalt-blue muscle car with the hood pointing right. Check the price with fal MCP. Show me the image first. After approval, use that exact image with the Tripo H3.5 settings in models[2]. Save the reference and textured GLB as raw/fal/cobalt/cast2-0.png and raw/fal/cobalt/models2-0.glb.

After saving all the outputs for a location or actor, use the packing commands below. The original prompts are in [recipe.json](../scripts/recipe.json). The engine assumes the original camera framing and car proportions. Check the ground plane, lamps, wheels and shadows after changing the art.

## Reproduce the recipe from a terminal

The Node CLI uses [the fal JavaScript client](https://www.npmjs.com/package/@fal-ai/client). It reads [recipe.json](../scripts/recipe.json) locally. You can edit its prompts, layer descriptions and model settings. Previewing a plan makes no API calls.

```sh
npm ci
npm run generate -- map:0 --take laundry
```

To submit paid work, copy [.env.example](../.env.example) to `.env` if needed. Put a [fal API key](https://fal.ai/dashboard/keys) in `FAL_KEY` there or set it in your shell. Use a new take name for each variation.

```sh
# One paid image. Review raw/fal/laundry/plates0-0.jpg first.
npm run generate -- plate:0 --take laundry --run

# Reuse that image and generate the remaining four passes.
npm run generate -- map:0 --take laundry --run

# Generate a reference, then use it for the 3D model.
npm run generate -- reference:2 --take cobalt --run
npm run generate -- actor:2 --take cobalt --run
```

| Target | New requests on a fresh take | Output |
| --- | ---: | --- |
| `plate:N` | 1 | Location image |
| `map:N` | 5 | Plate, depth, normals, three layers and a material mask |
| `reference:N` | 1 | Character or vehicle image |
| `actor:N` | 2 | Subject reference and Tripo GLB |
| `all` | 21 | The three maps and three actors, 27 files |

Map IDs are 0 Palm Boulevard, 1 Port Azure and 2 Neon Diner. Actor IDs are 0 Nico, 1 Maya and 2 Viper GT. The soundtrack, optional portrait edits, pavement and offline lightmaps are separate. See [artwork and calibration](../README.md#4-make-your-own-version).

The runner executes one request at a time. It saves queue IDs and recipe fingerprints in the ignored `raw/fal/<take>/jobs.json`. Rerun the same command to continue a recorded job. It skips completed files and uploads an existing reference if the next step needs it. Use one process per take. If a submission failed before an ID was saved, check the fal dashboard before retrying. A new take can incur new charges.

## Install a take locally

Review the generated files first. Packing replaces the selected files in `public/media`. Back up any local edits you want to keep. A complete take can be packed with `npm run pack-media -- raw/fal/my-take all`.

```sh
npm run pack-media -- raw/fal/laundry map:0
npm run pack-media -- raw/fal/cobalt actor:2
npm run dev -- --host 127.0.0.1
```

Run `npm run test:generate` for the offline checks. Keep `.env`, `raw/` and all service responses private. Only the packed artwork belongs in the player. The CLI and the MCP setup are repository tools and stay outside the static build.
