'use client';

import type { ReactNode } from 'react';
import { useLanguage } from '@/app/providers';

interface LocalizedProps {
  zh: ReactNode;
  /** 英文版內容；沒有提供時，EN 模式也顯示中文 */
  en?: ReactNode;
}

/**
 * 依使用者選的語言（中 / EN）顯示對應內容
 */
export default function Localized({ zh, en }: LocalizedProps) {
  const { language } = useLanguage();
  return <>{language === 'en' && en !== undefined ? en : zh}</>;
}
