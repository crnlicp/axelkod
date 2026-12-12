import { type RouteConfig, index, route } from "@react-router/dev/routes";

// One module per page, mounted once per language. The language comes from the URL.
export default [
  index("routes/home.tsx", { id: "home-sv" }),
  route("en", "routes/home.tsx", { id: "home-en" }),
  route("integritet", "routes/privacy.tsx", { id: "privacy-sv" }),
  route("en/privacy", "routes/privacy.tsx", { id: "privacy-en" }),
  route("om-oss", "routes/about.tsx", { id: "about-sv" }),
  route("en/about", "routes/about.tsx", { id: "about-en" }),
  route("nyheter", "routes/news.tsx", { id: "news-sv" }),
  route("en/news", "routes/news.tsx", { id: "news-en" }),
  route("nyheter/:slug", "routes/article.tsx", { id: "article-sv" }),
  route("en/news/:slug", "routes/article.tsx", { id: "article-en" }),
  // Admin: client-rendered from admin.html (the SPA fallback), never prerendered.
  route("admin", "routes/admin/layout.tsx", [
    index("routes/admin/overview.tsx"),
    route("inbox", "routes/admin/inbox.tsx"),
    route("home", "routes/admin/home.tsx"),
    route("about", "routes/admin/about.tsx"),
    route("contact", "routes/admin/contact.tsx"),
    route("seo", "routes/admin/seo.tsx"),
    route("settings", "routes/admin/settings.tsx"),
    route("news", "routes/admin/news-list.tsx"),
    route("news/:id", "routes/admin/news-edit.tsx"),
  ]),
  route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
