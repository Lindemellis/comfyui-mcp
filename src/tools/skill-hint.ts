/**
 * Name the bundled skill a graph's model family needs, as a note appended to the
 * workflow-analysis tool result.
 *
 * Why it lives in a TOOL RESULT rather than the system prompt: the system prompt
 * already carries "read the family's skill before writing its prompt", and it is
 * not enough. Measured on gemini-2.5-pro against a real Anima graph: it read the
 * workflow, correctly identified the checkpoint, and then wrote the prompt from
 * memory — while printing the line that was supposed to certify it had read the
 * skill. A standing instruction competes with everything else in a long prompt;
 * a line that arrives attached to the result the model just asked for does not.
 *
 * This only ever ADDS a pointer. It never claims the skill was read, never picks
 * the prompt, and says nothing when it cannot recognise the family — a wrong
 * guess here would send the model to the wrong formula, which is worse than no
 * hint at all.
 */

/**
 * A marker must not match INSIDE a longer word.
 *
 * Plain substring matching sent this straight into the failure the module
 * comment warns about: `anima` matched the `anima` in "animation" /
 * "AnimateDiff" / "animated", so an Illustrious SDXL graph was announced as
 * Anima — and the model repeated that over the checkpoint filename sitting in
 * front of it. `\b` is not usable either, because `_` is a word character and
 * every marker has to match `anima_baseV10.safetensors`.
 *
 * Two normalisations make a plain right-boundary rule work:
 *
 * - **Split camelCase first.** `waiIllustriousSDXL_v160` lowercases to
 *   `waiillustrioussdxl`, where `illustrious` is followed by the `s` of `SDXL`
 *   and any boundary rule fails. Splitting on a case change first gives
 *   `wai illustrious sdxl v160`, and the boundary is real.
 * - **Boundary on the RIGHT only.** The false friends are suffixes —
 *   anima/animation, pony/ponytail, wan/want. The left side is where names
 *   legitimately concatenate.
 */
function normalize(text: string): string {
  return text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase();
}

function matches(hay: string, marker: string): boolean {
  const esc = marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`${esc}(?![a-z])`).test(hay);
}

/**
 * The part of a workflow that actually names the model family: weight filenames
 * and node class types.
 *
 * Searching the whole JSON was the other half of the misidentification. A graph
 * carries prompt text, node titles, notes and a PLv3 library block — and the
 * word "anima" turns up in all of them for reasons that have nothing to do with
 * which checkpoint is loaded. What the checkpoint is called, and which custom
 * nodes are wired, are the two signals that cannot be prose.
 */
function modelSignals(workflowJson: string): string {
  const weights = workflowJson.match(/"[^"]*\.(?:safetensors|ckpt|gguf|pt|pth|sft)"/gi) ?? [];
  const classes = workflowJson.match(/"class_type"\s*:\s*"([^"]+)"/g) ?? [];
  const types = workflowJson.match(/"type"\s*:\s*"([^"]+)"/g) ?? [];
  return normalize([...weights, ...classes, ...types].join(" "));
}

interface Family {
  /** Lowercased markers identifying the family in class types or filenames. */
  markers: readonly string[];
  /** Bundled skill directory name. */
  skill: string;
  /** Human label for the note. */
  label: string;
  /** Trained on Danbooru tag strings — the tag database applies. */
  booru?: boolean;
}

/**
 * Ordered most specific first: a MiniMax H3 graph also contains the word "video",
 * and an Anima Edit graph contains "edit". First match wins, so a broad family
 * must never precede a narrow one.
 */
const FAMILIES: readonly Family[] = [
  { markers: ["minimaxh3", "minimax_h3", "minimax h3", "hailuo"], skill: "minimax-h3", label: "MiniMax H3" },
  { markers: ["anima"], skill: "anima-base", label: "Anima", booru: true },
  { markers: ["krea"], skill: "krea2-txt2img", label: "Krea 2" },
  { markers: ["qwen_image_edit", "qwenimageedit"], skill: "qwen-image-edit", label: "Qwen Image Edit" },
  { markers: ["z-image", "z_image", "zimage"], skill: "z-image-txt2img", label: "Z-Image" },
  { markers: ["ltxv", "ltx-video", "ltx_video"], skill: "ltxv2-video", label: "LTX-Video" },
  { markers: ["wan2", "wanvideo", "wan_video"], skill: "wan-t2v-video", label: "WAN" },
  { markers: ["flux"], skill: "flux-txt2img", label: "Flux" },
  { markers: ["ideogram"], skill: "ideogram-ultra", label: "Ideogram" },
  { markers: ["ernie"], skill: "ernie-image", label: "ERNIE" },
  { markers: ["qwen"], skill: "qwen-txt2img", label: "Qwen Image" },
];

