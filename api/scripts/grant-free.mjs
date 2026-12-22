// Run from api with production D1 credentials. Takes a Clerk user ID, never a promo code.
import {execFileSync} from 'node:child_process';
const user=process.argv[2];
if(!/^user_[A-Za-z0-9_-]{1,128}$/.test(user??'')||process.argv.length!==3)
  throw new Error('Usage: node scripts/grant-free.mjs user_...');
const query=`INSERT INTO promotion_redemptions(user_id,offer,digest,redeemed_at,expires_at)
  SELECT '${user}',offer,digest,unixepoch()*1000,NULL FROM promotion_codes
  WHERE offer='free' AND enabled=1 AND NOT EXISTS
    (SELECT 1 FROM account_deletion WHERE user_id='${user}')
  LIMIT 1 ON CONFLICT(user_id,offer) DO UPDATE SET expires_at=NULL
  RETURNING offer`;
const data=JSON.parse(execFileSync('npx',['--no-install','wrangler','d1','execute','card-db',
  '--remote','-e','production','--json','--command',query],{encoding:'utf8'}));
if(data[0]?.results?.[0]?.offer!=='free')throw new Error('No grant confirmed.');
console.log('Indefinite free membership confirmed.');
