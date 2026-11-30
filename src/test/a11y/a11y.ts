/*
This file remains on Puppeteer because Pa11y is not compatible with Playwright and one test is too complex
to convert whole file to Pa11y actions.
 */

import type { Browser, Page } from 'puppeteer';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { config } from '../config';
import path from 'node:path';

let puppeteerMod: typeof import('puppeteer').default;
let pa11yMod: typeof import('pa11y');

async function getPuppeteer() {
  if (!puppeteerMod) ({ default: puppeteerMod } = await import('puppeteer'));
  return puppeteerMod;
}

async function getPa11y() {
  if (!pa11yMod) ({ default: pa11yMod } = await import('pa11y'));
  return pa11yMod;
}

interface Pa11yResult {
  documentTitle: string;
  pageUrl: string;
  issues: PallyIssue[];
}

interface PallyIssue {
  code: string;
  context: string;
  message: string;
  selector: string;
  type: string;
  typeCode: number;
}

function expectNoErrors(messages: PallyIssue[]): void {
  const errors = messages.filter(m => m.type === 'error');

  if (errors.length > 0) {
    const errorsAsJson = `${JSON.stringify(errors, null, 2)}`;
    throw new Error(`There are accessibility issues: \n${errorsAsJson}\n`);
  }
}

async function signInAsNormalUser(browser: Browser): Promise<Page> {

  const page = await browser.newPage();
  await page.goto(config.TEST_URL as string, { waitUntil: 'networkidle2' });
  await page.waitForSelector('#signInName', { visible: true, timeout: 30000 });
  await page.type('#signInName', process.env.B2C_TEST_LOGIN_EMAIL as string);
  await page.type('#password', process.env.B2C_TEST_LOGIN_PASSWORD as string);
  await page.click('#next');
  await page.waitForSelector('a[href^="/logout"]', { visible: true, timeout: 30000 });

  if (page.url().includes('/accept-terms-and-conditions')) {
    console.log('Page contents: ', await page.content());
    await page.click('input#terms');
    await page.click('button[type="submit"]');
    await page.waitForSelector('a[href^="/recordings/watch/"]', { visible: true, timeout: 0 });
  }
  return page;
}

jest.setTimeout(15000);

// async function signInSuperUserAndAcceptTCs(browser: Browser): Promise<Page> {
//   const page = await browser.newPage();
//   await page.goto(config.TEST_URL as string, { waitUntil: 'networkidle2' });
//   await page.waitForSelector('#signInName', { visible: true, timeout: 30000 });
//   await page.type('#signInName', process.env.B2C_TEST_SUPER_USER_LOGIN_EMAIL as string);
//   await page.type('#password', process.env.B2C_TEST_SUPER_USER_LOGIN_PASSWORD as string);
//   await page.click('#next');
//   await page.waitForSelector('a[href^="/user-admin/onboarding"]', { visible: true, timeout: 30000 });
//   if (page.url().includes('/accept-terms-and-conditions')) {
//     await page.click('input#terms');
//     await page.click('button[type="submit"]');
//     await page.waitForSelector('a[href^="/recordings/watch/"]', { visible: true, timeout: 0 });
//   }
//   return page;
// }

const screenshotDir = path.resolve(process.cwd(), 'functional-output/pa11y');

async function verifyPa11yTests(url: string, browser: Browser) {
  const pa11y = await getPa11y();
  const result: Pa11yResult = await pa11y(config.TEST_URL + url.replace('//', '/'), {
    screenCapture: `${screenshotDir}/${url}.png`,
    browser,
    ignore: ['WCAG2AA.Principle1.Guideline1_3.1_3_1.F92,ARIA4', 'WCAG2AA.Principle4.Guideline4_1.4_1_1.F77'],
  });
  expect(result.issues).toEqual(expect.any(Array));
  expectNoErrors(result.issues);
}


describe('Accessibility', () => {
  // const signedOutUrls = ['help','/accessibility-statement', '/cookies', '/not-found', '/'];
  // const signedInAsAdminUrls = [
  //   'help',
  //   '/suppprt/edit-request',
  //   '/system/status',
  //   '/system/MK-live-events',
  //   '/management/audit',
  //   '/support/migration',
  // ];
  const signedInAsNormalUserUrls = ['help', '/recordings/watch', '/browse', '/terms-and-conditions'];

  let browser: Browser;

  beforeEach(async () => {
    const puppeteer = await getPuppeteer();
    browser = await puppeteer.launch({
      acceptInsecureCerts: true,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
  });

  afterEach(async () => {
    await browser.close();
  });

  // describe.each(signedOutUrls)('Signed out page %s', url => {
  //   test('should have no accessibility errors', async () => {
  //     const pa11y = await getPa11y();
  //     const result: Pa11yResult = await pa11y(config.TEST_URL + url.replace('//', '/'), {
  //       screenCapture: `${screenshotDir}/${url}.png`,
  //       browser: browser,
  //       ignore: ['WCAG2AA.Principle1.Guideline1_3.1_3_1.F92,ARIA4'],
  //     });
  //     expect(result.issues).toEqual(expect.any(Array));
  //     expectNoErrors(result.issues);
  //   });
  // });

  // describe.each(signedInAsAdminUrls)('Signed in as super user: page %s', url => {
  //   test('should have no accessibility errors', async () => {
  //     await signInSuperUserAndAcceptTCs(browser);
  //     await verifyPa11yTests(url, browser);
  //     await browser.close();
  //   }, 65000);
  // });

  describe.each(signedInAsNormalUserUrls)('Signed in as normal user: page %s', url => {
    test('should have no accessibility errors', async () => {
      await signInAsNormalUser(browser);
      await verifyPa11yTests(url, browser);
      await browser.close();
    }, 65000);
  });
});
