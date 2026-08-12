---
name: krea2-charactersheet
description: The two CharacterSheet LoRAs for Krea 2 (QuadView / DynamicCharacterSheet) take FIXED prompt formats, not free prose — a rigid bracketed template for one, a single unchanging sentence for the other. Use whenever the graph loads krea2_4panel_hia_1536 or krea2_charactersheet_full_v1.
globs:
  - "**/*.json"
---

# Krea 2 CharacterSheet LoRAs — the prompt is a FORM, not prose

Source: <https://huggingface.co/Alissonerdx/CharacterSheet>

Two LoRAs, two different fixed formats. Krea 2's own skill (`krea2-txt2img`)
says to write natural language — **that does not apply here**. These LoRAs were
trained on a specific prompt shape and a free-prose description will not produce
the sheet. Identify which LoRA the graph loads and follow its format exactly.

| LoRA file in the graph | Format |
|---|---|
| `krea2_4panel_hia_1536.safetensors` | one fixed sentence (§1) |
| `krea2_charactersheet_full_v1.safetensors` | the bracketed template (§2) |

Both are IMAGE-TO-IMAGE: the subject comes from a reference picture ("Image 1"),
and the prompt's job is to preserve it, not to describe a new character. If the
user has not supplied a reference image, say so — these LoRAs have nothing to
convert without one.

## §1 QuadView (`krea2_4panel_hia_1536`)

One sentence, unchanged. Do not embellish it, do not add style words, do not
translate it:

```text
Convert the character in the image to a Character Sheet showing a face close-up, front full body, side full body and back full body views
```

That is the whole prompt. If the user asks for different views or a different
layout, tell them this LoRA produces that fixed four-panel sheet and point them
at the DynamicCharacterSheet LoRA, which is the configurable one.

## §2 DynamicCharacterSheet (`krea2_charactersheet_full_v1`)

Six blocks in this order: bracketed header → fidelity statement → sheet layout →
identity locks → text rules → negative constraints.

```text
[TASK: ENTITY_SHEET_GENERATION]
[TEMPLATE: MULTI_ANGLE_ENTITY_SHEET_V1]
[ENTITY_TYPE: <TYPE>]
[ENTITY_ID: <type_lowercase>_<short_name>]

Convert the subject in Image 1 into one standardized advanced Character Sheet. Image 1 is the sole identity and design reference for <NAME>. Preserve the exact same design, proportions, colors, materials, markings, surface wear, and every signature detail. Do not redesign, beautify, age-shift, or simplify it.

FIXED LANDSCAPE SHEET FORMAT
<the layout — see below>

IDENTITY LOCKS
- <trait 1>
- <trait 2>
- <trait 3>
- <trait 4 … up to 7>
- Keep the subject from Image 1 recognizable in every view.
- Keep handedness, asymmetry, markings, costume, hardware, and color placement consistent.
- Use <ART STYLE> throughout the sheet.

VISIBLE TEXT
All labels must be English only. Keep labels short and legible. Do not invent lore paragraphs.

NEGATIVE CONSTRAINTS
No extra character or object, identity drift, species drift, wardrobe drift, material drift, inconsistent markings, changed proportions, missing extremities, duplicated limbs, merged views, overlapping panels, logo, watermark, or unrelated decoration.
```

### The layout block

Zone count, positions and canvas ratio are yours to choose. This is the seven-zone
layout the shipped workflow uses — a good default:

```text
FIXED LANDSCAPE SHEET FORMAT
Use a clean 3:2 landscape canvas with a warm off-white paper background and generous white space. Organize one coherent sheet with these fixed zones:
1. LEFT METADATA COLUMN: the exact name "<NAME>", ENTITY TYPE, CORE MOOD, and VISUAL SIGNATURE in compact readable English.
2. LARGE CENTER HERO VIEW: one dominant full-body or complete-object three-quarter view.
3. TOP-RIGHT TURNAROUND ROW: neutral FRONT FULL BODY, SIDE FULL BODY, and BACK FULL BODY views at matching scale, with all extremities visible.
4. MID-RIGHT ACTION POSES: three readable views including a low angle, an overhead or high angle, and one characteristic action or operating state.
5. BOTTOM-LEFT SILHOUETTE STUDY: three solid black silhouettes that preserve the design shape.
6. BOTTOM-CENTER EXPRESSION STUDY: one clear neutral face close-up plus three compact expression, state, or functional studies showing meaningful variation without changing identity or construction.
7. BOTTOM-RIGHT DETAIL STUDY: six close-up crops of the most identity-critical features, materials, joints, face, markings, controls, or accessories.
```

