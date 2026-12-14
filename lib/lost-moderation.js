'use strict';
const {createHmac} = require('node:crypto');
const core = require('./lost-found');

// Only accept the server-authenticated Google session. Google verifies email
// ownership during sign-in. Missing config, guest, trial and Apple fail closed.
function allowed(user) {
  if (user?.provider !== 'google' || typeof user.sub !== 'string' || !user.sub ||
      typeof user.csrf !== 'string' || !user.csrf || typeof user.email !== 'string' ||
      user.state || user.challenge || user.session || user.nonce || user.verifier) return false;
  const email = user.email.trim().toLowerCase();
  return /^[a-z0-9.]+@gmail\.com$/.test(email) && (process.env.LOST_FOUND_MODERATORS || '')
    .split(',').some(value => email === value.trim().toLowerCase());
}

function pending(post) {
  return Object.values(post.reports || {}).filter(r => !r.reviewed);
}

// A new report changes the revision even if the author did not edit the post.
function revision(post, secret) {
  return createHmac('sha256', secret).update('lost-review-v1:' + JSON.stringify(post)).digest('hex');
}

function queue(board, owner, secret) {
  return board.posts.map(post => ({post, reports:pending(post)}))
    .filter(({post, reports}) => post.hidden || reports.length)
    .map(({post, reports}) => ({
      urgent:reports.some(r => r.reason === '개인정보 노출'),
      first:reports.reduce((time, r) => Math.min(time, r.at), Infinity),
      item:{...core.publicPost(post, owner), pendingCount:reports.length,
        reportReasons:core.REASONS.filter(reason => reports.some(r => r.reason === reason)),
        revision:revision(post, secret)}
    }))
    .sort((a,b) => Number(b.urgent)-Number(a.urgent) || a.first-b.first)
    .map(entry => entry.item);
}

function moderate(board, body, now, secret) {
  const {id, decision} = body;
  if (!['hide','restore','resolve','delete'].includes(decision)) throw core.fail(400,'처리 방법을 확인해 주세요.');
  const post = board.posts.find(p => p.id === id);
  if (!post || (!post.hidden && !pending(post).length) || body.revision !== revision(post, secret)) {
    throw core.fail(409,'신고 내용이 변경됐어요. 새로고침해 주세요.');
  }
  if (decision === 'delete') {
    board.posts = board.posts.filter(p => p.id !== id);
    board.deleted[id] = {at:now};
    return;
  }
  for (const report of pending(post)) report.reviewed = true;
  if (decision !== 'resolve') post.hidden = decision === 'hide';
  post.version++;
  post.updatedAt = now;
}
module.exports = {allowed, queue, moderate};
