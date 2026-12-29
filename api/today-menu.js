'use strict';

const PDFParser = require('pdf2json');
const {SOURCE_URL, extractToday, extractSchedule, menuDate} = require('../lib/today-menu.cjs');
const MAX_BYTES = 3 * 1024 * 1024;
const CACHE_MS = 60 * 60 * 1000;
let cached = null, pending = null;

function parsePdf(buffer) {
    return new Promise((resolve, reject) => {
        const parser = new PDFParser();
        let settled = false;
        const finish = (error, data) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            parser.destroy();
            error ? reject(error) : resolve(data);
        };
        const timer = setTimeout(() => finish(new Error('MENU_PARSE_TIMEOUT')), 15000);
        parser.once('pdfParser_dataReady', data => finish(null, data));
        parser.once('pdfParser_dataError', () => finish(new Error('MENU_PDF')));
        try {parser.parseBuffer(buffer);} catch (_) {finish(new Error('MENU_PDF'));}
    });
}

async function downloadPdf(fetcher = fetch) {
    const response = await fetcher(SOURCE_URL, {signal:AbortSignal.timeout(20000), redirect:'manual', headers:{Accept:'application/pdf'}});
    if (!response.ok || Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error('MENU_SOURCE');
    const reader = response.body.getReader(), chunks = [];
    let length = 0;
    try {
        while (true) {
            const {done, value} = await reader.read();
            if (done) break;
            length += value.byteLength;
            if (length > MAX_BYTES) throw new Error('MENU_SIZE');
            chunks.push(Buffer.from(value));
        }
    } catch (error) {await reader.cancel().catch(() => {}); throw error;}
    const buffer = Buffer.concat(chunks, length);
    if (!buffer.subarray(0,5).equals(Buffer.from('%PDF-'))) throw new Error('MENU_PDF');
    return parsePdf(buffer);
}

async function loadPdf(maxAge = CACHE_MS) {
    if (cached && Date.now() - cached.time < maxAge) return cached;
    if (!pending) {
        pending = downloadPdf().then(data => {
            cached = {data, menus:extractSchedule(data), time:Date.now()};
            return cached;
        }).finally(() => {pending = null;});
    }
    return pending;
}

let service;
function weekly() {
    return service ||= require('../lib/weekly-menu-service.cjs').createWeeklyMenus({
        loadHR:async()=>extractSchedule(await downloadPdf(), new Date(), {partial:true}), parsePdf
    });
}

async function handler(req, res) {
    if (req.query?.feature === "keywords") return require("../lib/meal-keywords-handler")(req, res);
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    if (['admin','revision','hr-refresh'].includes(req.query?.feature)) return weekly().handle(req,res);
    if (req.method !== 'GET') {res.setHeader('Allow','GET'); return res.status(405).json({status:'error', message:'GET 요청만 지원합니다.'});}
    const date = req.query?.date;
    if (date !== undefined && (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date+'T12:00:00Z')) || new Date(date+'T12:00:00Z').toISOString().slice(0,10) !== date || Math.abs(Date.parse(date)-Date.parse(menuDate())) > 31*86400000)) {
        return res.status(400).json({status:'error',message:'오늘 기준 한 달 이내의 날짜를 선택해 주세요.'});
    }
    if (require('../lib/object-storage').configured?.()) return weekly().handle(req,res);
    try {
        const result = await loadPdf();
        const checkedAt = new Date(result.time).toISOString();
        const selectedDate = date || menuDate();
        const menu={...(result.menus.find(item => item.date === selectedDate) || extractToday(result.data,new Date(),selectedDate)), checkedAt};
        // Browsing tomorrow must not advance the shared vote record past today.
        if (menu.date === menuDate()) require('@vercel/functions').waitUntil(require('../lib/meal-weekly').saveMenu(menu).catch(()=>{}));
        return res.status(200).json({...menu, menus:result.menus.map(item => ({...item, checkedAt}))});
    } catch (error) {
        const layout = error.message === 'MENU_LAYOUT';
        return res.status(503).json({status:'error', date:date || menuDate(), sourceUrl:SOURCE_URL, meals:[],
            message:layout ? '식단표 형식이 변경되어 읽지 못했어요. 잠시 후 다시 시도해 주세요.' : '식단을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'});
    }
}

module.exports = handler;
module.exports.parsePdf = parsePdf;
module.exports.downloadPdf = downloadPdf;

module.exports.loadPdf = loadPdf;
module.exports.weekly = weekly;
