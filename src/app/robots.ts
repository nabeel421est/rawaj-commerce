import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/go/", "/ar/cart", "/en/cart", "/ar/checkout", "/en/checkout", "/ar/account", "/en/account"] }], sitemap: `${process.env.APP_URL}/sitemap.xml` };
}
