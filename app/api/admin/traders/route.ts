import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const traders = await prisma.user.findMany({
      where: {
        role: 'TRADER',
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
      orderBy: {
        id: 'desc',
      },
    });

    return NextResponse.json({
      success: true,
      data: traders,
    });
  } catch (error: any) {
    console.error('GET /api/admin/traders error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load master traders.' },
      { status: 500 }
    );
  }
}