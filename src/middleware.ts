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
  await supabase.auth.getUser();
  return response;
}

// Only the private areas need the Supabase session refresh.
// Public pages (home, about, gallery, careers, contact...) skip the middleware entirely,
// so clicking a link no longer waits on a network call to Supabase.
export const config = {
  matcher: [
    "/portal/:path*",
    "/rooms/:path*",
    "/tickets/:path*",
    "/upload/:path*",
    "/hr/:path*",
    "/admin/:path*",
    "/auth/:path*",
  ],
};
