# Holiday Gift Games

Little phone games that unlock an Amazon gift card code. Each person gets a card with a QR code; scanning it opens their game, and winning shows their code.

## Try it first
Open `index.html#demo-catch`, `#demo-pairs`, `#demo-lights`, `#demo-bowl`, `#demo-bat` or `#demo-kick` on your hosted site (fake codes), or `#demo-combo` to try three games in a row.
The games: **Sleigh Catch** (catch 20 presents, dodge coal), **Frosty Pairs** (find 10 matching pairs), **Twinkle Tree** (repeat the light pattern for 6 rounds), **Candy Cane Lanes** (roll a bowling ball up a long scrolling lane, swirling your finger to curl it around trees, snowmen and sliding sleds that knock you toward the gutters; get a strike on 3 lanes), **Snowball Slugger** (tap to swing a candy cane bat at a snowman's pitches; hit 5 home runs), **Frosty Field Goal** (tap to kick when the arrow is lined up, aiming into the wind and past sliding snowman blockers; make 8 field goals). None can be lost; a mistake just costs a little time. Once the gift is unlocked, a "Play more games" button lets them play any of the games just for fun, with their fastest time for each game shown as a high score (saved on their phone).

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
4. Click **Download gifts.js**, then upload it to your site, replacing the old `gifts.js` (on GitHub: **Add file → Upload files**, drop it in, commit).
5. Click **Save backup** and keep that file private: it has the real codes.
6. Use each person's **test** link to check it, then **Print cards**.

If you change anyone later, download gifts.js again and re-upload it. Existing QR codes keep working.

## How the codes stay hidden
`gifts.js` holds only scrambled (AES-encrypted) data. The key is the random part of each link after `#`, which is printed only on that person's card and never sent to the web server. Someone browsing the site's files can't read the codes. A determined person holding their own card could peek at their own code without playing; nothing more.

To remove the demos, empty `demos.js` (keep the line `window.DEMO_GIFTS = {};`).
