import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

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
    const action = body.action;

    if (action !== 'APPROVE' && action !== 'REJECT') {
      return NextResponse.json({ success: false, error: 'Invalid action.' }, { status: 400 });
    }

    const existing = await prisma.copyRelation.findUnique({
      where: { id },
      select: { id: true, status: true },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: 'Copy request not found.' }, { status: 404 });
    }

    if (existing.status !== 'PENDING_APPROVAL') {
      return NextResponse.json({ success: false, error: 'This request is no longer pending.' }, { status: 409 });
    }

    const updated = await prisma.copyRelation.update({
      where: { id },
      data: { status: action === 'APPROVE' ? 'ACTIVE' : 'REJECTED' },
      select: { id: true, status: true },
    });

    return NextResponse.json({
      success: true,
      message: action === 'APPROVE' ? 'Copy trading request approved.' : 'Copy trading request rejected.',
      data: updated,
    });
  } catch (error) {
    console.error('PATCH /api/admin/copy-requests/[id]:', error);
    return NextResponse.json({ success: false, error: 'Failed to update copy request.' }, { status: 500 });
  }
}
