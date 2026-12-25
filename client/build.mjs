// Client bundle for the space.
//
// Bundling is owned by the SDK so every space produces an identical
// production-mode React bundle. See @hatch/space-sdk/build for the
// canonical Bun.build() configuration (entrypoint, outdir, NODE_ENV
// define, asset naming, tailwind plugin).

import { buildClient } from "@hatch/space-sdk/build";

await buildClient();

// 自定义扁平图标：构建后把自绘蓝底四宫格装为 Space 图标，
// 避免构建流程用图标池黏土图覆盖（用户明确要求扁平 SF 风）。
import { copyFileSync, mkdirSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const iconSrc = join(root, "client/src/assets/workbuddy-icon.webp");
const iconDst = join(root, "icon.webp");
copyFileSync(iconSrc, iconDst);
const sha = createHash("sha256").update(readFileSync(iconDst)).digest("hex");
mkdirSync(join(root, ".harness"), { recursive: true });
writeFileSync(join(root, ".harness/custom_icon.sha256"), sha + "\n");
rmSync(join(root, ".harness/icon_pool_selection.json"), { force: true });
