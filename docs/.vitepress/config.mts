import { defineConfig } from "vitepress";
import apiSidebar from "../api/typedoc-sidebar.json" with { type: "json" };

const repository = "https://github.com/Aypajs/Aypalink";

export default defineConfig({
  title: "Aypalink",
  description:
    "A Lavalink v4 client for Node.js that handles nodes, players and queues for Discord music bots.",
  lang: "en",
  base: "/Aypalink/",
  cleanUrls: true,
  srcExclude: ["README.md"],
  head: [["link", { rel: "icon", href: "/Aypalink/icon.svg", type: "image/svg+xml" }]],
  sitemap: { hostname: "https://aypajs.github.io/Aypalink/" },

  // The API pages are generated, so there is no file to edit on GitHub.
  transformPageData(page) {
    if (page.relativePath.startsWith("api/")) page.frontmatter.editLink = false;
  },

  themeConfig: {
    search: { provider: "local" },
    outline: [2, 3],
    nav: [
      { text: "Guide", link: "/guide/getting-started", activeMatch: "/guide/" },
      { text: "API", link: "/api/", activeMatch: "/api/" },
      {
        text: "0.1.0 beta",
        items: [
          { text: "Migrate from 0.0.2", link: "/guide/migration" },
          { text: "Releases", link: `${repository}/releases` },
          { text: "npm", link: "https://www.npmjs.com/package/aypalink" },
        ],
      },
    ],
    sidebar: [
      {
        text: "Start",
        items: [
          { text: "Getting started", link: "/guide/getting-started" },
          { text: "Lavalink server", link: "/guide/lavalink" },
        ],
      },
      {
        text: "Guides",
        items: [
          { text: "Playing music", link: "/guide/playing-music" },
          { text: "Queue and repeat", link: "/guide/queue" },
          { text: "Nodes and reconnecting", link: "/guide/nodes" },
          { text: "Events and errors", link: "/guide/events" },
          { text: "Troubleshooting", link: "/guide/troubleshooting" },
        ],
      },
      {
        text: "Reference",
        items: [
          { text: "Migrate from 0.0.2", link: "/guide/migration" },
          { text: "API overview", link: "/api/" },
          ...apiSidebar.map((group) => ({ ...group, collapsed: true })),
        ],
      },
    ],
    socialLinks: [{ icon: "github", link: repository }],
    editLink: {
      pattern: `${repository}/edit/main/docs/:path`,
      text: "Edit this page on GitHub",
    },
    footer: { message: "Released under the Apache-2.0 License." },
  },
});
