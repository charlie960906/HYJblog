import { notFound } from 'next/navigation';
import { getAllVaultPageSlugs, getVaultPage } from '@/lib/vault';
import VaultPageView from '@/components/vault/VaultPageView';

interface VaultNoteProps {
  params: Promise<{ vault: string; path: string[] }>;
}

export async function generateStaticParams({ params }: { params: { vault: string } }) {
  const vault = decodeURIComponent(params.vault);
  const encoded = params.vault !== vault;

  return getAllVaultPageSlugs()
    .filter((slug) => slug.split('/')[0] === vault)
    .map((slug) => {
      const segments = slug.split('/').slice(1);
      return { path: encoded ? segments.map(encodeURIComponent) : segments };
    });
}

function loadPage(vault: string, path: string[]) {
  return getVaultPage([vault, ...path].map((segment) => decodeURIComponent(segment)).join('/'));
}

export async function generateMetadata({ params }: VaultNoteProps) {
  const { vault, path } = await params;
  const page = loadPage(vault, path);
  return { title: page ? `${page.title} - ${page.vault}` : 'Not Found' };
}

export default async function VaultNote({ params }: VaultNoteProps) {
  const { vault, path } = await params;
  const page = loadPage(vault, path);
  if (!page) notFound();

  return <VaultPageView key={page.slug} page={page} />;
}
