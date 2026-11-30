import type { MetadataRoute } from "next";
export default function robots():MetadataRoute.Robots{return {rules:{userAgent:"*",allow:"/",disallow:["/admin/","/portal","/rooms","/tickets","/upload"]},sitemap:"https://www.tropicalconsultingltd.com/sitemap.xml"};}
