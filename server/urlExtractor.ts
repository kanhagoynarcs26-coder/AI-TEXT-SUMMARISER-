import dns from 'node:dns/promises';
import net from 'node:net';
import * as cheerio from 'cheerio';
import { AppError } from './types.ts';
import { countWords, MAX_TEXT_CHARS, normalizeWhitespace } from './validators.ts';

const FETCH_TIMEOUT_MS = 10000;
const MAX_HTML_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_REDIRECTS = 5;

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata',
  'metadata.google.internal',
  'metadata.goog',
]);

export interface ExtractedArticleResult {
  url: string;
  finalUrl: string;
  title: string;
  siteName: string;
  extractedText: string;
  wordCount: number;
  charCount: number;
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const num = Number(part);
    if (num < 0 || num > 255) return null;
    value = (value << 8) | num;
  }
  return value >>> 0;
}

function isPrivateIpv4(ip: string): boolean {
  const int = ipv4ToInt(ip);
  if (int === null) return true;
  const first = (int >>> 24) & 0xff;
  const second = (int >>> 16) & 0xff;

  if (first === 0) return true; // 0.0.0.0/8
  if (first === 10) return true; // 10.0.0.0/8
  if (first === 100 && second >= 64 && second <= 127) return true; // 100.64.0.0/10 CGNAT
  if (first === 127) return true; // 127.0.0.0/8 loopback
  if (first === 169 && second === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (first === 172 && second >= 16 && second <= 31) return true; // 172.16.0.0/12
  if (first === 192 && second === 0 && ((int >>> 8) & 0xff) === 0) return true; // 192.0.0.0/24
  if (first === 192 && second === 0 && ((int >>> 8) & 0xff) === 2) return true; // 192.0.2.0/24 TEST-NET
  if (first === 192 && second === 168) return true; // 192.168.0.0/16
  if (first === 198 && (second === 18 || second === 19)) return true; // 198.18.0.0/15 benchmark
  if (first >= 224) return true; // multicast & reserved 224.0.0.0/4+
  return false;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const cleaned = rawIp.trim().replace(/^\[|\]$/g, '').split('%')[0].toLowerCase();
  const ipVersion = net.isIP(cleaned);

  if (ipVersion === 4) {
    return isPrivateIpv4(cleaned);
  }

  if (ipVersion === 6) {
    if (cleaned === '::' || cleaned === '::1') return true;
    // IPv4-mapped IPv6 ::ffff:a.b.c.d or ::ffff:xxxx:yyyy
    if (cleaned.startsWith('::ffff:')) {
      const tail = cleaned.slice('::ffff:'.length);
      if (net.isIP(tail) === 4) {
        return isPrivateIpv4(tail);
      }
      const hexParts = tail.split(':');
      if (hexParts.length === 2) {
        const hi = Number.parseInt(hexParts[0], 16);
        const lo = Number.parseInt(hexParts[1], 16);
        if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
          const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
          return isPrivateIpv4(ipv4);
        }
      }
    }
    if (cleaned.startsWith('fc') || cleaned.startsWith('fd')) return true; // Unique local fc00::/7
    if (/^fe[89ab]/.test(cleaned)) return true; // Link-local fe80::/10
    if (cleaned.startsWith('ff')) return true; // Multicast ff00::/8
    return false;
  }

  return true;
}

export function validateUrlSyntax(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new AppError(400, 'INVALID_URL', 'Please enter a valid public http:// or https:// article URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppError(
      400,
      'UNSUPPORTED_URL_PROTOCOL',
      'Only public http:// and https:// URLs are supported.'
    );
  }

  if (parsed.username || parsed.password) {
    throw new AppError(400, 'INVALID_URL', 'URLs with embedded credentials are not allowed.');
  }

  const host = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  if (!host) {
    throw new AppError(400, 'INVALID_URL', 'URL hostname is missing.');
  }

  if (
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    throw new AppError(
      400,
      'RESTRICTED_URL_HOST',
      'Private, local, or internal hostnames cannot be fetched.'
    );
  }

  if (net.isIP(host.replace(/^\[|\]$/g, ''))) {
    if (isPrivateOrReservedIp(host)) {
      throw new AppError(
        400,
        'RESTRICTED_URL_IP',
        'Private, loopback, or reserved IP addresses cannot be fetched.'
      );
    }
  }

  return parsed;
}

