import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await auth();

    if (!session?.user || session.user.role !== 'ADMIN') {
      return NextResponse.json(
        { success: false, error: 'Unauthorized.' },
        { status: 401 }
      );
    }

    const customers = await prisma.user.findMany({
      where: {
        role: 'CUSTOMER',
      },
      select: {
        id: true,
        name: true,
        firstName: true,
        lastName: true,
        email: true,
        copyTradingWallet: {
          select: {
            id: true,
            balance: true,
            currency: true,
            transactions: {
              orderBy: {
                createdAt: 'desc',
              },
              take: 10,
              select: {
                id: true,
                amount: true,
                type: true,
                description: true,
                reference: true,
                createdAt: true,
                adminId: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return NextResponse.json({
      success: true,
      data: customers.map((customer) => ({
        id: customer.id,
        name:
          [customer.firstName, customer.lastName].filter(Boolean).join(' ') ||
          customer.name ||
          'Unnamed Customer',
        email: customer.email,
        walletBalance: customer.copyTradingWallet?.balance.toString() ?? '0.00',
        currency: customer.copyTradingWallet?.currency ?? 'USD',
        transactions: (customer.copyTradingWallet?.transactions ?? []).map(
          (transaction) => ({
            ...transaction,
            amount: transaction.amount.toString(),
            createdAt: transaction.createdAt.toISOString(),
          })
        ),
      })),
    });
  } catch (error) {
    console.error('GET admin copy trading customers:', error);

    return NextResponse.json(
      { success: false, error: 'Failed to load customer wallets.' },
      { status: 500 }
    );
  }
}