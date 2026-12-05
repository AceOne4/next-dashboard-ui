"use server";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth/auth";
import { revalidatePath } from "next/cache";
import { canAccessChannel, requireUser } from "./authz";
import { pusherServer } from "./pusher-server";
import {
  allClassesWithStudents,
  allTeachers,
  createMessage,
  getParentById,
  getStudentById,
  getTeacherById,
  teachersForStudent,
} from "./queries";

export const login = async (_prev: unknown, formData: FormData) => {
  const email = formData.get("email");
  const password = formData.get("password");
  const role = formData.get("role");
  if (!email || !password || !role) return { error: "All fields are required" };

  try {
    await signIn("credentials", {
      email,
      password,
      role,
      redirectTo: `/${role}`,
    });
  } catch (error) {
    // Wrong email/password/role. Show a generic message so we don't reveal
    // which part was wrong.
    if (error instanceof AuthError) {
      return { error: "Invalid email, password or role" };
    }
    throw error; // the successful-login redirect is also thrown; let it through
  }
};

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
  revalidatePath("/");
}

const MAX_MESSAGE_LENGTH = 2000;

export async function sendMessage(data: {
  message: string;
  channel: string;
  reciver: DirectReceiver | MixedReceiver;
  /** Ignored: the sender always comes from the session. Kept for compatibility. */
  sender?: unknown;
}) {
  const user = await requireUser();

  const content = String(data.message ?? "").trim();
  if (!content || content.length > MAX_MESSAGE_LENGTH) {
    throw new Error("Message must be between 1 and 2000 characters");
  }
  if (!(await canAccessChannel(user, data.channel))) {
    throw new Error("You are not a member of this conversation");
  }

  const message: TMessage = {
    sender: {
      id: user.id,
      model: (user.role.charAt(0).toUpperCase() + user.role.slice(1)) as
        | "Teacher"
        | "Admin"
        | "Student"
        | "Parent",
      name: user.name ?? "Unknown",
    },
    receiver: data.reciver,
    content,
    type: "text",
    channel: data.channel,
    isReaded: false,
    createdAt: new Date(),
  };

  try {
    await createMessage(message as unknown as Record<string, unknown>);
    await pusherServer.trigger(data.channel, "upcoming-message", message);
  } catch (error) {
    console.error("sendMessage failed:", error);
    throw new Error("An error occurred while sending the message");
  }
}

export async function sendTypingStatus(
  channel: string,
  _userId: string, // ignored: taken from the session
  typing: boolean
) {
  const user = await requireUser();
  if (!(await canAccessChannel(user, channel))) return;
  try {
    await pusherServer.trigger(channel, "typing-status", {
      userId: user.id,
      typing: !!typing,
    });
  } catch (error) {
    console.error("Error sending typing status:", error);
  }
}

// Role and id come from the session; any values passed in are ignored so a
// user can't request someone else's contact list.
export const FetchContactsList = async (_role?: string, _id?: string) => {
  const { role, id } = await requireUser();

  // Helper to create class chat format
  const createClassChat = (classItem: TClass) => ({
    id: "public",
    className: classItem.name,
    classId: classItem._id,
    classMembers: (classItem.students as TStudent[]).map((student) => ({
      id: student._id,
      model: "Student",
    })),
  });

  // Helper to fetch and merge contacts
  const getTeacherContacts = async (students: TStudent[]) => {
    const teacherResults = await Promise.all(
      students.map((student) => teachersForStudent(String(student._id), {}))
    );
    const teachers = teacherResults.flatMap((result) => result.items);
    return [...new Map(teachers.map((item) => [item.id, item])).values()];
  };

  switch (role) {
    case "admin": {
      // Admins can join every class chat and message any teacher.
      const [classes, teachers] = await Promise.all([
        allClassesWithStudents(),
        allTeachers(),
      ]);
      return { classChat: classes.map(createClassChat), contacts: teachers };
    }

    case "student": {
      const student = await getStudentById(id);
      if (!student?.class) return { classChat: [], contacts: [] };
      const classChat = [createClassChat(student.class)];
      const teacherContacts = await getTeacherContacts([student]);
      const contacts = [...teacherContacts, ...student.class.students];
      return { classChat, contacts };
    }

    case "teacher": {
      const teacher = await getTeacherById(id);
      if (!teacher) return { classChat: [], contacts: [] };
      const classChat = teacher.classes.map(createClassChat);
      const contacts = teacher.classes.flatMap(
        (classItem: TClass) => classItem.students
      );
      return { classChat, contacts };
    }

    case "parent": {
      const parent = await getParentById(id);
      if (!parent) return { classChat: [], contacts: [] };
      const teacherContacts = await getTeacherContacts(parent.students);
      const contacts = [...teacherContacts, ...parent.students];
      return { classChat: [], contacts };
    }

    default:
      return { classChat: [], contacts: [] };
  }
};
