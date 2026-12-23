import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

function key(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

// The link cells contain display filenames, sometimes in the wrong size column.
// Only publish URLs for assets that actually exist in the topic's local folder.
export function indexImages(root: string) {
  type Asset = { url: string; small: boolean };
  const files = new Map<string, Asset>();
  const unique = new Map<string, Asset | null>();
  for (const file of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!file.isFile() || !/\.(?:png|jpe?g|webp|gif|avif)$/i.test(file.name)) continue;
    const parts = relative(root, join(file.parentPath, file.name)).split(sep);
    const url = "/terms/" + parts.map(encodeURIComponent).join("/");
    const small = parts.includes("1inx1in") || /^1in/i.test(file.name);
    const name = file.name.toLowerCase();
    const asset = { url, small };
    files.set(key(parts[0]) + "/" + name, asset);
    // Some diagrams are shared by two topics (e.g. right triangles).
    unique.set(name, unique.has(name) ? null : asset);
  }

  return (topic: string, regular: string, mini: string) => {
    let image: string | null = null;
    let thumbnail: string | null = null;
    const missing: string[] = [];
    const names = [regular, mini].filter(Boolean).map(name => name.toLowerCase());
    const folder = key(topic) + "/";
    const inTopic = names.some(name => files.has(folder + name));
    for (const name of names) {
      const found = inTopic ? files.get(folder + name) : unique.get(name);
      if (!found) missing.push(name);
      else if (found.small) thumbnail ??= found.url;
      else image ??= found.url;
    }
    return { image: image ?? thumbnail, thumbnail: thumbnail ?? image, missing };
  };
}
