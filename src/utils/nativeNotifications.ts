import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import {
  getAfternoonSecondRouteMessage,
  getHumorousMessage,
  getNoonAchievementMessage,
} from './storage';

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export async function syncOfflineDailyNotifications(
  notifyEnabled: boolean,
  notifyHour: number,
  monthRoutes: number,
  monthGross: number,
  routeValue: number
): Promise<boolean> {
  if (!isNativeApp()) return false;

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      if (req.display !== 'granted') return false;
    }

    // Clear previous 7-day batch (IDs 9000..9020)
    const idsToCancel = Array.from({ length: 21 }, (_, idx) => ({ id: 9000 + idx }));
    await LocalNotifications.cancel({ notifications: idsToCancel });

    if (!notifyEnabled) return true;

    const notifications: LocalNotificationSchema[] = [];
    const now = new Date();

    // Schedule 7 days ahead with varied humorous messages for each day
    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
      const dateStr = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(target.getDate()).padStart(2, '0')}`;

      const at9 = new Date(
        target.getFullYear(),
        target.getMonth(),
        target.getDate(),
        notifyHour,
        0,
        0
      );
      if (at9 > now) {
        notifications.push({
          id: 9000 + dayOffset * 3,
          title: 'Zolva Driver MEI • Bom dia!',
          body: getHumorousMessage(dateStr),
          schedule: { at: at9, allowWhileIdle: true },
        });
      }

      const at12 = new Date(target.getFullYear(), target.getMonth(), target.getDate(), 12, 0, 0);
      if (at12 > now) {
        notifications.push({
          id: 9000 + dayOffset * 3 + 1,
          title: 'Zolva Driver MEI • 12:00 Conquista',
          body: getNoonAchievementMessage(monthRoutes, monthGross, routeValue),
          schedule: { at: at12, allowWhileIdle: true },
        });
      }

      const at1530 = new Date(target.getFullYear(), target.getMonth(), target.getDate(), 15, 30, 0);
      if (at1530 > now) {
        notifications.push({
          id: 9000 + dayOffset * 3 + 2,
          title: 'Zolva Driver MEI • 15:30 Segundinha!',
          body: getAfternoonSecondRouteMessage(routeValue),
          schedule: { at: at1530, allowWhileIdle: true },
        });
      }
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }

    return true;
  } catch {
    return false;
  }
}
