const sharp = require('/home/user/wt-relpacks/node_modules/sharp'); const fs = require('fs'); const path = require('path');
const SP = process.argv[2]; const OUT = '/home/user/wt-relpacks/docs/website-releases';
const M = {
 '2027-01': [['retention-week-home-2027-01','f1-home-mission-ready'],['retention-week-end-2027-01','f1-end-day-kept'],['retention-gotos-2027-01','w-home-gotos']],
 '2027-spring': [['retention-path-saga-2027-spring','w-saga-path-mm'],['retention-path-camp-2027-spring','f2-camp-path'],['retention-nearmiss-2027-spring','w-nearmiss'],['retention-power-2027-spring','f4-home-power-draining'],['retention-rusty-2027-spring','f4-rusty-popup-male']],
 '2027-aug-oct': [['retention-rush-2027-aug-oct','w-rush'],['retention-ghost-stakes-2027-aug-oct','w-ghost-stakes'],['retention-tapes-2027-aug-oct','w-tapes']],
};
(async () => {
  for (const [rel, items] of Object.entries(M)) {
    const d = `${OUT}/${rel}/assets/app`; fs.mkdirSync(d, { recursive: true });
    for (const [name, src] of items) {
      for (const [w, suf] of [[780, ''], [390, '-390']]) {
        let q = 82, out = `${d}/${name}${suf}.webp`, size;
        for (; q >= 40; q -= 4) {
          await sharp(`${SP}/shots/${src}-390.png`).resize(w).webp({ quality: q, effort: 6 }).toFile(out);
          size = fs.statSync(out).size; if (size < 120 * 1024) break;
        }
        const m = await sharp(out).metadata();
        console.log(rel, name + suf, `${m.width}x${m.height}`, 'q' + q, Math.round(size / 1024) + 'KB');
      }
    }
  }
})();
