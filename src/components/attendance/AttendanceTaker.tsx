"use client";

import { useEffect, useState, useTransition } from "react";
import {
  loadAttendanceSheet,
  saveAttendanceSheet,
  type SheetRow,
} from "@/lib/crud/attendance-actions";
import { announceDataChanged } from "@/lib/crud/events";

type LessonOption = { value: string; label: string };

const today = () => new Date().toISOString().slice(0, 10);

export default function AttendanceTaker({ lessons }: { lessons: LessonOption[] }) {
  const [lessonId, setLessonId] = useState(lessons[0]?.value ?? "");
  const [date, setDate] = useState(today());
  const [rows, setRows] = useState<(SheetRow & { present: boolean })[]>([]);
  const [heading, setHeading] = useState("");
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, startSaving] = useTransition();

  useEffect(() => {
    if (!lessonId || !date) return;
    let active = true;
    setLoading(true);
    setMessage(null);
    loadAttendanceSheet(lessonId, date).then((result) => {
      if (!active) return;
      setLoading(false);
      if (!result.ok) {
        setRows([]);
        setMessage({ kind: "error", text: result.error });
        return;
      }
      setHeading(`${result.lessonName} · ${result.className}`);
      // Students without a record yet default to present.
      setRows(result.rows.map((r) => ({ ...r, present: r.present ?? true })));
    });
    return () => {
      active = false;
    };
  }, [lessonId, date]);

  const toggle = (studentId: string) =>
    setRows((prev) =>
      prev.map((r) => (r.studentId === studentId ? { ...r, present: !r.present } : r))
    );
  const markAll = (present: boolean) => setRows((prev) => prev.map((r) => ({ ...r, present })));

  const save = () =>
    startSaving(async () => {
      setMessage(null);
      const result = await saveAttendanceSheet({
        lessonId,
        date,
        records: rows.map(({ studentId, present }) => ({ studentId, present })),
      });
      if (!result.ok) {
        setMessage({ kind: "error", text: result.error });
        return;
      }
      announceDataChanged();
      setMessage({ kind: "success", text: `Saved attendance for ${result.saved} students.` });
    });

  if (lessons.length === 0) {
    return <p className="text-sm text-gray-500">You don&apos;t have any lessons yet.</p>;
  }

  const presentCount = rows.filter((r) => r.present).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-4">
        <label className="flex flex-col gap-1 text-xs text-gray-500">
          Lesson
          <select
            value={lessonId}
            onChange={(e) => setLessonId(e.target.value)}
            className="ring-[1.5px] ring-gray-300 p-2 rounded-md text-sm text-gray-800 min-w-[220px]"
          >
            {lessons.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">
          Date
          <input
            type="date"
            value={date}
            max={today()}
            onChange={(e) => setDate(e.target.value)}
            className="ring-[1.5px] ring-gray-300 p-2 rounded-md text-sm text-gray-800"
          />
        </label>
      </div>

      {heading && !loading && <h2 className="font-semibold">{heading}</h2>}

      {loading ? (
        <p className="text-sm text-gray-500">Loading students…</p>
      ) : rows.length > 0 ? (
        <>
          <div className="flex items-center gap-3 text-sm">
            <span>
              {presentCount} / {rows.length} present
            </span>
            <button type="button" className="underline text-gray-600" onClick={() => markAll(true)}>
              All present
            </button>
            <button type="button" className="underline text-gray-600" onClick={() => markAll(false)}>
              All absent
            </button>
          </div>
          <ul className="divide-y divide-gray-100 border rounded-md">
            {rows.map((row) => (
              <li key={row.studentId} className="flex items-center justify-between p-3">
                <span className="text-sm">{row.name}</span>
                <button
                  type="button"
                  onClick={() => toggle(row.studentId)}
                  aria-pressed={row.present}
                  className={`text-xs font-medium px-3 py-1 rounded-full ${
                    row.present ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                  }`}
                >
                  {row.present ? "Present" : "Absent"}
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="bg-blue-400 text-white p-2 rounded-md self-start px-6 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save attendance"}
          </button>
        </>
      ) : (
        !message && <p className="text-sm text-gray-500">No students in this class.</p>
      )}

      {message && (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={`text-sm rounded-md p-2 ${
            message.kind === "error" ? "text-red-600 bg-red-50" : "text-green-700 bg-green-50"
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
