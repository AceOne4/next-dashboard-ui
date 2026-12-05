"use client";
import Image from "next/image";
import React, { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Session } from "next-auth";
import { capitalizeFirstChar } from "@/lib/helpers";
import { signOutAction } from "@/lib/actionServer";
import Link from "next/link";
import NotificationBell from "../notifications/NotificationBell";
type Tsession = {
  sesssion: Session | null;
};

export default function Navbar({ sesssion }: Tsession) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const role = sesssion?.user.role;
  const userId = sesssion?.user.id;
  const profileHref =
    role && userId && role !== "admin" ? `/list/${role}s/${userId}` : "/admin";

  const onSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    router.push(q ? `${pathname}?q=${encodeURIComponent(q)}` : pathname);
  };

  const toggleDropdown = () => {
    setIsDropdownOpen((prev) => !prev);
  };
  return (
    <div className="flex items-center justify-between p-4">
      {/* Search: on a list page, filters that list (via ?q=) */}
      {pathname.startsWith("/list/") && (
        <form
          onSubmit={onSearch}
          className="hidden lg:flex md:flex items-center gap-2 text-xs rounded-full ring-[1.5px] ring-gray-300 p-2"
        >
          <Image src="/search.png" alt="" width={14} height={14} />
          <input
            name="q"
            type="search"
            placeholder="Search this list…"
            defaultValue={searchParams.get("q") ?? ""}
            className="w-[200px] p-2 bg-transparent outline-none"
          />
        </form>
      )}
      {/*Icon and User*/}
      <div className="flex items-center gap-6 justify-end w-full">
        <Link
          href={"/list/messages"}
          className="bg-white rounded-full w-7 h-7 flex items-start justify-center cursor-pointer relative"
        >
          <Image src="/message.png" alt="Messages" width={20} height={20} />
        </Link>
        <div className="bg-white rounded-full w-7 h-7 flex items-start justify-center cursor-pointer relative">
          <NotificationBell>
            <Image
              src="/announcement.png"
              alt="announcement"
              width={20}
              height={20}
            />
          </NotificationBell>
        </div>
        <div className="flex flex-col relative">
          <span className="text-xs leading-3 font-medium">
            {sesssion?.user.name}
          </span>
          <span className="text-[10px] text-gray-500  text-right">
            {capitalizeFirstChar(sesssion?.user.role ?? "")}
          </span>
        </div>
        <Image
          src={sesssion?.user.image || "/avatar.png"}
          alt="avatar"
          width={36}
          height={36}
          className="rounded-full cursor-pointer"
          onClick={toggleDropdown}
        />
        {isDropdownOpen && (
          <div className="absolute right-0 top-14 mt-2 w-48 bg-gray-50 shadow-lg rounded-md z-10 ">
            <Link
              href={profileHref}
              className="block px-4 py-2 text-sm text-gray-700 border-b-2 border-gray-200 hover:bg-gray-100 mb-1"
            >
              Profile
            </Link>
            <button
              onClick={async () => await signOutAction()} // Call signOut on logout
              className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
