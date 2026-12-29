import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

// Show a browser notification when a pending Analysis finishes with the tab in the background, since in the foreground the page updates itself.
export function useCompletionNotification(id: string, status: string): void {
  const t = useTranslations('notification');
  const previousStatus = useRef(status);

  useEffect(() => {
    const previous = previousStatus.current;
    previousStatus.current = status;

    if (previous !== 'pending') return;
    if (status !== 'done' && status !== 'failed') return;
    if (!notificationsSupported() || Notification.permission !== 'granted') {
      return;
    }
    if (document.visibilityState !== 'hidden') return;

    const notification = new Notification(t(`${status}Title`), {
      body: t(`${status}Text`),
      icon: '/images/logo-192x192.png',
      tag: `veritrust-analysis-${id}`,
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  }, [id, status, t]);
}
