// Compares the Lakeshore listings in data/listings.json with the last
// recorded set in data/lakeshore-watch.json. Writes the new set back and
// prints a markdown report of what changed to stdout (empty when nothing
// changed), so the daily workflow can open a GitHub issue from it.
const fs = require('fs');
const path = require('path');

const listingsFile = path.join(__dirname, '..', 'data', 'listings.json');
const watchFile = path.join(__dirname, '..', 'data', 'lakeshore-watch.json');

const { listings = [] } = JSON.parse(fs.readFileSync(listingsFile, 'utf8'));
const previous = fs.existsSync(watchFile) ? JSON.parse(fs.readFileSync(watchFile, 'utf8')) : {};

const FIELDS = ['saleDate', 'status', 'startingBid', 'appraisedAmount', 'writAmount'];
const current = {};
for (const l of listings.filter(x => x.lakeshore)) {
  current[l.suitSheriffSaleId] = {
    address: l.address,
    suitNumber: l.suitNumber,
    detailUrl: l.detailUrl,
    ...Object.fromEntries(FIELDS.map(f => [f, l[f] || '']))
  };
}

const lines = [];
const show = x => `**${x.address}** (${x.suitNumber}) — sale ${x.saleDate || 'TBD'}` +
  `${x.startingBid ? `, starting bid ${x.startingBid}` : ''}` +
  `${x.appraisedAmount ? `, appraised ${x.appraisedAmount}` : ''}` +
  `${x.writAmount ? `, writ ${x.writAmount}` : ''} — [sheriff listing](${x.detailUrl})`;

for (const [id, x] of Object.entries(current)) {
  const before = previous[id];
  if (!before) { lines.push(`- 🆕 New: ${show(x)}`); continue; }
  const changes = FIELDS.filter(f => (before[f] || '') !== (x[f] || ''))
    .map(f => `${f} ${before[f] || '(none)'} → ${x[f] || '(none)'}`);
  if (changes.length) lines.push(`- ✏️ Changed: ${show(x)}\n  - ${changes.join('; ')}`);
}
for (const [id, x] of Object.entries(previous)) {
  if (!current[id]) lines.push(`- ❌ Off the sale list (sold, cancelled or postponed — check the sheriff site): **${x.address}** (${x.suitNumber}), was set for ${x.saleDate}`);
}

fs.writeFileSync(watchFile, JSON.stringify(current, null, 2) + '\n');

if (lines.length) {
  process.stdout.write(`Lakeshore sheriff-sale changes found on the Ouachita Parish list.\n\n${lines.join('\n')}\n\nMap: https://ouachita-sheriff-sales.onrender.com/\n`);
}
