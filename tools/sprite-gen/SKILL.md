---
name: suburban-jrpg-enemy-sprite
description: Use when adding, rebuilding, checking, or palette-swapping an enemy or boss sprite for Suburban JRPG. Rebuild supplied source artwork into validated NES-inspired native assets.
version: 1.4.0
---

# Suburban JRPG Enemy Sprite Standard

## Purpose and trigger

Use this skill when adding, rebuilding, checking, or creating a variant of an enemy or boss. The style is classic NES-era JRPG battle art: recognizable suburban nuisances, exaggerated expressions, and a slightly absurd sense of humor. Preserve the joke and character identity. Do not assume an overworld tile size; inspect the game configuration if relevant.

## Required inputs and repository checks

Identify the enemy, class, intended personality, source art, and required effects. Default to regular unless identified as a boss or flying enemy. Use supplied artwork as the source. If no source exists and no image generation tool is available, request source art rather than substituting crude programmatic art. Image generation, when available, produces source art only.

Resolve the repository root and check that `public/assets-active/enemies/` exists before writing assets. Do not create a replacement path silently. Do not overwrite existing assets without authorization. Inspect existing asset dimensions and class mappings before claiming roster consistency. Do not infer class from dimensions alone.

## Native dimensions and composition

| Class | Default canvas | Minimum longest body side | Maximum effect distance | Baseline offset |
|---|---:|---:|---:|---:|
| regular | 48 x 48 | 36 px | 4 px | 0 px |
| floating | 48 x 48 | 36 px | 4 px | 8 px |
| boss | 96 x 96 | 72 px | 8 px | 0 px |

Use square canvases. A custom size requires explicit approval; e.g. a 64 px mini-boss uses a 48 px minimum body side and 5 px effect margin. Use ceiling(0.75 * canvas width) for minimum longest side and round-half-up(canvas width / 12) for effect distance. The longest side is max(body bounding-box width, height), not area or opaque-pixel percentage. Aim for 75–85% of canvas width on this measure; exceeding 85% is allowed. Effects are excluded from the body box. Include limbs, antennae, and physical character accessories in the body.

Use front-facing JRPG battle perspective, consistent dark outlines, and horizontal centering (within 1 px of canvas center). Grounded bodies touch the bottom row; floating bodies sit above it by round-half-up(canvas width / 6). The floating offset is a proposed fixed proportional default, subject to game layout verification. A flying boss is not covered by the default classes; establish its baseline and class before implementation.

Render only the monster and essential physical accessories. No grass, dirt platforms, siding, scenery, decorative rocks, baked shadows, text, or frames. Engine renders shadows. A downspout physically attached to the Downspout Hydra is part of the monster.

## Palette and color discipline

`nes-palette.json` beside this skill is the sole authoritative palette. It defines 54 fixed project RGB values in order. Index 0 is transparent; indices 1–54 correspond to the JSON colors array in order (array offset + 1). Keep this order stable. These are project indices, not NES hardware codes. Do not substitute a different palette or inline a second color list. The RGB set is a project-specific NES interpretation, not a claim of exact analog hardware colors.

| Class | Artistic target (excluding outline and eye white) | Hard ceiling (all opaque colors) |
|---|---:|---:|
| regular / floating | 4 | 8 |
| boss | 8 | 12 |

The target includes body, accents and effects. The hard ceiling includes everything opaque, including outline and eyes. Transparent pixels do not count. Retain one light accent when it defines a shape edge or separates materials. Merge redundant colors, including near-duplicates present in the master palette, unless they serve distinct visual purposes. Effects must use a visibly different hue from the body. Use upper-left lighting, solid color clusters and hard edges. No gradients, soft shading, excessive dithering or random texture noise. Do not enforce two shades per material.

## Effects and body mask

Keep effects within round-half-up(canvas width / 12) pixels of actual body pixels, measured using Chebyshev distance (diagonal steps count as one). Do not shrink the body for effects. Animate oversized effects separately in the engine. The monster must read clearly with effects removed.

