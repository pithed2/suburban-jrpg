# Enemy sprite skill (source copy)

This folder holds a copy of the `suburban-jrpg-enemy-sprite` skill, version 1.4.0.
Use it from a phone or browser session that can clone this repository.

## Files

| File | Use |
|---|---|
| `SKILL.md` | The enemy sprite standard. This is the authority for art rules. |
| `nes-palette.json` | The 54-color master palette in skill index order. Index 0 is transparent. Indices 1-54 follow the `colors` array. |
| `validate_sprite.py` | The skill validator. It checks one native PNG against the standard. |

## Run the validator

Install Pillow first: `python -m pip install Pillow`.

```sh
python tools/sprite-gen/validate_sprite.py public/assets-active/enemies/v14/stink_bug.png regular --no-effects --palette tools/sprite-gen/nes-palette.json
```

Exit code 0 is a pass. Exit code 1 is a fail or an incomplete check. Exit code 2 is an input error.

## Known conflict with `tools/`

The repository also has `tools/validate_sprite.py` and `tools/nes-palette.json` (from PR #7).
They are not the same as the files in this folder:

- `tools/nes-palette.json` has 64 entries in NES hardware order, with duplicate blacks and `#787878`.
  This folder has 54 distinct colors in a different order. The RGB set is the same, except that `#787878` is not in this folder.
- The sprites in `public/assets-active/enemies/v14/` were written with the `tools/` palette order.
  They fail the `canonical palette indices` check of the validator in this folder. The other checks pass on `stink_bug.png`.

Do not edit one palette and not the other. A follow-up must select one palette file and one validator, then re-export the v14 sprites if the index order changes.

## Keep the copy current

When you change the skill on claude.ai, copy the new files to this folder in the same commit. When you change these files, upload them to the skill again.
