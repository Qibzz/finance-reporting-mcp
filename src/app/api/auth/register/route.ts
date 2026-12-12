import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { createId } from "@paralleldrive/cuid2";
import { db, users } from "@/db";

export async function POST(request: Request) {
  try {
    const { email, name, password } = await request.json();

    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, email),
    });
    if (existingUser) {
      return NextResponse.json({ error: "Email sudah terdaftar" }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(
      (password || "Password123%").trim(),
      10,
    );

    const [user] = await db
      .insert(users)
      .values({
        id: createId(),
        email,
        name,
        password: hashedPassword,
        role: "USER",
      })
      .returning();

    const { password: _password, ...userWithoutPassword } = user;
    void _password;
    return NextResponse.json(userWithoutPassword);
  } catch (error: unknown) {
    console.error("Register error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: "Registrasi gagal", message }, { status: 500 });
  }
}