/**
 * Shared types and utilities (can be used in both server and client)
 */

export interface Post {
  slug: string;
  title: string;
  date: string;
  description: string;
  tags: string[];
  published: boolean;
  showInHomePage: boolean;
  content: string;
  readingTime: number;
  category?: string;
  image?: string;
}

export interface PostMetadata {
  slug: string;
  title: string;
  date: string;
  description: string;
  /** 英文版的標題與摘要（有英文翻譯的文章才有） */
  en?: { title: string; description: string };
  tags: string[];
  published: boolean;
  showInHomePage: boolean;
  readingTime: number;
  category?: string;
  image?: string;
}

/**
 * Format date to readable zh-TW format (e.g., "2025年1月15日")
 */
export function formatDate(dateString: string): string {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(dateString);
  if (!match) return dateString;

  const [, year, month, day] = match;
  return `${year}年${Number(month)}月${Number(day)}日`;
}

/**
 * 依目前語言取得文章標題與摘要：EN 模式且有英文版時用英文
 */
export function localizePost<T extends { title: string; description: string; en?: { title: string; description: string } }>(
  post: T,
  isEnglish: boolean,
): { title: string; description: string } {
  return isEnglish && post.en ? post.en : { title: post.title, description: post.description };
}
