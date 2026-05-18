import esbuild from "esbuild";
import { readFileSync, copyFileSync, mkdirSync } from "fs";

const isDev = process.argv.includes("--watch");

const sharedConfig = {
  bundle: true,
  platform: "browser",
  target: ["chrome112", "firefox115"],
  sourcemap: isDev ? "inline" : false,
  minify: !isDev,
  define: {
    "process.env.NODE_ENV": isDev ? '"development"' : '"production"',
  },
  loader: { ".css": "text" },
};

async function build() {
  mkdirSync("dist", { recursive: true });

  // Copy static files
  copyFileSync("src/options/options.html", "dist/options.html");
  copyFileSync("src/popup/popup.html", "dist/popup.html");
  copyFileSync("manifest.json", "dist/manifest.json");

  const contexts = await Promise.all([
    esbuild.context({
      ...sharedConfig,
      entryPoints: ["src/content/index.ts"],
      outfile: "dist/content.js",
    }),
    esbuild.context({
      ...sharedConfig,
      entryPoints: ["src/background/service-worker.ts"],
      outfile: "dist/background.js",
    }),
    esbuild.context({
      ...sharedConfig,
      entryPoints: ["src/options/options.ts"],
      outfile: "dist/options.js",
    }),
    esbuild.context({
      ...sharedConfig,
      entryPoints: ["src/popup/popup.ts"],
      outfile: "dist/popup.js",
    }),
  ]);

  if (isDev) {
    await Promise.all(contexts.map((ctx) => ctx.watch()));
    console.log("Watching for changes...");
  } else {
    await Promise.all(contexts.map((ctx) => ctx.rebuild()));
    await Promise.all(contexts.map((ctx) => ctx.dispose()));
    console.log("Build complete.");
  }
}

build().catch((e) => {
  console.error(e);
  process.exit(1);
});
