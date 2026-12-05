'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { VaultTreeNode } from '@/lib/vault';
import { ChevronIcon, CloseIcon, SearchIcon, CollapseAllIcon } from './icons';

interface VaultShellContextValue {
  toggleLeft: () => void;
  leftOpen: boolean;
}

const VaultShellContext = createContext<VaultShellContextValue>({ toggleLeft: () => {}, leftOpen: true });
export const useVaultShell = () => useContext(VaultShellContext);

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** 由目前網址算出要展開的資料夾 */
function ancestorsOf(slug: string) {
  const parts = slug.split('/');
  return parts.slice(1, -1).map((_, index) => parts.slice(0, index + 2).join('/'));
}

function flatten(nodes: VaultTreeNode[]): VaultTreeNode[] {
  return nodes.flatMap((node) => (node.children ? flatten(node.children) : [node]));
}

function extensionBadge(node: VaultTreeNode) {
  if (node.kind === 'canvas') return 'CANVAS';
  if (node.kind === 'file') return node.name.split('.').pop()?.toUpperCase();
  return undefined;
}

function displayName(node: VaultTreeNode) {
  return node.kind === 'file' ? node.name.replace(/\.[^.]+$/, '') : node.name;
}

interface TreeProps {
  nodes: VaultTreeNode[];
  depth: number;
  activeSlug: string;
  openFolders: Set<string>;
  onToggleFolder: (slug: string) => void;
}