export async function validatePublicArticleUrl(rawUrl: string): Promise<URL> {
  const parsed = validateUrlSyntax(rawUrl);
  const host = parsed.hostname.replace(/^\[|\]$/g, '');

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new AppError(
        400,
        'RESTRICTED_URL_IP',
        'Private, loopback, or reserved IP addresses cannot be fetched.'
      );
    }
    return parsed;
  }

  let resolved: { address: string }[];
  try {
    resolved = await dns.lookup(host, { all: true });
  } catch {
    throw new AppError(
      400,
      'URL_DNS_FAILED',
      'Could not resolve the hostname for this URL. Check the web address and try again.'
    );
  }

  if (!resolved.length || resolved.some((entry) => isPrivateOrReservedIp(entry.address))) {
    throw new AppError(
      400,
      'RESTRICTED_URL_IP',
      'This URL resolves to a private or restricted network address and cannot be fetched.'
    );
  }

  return parsed;
}

async function readResponseTextWithCap(response: Response, maxBytes: number): Promise<string> {
  const contentLengthHeader = response.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (!Number.isNaN(declared) && declared > maxBytes) {
      throw new AppError(
        413,
        'URL_CONTENT_TOO_LARGE',
        'The target webpage is too large to extract cleanly.'
      );
    }
  }

  if (!response.body) {
    return await response.text();
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new AppError(
        413,
        'URL_CONTENT_TOO_LARGE',
        'The target webpage exceeds the 2 MB extraction limit.'
      );
    }
    chunks.push(value);
  }

  const merged = Buffer.concat(chunks.map((c) => Buffer.from(c)));
  return new TextDecoder('utf-8', { fatal: false }).decode(merged);
}

export function extractReadableArticleFromHtml(
  html: string,
  pageUrl: string
): { title: string; siteName: string; extractedText: string } {
  const $ = cheerio.load(html);

  // Strip non-content boilerplate, scripts, navigation, ads, modals, and footers
  $(
    [
      'script',
      'style',
      'noscript',
      'svg',
      'iframe',
      'canvas',
      'nav',
      'header',
      'footer',
      'aside',
      'form',
      'button',
      '[role="navigation"]',
      '[role="banner"]',
      '[role="contentinfo"]',
      '[role="complementary"]',
      '.advertisement',
      '.ad-container',
      '.ads',
      '.cookie-banner',
      '.newsletter',
      '.sidebar',
      '.comments',
      '#comments',
    ].join(', ')
  ).remove();

  const ogTitle = $('meta[property="og:title"]').attr('content')?.trim();
  const docTitle = $('title').first().text().trim();
  const h1Title = $('h1').first().text().trim();
  const rawTitle = ogTitle || h1Title || docTitle || new URL(pageUrl).hostname;
  const title = normalizeWhitespace(rawTitle).slice(0, 180);

  const siteName =
    $('meta[property="og:site_name"]').attr('content')?.trim() || new URL(pageUrl).hostname;

  const containers = [
    $('article').first(),
    $('main').first(),
    $('[role="main"]').first(),
    $('.post-content, .article-content, .entry-content, .story-body').first(),
    $('body').first(),
  ];

  let root = containers.find((el) => el.length > 0 && el.text().trim().length >= 180);
  if (!root || root.length === 0) {
    root = $('body').first();
  }

  const lines: string[] = [];
  const seen = new Set<string>();

  root.find('h1, h2, h3, h4, p, li, blockquote').each((_idx, node) => {
    const text = normalizeWhitespace($(node).text());
    if (!text || text.length < 20) return;
    if (seen.has(text)) return;
    seen.add(text);
    lines.push(text);
  });

  let extractedText = normalizeWhitespace(lines.join('\n\n'));
  if (extractedText.length < 100) {
    extractedText = normalizeWhitespace(root.text());
  }

  if (extractedText.length > MAX_TEXT_CHARS) {
    extractedText = extractedText.slice(0, MAX_TEXT_CHARS);
  }

  return { title, siteName, extractedText };
}

