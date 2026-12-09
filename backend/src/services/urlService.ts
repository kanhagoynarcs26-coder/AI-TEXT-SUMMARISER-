import dns from 'node:dns/promises';
import net from 'node:net';
import * as cheerio from 'cheerio';
import { countWords, HttpError, normalizeWhitespace } from '../validators/summaryValidator.js';

const FETCH_TIMEOUT_MS = 10000;
const MAX_HTML_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 5;

const BLOCKED_HOSTS = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata',
  'metadata.google.internal',
  'metadata.goog',
]);

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.');
  if (parts.length !== 4) return true;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b, c] = nums;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const cleaned = rawIp.trim().replace(/^\[|\]$/g, '').split('%')[0].toLowerCase();
  const ver = net.isIP(cleaned);
  if (ver === 4) return isPrivateIpv4(cleaned);
  if (ver === 6) {
    if (cleaned === '::' || cleaned === '::1') return true;
    if (cleaned.startsWith('::ffff:')) {
      const tail = cleaned.slice('::ffff:'.length);
      if (net.isIP(tail) === 4) return isPrivateIpv4(tail);
    }
    if (cleaned.startsWith('fc') || cleaned.startsWith('fd') || /^fe[89ab]/.test(cleaned) || cleaned.startsWith('ff')) {
      return true;
    }
    return false;
  }
  return true;
}

export async function validatePublicArticleUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new HttpError(400, 'INVALID_URL', 'Please enter a valid http:// or https:// URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new HttpError(400, 'UNSUPPORTED_URL_PROTOCOL', 'Only http:// and https:// URLs are allowed.');
  }
  if (parsed.username || parsed.password) {
    throw new HttpError(400, 'INVALID_URL', 'URLs with credentials are not allowed.');
  }
  const host = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  if (!host || BLOCKED_HOSTS.has(host) || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new HttpError(400, 'RESTRICTED_URL_HOST', 'Private or local hostnames cannot be fetched.');
  }

  const unbracketed = host.replace(/^\[|\]$/g, '');
  if (net.isIP(unbracketed)) {
    if (isPrivateOrReservedIp(unbracketed)) {
      throw new HttpError(400, 'RESTRICTED_URL_IP', 'Private or reserved IP addresses cannot be fetched.');
    }
    return parsed;
  }

  const resolved = await dns.lookup(unbracketed, { all: true }).catch(() => []);
  if (!resolved.length || resolved.some((entry) => isPrivateOrReservedIp(entry.address))) {
    throw new HttpError(400, 'RESTRICTED_URL_IP', 'URL resolves to a restricted or unreachable address.');
  }
  return parsed;
}

export async function fetchAndExtractArticleUrl(rawUrl: string) {
  let currentUrl = (await validatePublicArticleUrl(rawUrl)).toString();
  let response: Response | null = null;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    response = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent': 'AITextSummariser/1.0',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
      },
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location || hop === MAX_REDIRECTS) {
        throw new HttpError(502, 'URL_REDIRECT_INVALID', 'Invalid or excessive redirects.');
      }
      currentUrl = (await validatePublicArticleUrl(new URL(location, currentUrl).toString())).toString();
      continue;
    }
    break;
  }

  if (!response || !response.ok) {
    throw new HttpError(422, 'URL_HTTP_ERROR', 'Unable to retrieve readable content from this webpage.');
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (
    contentType &&
    !contentType.includes('text/html') &&
    !contentType.includes('application/xhtml') &&
    !contentType.includes('text/plain')
  ) {
    throw new HttpError(415, 'UNSUPPORTED_URL_CONTENT_TYPE', 'URL does not point to an HTML or text article.');
  }

  const html = (await response.text()).slice(0, MAX_HTML_BYTES);
  const $ = cheerio.load(html);
  $(
    'script, style, noscript, svg, iframe, nav, header, footer, aside, form, button, [role="navigation"], .ads, .sidebar, .comments'
  ).remove();

  const title = normalizeWhitespace(
    $('meta[property="og:title"]').attr('content') ||
      $('h1').first().text() ||
      $('title').first().text() ||
      new URL(currentUrl).hostname
  ).slice(0, 180);
  const siteName =
    $('meta[property="og:site_name"]').attr('content')?.trim() || new URL(currentUrl).hostname;

  const root = $('article').first().length
    ? $('article').first()
    : $('main').first().length
      ? $('main').first()
      : $('body').first();

  const blocks: string[] = [];
  root.find('h1, h2, h3, p, li, blockquote').each((_idx, el) => {
    const t = normalizeWhitespace($(el).text());
    if (t.length >= 20 && !blocks.includes(t)) {
      blocks.push(t);
    }
  });

  const extractedText = normalizeWhitespace(blocks.join('\n\n') || root.text()).slice(0, 60000);
  if (extractedText.length < 100) {
    throw new HttpError(422, 'INSUFFICIENT_ARTICLE_TEXT', 'Could not extract readable article text from this URL.');
  }

  return {
    url: rawUrl,
    finalUrl: currentUrl,
    title,
    siteName,
    extractedText,
    wordCount: countWords(extractedText),
    charCount: extractedText.length,
  };
}
