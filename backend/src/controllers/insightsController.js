const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

exports.getOverview = async (req, res) => {
  try {
    const { tenantId } = req;

    const totalCustomers = await prisma.customer.count({
      where: { tenantId }
    });

    const totalOrders = await prisma.order.count({
      where: { tenantId }
    });

    const revenueResult = await prisma.order.aggregate({
      where: { tenantId },
      _sum: { totalPrice: true }
    });

    const totalRevenue = revenueResult._sum.totalPrice || 0;

    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    res.json({
      totalCustomers,
      totalOrders,
      totalRevenue,
      avgOrderValue
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getOrdersByDate = async (req, res) => {
  try {
    const { tenantId } = req;
    const { startDate, endDate } = req.query;

    const whereClause = { tenantId };

    if (startDate || endDate) {
      whereClause.orderDate = {};
      if (startDate) whereClause.orderDate.gte = new Date(startDate);
      if (endDate) whereClause.orderDate.lte = new Date(endDate);
    }

    const orders = await prisma.order.findMany({
      where: whereClause,
      orderBy: { orderDate: 'asc' }
    });

    const groupedOrders = orders.reduce((acc, order) => {
      const date = order.orderDate.toISOString().split('T')[0];
      if (!acc[date]) {
        acc[date] = { date, count: 0, revenue: 0 };
      }
      acc[date].count++;
      acc[date].revenue += order.totalPrice;
      return acc;
    }, {});

    res.json(Object.values(groupedOrders));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getTopCustomers = async (req, res) => {
  try {
    const { tenantId } = req;
    const limit = parseInt(req.query.limit) || 5;

    const topCustomers = await prisma.customer.findMany({
      where: { tenantId },
      orderBy: { totalSpent: 'desc' },
      take: limit
    });

    res.json(topCustomers);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};