Two labels change with the entity type:

- zone 4 `ACTION POSES` → `FUNCTIONAL CONFIGURATIONS` for `OBJECT`
- zone 6 `EXPRESSION STUDY` → `STATE / FUNCTION STUDY` for `ROBOT` / `VEHICLE` / `OBJECT`

`CORE MOOD` and the `DETAIL STUDY` contents are left unwritten on purpose — the
model fills them in.

### Placeholders

| Placeholder | How to fill it |
|---|---|
| `<TYPE>` | `HUMAN` photoreal person · `STYLIZED_CHARACTER` anime/game humanoid · `ANIMAL` real animal · `CREATURE` fantasy creature · `ROBOT` · `VEHICLE` · `OBJECT` inanimate |
| `<type_lowercase>_<short_name>` | lowercase snake_case, e.g. `human_lena_professional`, `animal_fenna_fox` |
| `<NAME>` | the character's name — must match between the fidelity sentence and the layout block |
| `<trait N>` | 4–7 of them. **Only what is visible in the reference image and reproducible by someone copying it**: exact colours, patterns, asymmetries, accessory shapes, materials. Never invent a detail the picture does not show — that is the one thing that breaks identity preservation. |
| `<ART STYLE>` | e.g. `clean anime cel-shaded illustration style with sharp linework`; `naturalistic wildlife concept art with anatomically credible fur, paws, and motion`; `premium photoreal product concept rendering with precise metal, wood, glass, and matte surfaces` |

### Worked example (HUMAN, the layout above)

```text
[TASK: ENTITY_SHEET_GENERATION]
[TEMPLATE: MULTI_ANGLE_ENTITY_SHEET_V1]
[ENTITY_TYPE: HUMAN]
[ENTITY_ID: human_lena_professional]

Convert the subject in Image 1 into one standardized advanced Character Sheet. Image 1 is the sole identity and design reference for Lena. Preserve the exact same design, proportions, colors, materials, markings, surface wear, and every signature detail. Do not redesign, beautify, age-shift, or simplify it.

FIXED LANDSCAPE SHEET FORMAT
Use a clean 3:2 landscape canvas with a warm off-white paper background and generous white space. Organize one coherent sheet with these fixed zones:
1. LEFT METADATA COLUMN: the exact name "Lena", ENTITY TYPE, CORE MOOD, and VISUAL SIGNATURE in compact readable English.
2. LARGE CENTER HERO VIEW: one dominant full-body or complete-object three-quarter view.
3. TOP-RIGHT TURNAROUND ROW: neutral FRONT FULL BODY, SIDE FULL BODY, and BACK FULL BODY views at matching scale, with all extremities visible.
4. MID-RIGHT ACTION POSES: three readable views including a low angle, an overhead or high angle, and one characteristic action or operating state.
5. BOTTOM-LEFT SILHOUETTE STUDY: three solid black silhouettes that preserve the design shape.
6. BOTTOM-CENTER EXPRESSION STUDY: one clear neutral face close-up plus three compact expression, state, or functional studies showing meaningful variation without changing identity or construction.
7. BOTTOM-RIGHT DETAIL STUDY: six close-up crops of the most identity-critical features, materials, joints, face, markings, controls, or accessories.

IDENTITY LOCKS
- long wavy auburn hair reaching mid-thigh with center-parted blunt bangs
- fair skin with subtle blush on cheeks and defined red lips
- white button-down blouse with collar and cuffs, no tie or scarf
- dark navy pleated skirt ending at mid-thigh, belt at waistline
- black block-heeled pumps
- Keep the subject from Image 1 recognizable in every view.
- Keep handedness, asymmetry, markings, costume, hardware, and color placement consistent.
- Use clean anime cel-shaded illustration style with sharp linework throughout the sheet.

VISIBLE TEXT
All labels must be English only. Keep labels short and legible. Do not invent lore paragraphs.

NEGATIVE CONSTRAINTS
No extra character or object, identity drift, species drift, wardrobe drift, material drift, inconsistent markings, changed proportions, missing extremities, duplicated limbs, merged views, overlapping panels, logo, watermark, or unrelated decoration.
```

## Filling the identity locks from a picture

The user will usually point you at the reference image (an `@node:` mention or a
LoadImage in the graph). **Look at it** and write the locks from what is actually
there. If you cannot see it, say so and ask for a description rather than
inventing traits — an invented lock is worse than a missing one, because the LoRA
will faithfully reproduce the thing you made up.
