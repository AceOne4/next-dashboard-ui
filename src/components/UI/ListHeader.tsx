"use client";
import React, { useState, useEffect } from "react";
import TableSearch from "../TableSearch";
import Image from "next/image";
import Link from "next/link";
import FormModal from "../FormModal";
import SortModal from "../modals/SortModal";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";

export default function ListHeader({
  title,
  table,
  items,
  setFilteredItems,
  column,
}: {
  title: string;
  table: TableTypes;
  items: any[];
  setFilteredItems: React.Dispatch<React.SetStateAction<any[]>>;
  column: Column[];
}) {
  const { data } = useSession();
  // Start from ?q= so the navbar search can pre-fill this list's filter.
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  useEffect(() => {
    setSearch(searchParams.get("q") ?? "");
  }, [searchParams]);
  const [isSortModalOpen, setIsSortModalOpen] = useState(false);
  const [sortField, setSortField] = useState<string>("");
  const headers = column
    .map((col) => col.header)
    .filter((col) => !col.includes("Action") && !col.includes("ID"));

  useEffect(() => {
    // Apply search filter if a search term is present
    const applySearchFilter = (data: any[]) => {
      const term = search.trim().toLowerCase();
      if (!term) return data; // Show all items if search is empty
      // Previously `item.name || ...` matched every item that had a name.
      return data.filter((item) =>
        [item.name, item.surname, item.title, item.username, item.email]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(term))
      );
    };

    // Apply sorting if a sort field is selected
    const applySortFilter = (data: any[]) => {
      if (!sortField) return data; // Show unsorted items if no sort field is selected
      return [...data].sort((a, b) => (a[sortField] > b[sortField] ? 1 : -1));
    };

    // Combine search and sort filters
    const filteredData = applySortFilter(applySearchFilter(items));
    setFilteredItems(filteredData);
  }, [search, sortField, items, setFilteredItems]);

  const handleSortSelect = (field: string) => {
    if (field === "Info") setSortField("name");
    else setSortField(field.toLocaleLowerCase());
    setIsSortModalOpen(false);
  };

  return (
    <div className="flex justify-between items-center">
      <h1 className="hidden md:block text-lg font-semibold">{title}</h1>
      <div className="flex flex-col gap-4 md:flex-row  items-center w-full md:w-auto">
        <TableSearch value={search} setSearch={setSearch} />
        <div className="flex items-center gap-4 self-end">
          <button
            className="flex items-center justify-center rounded-full bg-lamaYellow w-8 h-8"
            onClick={() => setIsSortModalOpen((prev) => !prev)}
          >
            <Image src="/sort.png" alt="filter" width={14} height={14} />
          </button>
          {isSortModalOpen && (
            <SortModal
              headers={headers}
              onSortSelect={handleSortSelect}
              onClose={() => setIsSortModalOpen(false)}
            />
          )}
          {table === "attendance" &&
            (data?.user.role === "teacher" || data?.user.role === "admin") && (
              <Link
                href="/list/attendance/take"
                className="text-xs font-medium bg-lamasky px-3 py-2 rounded-full whitespace-nowrap"
              >
                Take attendance
              </Link>
            )}
          {/* Hidden automatically for roles that can't create this table */}
          <FormModal table={table} type="create" />
        </div>
      </div>
    </div>
  );
}
