import fs from 'fs';
import path from 'path';
import { parseFrontMatter } from './frontmatter.js';
import { marked } from 'marked';
import hljs from 'highlight.js/lib/common';

const postsDirectory = path.join(process.cwd(), 'public/post');
/**
 * 英文版文章：public/post 底下的 *.en.md（例如 日記/2026_07_22.en.md），
 * frontmatter 的 translationOf 寫對應中文文章的 slug。
 * 不會當成獨立文章顯示，只在使用者切換到 EN 時取代中文內容。
 */
const ENGLISH_SUFFIX = '.en.md';
let englishPostIndexCache: Map<string, string> | undefined;
let sortedPostsCache: PostData[] | undefined;
let wikiLinkIndexCache: Map<string, string> | undefined;

/**
 * Obsidian 筆記庫（vault）：這些 public/post 底下的頂層資料夾不當成一篇篇文章，
 * 而是以 /vault/<資料夾> 的 Obsidian 介面呈現（檔案樹、筆記、Canvas、反向連結）。
 */
export const VAULT_FOLDERS = ['會計知識'];

export function isVaultSlug(slug: string) {
  return VAULT_FOLDERS.includes(slug.replace(/\\/g, '/').split('/')[0]);
}

export function encodeSlug(slug: string) {
  return slug.split('/').map(encodeURIComponent).join('/');
}

/** Obsidian 標題錨點：標題文字，空白換成 - */
export function headingAnchor(text: string) {
  return text.trim().replace(/\s+/g, '-');
}

function getAllMarkdownSlugs(extension = '.md'): string[] {
  if (!fs.existsSync(postsDirectory)) return [];
  return getMarkdownFiles(postsDirectory, '', extension)
    .filter((fileName) => !fileName.endsWith(ENGLISH_SUFFIX))
    .map((fileName) => (
    fileName.slice(0, -extension.length).split(path.sep).join('/')
  ));
}

/**
 * 建立「檔名 → 網址」對照表，讓 Obsidian 的 [[筆記名稱]] 可以轉成站內連結
 */
function getWikiLinkIndex(): Map<string, string> {
  if (!wikiLinkIndexCache) {
    const hrefFor = (slug: string) => (isVaultSlug(slug) ? `/vault/${encodeSlug(slug)}` : `/blog/${encodeSlug(slug)}`);
    wikiLinkIndexCache = new Map([
      ...getAllMarkdownSlugs().map((slug) => [slug.split('/').pop() as string, hrefFor(slug)] as const),
      ...getAllMarkdownSlugs('.canvas')
        .filter(isVaultSlug)
        .map((slug) => [`${slug.split('/').pop()}.canvas`, `/vault/${encodeSlug(slug)}`] as const),
    ]);
  }
  return wikiLinkIndexCache;
}

/** 取得 [[名稱]] 對應的站內網址（找不到回傳 undefined） */
export function resolveWikiLink(name: string) {
  const index = getWikiLinkIndex();
  return index.get(name) ?? index.get(name.replace(/\.md$/, ''));
}

/**
 * 將 [[筆記]]、[[筆記|顯示文字]]、[[筆記#標題]] 轉成 Markdown 連結（程式碼區塊內不轉換）
 */
export function replaceWikiLinksOutsideCode(content: string) {
  if (!content.includes('[[')) return content;
  let fenceCharacter: string | null = null;

  return content.split('\n').map((line) => {
    const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (fenceMatch) {
      const currentFenceCharacter = fenceMatch[1][0];
      if (fenceCharacter === currentFenceCharacter) fenceCharacter = null;
      else if (!fenceCharacter) fenceCharacter = currentFenceCharacter;
      return line;
    }
    if (fenceCharacter) return line;

    return line.replace(/!?\[\[([^\]|#]+)(#[^\]|]*)?(?:\|([^\]]*))?\]\]/g, (_, target: string, heading: string | undefined, alias: string | undefined) => {
      const name = target.trim();
      const label = (alias ?? name.replace(/\.(md|canvas)$/, '')).trim();
      const href = resolveWikiLink(name);
      if (!href) return label;
      const hash = heading ? `#${encodeURIComponent(headingAnchor(heading.slice(1)))}` : '';
      return `[${label}](${href}${hash})`;
    });
  }).join('\n');
}

function getMarkdownFiles(directory: string, relativeDirectory = '', extension = '.md'): string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const relativePath = path.join(relativeDirectory, entry.name);
    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      return getMarkdownFiles(fullPath, relativePath, extension);
    }

    return entry.isFile() && entry.name.endsWith(extension) ? [relativePath] : [];
  });
}

