const appleStore = 'https://apps.apple.com/kr/app/id6832033312';
const googlePlay = 'https://play.google.com/store/apps/details?id=com.wnhue.workroutine';
const description = '교대근무표와 예상 급여를 한눈에 확인하세요.';
const chooser = `<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>근무 루틴 다운로드</title>
<meta property="og:type" content="website"><meta property="og:locale" content="ko_KR">
<meta property="og:title" content="근무 루틴"><meta property="og:description" content="${description}">
<meta property="og:url" content="https://20261104.xyz/install">
<meta property="og:image" content="https://20261104.xyz/work-routine-icon.png">
<meta property="og:image:alt" content="근무 루틴 앱 아이콘">
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:24px;font:16px/1.5 system-ui,sans-serif;color:#192532;background:#f5f7fa}
main{width:min(100%,360px);padding:32px 24px;border-radius:24px;background:#fff;text-align:center}img{border-radius:18px}
h1{font-size:26px;margin:12px 0 4px}p{margin:0 0 24px;color:#536273;word-break:keep-all}a{display:block;padding:13px;border-radius:12px;background:#194e9c;color:#fff;font-weight:650;text-decoration:none}
a+a{margin-top:10px;color:#194e9c;background:#eaf1fb}a:focus-visible{outline:3px solid #3478db;outline-offset:3px}
</style></head><body><main>
<img src="/work-routine-icon.png" width="72" height="72" alt="">
<h1>근무 루틴</h1><p>${description}</p>
<a href="${appleStore}">App Store에서 받기</a>
<a href="${googlePlay}">Google Play에서 받기</a>
</main></body></html>`;

export function installLink(request) {
  const headers = new Headers({'Cache-Control': 'no-store', Vary: 'User-Agent'});
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    headers.set('Allow', 'GET, HEAD');
    return new Response(null, {status: 405, headers});
  }

  const agent = request.headers.get('User-Agent') || '';
  // A KakaoTalk preview scraper can identify as a mobile device, too.
  const preview = /scrap|crawler|spider|bot\b|facebookexternalhit|kakaostory.*preview/i.test(agent);
  let destination;
  if (!preview && /android/i.test(agent)) destination = googlePlay;
  if (!preview && /iPhone|iPad|iPod|Macintosh.*Mobile\//i.test(agent)) destination = appleStore;
  if (destination) {
    headers.set('Location', destination);
    return new Response(null, {status: 302, headers});
  }
  headers.set('Content-Type', 'text/html; charset=utf-8');
  return new Response(request.method === 'HEAD' ? null : chooser, {headers});
}
