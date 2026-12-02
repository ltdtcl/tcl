import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (
          cookies: { name: string; value: string; options?: CookieOptions }[]
        ) => {
          cookies.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookies.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // First login (or password reset by an admin): the person must choose their own password
  // before they can use anything else. app_metadata can only be written by the server.
  if (user?.app_metadata?.must_change_password === true) {
    const path = request.nextUrl.pathname;
    if (path !== "/account/password" && !path.startsWith("/auth/")) {
      const url = request.nextUrl.clone();
      url.pathname = "/account/password";
      url.search = "";
      const redirect = NextResponse.redirect(url);
      response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
      return redirect;
    }
  }

  return response;
}

// Only the private areas need the Supabase session check.
export const config = {
  matcher: [
    "/portal/:path*",
    "/rooms/:path*",
    "/tickets/:path*",
    "/upload/:path*",
    "/hr/:path*",
    "/admin/:path*",
    "/auth/:path*",
    "/account/:path*",
  ],
};