function getPostPath(slug: string): string {
  const cleanSlug = decodeURIComponent(slug).replace(/[\\/]+/g, path.sep);
  if (`${cleanSlug}.md`.endsWith(ENGLISH_SUFFIX)) {
    throw new Error(`English translations are not standalone posts: ${slug}`);
  }
  const requestedPath = path.resolve(postsDirectory, `${cleanSlug}.md`);
  const postRoot = `${path.resolve(postsDirectory)}${path.sep}`;

  if (!requestedPath.startsWith(postRoot)) {
    throw new Error(`Invalid post path: ${slug}`);
  }

  if (fs.existsSync(requestedPath)) {
    return requestedPath;
  }

  const alternatives = [
    cleanSlug.replace(/_/g, '+'),
    cleanSlug.replace(/_/g, '-'),
    cleanSlug.replace(/\+/g, '_'),
  ];

  for (const alternative of alternatives) {
    const alternativePath = path.resolve(postsDirectory, `${alternative}.md`);
    if (alternativePath.startsWith(postRoot) && fs.existsSync(alternativePath)) {
      return alternativePath;
    }
  }

  throw new Error(`Post not found: ${slug}`);
}

function getOptimizedImagePath(imagePath: string | undefined) {
  if (!imagePath || !imagePath.startsWith('/images/') || /\.(svg|gif|webp|avif)$/i.test(imagePath)) {
    return imagePath;
  }

  const extensionlessPath = imagePath.replace(/\.[^.]+$/, '');
  const optimizedPath = path.join(process.cwd(), 'public', `${extensionlessPath.slice(1)}.webp`);
  return fs.existsSync(optimizedPath) ? `${extensionlessPath}.webp` : imagePath;
}

const markdownRenderer = new marked.Renderer();
markdownRenderer.code = ({ text, lang }) => {
  const language = lang?.trim().toLowerCase();
  const highlighted = language && hljs.getLanguage(language)
    ? hljs.highlight(text, { language }).value
    : hljs.highlightAuto(text).value;
  const languageClass = language && hljs.getLanguage(language) ? ` language-${language}` : '';

  return `<div class="code-block"><button type="button" class="code-copy-button t-icon-swap" data-code-copy data-state="a" aria-label="複製程式碼"><span class="t-icon" data-icon="a" aria-hidden="true">複製</span><span class="t-icon" data-icon="b" aria-hidden="true">已複製</span></button><pre><code class="hljs${languageClass}">${highlighted}</code></pre></div>`;
};
markdownRenderer.image = ({ href, title, text }) => {
  const titleAttribute = title ? ` title="${escapeHtml(title)}"` : '';
  const optimizedHref = getOptimizedImagePath(href) ?? href;
  return `<img src="${escapeHtml(optimizedHref)}" alt="${escapeHtml(text)}"${titleAttribute} loading="lazy" decoding="async" fetchpriority="low" />`;
};

marked.use({ renderer: markdownRenderer });

function replaceSpoilersOutsideCode(content: string, onSpoiler: (innerContent: string) => string) {
  const lines = content.split('\n');
  let fenceCharacter: string | null = null;

  return lines.map((line) => {
    const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (fenceMatch) {
      const currentFenceCharacter = fenceMatch[1][0];
      if (fenceCharacter === currentFenceCharacter) {
        fenceCharacter = null;
      } else if (!fenceCharacter) {
        fenceCharacter = currentFenceCharacter;
      }
      return line;
    }

    if (fenceCharacter) return line;
    return line.replace(/\|\|([\s\S]+?)\|\|/g, (_, innerContent: string) => onSpoiler(innerContent));
  }).join('\n');
}

