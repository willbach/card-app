import {readdirSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const dir='dist/_expo/static/js/web/';
const entry=readdirSync(dir).find(n=>n.startsWith('entry-')&&n.endsWith('.js'));
assert(entry,'Missing Expo entry bundle');
const source=readFileSync(dir+entry,'utf8');
for(const key of ['EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY','EXPO_PUBLIC_API_URL']){
  assert(process.env[key] && source.includes(process.env[key]),'Missing production setting '+key);
}
assert.equal(process.env.EXPO_PUBLIC_API_URL,'https://card-keeper.justinetien.com');
assert(process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY.startsWith('pk_live_'));
assert(!source.includes('Sign-in is unavailable. Please check the account configuration.'),'Inactive sign-in route');
for(const required of ['email_code','/api/drafts','/api/reminders','Explore the sample collection'])
  assert(source.includes(required),'Missing '+required);
for(const page of ['privacy','support'])
  assert(readFileSync('dist/'+page+'.html','utf8').includes('mailto:will@galebach.xyz'));
console.log('Production web bundle and public pages passed.');
assert(source.includes('/collection') && source.includes('Delete account'),'Missing signed-in collection or account settings');
for(const stale of ['Return to account','Scan cards and resume drafts','/(tabs)'])
  assert(!source.includes(stale),'Obsolete navigation in bundle '+stale);
