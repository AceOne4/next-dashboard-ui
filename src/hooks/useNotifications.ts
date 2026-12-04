import { getPusherClient } from "@/lib/pusher";
import { getStudentById, getTeacherById } from "@/lib/service-data";
import { useEffect } from "react";
import type { Channel } from "pusher-js";

const toId = (value: any): string => String(value?._id ?? value);

async function fetchClassIds(role: string, userId: string): Promise<string[]> {
  switch (role) {
    case "student": {
      const student = await getStudentById(userId);
      return student?.class ? [toId(student.class)] : [];
    }
    case "teacher": {
      const teacher = await getTeacherById(userId);
      return (teacher?.classes ?? []).map(toId);
    }
    default:
      // admins and parents have no class-specific channels (yet)
      return [];
  }
}

const usePusherNotifications = (
  userId: string,
  role: string,
  setNotifications: React.Dispatch<React.SetStateAction<TNotification[]>>
) => {
  useEffect(() => {
    if (!userId) return;

    const pusher = getPusherClient();
    const channels: Channel[] = [];
    let cancelled = false;

    const push = (data: TNotification) =>
      setNotifications((prev) => [data, ...prev]);

    const listen = (name: string, event: string) => {
      const channel = pusher.subscribe(name);
      channel.bind(event, push);
      channels.push(channel);
    };

    // School-wide, public channels
    listen("general-announcement", "new-general-announcement");
    listen("general-event", "new-general-event");
    // This user's private channel (authorized by /api/pusher/auth)
    listen(`private-message-${userId}`, "new-private-message");

    fetchClassIds(role, userId)
      .then((classIds) => {
        if (cancelled) return; // component unmounted while we were fetching
        for (const classId of classIds) {
          listen(`private-class-${classId}-announcement`, "new-announcement");
          listen(`private-class-${classId}-event`, "new-event");
          listen(`private-class-${classId}-message`, "new-message");
        }
      })
      .catch((error) => console.error("Failed to load notification channels:", error));

    // Returned directly from the effect so React actually runs it on unmount
    // (previously it was returned from an inner async function and ignored).
    return () => {
      cancelled = true;
      for (const channel of channels) {
        channel.unbind_all();
        pusher.unsubscribe(channel.name);
      }
    };
  }, [role, userId, setNotifications]);
};

export default usePusherNotifications;
