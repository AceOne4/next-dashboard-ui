/**
 * Browser-side API client, for "use client" components only.
 *
 * Uses relative URLs so it works on any domain (not just localhost), and the
 * browser automatically sends the session cookie with each request.
 *
 * Server components and server actions should NOT use this file. They import
 * from src/lib/queries.ts and talk to MongoDB directly.
 */

const BASE_URL = "/api";

const fetchData = async (endpoint: string) => {
  const response = await fetch(`${BASE_URL}${endpoint}`, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Request to ${endpoint} failed with status ${response.status}`);
  }
  return response.json();
};

const fetchPaginatedData = (entity: string, page: number) =>
  fetchData(`/${entity}?page=${page}`);

export const getAllTeachers = (page: number) => fetchPaginatedData("teacher", page);
export const getAllParents = (page: number) => fetchPaginatedData("parent", page);
export const getAllStudents = (page: number) => fetchPaginatedData("student", page);
export const getAllAnnouncements = (page: number) =>
  fetchPaginatedData("announcement", page);
export const getAllAssignments = (page: number) =>
  fetchPaginatedData("assignment", page);
export const getAllAttendances = (page: number) =>
  fetchPaginatedData("attendance", page);
export const getAllClasses = (page: number) => fetchPaginatedData("class", page);
export const getAllExams = (page: number) => fetchPaginatedData("exam", page);
export const getAllEvents = (page: number) => fetchPaginatedData("event", page);
export const getAllGrades = (page: number) => fetchPaginatedData("grade", page);
export const getAllLessons = (page: number) => fetchPaginatedData("lesson", page);
export const getAllResults = (page: number) => fetchPaginatedData("result", page);
export const getAllSubjects = (page: number) => fetchPaginatedData("subject", page);
export const getAllAdmins = (page: number) => fetchPaginatedData("admin", page);

const fetchFilteredData = (
  path: string,
  page: number = 1,
  key?: string,
  value?: string
) => {
  const params = new URLSearchParams({ page: String(page) });
  if (key && value) params.set(key, value);
  return fetchData(`/${path}?${params.toString()}`);
};

export const lessonByTSid = (page: number = 1, key?: string, value?: string) =>
  fetchFilteredData("lesson/byTSID", page, key, value);
export const examByTSid = (page: number = 1, key?: string, value?: string) =>
  fetchFilteredData("exam/byTSID", page, key, value);
export const assignmentByTSid = (page: number = 1, key?: string, value?: string) =>
  fetchFilteredData("assignment/byTSID", page, key, value);
export const teacherBySid = (page: number = 1, key?: string, value?: string) =>
  fetchFilteredData("teacher/byTSID", page, key, value);
export const studentByTid = (page: number = 1, key?: string, value?: string) =>
  fetchFilteredData("student/byTSID", page, key, value);
// Results use a different route name (bySID) than the others.
export const resultBySid = (page: number = 1, key?: string, value?: string) =>
  fetchFilteredData("result/bySID", page, key, value);

export const getStudentById = (studentId: string) =>
  fetchData(`/student/id/${encodeURIComponent(studentId)}`);
export const getTeacherById = (teacherId: string) =>
  fetchData(`/teacher/id/${encodeURIComponent(teacherId)}`);
export const getParentById = (parentId: string) =>
  fetchData(`/parent/id/${encodeURIComponent(parentId)}`);

export const getMessagesbyChannel = (channel: string) =>
  fetchData(`/message?channel=${encodeURIComponent(channel)}`);
