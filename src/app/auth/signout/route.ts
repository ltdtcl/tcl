import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

/**
 * Signs the user out and sends them to the sign-in page.
 *
 * - The redirect is a 303 (See Other). A default 307 would make the browser replay the
 *   POST on /admin/login, which only answers GET, and the user would land on an error page.
 * - The session cookies are cleared on the redirect response itself, so the user really is
 *   signed out when the next page loads.
 */
export async function POST(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/admin/login", request.url), 303);
  response.headers.set("Cache-Control", "no-store");

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookies: { name: string; value: string; options?: CookieOptions }[]) => {
          cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  await supabase.auth.signOut();
  return response;
}

// Someone opening /auth/signout directly (GET) just goes back to the home page.
export function GET(request: NextRequest) {
  return NextResponse.redirect(new URL("/", request.url), 303);
}