For a sprite with effects, provide a separate binary grayscale body mask at native size: white = body, black = everything else. All white mask pixels must be opaque in the sprite. All opaque pixels outside the mask are treated as effects. The mask must reflect actual artwork, not a convenient rectangle. Review mask accuracy visually. For sprites without effects, explicitly declare `--no-effects`. Do not guess body boundaries using color or connected components. A missing mask for a sprite with effects is an incomplete validation, not a pass. Masks are working/QA artifacts, not enemy textures.

## Rebuild workflow

1. Inspect source art and identify the minimum features needed for recognition and humor.
2. Select a compact silhouette and functional colors from the JSON. Keep the light accent and effect hue distinct where applicable.
3. Rebuild from source art on the native pixel grid. If an image generator is available, it may supply or revise source artwork. If not, do not claim to generate polished artwork. Trace, simplify and correct source art. Avoid treating naive downscaling or hand-coded geometric clip art as a finished character.
4. Snap colors to the selected subset of the master palette. Merge redundant colors and correct pixels manually as necessary. Use nearest-neighbor for any resizing. Do not interpolate colors. Remove semi-transparent pixels.
5. Export native indexed PNG-8 (8-bit indexed color, not RGBA). Use the fixed master palette indices, transparent index 0 and fully opaque used indices 1–54. Store the full master palette in the PNG palette table even when only a few colors are used. Only used opaque colors count toward the ceiling.
6. Run the supplied validator on the actual output. Fix failures. Inspect at native size and 8x nearest-neighbor zoom. Review the visual criteria and body mask manually.
7. Deliver the native PNG, optional inspection preview, palette count, validation output and any unresolved issues. A concept image or an unverified checklist is not a finished asset.

## Technical validation

Install Pillow if needed: `python -m pip install Pillow`.

From the skill directory:

```sh
python validate_sprite.py stink_bug.png regular --body-mask stink_bug_body.png
python validate_sprite.py mole_king.png boss --no-effects
python validate_sprite.py wasp.png floating --no-effects
python validate_sprite.py mini_boss.png boss --size 64 --no-effects
```

The script checks dimensions, indexed PNG-8, binary alpha, transparent background (including corners), exact palette membership, fixed indices, total opaque color count, body longest side, centering, baseline and effect margin. It prints each check and the used color count. Exit 0 = technical pass; 1 = failure or incomplete check; 2 = input error. A missing mask must not silently become a whole-sprite measurement.

The script does not certify artistic quality, correct mask semantics, light direction, true source pixel-art technique, distinct effect hue, or absence of baked checkerboard artifacts merely from pixel values. Review those visually at 1x and 8x. Binary alpha and exact RGB membership are necessary but do not prove an image was originally drawn at native size.

For repository integration, copy the validator to `tools/validate_sprite.py` if desired and pass `--palette` with the actual path to the single authoritative JSON. Do not create a second independently maintained palette. Use explicit class mappings when auditing existing quest assets. Record legacy exceptions; do not fail unrelated builds or silently rebuild older art before an audit and migration decision. New and rebuilt assets must meet this standard.

## Game engine and variants

Use integer scaling, preferably 3x or 4x, and nearest-neighbor. Verify Phaser configuration includes `pixelArt: true` and `roundPixels: true`; inspect actual camera and display scaling. Do not assert this eliminates all fractional scaling issues.

Bake palette-swapped variants as separate indexed PNGs at build time rather than recoloring at runtime. Replace indices in pixel data using approved palette indices; preserve transparency and geometry. Validate variants independently. Phaser runtime palette swapping is not assumed. Maintain contrast between eyes, outline, body and effects.

## Naming and definition of done

Use lowercase snake_case file names, e.g. `stink_bug.png`, `golden_frisbee.png`. Optional preview: `stink_bug_preview.png`. Body mask: `stink_bug_body.png`. Place only production textures in `public/assets-active/enemies/`, following existing repository conventions.

A sprite is done when the validator passes, the artistic review passes, and the native asset preserves the character identity. Technical requirements are release gates, not artistic priorities: preserve the joke during design and iterate to satisfy both rather than sacrificing either. Never claim a failed or unverified check passed.
