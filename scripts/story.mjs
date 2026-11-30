import { readFile, writeFile, mkdir, readdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { createServer } from "vite";
const [
  mode = "validate",
  file = process.env.STORY_FILE || "stories/template/story.json",
] = process.argv.slice(2);
const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, entries: [] },
  server: { middlewareMode: true },
  appType: "custom",
});
let source = "",
  json = "",
  lineOffset = 0;
// 把 story.json 旁邊 data/ 資料夾裡的檔案合併進 content（檔名 = App id，內容是陣列）
// 同時自動更新版本號：取「story.json 和 data 檔案最後修改時間」，不用再手動 +1 revision
const origin = {};
async function mergeData(raw, storyFile) {
  const dir = join(dirname(storyFile), "data");
  let names = [];
  try {
    names = (await readdir(dir)).filter((n) => n.endsWith(".json")).sort();
  } catch {
    return;
  }
  raw.content ??= {};
  let latest = 0;
  const touch = async (f) => {
    try {
      latest = Math.max(latest, Math.floor((await stat(f)).mtimeMs / 1000));
    } catch {}
  };
  await touch(storyFile);
  for (const name of names) {
    const app = name.replace(/\.json$/, "");
    const path = join(dir, name);
    let items;
    try {
      items = JSON.parse(await readFile(path, "utf8"));
    } catch (e) {
      throw Error(
        `${path} 格式錯誤：${String(e.message).replace(/position/g, "位置")}`,
      );
    }
    if (!Array.isArray(items)) throw Error(`${path} 最外層必須是陣列 [ ... ]`);
    const base = raw.content[app]?.length ?? 0;
    origin[app] = { file: path, base };
    raw.content[app] = [...(raw.content[app] ?? []), ...items];
    await touch(path);
  }
  if (names.length) {
    raw.revision = Math.max(Number(raw.revision) || 1, latest);
    console.log(`已合併 ${names.length} 個資料檔 (${dir})，版本號 ${raw.revision}`);
  }
}
// Map JSON paths to source positions without executing any author code.
function positions(text) {
  let i = 0;
  const out = new Map();
  const ws = () => {
    while (/\s/.test(text[i] || "") && i < text.length) i++;
  };
  const str = () => {
    const a = i++;
    while (i < text.length) {
      if (text[i++] === '"') break;
      if (text[i - 1] === "\\") i++;
    }
    return JSON.parse(text.slice(a, i));
  };
  function value(p) {
    ws();
    out.set(p, i);
    if (text[i] === "{") {
      i++;
      ws();
      while (text[i] !== "}") {
        const key = str();
        ws();
        i++;
        value(p ? p + "." + key : key);
        ws();
        if (text[i] !== ",") break;
        i++;
        ws();
      }
      i++;
    } else if (text[i] === "[") {
      i++;
      ws();
      let n = 0;
      while (text[i] !== "]") {
        value(p + "." + n++);
        ws();
        if (text[i] !== ",") break;
        i++;
        ws();
      }
      i++;
    } else if (text[i] === '"') str();
    else {
      while (i < text.length && !/[\s,}\]]/.test(text[i])) i++;
    }
  }
  value("");
  return out;
}
try {
  source = await readFile(file, "utf8");
  if (Buffer.byteLength(source) > 100 * 1024 * 1024)
    throw Error("腳本不能超過 100MB");
  json = source;
  if (/\.md$/i.test(file)) {
    const match = /```json\s*\n([\s\S]*?)```/.exec(source);
    if (!match)
      throw Error(
        "Markdown 需要一個 ```json 劇情資料塊；自然語言由創作 AI 轉換，不在執行期呼叫 AI",
      );
    json = match[1];
    lineOffset =
      source.slice(0, match.index + match[0].indexOf(match[1])).split("\n")
        .length - 1;
  }
    const raw = JSON.parse(json);
  if (!/\.md$/i.test(file)) await mergeData(raw, file);
  const { compileStory, storySchema } = await server.ssrLoadModule(
    "/src/story-engine/compiler.ts",
  );
  const { story, work } = compileStory(raw);
  if (mode === "test" || mode === "build") {
    const { testStory } = await server.ssrLoadModule(
      "/src/story-engine/testStory.ts",
    );
    const errors = testStory(story, work);
    if (errors.length) throw Error(errors.join("\n"));
  }
  if (mode === "schema") {
    const { z } = await import("zod");
    await mkdir("schemas", { recursive: true });
    await writeFile(
      "schemas/story.schema.json",
      JSON.stringify(z.toJSONSchema(storySchema), null, 2) + "\n",
    );
  } else if (mode === "build") {
    await mkdir("public", { recursive: true });
    await writeFile("public/work.json", JSON.stringify(work, null, 2) + "\n");
    const blank = compileStory(
      JSON.parse(await readFile("stories/blank/story.json", "utf8")),
    ).work;
    await writeFile(
      "public/blank-work.json",
      JSON.stringify(blank, null, 2) + "\n",
    );
    {
      const preview = compileStory(
        JSON.parse(await readFile("stories/test-preview/story.json", "utf8")),
      ).work;
      await writeFile(
        "public/test-work.json",
        JSON.stringify(preview, null, 2) + "\n",
      );
    }
  } else if (!["validate", "test"].includes(mode))
    throw Error("未知命令 " + mode);
  console.log(
    `${file}: ${mode} 通過 (${work.apps.filter((a) => a.installed).length} Apps, ${Object.values(work.data).flat().length} records, ${work.nodes.length} events, ${story.tests.length} paths)`,
  );
} catch (e) {
  let map = new Map();
  try {
    map = positions(json);
  } catch {}
  const issues = e.issues?.map((i) => ({
    field: i.path.join("."),
    message: i.message,
  })) || [{ field: e.field || "", message: e.message }];
  for (const issue of issues) {
    const hit = /^content\.([^.]+)\.(\d+)/.exec(issue.field);
    const o = hit && origin[hit[1]];
    if (o && Number(hit[2]) >= o.base) {
      console.error(
        `${o.file}:${Number(hit[2]) - o.base + 2} [${issue.field}] ${issue.message}`,
      );
      continue;
    }
    let field = issue.field;
    while (!map.has(field) && field.includes("."))
      field = field.slice(0, field.lastIndexOf("."));
    const syntaxPosition = /position (\d+)/.exec(issue.message);
    const pos = syntaxPosition
      ? Number(syntaxPosition[1])
      : map.get(field) || 0;
    const line = json.slice(0, pos).split("\n").length + lineOffset;
    console.error(`${file}:${line} [${issue.field || "$"}] ${issue.message}`);
  }
  process.exitCode = 1;
} finally {
  await server.close();
}
