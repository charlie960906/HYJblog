import { getSortedPostsData, getAllCategories } from '@/lib/posts';
import { getVaultNames, getVaultSummary } from '@/lib/vault';
import FolderClient from './client';

export const metadata = {
  title: '文章分類 - HYJBLOG',
  description: '按分類瀏覽部落格文章',
};

export default function FolderArchive() {
  const allPosts = getSortedPostsData();
  const categories = getAllCategories();
  const vaults = getVaultNames().map(getVaultSummary);

  return (
    <main id="main-content" className="min-h-[100svh] pt-24 md:pt-28 pb-16 px-4 sm:px-6 lg:px-8 overflow-x-hidden">
      <div className="mx-auto max-w-4xl w-full min-w-0">
        <FolderClient allPosts={allPosts} categories={categories} vaults={vaults} />
      </div>
    </main>
  );
}