import { execFileSync } from "node:child_process";

/** Administrators can only be added in the database itself, so tests do it there too. Local databases only. */
export function makeAdmin(email: string) {
  if (!/^[\w.-]+@example\.com$/.test(email)) throw new Error("Test accounts only.");
  execFileSync("psql", ["postgresql://postgres:postgres@127.0.0.1:54322/postgres", "-qX", "-v", "ON_ERROR_STOP=1", "-c", `insert into public.app_admins (user_id) select id from auth.users where email = '${email}'`]);
}
