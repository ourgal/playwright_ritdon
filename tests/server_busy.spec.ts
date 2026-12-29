import { expect, test } from 'patchright/test';
import { loading, nextPage, openBook, ServerBusyError, waitForVisible } from './lib/ritdon.js';

// ritdon serves this HTTP 200 page for books that cannot be opened.
const BUSY_HTML = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>服务器繁忙 - 深夜读书会</title></head>
<body><div class="box"><h1>服务器繁忙，请稍候</h1><p>正在自动恢复，稍后刷新即可</p><a href="/">刷新</a></div></body></html>`;
const READY_BOOK_HTML = `<!doctype html><html><body><button id="btnPanel">面板</button><a id="btnNext" href="/epub_read.php?book_id=1&spine_index=2">下一章</a></body></html>`;
const READY_LIBRARY_HTML = `<!doctype html><html><body><button>跳转</button>
<div class="book-cover"><div class="book-title" title="测试書">测试書</div><a href="/epub_read.php?book_id=1&token=secret">阅读</a></div></body></html>`;

function mockPages(page: import('patchright/test').Page, bodyFor: (hits: number) => string) {
  let hits = 0;
  return {
    get hits() { return hits; },
    install: () => page.route('**/*', route => {
      hits++;
      return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: bodyFor(hits) });
    }),
  };
}

test('waitForVisible() fails fast on the busy page without reloading', async ({ page }) => {
  const mock = mockPages(page, () => BUSY_HTML);
  await mock.install();
  await page.goto('https://ritdon.com/epub_read.php?book_id=1&token=secret');

  await expect(waitForVisible(page, page.locator('button#btnPanel'), 5000)).rejects.toThrow(ServerBusyError);
  expect(mock.hits).toBe(1);
});

test('loading() fails fast when the library page is busy', async ({ page }) => {
  const mock = mockPages(page, () => BUSY_HTML);
  await mock.install();
  await page.goto('https://ritdon.com/epub_library.php');

  await expect(loading(page)).rejects.toThrow(ServerBusyError);
  expect(mock.hits).toBe(1);
});

test('openBook() fails fast on an unopenable book', async ({ page }) => {
  const mock = mockPages(page, hits => hits === 1 ? READY_LIBRARY_HTML : BUSY_HTML);
  await mock.install();
  await page.goto('https://ritdon.com/epub_library.php');

  await expect(openBook(page, 0)).rejects.toThrow(ServerBusyError);
  expect(mock.hits).toBe(2); // library + book click, no retry
});

test('nextPage() fails fast when the next chapter is busy', async ({ page }) => {
  const mock = mockPages(page, hits => hits === 1 ? READY_BOOK_HTML : BUSY_HTML);
  await mock.install();
  await page.goto('https://ritdon.com/epub_read.php?book_id=1&spine_index=1');

  await expect(nextPage(page)).rejects.toThrow(ServerBusyError);
  expect(mock.hits).toBe(2); // current chapter + next click, no retry
});
