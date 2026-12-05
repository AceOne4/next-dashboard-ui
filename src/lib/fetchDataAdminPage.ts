import { Student } from "@/models";
import dbConnect from "@/lib/mongoDB";
import { getAnnouncements, getEvents, listAll } from "@/lib/queries";

export { processAttendance } from "@/lib/attendance";

// Data for the admin dashboard. Reads MongoDB directly (server only).
export async function fetchAllData() {
  await dbConnect();
  const [
    teachers,
    students,
    parents,
    admins,
    femaleCount,
    attendance,
    events,
    announcements,
  ] = await Promise.all([
    listAll("teacher", { limit: 1 }), // only the counts are used
    listAll("student", { limit: 1 }),
    listAll("parent", { limit: 1 }),
    listAll("admin", { limit: 1 }),
    Student.countDocuments({ sex: "female" }),
    listAll("attendance", { limit: 1000 }),
    getEvents({ limit: 1000 }),
    getAnnouncements({ limit: 1000 }),
  ]);

  return {
    teachers,
    students,
    parents,
    admins,
    femaleCount,
    attendance,
    events,
    announcements,
  };
}
