import type { ReactNode } from "react";

export default function ViewAllButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <div className="my-10 flex w-full justify-center px-4 sm:my-12">
      <button
        className="inline-flex min-h-12 min-w-52 cursor-pointer items-center justify-center rounded-xl border border-fuchsia-300/30 bg-gradient-to-r from-fuchsia-600 via-violet-600 to-indigo-600 px-8 py-3 text-center font-bold !text-white shadow-lg shadow-violet-950/30 transition duration-200 hover:-translate-y-0.5 hover:from-fuchsia-500 hover:via-violet-500 hover:to-indigo-500 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-fuchsia-300 active:translate-y-0"
        onClick={onClick}
        type="button"
      >
        {children}
      </button>
    </div>
  );
}
