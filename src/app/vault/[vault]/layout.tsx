import { notFound } from 'next/navigation';
import { getVaultNames, getVaultTree } from '@/lib/vault';
import VaultShell from '@/components/vault/VaultShell';

interface VaultLayoutProps {
  children: React.ReactNode;
  params: Promise<{ vault: string }>;
}

export async function generateStaticParams() {
  // 與文章頁相同：同時產生中文原字與 URL 編碼兩種路徑，靜態主機都找得到
  return getVaultNames().flatMap((vault) => {
    const encoded = encodeURIComponent(vault);
    return encoded === vault ? [{ vault }] : [{ vault }, { vault: encoded }];
  });
}

export default async function VaultLayout({ children, params }: VaultLayoutProps) {
  const { vault: rawVault } = await params;
  const vault = decodeURIComponent(rawVault);
  if (!getVaultNames().includes(vault)) notFound();

  return (
    <main id="main-content" className="w-full">
      <VaultShell vault={vault} tree={getVaultTree(vault)}>
        {children}
      </VaultShell>
    </main>
  );
}
