/**
 * Performance Mode (client, 27 Dec §25): ek switch jo particles, cursor, tilt aur sajawati animation band karta hai.
 * Browser mein yaad (localStorage), <html data-perf> pe lagta hai; CSS globals.css ke end mein.
 */
export const PERF_KEY = "l4-perf";

/** Root layout ke <head> mein, paint se pehle: reload pe effects ek pal ke liye bhi na dikhein */
export const PERF_SCRIPT = `try{if(localStorage.getItem("${PERF_KEY}")==="1")document.documentElement.dataset.perf="1"}catch(e){}`;
