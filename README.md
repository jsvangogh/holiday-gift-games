# Holiday Gift Games

Little phone games that unlock an Amazon gift card code. Each person gets a card with a QR code; scanning it opens their game, and winning shows their code.

## Try it first
Open `index.html#demo-catch`, `#demo-pairs`, `#demo-lights`, `#demo-bowl`, `#demo-bat` or `#demo-kick` on your hosted site (fake codes), or `#demo-combo` to try three games in a row.
The games: **Sleigh Catch** (catch 30 presents, dodge coal), **Frosty Pairs** (find 10 matching pairs), **Twinkle Tree** (repeat the light pattern for 6 rounds), **Candy Cane Lanes** (roll a bowling ball up a long scrolling lane, swirling your finger to curl it around trees, snowmen and sliding sleds that knock you toward the gutters; get a strike on 3 lanes), **Snowball Slugger** (tap to swing a candy cane bat at a snowman's pitches; hit 5 home runs), **Frosty Field Goal** (tap to kick when the arrow is lined up, aiming into the wind and past sliding snowman blockers; make 8 field goals). None can be lost; a mistake just costs a little time. Once the gift is unlocked, a "Play more games" button lets them play any of the games just for fun, with their fastest time for each game shown as a high score (saved on their phone).

## Put it online for free (GitHub Pages, about 10 minutes)
1. Make a free account at github.com, then click **New repository**. Name it `holiday-gift-games`, set it to **Public**, and create it.
2. Click **uploading an existing file**, drag in everything from this folder (keep the `games` and `vendor` folders), and click **Commit changes**.
3. Go to **Settings → Pages**. Under "Branch" pick `main` and `/ (root)`, then **Save**.
4. After a minute your site is at `https://YOUR-USERNAME.github.io/holiday-gift-games/`.

Other free options work too (Netlify, Cloudflare Pages): any host that serves plain files over https.

## Add your family
1. Open `maker.html` on your site (or double-click it on your computer).
2. Paste your site's address in step 1.
3. Add each person: name, games, gift card code, optional note. Tap one game, or tap several in the order you want them played: the code only unlocks after the last one. If someone stops partway, scanning again picks up at their next game.
4. Click **Save backup** and keep that file private: it has the real codes.
5. Use each person's **test** link to check it, then **Print cards**.

There's nothing to upload: each QR code carries the whole gift. To change someone's gift after printing, reprint their card. The QR column shows how dense each code is; long notes make it denser, so keep notes short.

## How the gift fits in the QR code
Each link ends in a long number after `#` that holds the games, name, note and code, squeezed with `giftlink.js`. Games take 4 bits each, the gift card code about 5 bits a character, and plain lowercase text 5 bits a letter. It's then scrambled, with a check digit so damaged links are rejected, and written as digits, which QR codes store in their compact number mode. The part after `#` is never sent to the web server, so the site never sees any codes. Anyone holding a card can unlock its gift (that's the point of the card), so hand them out to the right people.

Older links that use `gifts.js` (and the demos in `demos.js`) still work.

To remove the demos, empty `demos.js` (keep the line `window.DEMO_GIFTS = {};`).