export async function fetchAndExtractArticleUrl(
  rawUrl: string,
  options?: {
    fetchImpl?: typeof fetch;
    urlValidator?: (url: string) => Promise<URL>;
  }
): Promise<ExtractedArticleResult> {
  const fetchFn = options?.fetchImpl ?? fetch;
  const validateFn = options?.urlValidator ?? validatePublicArticleUrl;

  let currentUrl = (await validateFn(rawUrl)).toString();
  let response: Response | null = null;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    try {
      response = await fetchFn(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          'User-Agent': 'AITextSummariser/1.0 (+https://ai-text-summariser.local)',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
        },
      });
    } catch (err: unknown) {
      const errName = (err as { name?: string })?.name || '';
      if (errName === 'TimeoutError' || errName === 'AbortError') {
        throw new AppError(
          504,
          'URL_FETCH_TIMEOUT',
          'Timed out waiting for the webpage to respond. Please try again or paste the article text directly.'
        );
      }
      throw new AppError(
        502,
        'URL_FETCH_FAILED',
        'Unable to connect to the requested webpage. Please check the URL or paste the article text.'
      );
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new AppError(502, 'URL_REDIRECT_INVALID', 'Target site returned an empty redirect.');
      }
      if (hop === MAX_REDIRECTS) {
        throw new AppError(502, 'URL_TOO_MANY_REDIRECTS', 'Too many redirects while loading article.');
      }
      const nextRaw = new URL(location, currentUrl).toString();
      currentUrl = (await validateFn(nextRaw)).toString();
      continue;
    }

    break;
  }

  if (!response) {
    throw new AppError(502, 'URL_FETCH_FAILED', 'Unable to fetch the requested webpage.');
  }

  if (!response.ok) {
    throw new AppError(
      422,
      'URL_HTTP_ERROR',
      `The website returned HTTP ${response.status}. Some sites block automated reading; you can copy and paste the text directly.`
    );
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (
    contentType &&
    !contentType.includes('text/html') &&
    !contentType.includes('application/xhtml') &&
    !contentType.includes('text/plain')
  ) {
    throw new AppError(
      415,
      'UNSUPPORTED_URL_CONTENT_TYPE',
      `The URL points to "${contentType.split(';')[0]}" instead of a webpage article. If this is a PDF, download it and use the Document Summarizer.`
    );
  }

  const rawBody = await readResponseTextWithCap(response, MAX_HTML_BYTES);

  if (contentType.includes('text/plain')) {
    const cleaned = normalizeWhitespace(rawBody).slice(0, MAX_TEXT_CHARS);
    if (cleaned.length < 100) {
      throw new AppError(
        422,
        'INSUFFICIENT_ARTICLE_TEXT',
        'Insufficient readable text found at this URL.'
      );
    }
    return {
      url: rawUrl,
      finalUrl: currentUrl,
      title: new URL(currentUrl).hostname,
      siteName: new URL(currentUrl).hostname,
      extractedText: cleaned,
      wordCount: countWords(cleaned),
      charCount: cleaned.length,
    };
  }

  const extracted = extractReadableArticleFromHtml(rawBody, currentUrl);
  if (extracted.extractedText.length < 100 || countWords(extracted.extractedText) < 15) {
    throw new AppError(
      422,
      'INSUFFICIENT_ARTICLE_TEXT',
      'Could not extract enough readable article text from this page (it may require JavaScript rendering or sign-in).'
    );
  }

  return {
    url: rawUrl,
    finalUrl: currentUrl,
    title: extracted.title,
    siteName: extracted.siteName,
    extractedText: extracted.extractedText,
    wordCount: countWords(extracted.extractedText),
    charCount: extracted.extractedText.length,
  };
}
