import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const ALLOWED_STATUSES = [
  'PENDING_APPROVAL',
  'ACTIVE',
  'PAUSED',
  'REJECTED',
  'TERMINATED',
] as const;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 403 });
    }

    const { id } = await context.params;
    const body = await request.json();

    const allocation = String(body.allocatedAmount ?? '').trim();
    const stopLoss = String(body.stopLossPercentage ?? '').trim();
    const status = String(body.status ?? '');

    if (!/^\d{1,14}(\.\d{1,2})?$/.test(allocation) || Number(allocation) <= 0) {
      return NextResponse.json({ success: false, error: 'Allocation must be a positive amount with up to 2 decimal places.' }, { status: 400 });
    }

    if (!/^\d{1,3}(\.\d{1,2})?$/.test(stopLoss) || Number(stopLoss) < 0 || Number(stopLoss) > 100) {
      return NextResponse.json({ success: false, error: 'Stop loss must be between 0 and 100.' }, { status: 400 });
    }

    if (!ALLOWED_STATUSES.includes(status as (typeof ALLOWED_STATUSES)[number])) {
      return NextResponse.json({ success: false, error: 'Invalid Copy Trading status.' }, { status: 400 });
    }

    const existing = await prisma.copyRelation.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Copy relation not found.' }, { status: 404 });
    }

    const updated = await prisma.copyRelation.update({
      where: { id },
      data: {
        allocatedAmount: allocation,
        stopLossPercentage: stopLoss,
        status: status as (typeof ALLOWED_STATUSES)[number],
      },
      select: { id: true, allocatedAmount: true, stopLossPercentage: true, status: true },
    });

    return NextResponse.json({
      success: true,
      message: 'Trader allocation and settings updated.',
      data: {
        ...updated,
        allocatedAmount: updated.allocatedAmount.toString(),
        stopLossPercentage: updated.stopLossPercentage.toString(),
      },
    });
  } catch (error) {
    console.error('PATCH /api/admin/copy-trading/relations/[id]:', error);
    return NextResponse.json({ success: false, error: 'Failed to update trader settings.' }, { status: 500 });
  }
}
