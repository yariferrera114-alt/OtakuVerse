"use client";

import NextLink from "next/link";
import {
  usePathname,
  useParams as useNextParams,
  useRouter,
  useSearchParams as useNextSearchParams,
} from "next/navigation";
import { useCallback } from "react";
import type { ComponentProps } from "react";

type LinkProps = Omit<ComponentProps<typeof NextLink>, "href" | "className"> & {
  to: string;
  className?: string;
};

export function Link({ to, ...props }: LinkProps) {
  return <NextLink href={to} {...props} />;
}

type NavLinkProps = Omit<LinkProps, "className"> & {
  end?: boolean;
  className?:
    | string
    | ((state: { isActive: boolean; isPending: boolean }) => string | undefined);
};

export function NavLink({
  to,
  end = false,
  className,
  ...props
}: NavLinkProps) {
  const pathname = usePathname();
  const isActive =
    pathname === to || (!end && pathname.startsWith(`${to}/`));
  const resolvedClassName =
    typeof className === "function"
      ? className({ isActive, isPending: false })
      : className;

  return (
    <NextLink
      href={to}
      className={resolvedClassName}
      aria-current={isActive ? "page" : undefined}
      {...props}
    />
  );
}

export function useSearchParams() {
  const searchParams = useNextSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const setSearchParams = useCallback(
    (
      update:
        | URLSearchParams
        | ((current: URLSearchParams) => URLSearchParams),
    ) => {
      const current = new URLSearchParams(searchParams.toString());
      const next = typeof update === "function" ? update(current) : update;
      const query = next.toString();
      router.push(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, searchParams],
  );

  return [searchParams, setSearchParams] as const;
}

export function useNavigate() {
  const router = useRouter();
  return useCallback(
    (to: string, options?: { replace?: boolean }) => {
      if (options?.replace) {
        router.replace(to, { scroll: false });
      } else {
        router.push(to, { scroll: false });
      }
    },
    [router],
  );
}

export function useLocation() {
  const pathname = usePathname();
  const searchParams = useNextSearchParams();

  return {
    pathname,
    search: searchParams.size ? `?${searchParams.toString()}` : "",
    hash: "",
  };
}

export function useParams<
  T extends Record<string, string | undefined> = Record<
    string,
    string | undefined
  >,
>(): T {
  const params = useNextParams();
  return params as T;
}
