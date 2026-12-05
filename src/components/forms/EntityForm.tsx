"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { getFormOptions, saveEntity } from "@/lib/crud/actions";
import { announceDataChanged } from "@/lib/crud/events";
import { FIELDS, TABLE_LABELS, type FieldDef, type OptionSource } from "@/lib/crud/fields";
import type { CrudTable } from "@/lib/crud/permissions";
import { getSchema, type FormMode } from "@/lib/crud/schemas";

type Option = { value: string; label: string };
type Values = Record<string, any>;

const idOf = (v: any): string => (v == null ? "" : String(v?._id ?? v));

const pad = (n: number) => String(n).padStart(2, "0");

/** ISO string → value for <input type="datetime-local"> in the user's timezone. */
function toLocalDateTime(value: unknown) {
  if (!value) return "";
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function toDate(value: unknown) {
  if (!value) return "";
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

function initialValues(fields: FieldDef[], data: Values | undefined, mode: FormMode): Values {
  const values: Values = {};
  for (const field of fields) {
    const raw = data?.[field.name];
    switch (field.type) {
      case "select":
        values[field.name] = idOf(raw);
        break;
      case "multiselect":
        values[field.name] = Array.isArray(raw) ? raw.map(idOf) : [];
        break;
      case "date":
        values[field.name] = toDate(raw);
        break;
      case "datetime-local":
        values[field.name] = toLocalDateTime(raw);
        break;
      case "checkbox":
        values[field.name] = mode === "create" ? true : !!raw;
        break;
      case "password":
        values[field.name] = "";
        break;
      default:
        values[field.name] = raw ?? "";
    }
  }
  return values;
}

const inputClass =
  "ring-[1.5px] ring-gray-300 p-2 rounded-md text-sm w-full focus:ring-lamasky outline-none";

export default function EntityForm({
  table,
  type,
  data,
  onSuccess,
}: {
  table: CrudTable;
  type: FormMode;
  data?: Values;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const fields = FIELDS[table];
  const schema = useMemo(() => getSchema(table, type), [table, type]);
  const [options, setOptions] = useState<Partial<Record<OptionSource, Option[]>>>({});
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema as any),
    defaultValues: initialValues(fields, data, type),
  });

  useEffect(() => {
    let active = true;
    getFormOptions(table)
      .then((result) => active && setOptions(result))
      .catch(() => active && setFormError("Couldn't load the form options. Please try again."))
      .finally(() => active && setLoadingOptions(false));
    return () => {
      active = false;
    };
  }, [table]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    // Send datetimes as ISO strings so the server stores the right moment
    // whatever timezone it runs in.
    const payload: Values = { ...values };
    for (const field of fields) {
      if (field.type === "datetime-local" && payload[field.name]) {
        payload[field.name] = new Date(payload[field.name]).toISOString();
      }
    }

    const result = await saveEntity(table, type === "update" ? idOf(data?._id ?? data?.id) : null, payload);
    if (!result.ok) {
      setFormError(result.error);
      for (const [name, message] of Object.entries(result.fieldErrors ?? {})) {
        setError(name, { type: "server", message });
      }
      return;
    }
    announceDataChanged();
    router.refresh();
    onSuccess?.();
  });

  // Group fields by section, keeping their order.
  const sections: { title?: string; fields: FieldDef[] }[] = [];
  for (const field of fields) {
    const last = sections[sections.length - 1];
    if (last && last.title === field.section) last.fields.push(field);
    else sections.push({ title: field.section, fields: [field] });
  }

  const renderField = (field: FieldDef) => {
    const error = errors[field.name]?.message as string | undefined;
    const fieldOptions = field.options ?? (field.source ? options[field.source] ?? [] : []);
    const id = `${table}-${field.name}`;
    const wide = field.type === "textarea" || field.type === "multiselect";

    return (
      <div key={field.name} className={`flex flex-col gap-1 ${wide ? "w-full" : "w-full md:w-[48%]"}`}>
        {field.type !== "checkbox" && (
          <label htmlFor={id} className="text-xs text-gray-500">
            {field.label}
          </label>
        )}

        {field.type === "textarea" ? (
          <textarea id={id} rows={4} className={inputClass} {...register(field.name)} />
        ) : field.type === "select" ? (
          <select id={id} className={inputClass} disabled={loadingOptions && !!field.source} {...register(field.name)}>
            <option value="">{loadingOptions && field.source ? "Loading…" : "— Select —"}</option>
            {fieldOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        ) : field.type === "multiselect" ? (
          <Controller
            control={control}
            name={field.name}
            render={({ field: { value, onChange } }) => {
              const selected: string[] = Array.isArray(value) ? value : [];
              return (
                <div className="ring-[1.5px] ring-gray-300 rounded-md p-2 max-h-40 overflow-y-auto flex flex-wrap gap-x-4 gap-y-1">
                  {loadingOptions && <span className="text-xs text-gray-400">Loading…</span>}
                  {!loadingOptions && fieldOptions.length === 0 && (
                    <span className="text-xs text-gray-400">Nothing to choose from yet</span>
                  )}
                  {fieldOptions.map((o) => (
                    <label key={o.value} className="flex items-center gap-1 text-sm">
                      <input
                        type="checkbox"
                        checked={selected.includes(o.value)}
                        onChange={(e) =>
                          onChange(
                            e.target.checked
                              ? [...selected, o.value]
                              : selected.filter((v) => v !== o.value)
                          )
                        }
                      />
                      {o.label}
                    </label>
                  ))}
                </div>
              );
            }}
          />
        ) : field.type === "checkbox" ? (
          <label htmlFor={id} className="flex items-center gap-2 text-sm mt-5">
            <input id={id} type="checkbox" {...register(field.name)} />
            {field.label}
          </label>
        ) : (
          <input
            id={id}
            type={field.type}
            placeholder={field.placeholder}
            autoComplete={field.type === "password" ? "new-password" : undefined}
            className={inputClass}
            {...register(field.name)}
          />
        )}

        {field.hint && !error && <p className="text-[11px] text-gray-400">{field.hint}</p>}
        {error && <p className="text-xs text-red-500">{error}</p>}
      </div>
    );
  };

  return (
    <form className="flex flex-col gap-6 max-h-[80vh] overflow-y-auto pr-1" onSubmit={onSubmit} noValidate>
      <h1 className="text-xl font-semibold">
        {type === "create" ? "Create a new" : "Update"} {TABLE_LABELS[table]}
      </h1>

      {sections.map((section, i) => (
        <div key={section.title ?? i} className="flex flex-col gap-3">
          {section.title && (
            <span className="text-xs text-gray-400 font-medium">{section.title}</span>
          )}
          <div className="flex justify-between flex-wrap gap-4">{section.fields.map(renderField)}</div>
        </div>
      ))}

      {formError && (
        <p role="alert" className="text-sm text-red-600 bg-red-50 rounded-md p-2">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="bg-blue-400 text-white p-2 rounded-md disabled:opacity-60"
      >
        {isSubmitting ? "Saving…" : type === "create" ? "Create" : "Update"}
      </button>
    </form>
  );
}
