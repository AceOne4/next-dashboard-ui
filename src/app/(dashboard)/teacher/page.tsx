import Annocements from "@/components/Annocements";
import BigCalendar from "@/components/BigCalendar";
import { requireUser, guardPage } from "@/lib/authz";
import { getAnnouncements, getTeacherById } from "@/lib/queries";
import { notFound } from "next/navigation";
import React from "react";

export default async function page() {
  const user = await guardPage(() => requireUser(["teacher"]));
  const [announcements, teacher] = await Promise.all([
    getAnnouncements(),
    getTeacherById(user.id),
  ]);
  if (!teacher) notFound();

  return (
    <div className="flex-1 p-4 flex gap-4 flex-col xl:flex-row h-full ">
      {/* LEFT */}
      <div className="w-full xl:w-2/3">
        <div className="h-full bg-white p-4 rounded-md">
          <h1 className="text-xl font-semibold">Schedule </h1>
          <BigCalendar person={teacher} />
        </div>
      </div>
      {/* RIGHT */}
      <div className="w-full xl:w-1/3 flex flex-col gap-8">
        <Annocements announcemtnts={announcements.items} />
      </div>
    </div>
  );
}