function Tree({ nodes, depth, activeSlug, openFolders, onToggleFolder }: TreeProps) {
  return (
    <ul role={depth === 0 ? 'tree' : 'group'} className="vault-tree">
      {nodes.map((node) => {
        const indent = { paddingLeft: `${depth * 18 + 10}px` };

        if (node.kind === 'folder') {
          const open = openFolders.has(node.slug);
          return (
            <li key={node.slug} role="treeitem" aria-expanded={open} className="relative">
              <button type="button" className="vault-tree-item vault-tree-folder" style={indent} onClick={() => onToggleFolder(node.slug)}>
                <ChevronIcon className={`vault-tree-chevron ${open ? '' : '-rotate-90'}`} />
                <span className="truncate">{node.name}</span>
              </button>
              {open && node.children && (
                <div className="relative">
                  <span className="vault-tree-guide" style={{ left: `${depth * 18 + 17}px` }} aria-hidden="true" />
                  <Tree nodes={node.children} depth={depth + 1} activeSlug={activeSlug} openFolders={openFolders} onToggleFolder={onToggleFolder} />
                </div>
              )}
            </li>
          );
        }

        const active = node.slug === activeSlug;
        const badge = extensionBadge(node);
        const content = (
          <>
            <span className="truncate">{displayName(node)}</span>
            {badge && <span className="vault-tree-badge">{badge}</span>}
          </>
        );

        return (
          <li key={node.slug} role="treeitem" aria-selected={active}>
            {node.kind === 'file' ? (
              <a href={node.href} download className="vault-tree-item vault-tree-file" style={{ paddingLeft: `${depth * 18 + 28}px` }}>
                {content}
              </a>
            ) : (
              <Link
                href={node.href!}
                className={`vault-tree-item vault-tree-file ${active ? 'is-active' : ''}`}
                style={{ paddingLeft: `${depth * 18 + 28}px` }}
                aria-current={active ? 'page' : undefined}
                data-active={active || undefined}
              >
                {content}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

interface VaultShellProps {
  vault: string;
  tree: VaultTreeNode[];
  children: React.ReactNode;
}

export default function VaultShell({ vault, tree, children }: VaultShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const activeSlug = useMemo(() => {
    const slug = safeDecode(pathname ?? '').replace(/^\/vault\//, '').replace(/\/$/, '');
    // vault 根目錄顯示同名的首頁筆記
    return slug === vault ? `${vault}/${vault}` : slug;
  }, [pathname, vault]);

  const storageKey = `vault-open-folders:${vault}`;
  const [openFolders, setOpenFolders] = useState<Set<string>>(() => new Set(ancestorsOf(activeSlug)));
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState('');
  const sidebarRef = useRef<HTMLDivElement>(null);

  // 記住展開的資料夾
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as string[];
      if (saved.length) setOpenFolders((current) => new Set([...saved, ...current]));
    } catch { /* ignore */ }
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(Array.from(openFolders)));
    } catch { /* ignore */ }
  }, [openFolders, storageKey]);

  // 換頁時：展開所在資料夾、關閉手機抽屜、把目前檔案捲進畫面
  useEffect(() => {
    setOpenFolders((current) => {
      const missing = ancestorsOf(activeSlug).filter((slug) => !current.has(slug));
      return missing.length ? new Set([...current, ...missing]) : current;
    });
    setMobileOpen(false);
    requestAnimationFrame(() => {
      sidebarRef.current?.querySelector('[data-active]')?.scrollIntoView({ block: 'nearest' });
    });
  }, [activeSlug]);

  const toggleFolder = useCallback((slug: string) => {
    setOpenFolders((current) => {
      const next = new Set(current);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }, []);

  const toggleLeft = useCallback(() => {
    if (window.matchMedia('(min-width: 1024px)').matches) setDesktopOpen((open) => !open);
    else setMobileOpen((open) => !open);
  }, []);

  const results = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return [];
    return flatten(tree).filter((node) => node.name.toLowerCase().includes(keyword)).slice(0, 80);
  }, [query, tree]);

  // 筆記裡的站內連結用前端路由切換，側欄狀態不會重置（跟 Obsidian 一樣即時）
  const onClick = (event: React.MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = (event.target as HTMLElement).closest('a');
    if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
    const href = anchor.getAttribute('href');
    if (!href || !href.startsWith('/') || href.startsWith('/post/')) return;
    event.preventDefault();
    router.push(href);
  };

  const sidebar = (
    <div ref={sidebarRef} className="vault-sidebar flex h-full w-[272px] flex-col">
      <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
        <Link href={`/vault/${encodeURIComponent(vault)}`} className="vault-sidebar-title truncate">
          {vault}
        </Link>
        <div className="flex items-center gap-0.5">
          <button type="button" className="vault-icon-button" onClick={() => setOpenFolders(new Set())} aria-label="全部收合" title="全部收合">
            <CollapseAllIcon />
          </button>
          <button type="button" className="vault-icon-button lg:hidden" onClick={() => setMobileOpen(false)} aria-label="關閉側欄">
            <CloseIcon />
          </button>
        </div>
      </div>

      <label className="vault-search mx-3 mb-2">
        <SearchIcon />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜尋檔案名稱…"
          aria-label="搜尋檔案名稱"
        />
      </label>

      <nav className="min-h-0 flex-1 overflow-y-auto pb-6" aria-label={`${vault} 檔案`}>
        {query.trim() ? (
          results.length ? (
            <ul className="vault-tree">
              {results.map((node) => (
                <li key={node.slug}>
                  <a
                    href={node.href}
                    download={node.kind === 'file' ? '' : undefined}
                    className={`vault-tree-item vault-tree-file flex-col !items-start !gap-0 ${node.slug === activeSlug ? 'is-active' : ''}`}
                    style={{ paddingLeft: '14px' }}
                  >
                    <span className="flex w-full items-center gap-2">
                      <span className="truncate">{displayName(node)}</span>
                      {extensionBadge(node) && <span className="vault-tree-badge">{extensionBadge(node)}</span>}
                    </span>
                    <span className="vault-muted truncate text-xs w-full">{node.slug.split('/').slice(1, -1).join(' / ') || vault}</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="vault-muted px-4 py-2 text-sm">找不到符合的檔案</p>
          )
        ) : (
          <Tree nodes={tree} depth={0} activeSlug={activeSlug} openFolders={openFolders} onToggleFolder={toggleFolder} />
        )}
      </nav>
    </div>
  );

  return (
    <VaultShellContext.Provider value={{ toggleLeft, leftOpen: desktopOpen }}>
      <div className="vault flex h-[calc(100svh-65px)] w-full overflow-hidden" onClick={onClick}>
        {/* 桌機：固定側欄 */}
        <aside className={`vault-sidebar-wrap hidden lg:block shrink-0 overflow-hidden transition-[width] duration-200 ${desktopOpen ? 'w-[272px]' : 'w-0 border-r-0'}`}>
          {sidebar}
        </aside>

        {/* 手機 / 平板：抽屜 */}
        <div className={`lg:hidden fixed inset-0 z-40 ${mobileOpen ? '' : 'pointer-events-none'}`} aria-hidden={!mobileOpen}>
          <div className={`absolute inset-0 bg-black/40 transition-opacity ${mobileOpen ? 'opacity-100' : 'opacity-0'}`} onClick={() => setMobileOpen(false)} />
          <aside className={`vault-sidebar-wrap absolute inset-y-0 left-0 shadow-xl transition-transform duration-200 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
            {sidebar}
          </aside>
        </div>

        <section className="vault-main relative flex min-w-0 flex-1 flex-col">
          {children}
        </section>
      </div>
    </VaultShellContext.Provider>
  );
}

