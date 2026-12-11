// Packs a whole gift (games, name, note, gift card code) into the link itself, so no gifts.js is needed.
//
// The link looks like https://site/#  followed by digits only. QR codes have a "numeric" mode that stores
// digits very efficiently (3.3 bits each), so an all-digit link makes a much less dense QR code than
// letters would. Before turning it into digits, the gift is squeezed:
//   - each game is 4 bits
//   - a gift card code (letters, digits, dashes) is packed as one big base-37 number (~5.2 bits a character)
//   - names and notes use 5 bits for lowercase letters, space and . , ! ' (other characters cost 13 bits)
// then lightly scrambled (so the code can't be read straight off the link) with a 1-byte check so a
// damaged link is rejected. Anyone holding the card can unlock it, the same as before.
window.GiftLink = (() => {
  const GAME_IDS = ["catch", "pairs", "lights", "bowl", "bat", "kick"]; // never reorder: printed links depend on it
  const TEXT = " abcdefghijklmnopqrstuvwxyz.,!'";                       // symbols 0..30; 31 = escape + one raw UTF-8 byte
  const CODE = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-";                  // gift card code alphabet (37)
  const VERSION = 1;
  const DIGITS = [0, 3, 5, 8, 10, 13, 15, 17];                          // digits used for 0..7 bytes
  const utf8 = new TextEncoder(), utf8d = new TextDecoder();

  function writer() {
    const bits = [];
    return {
      put(v, n) { v = BigInt(v); for (let i = n - 1; i >= 0; i--) bits.push(Number((v >> BigInt(i)) & 1n)); },
      bytes() {
        const out = new Uint8Array(Math.ceil(bits.length / 8));
        bits.forEach((b, i) => { if (b) out[i >> 3] |= 0x80 >> (i & 7); });
        return out;
      },
    };
  }
  function reader(bytes) {
    let pos = 0;
    const total = bytes.length * 8;
    return {
      left: () => total - pos,
      get(n) {
        if (pos + n > total) throw new Error("short");
        let v = 0n;
        for (let i = 0; i < n; i++, pos++) v = (v << 1n) | BigInt((bytes[pos >> 3] >> (7 - (pos & 7))) & 1);
        return v;
      },
    };
  }
  const codeBits = (len) => (37n ** BigInt(len) - 1n).toString(2).length;

  // light scrambling: XOR with a fixed pseudo-random stream (keeps the length the same)
  function scramble(bytes) {
    let s = 0x9e3779b9;
    return bytes.map((b) => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return b ^ ((t ^ (t >>> 14)) & 0xff);
    });
  }
  const check = (bytes) => bytes.reduce((h, b) => Math.imul(h ^ b, 16777619) >>> 0, 2166136261) & 0xff;

  function toDigits(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i += 7) {
      const chunk = bytes.slice(i, i + 7);
      const v = chunk.reduce((a, b) => (a << 8n) | BigInt(b), 0n);
      out += v.toString().padStart(DIGITS[chunk.length], "0");
    }
    return out;
  }
  function fromDigits(str) {
    const k = DIGITS.indexOf(str.length % 17);
    if (k < 0) return null;
    const out = [];
    for (let i = 0; i < str.length; ) {
      const n = str.length - i >= 17 ? 7 : k, d = DIGITS[n];
      let v = BigInt(str.slice(i, i + d));
      if (v >= 1n << BigInt(8 * n)) return null;
      const chunk = [];
      for (let j = 0; j < n; j++) { chunk.unshift(Number(v & 0xffn)); v >>= 8n; }
      out.push(...chunk);
      i += d;
    }
    return new Uint8Array(out);
  }

  function encode({ games, name, code, message }) {
    const w = writer();
    const ids = games.map((g) => GAME_IDS.indexOf(g)).filter((i) => i >= 0);
    if (!ids.length || ids.length > 8) throw new Error("Pick 1 to 8 games");
    w.put(VERSION, 2);
    w.put(ids.length - 1, 3);
    ids.forEach((i) => w.put(i, 4));
    const c = String(code).trim().toUpperCase().replace(/\s+/g, "");
    let text = String(name).trim() + "\n" + String(message || "").trim();
    if (/^[A-Z0-9-]{1,32}$/.test(c)) {
      w.put(1, 1); w.put(c.length - 1, 5);
      w.put([...c].reduce((v, ch) => v * 37n + BigInt(CODE.indexOf(ch)), 0n), codeBits(c.length));
    } else {
      w.put(0, 1);
      text = String(code).trim() + "\n" + text;
    }
    for (const ch of text) {
      const i = TEXT.indexOf(ch);
      if (i >= 0) w.put(i, 5);
      else for (const b of utf8.encode(ch)) { w.put(31, 5); w.put(b, 8); }
    }
    const body = w.bytes(), all = new Uint8Array(body.length + 1);
    all.set(body); all[body.length] = check(body);
    return toDigits(scramble(all));
  }

  function decode(str) {
    try {
      if (!is(str)) return null;
      const all = scramble(fromDigits(str));
      const body = all.slice(0, -1);
      if (check(body) !== all[all.length - 1]) return null;
      const r = reader(body);
      if (Number(r.get(2)) !== VERSION) return null;
      const n = Number(r.get(3)) + 1, games = [];
      for (let i = 0; i < n; i++) games.push(GAME_IDS[Number(r.get(4))]);
      let code = null;
      if (r.get(1)) {
        const len = Number(r.get(5)) + 1;
        let v = r.get(codeBits(len));
        code = "";
        for (let i = 0; i < len; i++) { code = CODE[Number(v % 37n)] + code; v /= 37n; }
      }
      const raw = [];
      while (r.left() >= 5) {
        const s = Number(r.get(5));
        if (s === 31) { if (r.left() < 8) break; raw.push(Number(r.get(8))); }
        else raw.push(...utf8.encode(TEXT[s]));
      }
      const parts = utf8d.decode(new Uint8Array(raw)).split("\n");
      if (code == null) code = parts.shift();
      const [name, ...rest] = parts;
      if (games.some((g) => !g) || !name) return null;
      return { games, name, code, message: rest.join("\n").trimEnd() };
    } catch { return null; }
  }

  const is = (str) => /^\d{20,}$/.test(str);
  return { encode, decode, is };
})();
