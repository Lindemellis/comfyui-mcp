import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { errorToToolResult } from "../utils/errors.js";
import { getComfyUIBaseUrl } from "../config.js";
import { comfyuiFetch } from "../comfyui/fetch.js";

/**
 * Danbooru/Gelbooru tag lookup, served by the ComfyUI-XYZNodes tag database
 * running inside the connected ComfyUI.
 *
 * Why a tool and not just a skill: only the CLI backends have a shell to curl
 * with. The OpenAI-compatible lane has no generic HTTP tool at all, so a skill
 * that said "GET /xyz/tagdb/search" would be unusable there — the knowledge
 * would exist and the capability would not.
 *
 * Deliberately NOT a booru scraper: it reads the user's own local, versioned
 * snapshot, so it is offline-fast, needs no credentials, and returns the post
 * counts that snapshot was built with.
 */

function tagdbBase(): string {
  return getComfyUIBaseUrl().replace(/\/$/, "");
}

interface TagRow {
  name: string;
  category_name?: string;
  post_count?: number;
  is_deprecated?: boolean;
  aliases?: string[];
}

/** One line per tag: the name that goes in a prompt, then why you'd trust it. */
function renderTags(rows: TagRow[]): string {
  if (!rows.length) return "(no matching tags)";
  return rows
    .map((r) => {
      const bits = [r.category_name ?? "general"];
      if (typeof r.post_count === "number") bits.push(`${r.post_count.toLocaleString()} posts`);
      if (r.is_deprecated) bits.push("DEPRECATED — do not use");
      const aliases = r.aliases?.length ? `  aliases: ${r.aliases.slice(0, 6).join(", ")}` : "";
      return `${r.name}  [${bits.join(" · ")}]${aliases}`;
    })
    .join("\n");
}

export function registerDanbooruTagTools(server: McpServer): void {
  server.tool(
    "danbooru_tags",
    "Look up Danbooru/Gelbooru tags in the user's LOCAL tag database (ComfyUI-XYZNodes tagdb). " +
      "Booru-tag models — Anima and other anime/illustration checkpoints — were trained on these exact " +
      "strings, so a tag that exists here with a high post count is one the model actually learned, while " +
      "an invented phrase is not. USE THIS whenever you write or revise a tag-style prompt for such a model: " +
      "verify each tag exists, prefer the canonical name over an alias, drop deprecated tags, and use " +
      "post_count to judge how strongly a concept is represented. Do NOT use it for natural-language " +
      "prompt models (Krea 2, MiniMax H3, Flux) — those are not tag-conditioned and booru tags hurt them.\n" +
      '- action:"search" — Find tags matching `q` (substring/fuzzy). Returns name, category, post count, ' +
      "deprecation flag and aliases. This is the existence check.\n" +
      '- action:"related" — Tags that CO-OCCUR with `q` on real posts, strongest first, with cosine/overlap ' +
      "scores. Use it to flesh out a prompt with tags that genuinely appear together (a character's usual " +
      "hair/eye/outfit tags), instead of guessing combinations the model never saw.",
    {
      action: z
        .enum(["search", "related"])
        .describe('"search" to verify/discover a tag, "related" for tags that co-occur with it.'),
      q: z
        .string()
        .min(1)
        .describe(
          'The tag or fragment to look up, e.g. "blue_hair". Underscores are the booru convention and ' +
            "match best; spaces also work.",
        ),
      limit: z
        .number()
        .int()
        .optional()
        .describe("Maximum rows (search: 1–100, default 20; related: 1–50, default 20)."),
      category: z
        .number()
        .int()
        .optional()
        .describe(
          'action:"search" only — Danbooru category filter: 0 general, 1 artist, 3 copyright, 4 character, ' +
            "5 meta. Omit for all.",
        ),
    },
    async (args) => {
      try {
        const params = new URLSearchParams({ q: args.q });
        if (args.limit !== undefined) params.set("limit", String(args.limit));
        if (args.action === "search" && args.category !== undefined) {
          params.set("category", String(args.category));
        }
        const url = `${tagdbBase()}/xyz/tagdb/${args.action}?${params.toString()}`;
        const res = await comfyuiFetch(url);
        if (!res.ok) {
          throw new Error(
            `tagdb HTTP ${res.status}. The tag database lives in the ComfyUI-XYZNodes pack — is that ` +
              `ComfyUI running, and has the tag dataset been downloaded (Tag DB Manager)?`,
          );
        }
        const payload = (await res.json()) as
          | TagRow[]
          | { related?: TagRow[]; query?: string }
          | { data?: TagRow[] };

        // The two endpoints answer in different shapes — a bare array for
        // search, an object carrying `related` for related — and some builds
        // wrap either in `data`. Normalise here so the model sees one format.
        const rows: TagRow[] = Array.isArray(payload)
          ? payload
          : Array.isArray((payload as { data?: TagRow[] }).data)
            ? ((payload as { data?: TagRow[] }).data as TagRow[])
            : ((payload as { related?: TagRow[] }).related ?? []);

        const head =
          args.action === "search"
            ? `Tags matching "${args.q}" (${rows.length}):`
            : `Tags co-occurring with "${args.q}" (${rows.length}, strongest first):`;
        return { content: [{ type: "text" as const, text: `${head}\n${renderTags(rows)}` }] };
      } catch (err) {
        return errorToToolResult(err);
      }
    },
  );
}
