import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcrypt';
import { z } from 'zod';

const createTraderSchema = z.object({
  name: z.string().min(1, 'Username / display name is required'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createTraderSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Invalid input data';
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    const { name, firstName, lastName, email, password } = parsed.data;

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { name }],
      },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'A user with this email or username already exists.' },
        { status: 409 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newTrader = await prisma.user.create({
      data: {
        name,
        firstName,
        lastName,
        email,
        password: hashedPassword,
        role: 'TRADER',
        status: 'ACTIVE',
      },
      select: {
        id: true,
        name: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        status: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: `Master trader @${newTrader.name} created successfully.`,
        data: newTrader,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/admin/traders/create error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}