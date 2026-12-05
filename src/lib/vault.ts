import fs from 'fs';
import path from 'path';
import { parseFrontMatter } from './frontmatter.js';
import {
  VAULT_FOLDERS,
  encodeSlug,
  headingAnchor,
  renderMarkdown,
  replaceWikiLinksOutsideCode,
  resolveWikiLink,
} from './posts';

/* ==========================================================================
   Obsidian 筆記庫（vault）：檔案樹、筆記、Canvas、反向連結
   ========================================================================== */

const postsDirectory = path.join(process.cwd(), 'public/post');
const WIKI_LINK = /!?\[\[([^\]|#]+)(#[^\]|]*)?(?:\|([^\]]*))?\]\]/g;
const naturalCompare = new Intl.Collator('zh-Hant', { numeric: true, sensitivity: 'base' }).compare;

export interface VaultTreeNode {
  name: string;
  kind: 'folder' | 'note' | 'canvas' | 'file';
  /** 檔案的站內網址；資料夾沒有 */
  href?: string;
  /** 相對於 public/post 的路徑（筆記與 Canvas 不含副檔名） */
  slug: string;
  children?: VaultTreeNode[];
}

export interface VaultHeading {
  id: string;
  text: string;
  level: number;
}

export interface VaultBacklink {
  slug: string;
  title: string;
  folder: string;
  href: string;
  snippets: string[];
}

export interface VaultProperty {
  key: string;
  values: string[];
  isTags: boolean;
}

export interface CanvasNode {
  id: string;
  type: 'text' | 'file' | 'link' | 'group';
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  /** 已轉成 HTML 的內容（text 節點） */
  html?: string;
  /** file / link 節點要連到的網址 */
  href?: string;
  label?: string;
}

export interface CanvasEdge {
  id: string;
  fromNode: string;
  toNode: string;
  fromSide?: 'top' | 'right' | 'bottom' | 'left';
  toSide?: 'top' | 'right' | 'bottom' | 'left';
  fromEnd?: 'none' | 'arrow';
  toEnd?: 'none' | 'arrow';
  color?: string;
  label?: string;
}

interface VaultPageBase {
  slug: string;
  vault: string;
  title: string;
  /** 從 vault 根目錄起算的資料夾路徑（不含檔名） */
  folders: string[];
  backlinks: VaultBacklink[];
}

export interface VaultNotePage extends VaultPageBase {
  kind: 'note';
  html: string;
  properties: VaultProperty[];
  headings: VaultHeading[];
}

export interface VaultCanvasPage extends VaultPageBase {
  kind: 'canvas';
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}

export type VaultPage = VaultNotePage | VaultCanvasPage;

function vaultHref(slug: string) {
  return `/vault/${encodeSlug(slug)}`;
}

function toSlug(relativePath: string) {
  return relativePath.split(path.sep).join('/');
}

/** 列出 vault 內所有檔案（相對 public/post 的路徑，含副檔名） */
function listVaultFiles(vault: string): string[] {
  const walk = (directory: string, relative: string): string[] => (
    fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      if (entry.name.startsWith('.')) return [];
      const childRelative = path.join(relative, entry.name);
      const childFull = path.join(directory, entry.name);
      return entry.isDirectory() ? walk(childFull, childRelative) : entry.isFile() ? [toSlug(childRelative)] : [];
    })
  );
  const root = path.join(postsDirectory, vault);
  return fs.existsSync(root) ? walk(root, vault) : [];
}

export function getVaultNames() {
  return VAULT_FOLDERS.filter((vault) => fs.existsSync(path.join(postsDirectory, vault)));
}

/** 所有可開啟的頁面（筆記與 Canvas，不含副檔名） */
export function getAllVaultPageSlugs(): string[] {
  return getVaultNames().flatMap((vault) => listVaultFiles(vault)
    .filter((file) => file.endsWith('.md') || file.endsWith('.canvas'))
    .map((file) => file.replace(/\.(md|canvas)$/, '')));
}

export function getVaultSummary(vault: string) {
  const files = listVaultFiles(vault);
  return {
    name: vault,
    href: vaultHref(vault),
    noteCount: files.filter((file) => file.endsWith('.md')).length,
    canvasCount: files.filter((file) => file.endsWith('.canvas')).length,
  };
}

/**
 * 檔案樹：資料夾在前、檔案在後，依自然排序（第2章 排在 第10章 前）
 */
export function getVaultTree(vault: string): VaultTreeNode[] {
  const root: VaultTreeNode = { name: vault, kind: 'folder', slug: vault, children: [] };

  listVaultFiles(vault).forEach((file) => {
    const parts = file.split('/').slice(1);
    let current = root;
    parts.forEach((part, index) => {
      const isLeaf = index === parts.length - 1;
      if (!isLeaf) {
        let folder = current.children!.find((child) => child.kind === 'folder' && child.name === part);
        if (!folder) {
          folder = { name: part, kind: 'folder', slug: `${current.slug}/${part}`, children: [] };
          current.children!.push(folder);
        }
        current = folder;
        return;
      }

      if (part.endsWith('.md')) {
        const slug = file.replace(/\.md$/, '');
        current.children!.push({ name: part.replace(/\.md$/, ''), kind: 'note', slug, href: vaultHref(slug) });
      } else if (part.endsWith('.canvas')) {
        const slug = file.replace(/\.canvas$/, '');
        current.children!.push({ name: part.replace(/\.canvas$/, ''), kind: 'canvas', slug, href: vaultHref(slug) });
      } else {
        current.children!.push({ name: part, kind: 'file', slug: file, href: `/post/${encodeSlug(file)}` });
      }
    });
  });

  const sortTree = (nodes: VaultTreeNode[]) => {
    nodes.sort((a, b) => {
      if ((a.kind === 'folder') !== (b.kind === 'folder')) return a.kind === 'folder' ? -1 : 1;
      return naturalCompare(a.name, b.name);
    });
    nodes.forEach((node) => node.children && sortTree(node.children));
  };
  sortTree(root.children!);
  return root.children!;
}

/* ---------- 反向連結 ---------- */

interface LinkSource {
  slug: string;
  isCanvas: boolean;
  text: string;
}

let backlinkIndexCache: Map<string, Map<string, string[]>> | undefined;

function readLinkSources(): LinkSource[] {
  return getVaultNames().flatMap((vault) => listVaultFiles(vault).flatMap((file): LinkSource[] => {
    const fullPath = path.join(postsDirectory, file);
    if (file.endsWith('.md')) {
      const { content } = parseFrontMatter(fs.readFileSync(fullPath, 'utf8'));
      return [{ slug: file.replace(/\.md$/, ''), isCanvas: false, text: content }];
    }
    if (file.endsWith('.canvas')) {
      try {
        const raw = JSON.parse(fs.readFileSync(fullPath, 'utf8')) as { nodes?: Array<{ type?: string; text?: string; file?: string }> };
        const text = (raw.nodes ?? []).map((node) => (
          node.type === 'text' ? node.text ?? '' : node.type === 'file' && node.file ? `[[${node.file.split('/').pop()}]]` : ''
        )).join('\n');
        return [{ slug: file.replace(/\.canvas$/, ''), isCanvas: true, text }];
      } catch {
        return [];
      }
    }
    return [];
  }));
}

function plainSnippet(line: string) {
  return line
    .replace(WIKI_LINK, (_, target: string, _heading: string | undefined, alias: string | undefined) => (alias ?? target.replace(/\.(md|canvas)$/, '')).trim())
    .replace(/^\s*(?:[-*+]|\d+\.|#{1,6}|>)\s*/, '')
    .replace(/[*_`]/g, '')
    .trim()
    .slice(0, 160);
}

/** 目標檔名 → (來源 slug → 出現該連結的句子) */
function getBacklinkIndex() {
  if (backlinkIndexCache) return backlinkIndexCache;
  const index = new Map<string, Map<string, string[]>>();

  readLinkSources().forEach((source) => {
    source.text.split('\n').forEach((line) => {
      for (const match of line.matchAll(WIKI_LINK)) {
        const target = match[1].trim().replace(/\.md$/, '');
        if (!index.has(target)) index.set(target, new Map());
        const sources = index.get(target)!;
        if (!sources.has(source.slug)) sources.set(source.slug, []);
        const snippet = plainSnippet(line);
        const snippets = sources.get(source.slug)!;
        if (snippet && !snippets.includes(snippet) && snippets.length < 3) snippets.push(snippet);
      }
    });
  });

  backlinkIndexCache = index;
  return index;
}

function getBacklinks(slug: string, isCanvas: boolean): VaultBacklink[] {
  const name = slug.split('/').pop()!;
  const sources = getBacklinkIndex().get(isCanvas ? `${name}.canvas` : name);
  if (!sources) return [];

  return Array.from(sources.entries())
    .filter(([sourceSlug]) => sourceSlug !== slug)
    .map(([sourceSlug, snippets]) => ({
      slug: sourceSlug,
      title: sourceSlug.split('/').pop()!,
      folder: sourceSlug.split('/').slice(1, -1).join(' / '),
      href: vaultHref(sourceSlug),
      snippets,
    }))
    .sort((a, b) => naturalCompare(a.slug, b.slug));
}

/* ---------- 筆記 ---------- */

function stripTags(html: string) {
  return html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
}

/** 幫標題加上 id，並回傳大綱 */
function addHeadingIds(html: string) {
  const headings: VaultHeading[] = [];
  const used = new Map<string, number>();

  const withIds = html.replace(/<h([1-6])>([\s\S]*?)<\/h\1>/g, (_, level: string, inner: string) => {
    const text = stripTags(inner);
    let id = headingAnchor(text) || 'heading';
    const count = (used.get(id) ?? 0) + 1;
    used.set(id, count);
    if (count > 1) id = `${id}-${count}`;
    headings.push({ id, text, level: Number(level) });
    return `<h${level} id="${id.replace(/"/g, '&quot;')}">${inner}</h${level}>`;
  });

  return { html: withIds, headings };
}

function toProperties(data: Record<string, unknown>): VaultProperty[] {
  return Object.entries(data).map(([key, value]) => {
    const values = Array.isArray(value) ? value.map(String) : value == null ? [] : [String(value)];
    return { key, values, isTags: key === 'tags' || key === 'tag' || key === 'aliases' };
  });
}

function getFilePath(slug: string, extension: '.md' | '.canvas') {
  const fullPath = path.resolve(postsDirectory, `${slug}${extension}`);
  const root = `${path.resolve(postsDirectory)}${path.sep}`;
  return fullPath.startsWith(root) && fs.existsSync(fullPath) ? fullPath : undefined;
}

function getCanvasNodes(raw: { nodes?: Array<Record<string, unknown>> }): CanvasNode[] {
  return (raw.nodes ?? []).map((node) => {
    const base = {
      id: String(node.id),
      type: node.type as CanvasNode['type'],
      x: Number(node.x),
      y: Number(node.y),
      width: Number(node.width),
      height: Number(node.height),
      color: typeof node.color === 'string' ? node.color : undefined,
    };

    if (node.type === 'text') {
      return { ...base, html: renderMarkdown(replaceWikiLinksOutsideCode(String(node.text ?? ''))) };
    }
    if (node.type === 'file') {
      const fileName = String(node.file ?? '').split('/').pop() ?? '';
      return { ...base, href: resolveWikiLink(fileName), label: fileName.replace(/\.(md|canvas)$/, '') };
    }
    if (node.type === 'link') {
      return { ...base, href: String(node.url ?? ''), label: String(node.url ?? '') };
    }
    return { ...base, label: typeof node.label === 'string' ? node.label : undefined };
  });
}

/**
 * 讀取 vault 裡的一個頁面（筆記或 Canvas）。slug 不含副檔名。
 */
export function getVaultPage(rawSlug: string): VaultPage | undefined {
  const slug = decodeURIComponent(rawSlug).replace(/\\/g, '/');
  const [vault, ...rest] = slug.split('/');
  if (!VAULT_FOLDERS.includes(vault)) return undefined;

  const base = {
    slug,
    vault,
    title: slug.split('/').pop()!,
    folders: rest.slice(0, -1),
  };

  const notePath = getFilePath(slug, '.md');
  if (notePath) {
    const { data, content } = parseFrontMatter(fs.readFileSync(notePath, 'utf8'));
    // Obsidian 會把檔名當標題顯示；內文第一行若是同名的 # 標題就省略，避免重複
    const body = content.replace(/^\s*#\s+(.+)\r?\n/, (line, heading: string) => (heading.trim() === base.title ? '' : line));
    const { html, headings } = addHeadingIds(renderMarkdown(replaceWikiLinksOutsideCode(body)));
    return {
      ...base,
      kind: 'note',
      html,
      headings,
      properties: toProperties(data),
      backlinks: getBacklinks(slug, false),
    };
  }

  const canvasPath = getFilePath(slug, '.canvas');
  if (canvasPath) {
    const raw = JSON.parse(fs.readFileSync(canvasPath, 'utf8')) as { nodes?: Array<Record<string, unknown>>; edges?: CanvasEdge[] };
    return {
      ...base,
      kind: 'canvas',
      nodes: getCanvasNodes(raw),
      edges: raw.edges ?? [],
      backlinks: getBacklinks(slug, true),
    };
  }

  return undefined;
}
