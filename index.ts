#!/usr/bin/env node
import fsp from "node:fs/promises";
import path from "node:path";
import assert from "assert";
import { getBlocksuiteReader } from "affine-reader";
import cliProgress from "cli-progress";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { dump } from "js-yaml";

const argv = yargs(hideBin(process.argv))
  .scriptName("affine-exporter")
  .usage("Usage: $0 -w <workspace_id> [-t <token>]")
  .demandOption(["workspace_id"])
  .option("token", {
    string: true,
    alias: "t",
    description: "refresh token",
  })
  .option("workspace_id", {
    description: "workspace id",
    alias: "w",
    string: true,
  })
  .option("output_dir", {
    description: "output directory",
    alias: "o",
    string: true,
  })
  .option("host", {
    description: "Host URL",
    alias: "h",
    string: true,
  })
  .parseSync();

async function main() {
  const workspace_id = argv.workspace_id!;
  const target = (argv.host as string) || "https://app.affine.pro";
  const reader = getBlocksuiteReader({
    workspaceId: workspace_id,
    sessionToken: argv.token,
    target: target,
  });
  const date = new Date();

  let dir: string = path.join(process.cwd(), "output");

  if (argv.output_dir) {
    dir = argv.output_dir.startsWith("/")
      ? argv.output_dir
      : path.join(process.cwd(), argv.output_dir);
  }

  dir = path.join(dir, `${workspace_id}/${date.toISOString().slice(0, 10)}`);

  await fsp.mkdir(dir, { recursive: true });

  const yDoc = await reader.getDoc();
  assert(yDoc, "Could not get yDoc");

  const pages = await reader.getDocPageMetas();
  assert(pages, "Could not get pages");

  const bar = new cliProgress.SingleBar(
    {
      format:
        "{bar} exporting {id} | {percentage}% | ETA: {eta}s | {value}/{total} | {title}",
    },

    cliProgress.Presets.shades_classic
  );

  console.log("exporting pages as markdown and their blobs ...");

  bar.start(pages.length, 0);

  const pageTitles: Record<string, string> = {};
  for (let page of pages) {
    pageTitles[page.id] = page.title;
  }

  // save each page as a markdown file in each of its own directory and save blobs
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];

    bar.update({
      id: page.id.substring(0, 8),
      title: page.title || "untitled",
    });

    // using page.id since page.title is not unique

    await fsp.mkdir(`${dir}/${page.id}`, { recursive: true });

    const customProperties = Object.keys(page.properties || {})
      .filter((key) => key.startsWith("custom:"))
      .reduce((obj, key) => {
        obj[key] = (page.properties || {})[key];
        return obj;
      }, {} as Record<string, string>);
    const metadata = {
      title: page.title,
      tags: page.properties?.tags || [],
      ...customProperties,
    };
    const frontmatter = `---\n${dump(metadata)}---\n`;
    const content = await reader.getDocPageContent(page.id);
    assert(content, `Could not get content for page ${page.id}`);
    const md = content.md;

    const blobPattern = new RegExp(
      `(${target}/api/workspace/[a-zA-Z0-9_-]+/blob/[a-zA-Z0-9_-]+=)`,
      "g"
    );
    const linkPattern = new RegExp(
      `\\[.*\\]\\(LinkedPage:([a-zA-Z0-9_-]{21})\\)`,
      "g"
    );

    await fsp.writeFile(
      `${dir}/${page.id}/${page.title.replaceAll(/\//g, "_") || "no-title"}.md`,
      frontmatter +
        md
          .replaceAll(blobPattern, (match) => {
            const blobId = match.split("/").pop();
            return `./${blobId}.png`;
          })
          .replaceAll(linkPattern, (match, id) => {
            const title = pageTitles[id];
            return `[${title}](../${id}/${
              title.replaceAll(/\//g, "_") || "no-title"
            }.md)`;
          }),
      {
        encoding: "utf8",
      }
    );

    // find all string that match url like ${target}/api/workspace/${workspace_id}/blob/

    const blobs = Array.from(md.matchAll(blobPattern));

    // save blobs

    for (let blob of blobs) {
      const url = blob[0];
      const blobId = url.split("/").pop();
      const buffer = await fetch(url).then((res) => res.arrayBuffer());
      await fsp.writeFile(
        `${dir}/${page.id}/${blobId}.png`,
        Buffer.from(buffer)
      );
    }

    bar.update(i + 1);
  }

  bar.stop();

  console.log(`🔔 Exported ${pages.length} pages to ${dir}`);
}

main();
