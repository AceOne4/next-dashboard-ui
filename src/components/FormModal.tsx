"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useSession } from "next-auth/react";
import { deleteEntity } from "@/lib/crud/actions";
import { announceDataChanged } from "@/lib/crud/events";
import { TABLE_LABELS } from "@/lib/crud/fields";
import { canManage, isCrudTable } from "@/lib/crud/permissions";

const EntityForm = dynamic(() => import("./forms/EntityForm"), {
  loading: () => <p className="p-4 text-sm text-gray-500">Loading…</p>,
});

type Table =
  | "teacher"
  | "student"
  | "parent"
  | "subject"
  | "class"
  | "lesson"
  | "exam"
  | "assignment"
  | "result"
  | "attendance"
  | "event"
  | "announcement";

function DeleteConfirm({
  table,
  id,
  onDone,
}: {
  table: Table;
  id: string;
  onDone: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const onDelete = () =>
    startTransition(async () => {
      setError(null);
      const result = await deleteEntity(table, id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      announceDataChanged();
      router.refresh();
      onDone();
    });

  return (
    <div className="p-4 flex flex-col gap-4">
      <span className="text-center font-medium">
        Delete this {isCrudTable(table) ? TABLE_LABELS[table] : table}? This can&apos;t be undone.
      </span>
      {error && (
        <p role="alert" className="text-sm text-red-600 bg-red-50 rounded-md p-2 text-center">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={onDelete}
        disabled={pending}
        className="bg-red-700 text-white py-2 px-4 rounded-md border-none w-max self-center disabled:opacity-60"
      >
        {pending ? "Deleting…" : "Delete"}
      </button>
    </div>
  );
}

const FormModal = ({
  table,
  type,
  data,
  id,
}: {
  table: Table;
  type: "create" | "update" | "delete";
  data?: any;
  id?: number | string;
}) => {
  const { data: session } = useSession();
  const [open, setOpen] = useState(false);

  // The server checks permissions again; this only hides buttons that
  // wouldn't work.
  if (!canManage(session?.user.role, table)) return null;

  const size = type === "create" ? "w-8 h-8" : "w-7 h-7";
  const bgColor =
    type === "create" ? "bg-lamaYellow" : type === "update" ? "bg-lamasky" : "bg-lamaPurple";
  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        aria-label={`${type} ${table}`}
        className={`${size} flex items-center justify-center rounded-full ${bgColor}`}
        onClick={() => setOpen(true)}
      >
        <Image src={`/${type}.png`} alt="" width={16} height={16} />
      </button>
      {open && (
        <div className="w-screen h-screen fixed left-0 top-0 bg-black bg-opacity-60 z-50 flex items-center justify-center">
          <div className="bg-white p-4 rounded-md relative w-[90%] md:w-[70%] lg:w-[60%] xl:w-[50%] 2xl:w-[40%]">
            {type === "delete" ? (
              id ? (
                <DeleteConfirm table={table} id={String(id)} onDone={close} />
              ) : (
                <p>Nothing to delete.</p>
              )
            ) : isCrudTable(table) ? (
              <EntityForm table={table} type={type} data={data} onSuccess={close} />
            ) : null}
            <button
              type="button"
              aria-label="Close"
              className="absolute top-4 right-4 cursor-pointer"
              onClick={close}
            >
              <Image src="/close.png" alt="" width={14} height={14} />
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default FormModal;
