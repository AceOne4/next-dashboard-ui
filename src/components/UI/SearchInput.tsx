import Image from "next/image";
import React from "react";

export default function SearchInput({
  value,
  setSearch,
}: {
  value?: string;
  setSearch?: (query: string) => void;
}) {
  return (
    <>
      <Image src="/search.png" alt="" width={14} height={14} />
      <input
        type="search"
        placeholder="Search..."
        aria-label="Search"
        value={value}
        className="w-[200px] p-2 bg-transparent outline-none"
        onChange={(e) => setSearch?.(e.target.value)}
      />
    </>
  );
}
