import Link from "next/link";
import AttendanceTaker from "@/components/attendance/AttendanceTaker";
import { guardPage, requireUser } from "@/lib/authz";
import dbConnect from "@/lib/mongoDB";
import { Lesson } from "@/models";

export const dynamic = "force-dynamic";

export default async function TakeAttendancePage() {
  const user = await guardPage(() => requireUser(["teacher", "admin"]));

  await dbConnect();
  const lessons = await Lesson.find(user.role === "teacher" ? { teacher: user.id } : {})
    .select("name day class")
    .populate("class", "name")
    .sort({ name: 1 })
    .lean();

  const options = lessons.map((l: any) => ({
    value: String(l._id),
    label: `${l.name}${l.class?.name ? ` – ${l.class.name}` : ""}${l.day ? ` (${l.day})` : ""}`,
  }));

  return (
    <div className="flex-1 bg-white p-4 rounded-md m-4 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Take attendance</h1>
        <Link href="/list/attendance" className="text-sm text-gray-500 underline">
          Back to attendance list
        </Link>
      </div>
      <AttendanceTaker lessons={options} />
    </div>
  );
}
