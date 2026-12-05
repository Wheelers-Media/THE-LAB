// 1. Regenerates the no-script review list on /reviews/ from src/assets/data/reviews-all.json
//    (the committed archive of every Google review and Facebook recommendation). Always runs.
// 2. Fetches THE LAB's live Google rating, review count and newest reviews and writes
//    src/assets/data/reviews.json. reviews.js uses it to keep the Google count current and to add
//    any new Google review the archive does not have yet.
//
// Source: Places API (New), Place Details, with a field mask so only the
// rating, review count, Google links and reviews come back. Reviews are written
// exactly as Google returns them: no editing, no filtering, no reordering.
// Google returns at most 5 reviews; the rating and count are for ALL reviews.
//
// Vercel runs it on every deploy (vercel.json buildCommand). It never fails the
// build: with no key, or if Google cannot be reached, it writes nothing and
// exits 0, and the pages keep their static fallback quotes (no rating, no count).
// The generated file is gitignored.
//
// Environment (Vercel project settings, Production and Preview):
//   GOOGLE_PLACES_API_KEY   required. Restrict it to "Places API (New)".
//   GOOGLE_PLACE_ID         optional. Defaults to THE LAB's Place ID (not a secret).
//
//   node tools/build_reviews.mjs                    live Google
//   node tools/build_reviews.mjs --fixture f.json   a saved Place Details response, for testing
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, "src", "assets", "data", "reviews.json");
const PLACE_ID = process.env.GOOGLE_PLACE_ID || "ChIJLb7O7iG4sAAR0VMOjg6nIPM";
const FIELDS = "rating,userRatingCount,googleMapsUri,googleMapsLinks,reviews";

const ARCHIVE = path.join(ROOT, "src", "assets", "data", "reviews-all.json");
const REVIEWS_PAGE = path.join(ROOT, "src", "pages", "reviews", "index.html");

const escHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Plain list of every review between the markers, so the text is on the page without JavaScript.
function writeStaticList() {
  try {
    const all = JSON.parse(fs.readFileSync(ARCHIVE, "utf8"));
    const page = fs.readFileSync(REVIEWS_PAGE, "utf8");
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const when = (iso) => { const m = /^(\d{4})-(\d{2})/.exec(iso || ""); return m ? months[+m[2] - 1] + " " + m[1] : ""; };
    const items = all.reviews
      .map((r) => {
        const src = r.source === "facebook" ? "Facebook recommendation" : "Google review, " + (r.rating || 5) + " out of 5 stars";
        return (
          "                <li><blockquote><p>" + escHtml(r.text).replace(/\n/g, "<br>") + "</p></blockquote>" +
          "<p class=\"rv-static-by\">" + escHtml(r.author) + " &middot; " + src + (when(r.date) ? " &middot; " + when(r.date) : "") + "</p></li>"
        );
      })
      .join("\n");
    const block =
      "<!-- reviews:start -->\n" +
      "            <p class=\"rv-static-sum\">Google: " + all.google.rating.toFixed(1) + " out of 5 from " + all.google.count +
      " reviews. Facebook: " + all.facebook.recommendPercent + "% recommend from " + all.facebook.count + " reviews.</p>\n" +
      "            <ul class=\"rv-static\">\n" + items + "\n            </ul>\n<!-- reviews:end -->";
    const next = page.replace(/<!-- reviews:start -->[\s\S]*?<!-- reviews:end -->/, block);
    if (next !== page) fs.writeFileSync(REVIEWS_PAGE, next);
    console.log("build_reviews: /reviews/ lists " + all.reviews.length + " reviews.");
  } catch (err) {
    console.log("build_reviews: static review list not updated (" + (err && err.message) + ").");
  }
}
writeStaticList();

const fixtureAt = process.argv.indexOf("--fixture");
const fixture = fixtureAt > -1 ? process.argv[fixtureAt + 1] : null;

function skip(reason) {
  console.log("build_reviews: skipped (" + reason + "). Pages keep their static quotes.");
  process.exit(0);
}

async function load() {
  if (fixture) return JSON.parse(fs.readFileSync(fixture, "utf8"));
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) skip("GOOGLE_PLACES_API_KEY is not set");
  const url = "https://places.googleapis.com/v1/places/" + encodeURIComponent(PLACE_ID) + "?languageCode=en";
  const res = await fetch(url, {
    headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELDS },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    // Never print the key. Google's error body names the problem (key restriction, API not enabled).
    const body = (await res.text()).slice(0, 300).replace(key, "[key]");
    skip("Google answered " + res.status + ": " + body);
  }
  return res.json();
}

function clean(s) {
  return typeof s === "string" ? s : "";
}

try {
  const place = await load();
  const reviews = (Array.isArray(place.reviews) ? place.reviews : [])
    .map((r) => ({
      author: clean(r.authorAttribution && r.authorAttribution.displayName),
      authorUrl: clean(r.authorAttribution && r.authorAttribution.uri),
      photo: clean(r.authorAttribution && r.authorAttribution.photoUri),
      rating: Number(r.rating) || 0,
      when: clean(r.relativePublishTimeDescription),
      published: clean(r.publishTime),
      text: clean((r.originalText && r.originalText.text) || (r.text && r.text.text)),
      url: clean(r.googleMapsUri),
    }))
    .filter((r) => r.author && r.rating >= 1 && r.rating <= 5 && r.text);

  const rating = Number(place.rating);
  const count = Number(place.userRatingCount);
  if (!rating || !count) skip("Google returned no rating or review count");

  const links = place.googleMapsLinks || {};
  const data = {
    fetched: new Date().toISOString(),
    rating,
    count,
    mapsUrl: clean(place.googleMapsUri),
    reviewsUrl: clean(links.reviewsUri) || "https://search.google.com/local/reviews?placeid=" + encodeURIComponent(PLACE_ID),
    writeUrl: clean(links.writeAReviewUri) || "https://search.google.com/local/writereview?placeid=" + encodeURIComponent(PLACE_ID),
    reviews,
  };

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(data, null, 1));
  console.log("build_reviews: wrote " + reviews.length + " reviews, rating " + rating + " from " + count + " Google reviews.");
} catch (err) {
  skip(err && err.message ? err.message : "unexpected error");
}
