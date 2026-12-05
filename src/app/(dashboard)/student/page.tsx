import Annocements from "@/components/Annocements";
import BigCalendar from "@/components/BigCalendar";
import EventCalendar from "@/components/events/EventCalendar";
import { requireUser, guardPage } from "@/lib/authz";
import { getAnnouncements, getEvents, getStudentById } from "@/lib/queries";
import { notFound } from "next/navigation";
import React from "react";

async function page() {
  const user = await guardPage(() => requireUser(["student"]));
  const [announcements, events, student] = await Promise.all([
    getAnnouncements(),
    getEvents(),
    getStudentById(user.id) as Promise<TStudent | null>,
  ]);
  if (!student) notFound();

  return (
    <div className="flex flex-col gap-4 p-4 xl:flex-row">
      {/* left */}
      <div className="w-full xl:w-2/3">
        <div className=" h-full bg-white p-4 rounded-md">
          <h1 className="text-xl font-semibold">
            Schedule ({(student.class as TClass).name})
          </h1>
          <BigCalendar person={student} />
        </div>
      </div>
      {/* right */}
      <div className="w-full xl:w-1/3 flex flex-col gap-8">
        <EventCalendar events={events.items} />
        <Annocements announcemtnts={announcements.items} />
      </div>
    </div>
  );
}

export default page;
