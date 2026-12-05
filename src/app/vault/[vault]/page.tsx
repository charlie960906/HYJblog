import { notFound } from 'next/navigation';
import { getVaultPage } from '@/lib/vault';
import VaultPageView from '@/components/vault/VaultPageView';

interface VaultHomeProps {
  params: Promise<{ vault: string }>;
}

export async function generateMetadata({ params }: VaultHomeProps) {
  const vault = decodeURIComponent((await params).vault);
  return { title: `${vault} - 筆記庫`, description: `${vault} 的 Obsidian 筆記` };
}

/** 筆記庫首頁：顯示與資料夾同名的筆記（例如 會計知識/會計知識.md） */
export default async function VaultHome({ params }: VaultHomeProps) {
  const vault = decodeURIComponent((await params).vault);
  const page = getVaultPage(`${vault}/${vault}`);
  if (!page) notFound();

  return <VaultPageView key={page.slug} page={page} />;
}