/** Booru-tag checkpoint families with no dedicated skill of their own. */
const BOORU_ONLY = ["illustrious", "noobai", "pony", "animagine", "waifu"];

/**
 * LoRAs whose prompt format overrides the base model's.
 *
 * A LoRA can impose a prompt shape that CONTRADICTS its checkpoint's skill —
 * the Krea 2 CharacterSheet pair is trained on a rigid bracketed template while
 * krea2-txt2img says to write natural prose. Following the base model's skill
 * there produces a fluent prompt that simply does not trigger the LoRA. So this
 * is checked IN ADDITION to the family, and its note says which one wins.
 */
const LORA_SKILLS: ReadonlyArray<{ markers: readonly string[]; skill: string; label: string }> = [
  {
    markers: ["krea2_charactersheet", "krea2_4panel", "charactersheet_full", "4panel_hia"],
    skill: "krea2-charactersheet",
    label: "Krea 2 CharacterSheet LoRA",
  },
];

/**
 * A note pointing at the skill for whatever family this workflow runs, or "" when
 * nothing is recognisable.
 *
 * `haystack` should be the workflow JSON (class types AND widget values — the
 * family usually shows up in a checkpoint filename, not a node name).
 */
export function skillHintFor(haystack: string): string {
  const hay = modelSignals(haystack);
  // The booru checkpoints are checked FIRST. They are named after their own
  // lineage (waiIllustriousSDXL, ponyDiffusion), and such a graph routinely
  // also mentions a broader family word somewhere in a LoRA or a note — so
  // letting the general list win means confidently naming the wrong family.
  const booruOnly = BOORU_ONLY.some((m) => matches(hay, m));
  const hit = booruOnly ? undefined : FAMILIES.find((f) => f.markers.some((m) => matches(hay, m)));
  const lora = LORA_SKILLS.find((l) => l.markers.some((m) => hay.includes(m)));
  if (!hit && !booruOnly && !lora) return "";

  const lines = ["", "---", "**Before writing any prompt for this graph:**"];
  if (lora) {
    // FIRST, and stated as overriding: the base model's skill is still worth
    // reading for settings, but on prompt SHAPE the LoRA wins, and a reader who
    // meets the family note first will have already decided how to write.
    lines.push(
      `This graph loads a **${lora.label}**, which takes a FIXED prompt format — not the free ` +
        `prose its base model's skill describes. Read this one, and let it win on prompt shape:`,
      "",
      `    list_packs {"action": "skill_read", "name": "${lora.skill}"}`,
    );
  }
  if (hit) {
    lines.push(
      `This looks like a **${hit.label}** graph. Its prompt format is not something to write from ` +
        `memory — read the bundled skill first:`,
      "",
      `    list_packs {"action": "skill_read", "name": "${hit.skill}"}`,
      "",
      `Do not state that you read it unless you actually called that. If the evidence in the graph ` +
        `points somewhere else, follow the evidence and say so — this note is derived from names in ` +
        `the workflow, not from running it.`,
    );
  }
  if (hit?.booru || booruOnly) {
    // Spelled out as a call, exactly like the family branch above. An earlier
    // version described this one in prose instead, and the model answered a
    // booru-only graph by printing "Skill: danbooru-tags (read)" without ever
    // calling anything — a vague pointer buys a fabricated citation, not a read.
    lines.push(
      "",
      booruOnly
        ? `The checkpoint name marks a **Danbooru-tag family** (Illustrious / Pony / NoobAI lineage). ` +
          `There is no per-checkpoint skill; the tag rules are shared:`
        : `This family is trained on **Danbooru tag strings**, so its tags are checkable rather than ` +
          `guessable:`,
      "",
      `    list_packs {"action": "skill_read", "name": "danbooru-tags"}`,
      `    danbooru_tags {"action": "search", "q": "<each tag you intend to use>"}`,
      "",
      // Asking for the post counts is the point. Told merely to "verify the
      // tags", the model asserted it had — printing the citation line without
      // calling anything, twice, on a cold session. A post count is a number it
      // can only get from the user's local database, so requiring it in the
      // output makes the call necessary rather than merely instructed.
      `Report the post count next to the three least common tags you chose, e.g. ` +
        `\`snowy_mountain (12,431)\`. Those numbers come from the user's database and cannot be ` +
        `recalled — if you have not called the tool, you do not have them, and you must not write ` +
        `the prompt or claim to have checked anything.`,
    );
  }
  return lines.join("\n");
}
