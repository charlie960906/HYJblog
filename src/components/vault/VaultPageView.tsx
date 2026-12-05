'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import type { VaultBacklink, VaultHeading, VaultPage } from '@/lib/vault';
import { useVaultShell } from './VaultShell';
import { ArrowIcon, LinkIcon, ListIcon, SidebarIcon, SidebarRightIcon, TagIcon, TextIcon } from './icons';

const CanvasViewer = dynamic(() => import('@/components/CanvasViewer'), { ssr: false });

type PanelTab = 'backlinks' | 'outline';
const PANEL_KEY = 'vault-right-panel';

function Backlinks({ backlinks }: { backlinks: VaultBacklink[] }) {
  if (backlinks.length === 0) {
    return <p className="vault-muted px-1 text-sm">沒有其他筆記連到這裡</p>;
  }
  return (
    <ul className="space-y-1">
      {backlinks.map((link) => (
        <li key={link.slug}>
          <Link href={link.href} className="vault-backlink">
            <span className="vault-backlink-title">{link.title}</span>
            {link.folder && <span className="vault-muted block truncate text-xs">{link.folder}</span>}
            {link.snippets.map((snippet) => (
              <span key={snippet} className="vault-backlink-snippet">{snippet}</span>
            ))}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Outline({ headings }: { headings: VaultHeading[] }) {
  if (headings.length === 0) {
    return <p className="vault-muted px-1 text-sm">這份筆記沒有標題</p>;
  }
  const minLevel = Math.min(...headings.map((heading) => heading.level));
  return (
    <ul className="space-y-px">
      {headings.map((heading) => (
        <li key={heading.id}>
          <a
            href={`#${encodeURIComponent(heading.id)}`}
            className="vault-outline-item"
            style={{ paddingLeft: `${(heading.level - minLevel) * 14 + 8}px` }}
            onClick={(event) => {
              event.preventDefault();
              document.getElementById(heading.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              history.replaceState(null, '', `#${encodeURIComponent(heading.id)}`);
            }}
          >
            {heading.text}
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function VaultPageView({ page }: { page: VaultPage }) {
  const router = useRouter();
  const { toggleLeft } = useVaultShell();
  const [rightOpen, setRightOpen] = useState(true);
  const [tab, setTab] = useState<PanelTab>('backlinks');

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PANEL_KEY) ?? 'null') as { open?: boolean; tab?: PanelTab } | null;
      if (saved?.open === false) setRightOpen(false);
      if (saved?.tab) setTab(saved.tab);
    } catch { /* ignore */ }
  }, []);

  const updatePanel = (next: { open?: boolean; tab?: PanelTab }) => {
    const value = { open: next.open ?? rightOpen, tab: next.tab ?? tab };
    setRightOpen(value.open);
    setTab(value.tab);
    try {
      localStorage.setItem(PANEL_KEY, JSON.stringify(value));
    } catch { /* ignore */ }
  };

  const crumbs = [page.vault, ...page.folders];
  const isNote = page.kind === 'note';

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        {/* 檢視標頭：像 Obsidian 的分頁標頭 */}
        <header className="vault-view-header">
          <div className="flex items-center gap-0.5">
            <button type="button" className="vault-icon-button" onClick={toggleLeft} aria-label="切換檔案側欄" title="切換檔案側欄">
              <SidebarIcon />
            </button>
            <button type="button" className="vault-icon-button hidden sm:inline-flex" onClick={() => router.back()} aria-label="上一頁" title="上一頁">
              <ArrowIcon direction="left" />
            </button>
            <button type="button" className="vault-icon-button hidden sm:inline-flex" onClick={() => router.forward()} aria-label="下一頁" title="下一頁">
              <ArrowIcon direction="right" />
            </button>
          </div>

          <nav className="vault-breadcrumb" aria-label="檔案路徑">
            {crumbs.map((crumb) => (
              <span key={crumb} className="vault-muted hidden md:inline">
                {crumb}
                <span className="mx-1.5 opacity-60">/</span>
              </span>
            ))}
            <span className="vault-breadcrumb-current">{page.title}</span>
          </nav>

          <button
            type="button"
            className="vault-icon-button hidden xl:inline-flex"
            onClick={() => updatePanel({ open: !rightOpen })}
            aria-label="切換右側欄"
            title="大綱與反向連結"
          >
            <SidebarRightIcon />
          </button>
        </header>

        {isNote ? (
          <div className="vault-scroll min-h-0 flex-1 overflow-y-auto">
            <article className="vault-note mx-auto w-full max-w-[720px] px-5 sm:px-10 pt-8 pb-24">
              <h1 className="vault-inline-title">{page.title}</h1>

              {page.properties.length > 0 && (
                <section className="vault-properties" aria-label="屬性">
                  <div className="vault-properties-heading">屬性</div>
                  {page.properties.map((property) => (
                    <div key={property.key} className="vault-property">
                      <div className="vault-property-key">
                        {property.isTags ? <TagIcon /> : <TextIcon />}
                        <span>{property.key}</span>
                      </div>
                      <div className="vault-property-value">
                        {property.isTags
                          ? property.values.map((value) => <span key={value} className="vault-tag">{value}</span>)
                          : property.values.join(', ')}
                      </div>
                    </div>
                  ))}
                </section>
              )}

              <div className="vault-markdown" dangerouslySetInnerHTML={{ __html: page.html }} />

              {/* 窄螢幕沒有右側欄時，反向連結放在文末 */}
              <section className="vault-inline-backlinks xl:hidden">
                <h2 className="vault-panel-heading"><LinkIcon /> 反向連結</h2>
                <Backlinks backlinks={page.backlinks} />
              </section>
            </article>
          </div>
        ) : (
          <div className="relative min-h-0 flex-1">
            <CanvasViewer title={page.title} nodes={page.nodes} edges={page.edges} />
          </div>
        )}
      </div>

      {rightOpen && (
        <aside className="vault-right-panel hidden xl:flex w-[280px] shrink-0 flex-col">
          <div className="vault-panel-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'backlinks'} className="vault-panel-tab" onClick={() => updatePanel({ tab: 'backlinks' })}>
              <LinkIcon /> 反向連結
            </button>
            {isNote && (
              <button type="button" role="tab" aria-selected={tab === 'outline'} className="vault-panel-tab" onClick={() => updatePanel({ tab: 'outline' })}>
                <ListIcon /> 大綱
              </button>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {tab === 'outline' && isNote ? (
              <Outline headings={page.headings} />
            ) : (
              <>
                <div className="vault-muted mb-2 px-1 text-xs">{page.backlinks.length} 個連到「{page.title}」的檔案</div>
                <Backlinks backlinks={page.backlinks} />
              </>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
