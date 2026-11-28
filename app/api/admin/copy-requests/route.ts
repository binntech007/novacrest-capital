import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await auth();

    if (!session?.user?.id || session.user.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 403 });
    }

    const requests = await prisma.copyRelation.findMany({
      where: { status: 'PENDING_APPROVAL' },
      orderBy: { linkedAt: 'desc' },
      select: {
        id: true,
        investorId: true,
        masterTraderId: true,
        traderIdentifier: true,
        allocatedAmount: true,
        status: true,
        linkedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: requests.map((request) => ({
        ...request,
        allocatedAmount: request.allocatedAmount.toString(),
        linkedAt: request.linkedAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error('GET /api/admin/copy-requests:', error);
    return NextResponse.json({ success: false, error: 'Failed to load copy requests.' }, { status: 500 });
  }
}
