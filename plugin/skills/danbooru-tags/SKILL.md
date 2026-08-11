---
name: danbooru-tags
description: Danbooru/Gelbooru tag lookup against the user's LOCAL tag database, for writing prompts for BOORU-TAG models — Anima and other anime/illustration checkpoints. Verify every tag exists, prefer canonical names over aliases, drop deprecated ones, and use co-occurrence to build combinations the model actually saw. NOT for natural-language models (Krea 2, MiniMax H3, Flux).
globs:
  - "**/*.json"
---

# Danbooru tags — verified prompting for booru-trained models

## When this applies

**Use it for:** Anima and any other checkpoint trained on Danbooru-style tag
strings (most anime/illustration SDXL and Illustrious/Pony-lineage models). For
these, the prompt is a comma-separated list of *tags that exist in the booru
vocabulary*, not a description.

**Do NOT use it for:** Krea 2, MiniMax H3, Flux, SD3, or any model whose skill
tells you to write natural language. Booru tags actively hurt those — they were
trained on sentences, and a tag list reads as noise. If you are unsure which
family you are on, settle that first (see the model's own skill); do not hedge by
mixing tags into prose.

## The tool

    danbooru_tags {"action": "search",  "q": "blue_hair", "limit": 20}
    danbooru_tags {"action": "related", "q": "blue_hair", "limit": 20}

It reads the user's own local, versioned snapshot — offline, no credentials, no
network. On the pi backend it arrives through your MCP client and is usually
namespaced (`comfyui_danbooru_tags`); list your MCP tools once and use the exact
name you get back.

`search` returns, per tag: name, category, post count, a deprecation flag, and
aliases. `related` returns tags that genuinely co-occur on real posts, strongest
first.

## How to use it when writing a prompt

1. **Verify, don't invent.** Every tag you are not certain about gets a
   `search`. A tag that returns nothing was never trained; writing it is at best
   wasted tokens and at worst drags the image toward the words' generic meaning.
2. **Use the canonical name, not an alias.** `search` lists aliases against the
   canonical row — `cyan_hair` is an alias of `blue_hair`. The canonical tag is
   the one with the training signal behind it.
3. **Drop anything flagged DEPRECATED.** Those were merged away; posts no longer
   carry them.
4. **Read the post count as strength.** Six figures means the model has a firm
   grip on the concept; a few hundred posts means it barely learned it, so do not
   lean on it for the subject of the image. When two tags mean nearly the same
   thing, take the one with more posts.
5. **Build combinations with `related`, not from imagination.** For a character,
   an outfit or a pose, `related` gives the tags that actually appear alongside
   it. Those combinations are in the training data; a plausible-sounding
   invention is not.
6. **Underscores.** The booru convention is `blue_hair`. Match what the user's
   existing prompt does — many ComfyUI setups strip underscores to spaces, and
   both work — but stay consistent within one prompt.
7. **Categories matter.** `category: 1` is artists, `4` is characters, `3` is
   copyrights. An artist tag is a strong style lever; a character tag pulls in
   that character's whole canonical appearance, which will fight any conflicting
   hair/eye/outfit tags you also wrote. Decide which one you want to win.

## Order

Booru models weight earlier tags more heavily. A workable order:

    quality/meta → subject count → character/copyright → appearance →
    clothing → pose/expression → background/setting → style/artist

## What NOT to do

- Do not dump 60 tags because they all verified. Every tag competes for weight;
  a focused 15–25 beats an exhaustive 60.
- Do not use `related` output wholesale — it is a co-occurrence list, not a
  prompt. Pick from it.
- Do not put natural-language sentences in a booru prompt "just in case".
- Do not report a tag as verified without having actually called the tool.
