/**
 * Public site ke cache ke tags + umar, ek jagah (queries ek doosre ko import karke cycle na banayein).
 *
 * - `catalog`: admin mein kuch badla (lib/admin-action.ts). Purana page turant milta hai, naya peeche banta hai.
 * - `build`: sirf naye deploy ke baad (scripts/refresh-catalog.mjs). Live: pages build mein live data se bante hain, tag tabhi likha
 *   jaata hai jab build ke dauraan admin ne kuch badla. Staging: build LOCAL D1 padhta hai, toh tag saare pages khatam
 *   karta hai. Alag tag isliye ki admin ka "catalog" likhna deploy wala nishaan mita deta (har tag ki ek hi row).
 */
export const CATALOG_TAG = "catalog";
export const SITE_TAGS = [CATALOG_TAG, "build"];

/**
 * Bina kisi badlav ke bhi itni der mein naya (download counts, "3h ago", muddat wale cards). 6 ghante: page banana
 * 200-900 ms CPU leta hai aur Workers Free 10 ms deta hai (Error 1102, 26 Dec). Pages ka `revalidate` bhi yahi hai
 * (wahan number likhna padta hai, Next import nahi leta).
 */
export const SITE_TTL = 21600;
