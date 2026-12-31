// 예시 자료로 사이트를 만들어 모든 쪽의 필수 요소를 확인한다 (키 없이).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
process.env.SITE_OUT = 'tmp-test-site';
const { build } = await import('../tools/build.mjs');

const walk = async d => (await fs.readdir(d, { withFileTypes: true })).flatMap(e => e.isDirectory() ? [] : [path.join(d, e.name)]).concat(...await Promise.all((await fs.readdir(d, { withFileTypes: true })).filter(e => e.isDirectory()).map(e => walk(path.join(d, e.name)))));

test('예시 자료 빌드: 쪽마다 제목·설명·og·canonical·출처·측정 주', async () => {
  const r = await build({ sample: true });
  assert.ok(r.sample);
  const files = (await walk('tmp-test-site')).filter(f => f.endsWith('.html'));
  assert.ok(files.length >= 6);
  for (const f of files) {
    const h = await fs.readFile(f, 'utf8');
    assert.match(h, /<title>[^<]{6,}<\/title>/, f);
    assert.match(h, /<meta name="description" content="[^"]{20,}">/, f);
    assert.match(h, /property="og:image" content="https:\/\/coo001\.github\.io\/eomma-eomji\/og\//, f);
    assert.match(h, /rel="canonical"/, f);
    assert.match(h, /출처: <a href="https:\/\/www\.genrank\.com\/ko-kr">GenRank\.com<\/a>/, f);
    assert.match(h, /AI 답 측정 \d{4}년 \d+월 \d+일/, f);
    assert.match(h, /예시 자료로 만든 화면/, f);
    assert.doesNotMatch(h, /[\u{1F300}-\u{1FAFF}]/u, `이모지 금지 ${f}`);
    assert.doesNotMatch(h, /GENRANK_API_KEY|response_text/, f);
  }
  const sm = await fs.readFile('tmp-test-site/sitemap.xml', 'utf8');
  assert.match(sm, /eomma-eomji\/measure\//);
  assert.match(sm, /eomma-eomji\/q\//);
  assert.doesNotMatch(sm, /\/r\//);
  assert.match(await fs.readFile('tmp-test-site/robots.txt', 'utf8'), /Sitemap: https:\/\/coo001\.github\.io\/eomma-eomji\/sitemap\.xml/);
  assert.ok(await fs.stat('tmp-test-site/404.html'));
  await fs.rm('tmp-test-site', { recursive: true, force: true });
});
test('질문·폰 쪽은 GenRank.com 해당 페이지로 이어진다', async () => {
  await build({ sample: true });
  const q = await fs.readFile('tmp-test-site/q/sample-hyodo/index.html', 'utf8');
  assert.match(q, /href="https:\/\/www\.genrank\.com\/ko-kr\/q\/sample-hyodo"/);
  const phones = await fs.readdir('tmp-test-site/phones');
  assert.ok(phones.length > 0);
  const p = await fs.readFile(`tmp-test-site/phones/${phones[0]}/index.html`, 'utf8');
  assert.match(p, /href="https:\/\/www\.genrank\.com\/ko-kr\/e\//);
  await fs.rm('tmp-test-site', { recursive: true, force: true });
});

test('첫 HTML에 쓰는 화면(놀이판)·이번 주 변화·질문 주소·GenRank 링크가 있음', async () => {
  await build({ sample: true });
  const h = await fs.readFile('tmp-test-site/index.html', 'utf8');
  assert.match(h, /id="play-svg"/);
  assert.match(h, /id="play-reach" d="M/);
  assert.match(h, /어림/);
  assert.match(h, /이번 주 AI가 새로 꼽은 폰/);
  // 정적 HTML에 상태 문구와 데이터 옆 GenRank.com 링크가 있다
  for (const id of ['t-week-slow', 't-week-fail', 't-week-newer']) assert.match(h, new RegExp(`<template id="${id}">`), id);
  assert.ok((h.match(/class="gr-src" href="https:\/\/www\.genrank\.com\//g) || []).length >= 5, '데이터 옆 GenRank 링크');
  assert.ok(h.indexOf('id="tap-start"') < h.indexOf('id="tap-cal"'), '시작 단추가 동전보다 먼저');
  assert.match(h, /href="\/eomma-eomji\/q\/[^"]+\/"/);
  assert.match(h, /href="https:\/\/www\.genrank\.com\/ko-kr\/q\//);
  const r = await fs.readFile('tmp-test-site/r/index.html', 'utf8');
  for (const id of ['card-btn', 'checks', 'onehand', 'cmp1', 'cmp2', 'h-next', 't-res-error', 't-res-empty', 't-res-nophone', 't-res-slow']) assert.match(r, new RegExp(`id="${id}"`), id);
  assert.match(h, /id="play-marks"><g class="mk/);
  assert.match(h, /id="play-tasks"><div class="task/);
  assert.match(h, /AI가 하시라던 일의 단추에 닿음/);
  assert.match(h, /id="week-status"/);
  const wk = JSON.parse(await fs.readFile('tmp-test-site/data/week.json', 'utf8'));
  assert.ok(wk.latest_week && wk.tasks && wk.tasks.kakao);
  await fs.access('tmp-test-site/assets/targets.mjs');
  await fs.rm('tmp-test-site', { recursive: true, force: true });
});
