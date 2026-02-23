import { XMLParser } from "fast-xml-parser";

const FEED_URL =
  "https://salla.sa/lwrd.sa/feeds/google-merchant/dHUfskOvKOD3ENPaDKfj2cOWXyEHj4Js";

function csvEscape(v = "") {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

function stripHtml(s = "") {
  return String(s ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function mapAvailability(v = "") {
  const x = String(v).toLowerCase().trim();
  if (["in stock", "instock", "in_stock"].includes(x)) return "in stock";
  if (["out of stock", "outofstock", "out_of_stock"].includes(x)) return "out of stock";
  if (x.includes("preorder")) return "preorder";
  return x || "in stock";
}

export default async function handler(req, res) {
  try {
    const r = await fetch(FEED_URL);
    const xml = await r.text();

    const parser = new XMLParser({
      removeNSPrefix: true,
      ignoreAttributes: false,
      trimValues: true,
    });

    const data = parser.parse(xml);
    const rawItems = data?.rss?.channel?.item ?? [];
    const items = Array.isArray(rawItems) ? rawItems : [rawItems];

    const cols = [
      "id",
      "title",
      "description",
      "availability",
      "condition",
      "price",
      "link",
      "image_link",
      "brand",
      "gtin",
      "mpn",
    ];

    const out = [];
    out.push(cols.join(","));

    for (const it of items) {
      const row = {
        id: it.id ?? "",
        title: it.title ?? "",
        description: stripHtml(it.description ?? ""),
        availability: mapAvailability(it.availability ?? ""),
        condition: String(it.condition ?? "new").toLowerCase(),
        price: it.price ?? "",
        link: it.link ?? "",
        image_link: it.image_link ?? "",
        brand: it.brand ?? "",
        gtin: it.gtin ?? "",
        mpn: it.mpn ?? "",
      };

      if (!row.id || !row.title || !row.link || !row.image_link) continue;

      out.push(cols.map((c) => csvEscape(row[c])).join(","));
    }

    res.setHeader("Content-Type", "text/csv");
    res.status(200).send(out.join("\n"));
  } catch (e) {
    res.status(500).send("Error");
  }
}
