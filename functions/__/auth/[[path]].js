// Cloudflare Pages Function to proxy Firebase Auth handler if hosted on Cloudflare Pages
export async function onRequest(context) {
  const url = new URL(context.request.url);
  url.hostname = "gen-lang-client-0395852773.firebaseapp.com";
  return fetch(new Request(url.toString(), context.request));
}
