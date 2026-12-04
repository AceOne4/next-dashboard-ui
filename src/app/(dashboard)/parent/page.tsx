import Annocements from "@/components/Annocements";
import BigCalendar from "@/components/BigCalendar";
import ScheduleSwitcher from "@/components/student/StudentSwitcher";
import { requireUser, guardPage } from "@/lib/authz";
import { getAnnouncements, getParentById } from "@/lib/queries";
import { notFound } from "next/navigation";
import React from "react";

export default async function page() {
  const user = await guardPage(() => requireUser(["parent"]));
  const [announcements, parent] = await Promise.all([
    getAnnouncements(),
    getParentById(user.id),
  ]);
  if (!parent) notFound();
  return (
    <div className="flex-1 p-4 flex gap-4 flex-col xl:flex-row">
      {/* LEFT */}
      <div className="w-full xl:w-2/3">
        <div className="h-full bg-white p-4 rounded-md">
          <ScheduleSwitcher students={parent.students} />
        </div>
      </div>
      {/* RIGHT */}
      <div className="w-full xl:w-1/3 flex flex-col gap-8">
        <Annocements announcemtnts={announcements.items} />
      </div>
    </div>
  );
}
