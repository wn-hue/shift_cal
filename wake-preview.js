// Browser-only sound checks. Never create a phone alarm or persist audio in account data.
(() => {
    'use strict';
    const byId = id => document.getElementById('wake-' + id);
    const page = document.getElementById('life-alarms');
    const tones = byId('tones'), pick = byId('file'), browse = byId('import');
    const extra = byId('extra'), interval = byId('interval'), trial = byId('trial'), stop = byId('stop');
    const notice = byId('notice'), status = byId('status');
    const names = new Map([['chime','맑은 차임'],['bell','잔잔한 종'],['beat','경쾌한 리듬']]);
    const rows = new Map(), cache = new Map();
    const translate = text => window.AppI18n?.t(text) || text;
    const canPlay = () => page.open && !document.hidden;
    let context, source, pending, selected = 'chime', token = 0, test = null;

    function row(id, name) {
        const item = document.createElement('div');
        item.className = 'wake-row';
        const choose = document.createElement('button'), play = document.createElement('button');
        choose.type = play.type = 'button';
        choose.className = 'wake-name';
        play.className = 'wake-play';
        const label = document.createElement('span');
        label.textContent = name;
        if (id === 'file') label.dataset.noI18n = '';
        choose.append(label);
        choose.onclick = () => audition(id, true);
        play.onclick = () => audition(id, false);
        play.dataset.noI18n = '';
        item.append(choose, play);
        tones.append(item);
        rows.set(id, {item, choose, play, name});
    }

    function render() {
        for (const [id, {choose, play, name}] of rows) {
            const active = id === pending;
            choose.setAttribute('aria-pressed', String(id === selected));
            play.setAttribute('aria-pressed', String(active));
            const label = id === 'file' ? name : translate(name);
            play.setAttribute('aria-label', label + ' ' + translate(active ? '재생 중지' : '미리 듣기'));
            choose.disabled = play.disabled = !!test;
        }
        extra.disabled = interval.disabled = pick.disabled = browse.disabled = !!test;
        interval.parentElement.hidden = extra.value === '0';
        trial.toggleAttribute('data-active', !!test);
        trial.textContent = test ? '테스트 종료' : '1분 뒤 테스트 알람';
        stop.hidden = !test?.ringing;
    }

    function silence() {
        token++;
        pending = null;
        if (source) {
            source.onended = null;
            source.stop();
            source.disconnect();
            source = null;
        }
    }

    function finish(message = '') {
        clearTimeout(test?.timer);
        test = null;
        silence();
        status.textContent = message;
        render();
    }

    function failure() {
        const output = test ? status : notice;
        finish();
        output.textContent = '소리를 재생하지 못했어요. 다른 소리를 선택하거나 브라우저의 소리 설정을 확인해 주세요.';
        output.scrollIntoView({block:'nearest'});
    }

    async function load(id, file) {
        // A browser can leave resume() pending when playback is blocked.
        let timeout;
        const controller = new AbortController();
        try {
            context ??= new AudioContext();
            return await Promise.race([
                decode(context, id, file, controller.signal),
                new Promise((_, reject) => {
                    timeout = setTimeout(() => { controller.abort(); reject(Error('timeout')); }, 12000);
                })
            ]);
        } finally {
            clearTimeout(timeout);
        }
    }

    async function decode(audio, id, file, signal) {
        // Resume in the original tap, before waiting for network or file reads.
        if (audio.state !== 'running') await audio.resume();
        if (signal.aborted || audio !== context) throw Error('cancelled');
        if (!file && cache.has(id)) return cache.get(id);
        let bytes;
        if (file) {
            if (!file.size || file.size > 20 * 1024 * 1024) throw Error('size');
            bytes = await file.arrayBuffer();
        } else {
            if (!names.has(id)) throw Error('missing');
            const result = await fetch('./assets/alarms/wake_' + id + '.wav', {signal});
            if (!result.ok) throw Error('unavailable');
            bytes = await result.arrayBuffer();
        }
        const buffer = await audio.decodeAudioData(bytes);
        if (signal.aborted || audio !== context) throw Error('cancelled');
        // Skip leading digital silence. Never silently substitute a different tone.
        let start = Math.min(buffer.length, Math.floor(buffer.sampleRate * 25));
        const limit = start;
        for (let c = 0; c < buffer.numberOfChannels; c++) {
            const samples = buffer.getChannelData(c);
            for (let i = 0; i < start; i++) {
                if (Math.abs(samples[i]) > 1 / 32768) { start = i; break; }
            }
        }
        if (start === limit) throw Error('silent');
        const sound = {buffer, offset:start / buffer.sampleRate};
        if (!file) cache.set(id, sound);
        return sound;
    }

    function play(sound, duration, ended) {
        if (!canPlay() || context.state !== 'running') throw Error('interrupted');
        const current = context.createBufferSource();
        current.buffer = sound.buffer;
        current.connect(context.destination);
        source = current;
        current.onended = () => {
            if (source !== current) return;
            current.disconnect();
            source = null;
            ended();
        };
        current.start(0, sound.offset, duration);
    }

    async function audition(id, select, file) {
        if (test || !canPlay()) return;
        const same = pending === id && !file;
        if (same && select && source) { selected = id; render(); return; }
        finish();
        notice.textContent = '';
        if (same && !select) return;
        const key = token;
        pending = id;
        render();
        try {
            const sound = await load(id, file);
            if (key !== token || !canPlay()) return;
            play(sound, 3, () => { pending = null; render(); });
            if (file) {
                rows.get('file')?.item.remove();
                row('file', file.name);
                cache.set('file', sound);
            }
            if (select) selected = id;
            render();
        } catch {
            if (key !== token) return;
            if (!file || context?.state !== 'running') { failure(); return; }
            finish();
            notice.textContent = '파일을 재생할 수 없어요. 소리가 있는 20MB 이하의 오디오 파일을 선택해 주세요.';
        }
    }

    // Only the current ring is stopped. Remaining tests keep their original deadlines.
    function nextRing() {
        if (!test) return;
        silence();
        if (!test.left) { finish('테스트를 마쳤어요.'); return; }
        test.ringing = false;
        status.textContent = test.first ? '1분 뒤에 첫 알람이 울려요.' : '추가 알람을 기다리고 있어요.';
        const run = test;
        run.timer = setTimeout(function ringWakePreview() {
            if (run !== test) return;
            if (!canPlay() || Date.now() - run.due > 5000) { finish('테스트가 중단됐어요.'); return; }
            run.ringing = true;
            run.left--;
            run.first = false;
            run.due += run.gap;
            status.textContent = run.left ? '지금 꺼도 추가 알람은 울려요.' : '마지막 알람이에요.';
            render();
            stop.scrollIntoView({block:'nearest'});
            try { play(run.sound, 25, nextRing); } catch { failure(); }
        }, Math.max(0, run.due - Date.now()));
        render();
    }

    trial.onclick = async () => {
        if (test) { finish('테스트를 종료했어요.'); return; }
        finish();
        notice.textContent = '';
        const key = token;
        test = {left:1 + Number(extra.value), first:true, gap:Number(interval.value) * 60000};
        render();
        try {
            const sound = await load(selected);
            if (key !== token || !canPlay()) return;
            test.sound = sound;
            test.due = Date.now() + 60000;
            nextRing();
        } catch { if (key === token) failure(); }
    };
    stop.onclick = () => { if (test?.ringing) nextRing(); };
    extra.onchange = render;
    browse.onclick = () => pick.click();
    pick.onchange = () => {
        const file = pick.files[0];
        pick.value = '';
        if (file) audition('file', true, file);
    };
    function leave() {
        finish();
        notice.textContent = '';
        context?.close().catch(() => {});
        context = null;
        cache.delete('file');
        rows.get('file')?.item.remove();
        rows.delete('file');
        if (selected === 'file') selected = 'chime';
        render();
    }
    page.addEventListener('work:wake-preview-hide', () => finish(test ? '테스트가 중단됐어요.' : ''));
    page.addEventListener('close', leave);
    window.addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && page.open) finish(test ? '테스트가 중단됐어요.' : '');
    });
    let language = document.body.dataset.uiLanguage;
    new MutationObserver(() => {
        if (language === document.body.dataset.uiLanguage) return;
        language = document.body.dataset.uiLanguage;
        render();
    }).observe(document.body,{attributes:true,attributeFilter:['data-ui-language']});
    names.forEach((name,id) => row(id,name));
    render();
})();
