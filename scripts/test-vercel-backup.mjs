import assert from 'node:assert/strict';
import fs from 'node:fs';
import middleware, { localFood } from '../middleware.js';

const site = 'https://h-lyart-ten.vercel.app';
const open = (path, headers = {}) => middleware(new Request(site + path, { headers }));
const target = response => response.headers.get('x-middleware-rewrite');

assert.equal(target(open('/')), site + '/welcome.html');
for (const cookie of ['__Host-work-routine-ready=1', 'a=b; __Host-shiftcal-google=token', '__Host-shiftcal-apple=token; a=b']) {
  assert.equal(target(open('/', { cookie })), null, cookie);
}
assert.equal(target(open('/', { cookie: '__Host-work-routine-ready=0' })), site + '/welcome.html');
assert.equal(target(open('/?open=bus-search')), null);

assert.match(open('/install', { 'user-agent': 'iPhone' }).headers.get('location'), /apps\.apple\.com/);
assert.match(open('/install', { 'user-agent': 'Android' }).headers.get('location'), /play\.google\.com/);
assert.equal(open('/install').status, 200);

let sent;
const upstream = async (url, options) => {
  sent = { url, ...options };
  return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json', 'Set-Cookie': 'x=1; Path=/' } });
};
const vote = origin => localFood(new Request(site + '/api/local-food?region=ansan', {
  method: 'POST', body: '{"id":1}', headers: { origin, 'content-type': 'application/json', cookie: 'c=1', authorization: 'Bearer secret' }
}), upstream);
const response = await vote(site);
assert.equal(sent.url, 'https://work-routine.shift-cal.workers.dev/api/local-food?region=ansan');
assert.equal(sent.headers.get('origin'), 'https://work-routine.shift-cal.workers.dev');
assert.equal(sent.headers.get('cookie'), 'c=1');
assert.equal(sent.headers.get('authorization'), null);
assert.equal(sent.body, '{"id":1}');
assert.deepEqual(response.headers.getSetCookie(), ['x=1; Path=/']);
await vote('https://attacker.example');
assert.equal(sent.headers.get('origin'), 'https://attacker.example');
assert.equal((await localFood(new Request(site + '/api/local-food'), async () => { throw Error('down'); })).status, 503);

const settings = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url)));
for (const page of settings.rewrites[1].source.match(/\((.*)\)/)[1].split('|')) {
  assert.ok(fs.existsSync(new URL('../' + page + '.html', import.meta.url)), page);
}
console.log('Vercel backup entry points: passed');
