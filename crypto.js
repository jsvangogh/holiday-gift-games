// Shared helpers for locking and unlocking gift codes.
//
// Each person's link ends in a secret token after the "#", e.g.
//   https://example.com/#Xk3v9QpL2mN8rT4w
// The part after "#" is never sent to the web server. From that token we derive:
//   - an id   (used to find the person's entry in gifts.js)
//   - a key   (used to decrypt their name, message and gift code)
// So gifts.js only holds scrambled data. Without the exact link, the codes can't be read.
window.GiftCrypto = (() => {
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  const toB64u = (bytes) =>
    btoa(String.fromCharCode(...new Uint8Array(bytes)))
      .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const fromB64u = (str) => {
    const s = str.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(s + "===".slice((s.length + 3) % 4));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  };
  const sha = async (str) => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(str)));
  const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");

  async function idFor(token) {
    return hex(await sha("gift-id:" + token)).slice(0, 20);
  }
  async function keyFor(token) {
    return crypto.subtle.importKey("raw", await sha("gift-key:" + token), "AES-GCM", false, ["encrypt", "decrypt"]);
  }
  function newToken() {
    return toB64u(crypto.getRandomValues(new Uint8Array(12))); // 16 characters, 96 random bits
  }
  async function seal(token, payload) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyFor(token), enc.encode(JSON.stringify(payload)));
    return { iv: toB64u(iv), data: toB64u(data) };
  }
  async function open(token, box) {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64u(box.iv) }, await keyFor(token), fromB64u(box.data));
    return JSON.parse(dec.decode(plain));
  }
  return { idFor, newToken, seal, open };
})();