export function renderMarkdown(content: string) {
  const spoilers: string[] = [];
  const contentWithPlaceholders = replaceSpoilersOutsideCode(content, (innerContent) => {
    const spoilerIndex = spoilers.push(
      marked.parseInline(innerContent, {
        renderer: markdownRenderer,
        gfm: true,
        breaks: true,
      }) as string,
    ) - 1;
    return `MD_SPOILER_PLACEHOLDER_${spoilerIndex}`;
  });

  const renderedHtml = marked.parse(contentWithPlaceholders, {
    renderer: markdownRenderer,
    gfm: true,
    breaks: true,
  }) as string;

  return renderedHtml.replace(/MD_SPOILER_PLACEHOLDER_(\d+)/g, (_, index: string) => (
    `<button type="button" class="spoiler" data-spoiler aria-expanded="false" aria-label="顯示隱藏內容"><span class="spoiler-content">${spoilers[Number(index)]}</span><span class="sr-only">點擊顯示隱藏內容</span></button>`
  ));
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function optimizeMediaLoading(html: string) {
  // Articles can contain many large clips. Defer every video request until the
  // reader chooses to play it instead of requesting metadata for all clips on load.
  return html.replace(/<video(?![^>]*\bpreload=)([^>]*)>/gi, '<video preload="none"$1>');
}

export interface EnglishPostSummary {
  title: string;
  description: string;
}

export interface EnglishPost extends EnglishPostSummary {
  content: string;
}

/**
 * 讀取文章的英文版（沒有就回傳 undefined）
 */
function getEnglishPostIndex(): Map<string, string> {
  if (!englishPostIndexCache) {
    englishPostIndexCache = new Map();
    if (fs.existsSync(postsDirectory)) {
      for (const fileName of getMarkdownFiles(postsDirectory).filter((name) => name.endsWith(ENGLISH_SUFFIX))) {
        const fullPath = path.join(postsDirectory, fileName);
        const { data } = parseFrontMatter(fs.readFileSync(fullPath, 'utf8'));
        // 沒寫 translationOf 時，預設對應同資料夾的同名中文文章
        const target = typeof data.translationOf === 'string'
          ? data.translationOf
          : fileName.slice(0, -ENGLISH_SUFFIX.length).split(path.sep).join('/');
        englishPostIndexCache.set(target.replace(/\\/g, '/'), fullPath);
      }
    }
  }
  return englishPostIndexCache;
}

export function getEnglishPost(slug: string): EnglishPost | undefined {
  const englishPath = getEnglishPostIndex().get(decodeURIComponent(slug).replace(/\\/g, '/'));
  if (!englishPath) return undefined;

  const { data, content } = parseFrontMatter(fs.readFileSync(englishPath, 'utf8'));
  return {
    title: typeof data.title === 'string' ? data.title : '',
    description: typeof data.description === 'string' ? data.description : '',
    content,
  };
}

export interface PostData {
  slug: string;
  title: string;
  date: string;
  description: string;
  en?: EnglishPostSummary;
  tags: string[];
  category: string;
  image: string | undefined;
  published: boolean;
  showInHomePage: boolean;
  content: string;
  readingTime: number;
  update?: string;
}

export interface SerializedPost extends Omit<PostData, 'content'> {
  mdxSource: {
    compiledSource: string;
    frontmatter?: any;
    scope?: any;
  };
}

/**
 * 獲取所有文章的 Slug 列表
 */
export function getAllPostSlugs(): string[] {
  // 筆記庫（vault）資料夾不產生一篇篇的文章，改由 /vault 以 Obsidian 介面呈現
  return getAllMarkdownSlugs().filter((slug) => !isVaultSlug(slug));
}

/**
 * 根據 Slug 獲取原始文章資料
 */
export function getPostData(slug: string): PostData {
  const cleanSlug = decodeURIComponent(slug);
  const fullPath = getPostPath(cleanSlug);

  const fileContents = fs.readFileSync(fullPath, 'utf8');
  const { data, content } = parseFrontMatter(fileContents);

  const wordsPerMinute = 200;
  const cleanContent = content.replace(/[#*`\s]/g, '');
  const readingTime = Math.max(1, Math.ceil(cleanContent.length / wordsPerMinute));
  const fileName = cleanSlug.split('/').pop() ?? cleanSlug;
  const english = getEnglishPost(cleanSlug);

  return {
    slug: cleanSlug,
    title: typeof data.title === 'string' ? data.title : fileName,
    date: typeof data.date === 'string' ? data.date : new Date().toISOString().split('T')[0],
    description: typeof data.description === 'string' ? data.description : '',
    ...(english ? { en: { title: english.title, description: english.description } } : {}),
    tags: Array.isArray(data.tags) ? data.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    category: typeof data.category === 'string' ? data.category : '未分類',
    image: getOptimizedImagePath(typeof data.image === 'string' ? data.image : undefined),
    published: data.published !== false,
    showInHomePage: data.showInHomePage !== false,
    content,
    readingTime,
    update: typeof data.update === 'string' ? data.update : data.update ? String(data.update) : undefined,
  };
}

/**
 * 獲取所有已發布的文章，並按日期排序
 */
export function getSortedPostsData(): PostData[] {
  if (sortedPostsCache) {
    return [...sortedPostsCache];
  }

  if (!fs.existsSync(postsDirectory)) {
    return [];
  }

  const allPostsData = getAllPostSlugs()
    .map((slug) => getPostData(slug))
    .filter((post) => post.published);

  sortedPostsCache = allPostsData.sort((a, b) => (
    a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.slug.localeCompare(b.slug, 'zh-Hant')
  ));
  return [...sortedPostsCache];
}

/**
 * 獲取首頁要顯示的文章；分類與標籤頁仍會包含所有已發布文章
 */
export function getHomePostsData(): PostData[] {
  return getSortedPostsData().filter((post) => post.showInHomePage);
}

/**
 * 將文章的 Markdown 內文序列化為 HTML
 */
export async function getSerializedPost(slug: string): Promise<SerializedPost> {
  const post = getPostData(slug);
  const htmlContent = optimizeMediaLoading(
    renderMarkdown(replaceWikiLinksOutsideCode(post.content)),
  );

  return {
    slug: post.slug,
    title: post.title,
    date: post.date,
    description: post.description,
    tags: post.tags,
    category: post.category,
    image: post.image,
    published: post.published,
    showInHomePage: post.showInHomePage,
    readingTime: post.readingTime,
    update: post.update,
    mdxSource: {
      compiledSource: htmlContent,
      frontmatter: {},
      scope: {}
    },
  };
}

/* ==========================================================================
   分類與標籤相關工具函式
   ========================================================================== */

/**
 * 獲取所有文章中不重複的分類列表
 */
export function getAllCategories(): string[] {
  const posts = getSortedPostsData();
  const categories = posts.map((post) => post.category).filter(Boolean);
  return Array.from(new Set(categories));
}

/**
 * 根據分類名稱篩選文章列表（💡 已完美支援大小寫與 URL 解碼）
 */
export function getPostsByCategory(category: string): PostData[] {
  const posts = getSortedPostsData();
  const decodedCategory = decodeURIComponent(category).toLowerCase();
  return posts.filter((post) => post.category && post.category.toLowerCase() === decodedCategory);
}

/**
 * 獲取所有不重複的標籤純字串陣列列表
 */
export function getAllTags(): string[] {
  const posts = getSortedPostsData();
  const tagsSet = new Set<string>();
  posts.forEach((post) => {
    if (post.tags && Array.isArray(post.tags)) {
      post.tags.forEach((tag) => tagsSet.add(tag));
    }
  });
  return Array.from(tagsSet);
}

/**
 * 獲取標籤列表，並附帶數量
 */
export function getAllTagsWithCount(): { tag: string; text: string; value: number; count: number }[] {
  const posts = getSortedPostsData();
  const tagCounts: Record<string, number> = {};

  posts.forEach((post) => {
    if (post.tags && Array.isArray(post.tags)) {
      post.tags.forEach((tag) => {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      });
    }
  });

  return Object.entries(tagCounts).map(([text, value]) => ({
    tag: text,
    text: text,
    value: value,
    count: value,
  }));
}

/**
 * 根據指定標籤篩選文章列表（💡 已完美支援大小寫與 URL 解碼）
 */
export function getPostsByTag(tag: string): PostData[] {
  const posts = getSortedPostsData();
  const decodedTag = decodeURIComponent(tag).toLowerCase();
  return posts.filter((post) => 
    post.tags && post.tags.some((t) => t.toLowerCase() === decodedTag)
  );
}

