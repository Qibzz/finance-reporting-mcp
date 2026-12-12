import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, users } from "@/db";
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  createSessionValue,
  isSecureRequest,
} from "@/lib/mcp-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!password) {
      return NextResponse.json({ error: "Password wajib diisi" }, { status: 400 });
    }

    const user = await db.query.users.findFirst({
      where: eq(users.email, email),
    });

    if (!user) {
      return NextResponse.json({ error: "Pengguna tidak ditemukan" }, { status: 404 });
    }

    const isPasswordValid = bcrypt.compareSync(password.trim(), user.password);

    if (!isPasswordValid) {
      return NextResponse.json({ error: "Password salah" }, { status: 401 });
    }

    const { password: _password, ...userWithoutPassword } = user;
    void _password;
    const response = NextResponse.json(userWithoutPassword);
    // Session cookie (httpOnly) supaya halaman consent OAuth /oauth/authorize
    // bisa memverifikasi user yang login di server.
    response.cookies.set(SESSION_COOKIE, createSessionValue(user.id), {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureRequest(request),
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
    });
    return response;
  } catch (error: unknown) {
    console.error("Login error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: "Login gagal", message }, { status: 500 });
  }
}