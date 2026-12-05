/**
 * Form layout for every editable table. Pure data, used by EntityForm.
 * Dropdown options with a `source` are loaded from the server and are already
 * filtered to what the current user may pick (e.g. a teacher's own lessons).
 */
import type { CrudTable } from "./permissions";
import { DAYS } from "./schemas";

export type OptionSource =
  | "classes"
  | "grades"
  | "teachers"
  | "subjects"
  | "lessons"
  | "students"
  | "parents"
  | "exams"
  | "assignments";

export type FieldType =
  | "text"
  | "email"
  | "password"
  | "number"
  | "date"
  | "datetime-local"
  | "textarea"
  | "select"
  | "multiselect"
  | "checkbox";

export type FieldDef = {
  name: string;
  label: string;
  type: FieldType;
  source?: OptionSource;
  options?: { value: string; label: string }[];
  placeholder?: string;
  hint?: string;
  section?: string;
};

const staticOptions = (values: readonly string[]) =>
  values.map((v) => ({ value: v, label: v }));

const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const account = (section = "Account"): FieldDef[] => [
  { name: "username", label: "Username", type: "text", section },
  {
    name: "password",
    label: "Password",
    type: "password",
    section,
    hint: "When editing, leave blank to keep the current password",
  },
  { name: "email", label: "Email", type: "email", section },
];

const personal = (section = "Personal information"): FieldDef[] => [
  { name: "name", label: "First name", type: "text", section },
  { name: "surname", label: "Last name", type: "text", section },
  { name: "phone", label: "Phone", type: "text", section },
  { name: "address", label: "Address", type: "text", section },
];

const profile = (section = "Personal information"): FieldDef[] => [
  {
    name: "bloodType",
    label: "Blood type",
    type: "select",
    options: staticOptions(BLOOD_TYPES),
    section,
  },
  {
    name: "sex",
    label: "Sex",
    type: "select",
    options: [
      { value: "male", label: "Male" },
      { value: "female", label: "Female" },
    ],
    section,
  },
  { name: "birthday", label: "Birthday", type: "date", section },
  { name: "img", label: "Photo URL", type: "text", placeholder: "https://…", section },
];

export const FIELDS: Record<CrudTable, FieldDef[]> = {
  teacher: [
    ...account(),
    ...personal(),
    ...profile(),
    { name: "subjects", label: "Subjects", type: "multiselect", source: "subjects", section: "School" },
    { name: "classes", label: "Classes", type: "multiselect", source: "classes", section: "School" },
  ],
  student: [
    ...account(),
    ...personal(),
    ...profile(),
    { name: "parent", label: "Parent", type: "select", source: "parents", section: "School" },
    { name: "grade", label: "Grade", type: "select", source: "grades", section: "School" },
    { name: "class", label: "Class", type: "select", source: "classes", section: "School" },
  ],
  parent: [...account(), ...personal()],
  subject: [
    { name: "name", label: "Subject name", type: "text" },
    { name: "teachers", label: "Teachers", type: "multiselect", source: "teachers" },
  ],
  class: [
    { name: "name", label: "Class name", type: "text", placeholder: "e.g. 4B" },
    { name: "capacity", label: "Capacity", type: "number" },
    { name: "grade", label: "Grade", type: "select", source: "grades" },
    { name: "supervisor", label: "Supervisor", type: "select", source: "teachers" },
  ],
  lesson: [
    { name: "name", label: "Lesson name", type: "text" },
    { name: "day", label: "Day", type: "select", options: staticOptions(DAYS) },
    { name: "startTime", label: "Starts", type: "datetime-local" },
    { name: "endTime", label: "Ends", type: "datetime-local" },
    { name: "subject", label: "Subject", type: "select", source: "subjects" },
    { name: "class", label: "Class", type: "select", source: "classes" },
    { name: "teacher", label: "Teacher", type: "select", source: "teachers" },
  ],
  exam: [
    { name: "title", label: "Title", type: "text" },
    { name: "lesson", label: "Lesson", type: "select", source: "lessons" },
    { name: "startTime", label: "Starts", type: "datetime-local" },
    { name: "endTime", label: "Ends", type: "datetime-local" },
  ],
  assignment: [
    { name: "title", label: "Title", type: "text" },
    { name: "lesson", label: "Lesson", type: "select", source: "lessons" },
    { name: "startDate", label: "Start date", type: "date" },
    { name: "dueDate", label: "Due date", type: "date" },
  ],
  result: [
    { name: "student", label: "Student", type: "select", source: "students" },
    { name: "exam", label: "Exam", type: "select", source: "exams", hint: "Pick an exam or an assignment" },
    { name: "assignment", label: "Assignment", type: "select", source: "assignments" },
    { name: "score", label: "Score (0–100)", type: "number" },
  ],
  attendance: [
    { name: "lesson", label: "Lesson", type: "select", source: "lessons" },
    { name: "student", label: "Student", type: "select", source: "students" },
    { name: "date", label: "Date", type: "date" },
    { name: "present", label: "Present", type: "checkbox" },
  ],
  event: [
    { name: "title", label: "Title", type: "text" },
    { name: "description", label: "Description", type: "textarea" },
    { name: "startTime", label: "Starts", type: "datetime-local" },
    { name: "endTime", label: "Ends", type: "datetime-local" },
    { name: "class", label: "Class", type: "select", source: "classes", hint: "Leave empty for the whole school" },
  ],
  announcement: [
    { name: "title", label: "Title", type: "text" },
    { name: "description", label: "Description", type: "textarea" },
    { name: "date", label: "Date", type: "date" },
    { name: "class", label: "Class", type: "select", source: "classes", hint: "Leave empty for the whole school" },
  ],
};

export const TABLE_LABELS: Record<CrudTable, string> = {
  teacher: "teacher",
  student: "student",
  parent: "parent",
  subject: "subject",
  class: "class",
  lesson: "lesson",
  exam: "exam",
  assignment: "assignment",
  result: "result",
  attendance: "attendance record",
  event: "event",
  announcement: "announcement",
};
