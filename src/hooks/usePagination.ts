import { useState, useEffect } from "react";
import { useSearchParams, usePathname } from "next/navigation";
import { DATA_CHANGED_EVENT } from "@/lib/crud/events";

type FetchFunction = (
  page: number,
  key?: string,
  value?: string
) => Promise<{ items: any[]; count: number }>;

// Define your pagination hook
export const usePagination = (
  itemsPerPage: number,
  fetchData: FetchFunction,
  filter?: string
) => {
  const [items, setItems] = useState<any[]>([]);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  // Bumped after a create/update/delete so the list reloads.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const reload = () => setVersion((v) => v + 1);
    window.addEventListener(DATA_CHANGED_EVENT, reload);
    return () => window.removeEventListener(DATA_CHANGED_EVENT, reload);
  }, []);

  const searchParams = useSearchParams();
  const pathname = usePathname();

  useEffect(() => {
    const pageQuery = searchParams.get("page");
    const page = pageQuery ? parseInt(pageQuery) : 1;
    setCurrentPage(page);

    let active = true;
    async function loadItems() {
      try {
        const value = filter ? searchParams.get(filter) : undefined;
        const data = await fetchData(page, filter, value as string);
        if (!active) return;
        setItems(data.items);
        setTotalPages(Math.max(1, Math.ceil(data.count / itemsPerPage)));
      } catch (error) {
        console.error("Failed to load list:", error);
        if (active) setItems([]);
      }
    }

    loadItems();
    return () => {
      active = false;
    };
  }, [searchParams, itemsPerPage, fetchData, filter, version]);

  // Function to handle page changes and update the URL
  const handlePageChange = (page: number) => {
    setCurrentPage(page);

    // Update the URL based on the page number
    if (page === 1) {
      window.history.pushState({}, "", pathname);
    } else {
      window.history.pushState({}, "", `${pathname}?page=${page}`);
    }
  };

  return {
    items,
    currentPage,
    totalPages,
    handlePageChange,
  };
};
