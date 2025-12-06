const { PrismaClient } = require('@prisma/client');
const { fetchShopifyData } = require('../utils/shopify');

const prisma = new PrismaClient();

exports.syncShopifyData = async (req, res) => {
  try {
    const { tenantId } = req;

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId }
    });

    if (!tenant || !tenant.shopifyAccessToken) {
      return res.status(400).json({ error: 'Shopify credentials not configured' });
    }

    await syncTenantData(tenant);

    res.json({ message: 'Sync completed successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.configureShopify = async (req, res) => {
  try {
    const { tenantId } = req;
    const { shopifyAccessToken } = req.body;

    await prisma.tenant.update({
      where: { id: tenantId },
      data: { shopifyAccessToken }
    });

    res.json({ message: 'Shopify configured successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.webhookHandler = async (req, res) => {
  try {
    const { topic } = req.headers;
    const data = req.body;

    // Handle different webhook topics
    console.log('Webhook received:', topic, data);

    res.status(200).send('Webhook received');
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.syncAllTenants = async () => {
  try {
    const tenants = await prisma.tenant.findMany({
      where: { shopifyAccessToken: { not: null } }
    });

    for (const tenant of tenants) {
      await syncTenantData(tenant);
    }

    console.log('All tenants synced successfully');
  } catch (error) {
    console.error('Error syncing tenants:', error);
  }
};

async function syncTenantData(tenant) {
  try {
    const { customers, products, orders } = await fetchShopifyData(
      tenant.shopifyStoreName,
      tenant.shopifyAccessToken
    );

    // Sync customers
    for (const customer of customers) {
      await prisma.customer.upsert({
        where: {
          tenantId_shopifyId: {
            tenantId: tenant.id,
            shopifyId: customer.id.toString()
          }
        },
        update: {
          email: customer.email,
          firstName: customer.first_name,
          lastName: customer.last_name,
          totalSpent: parseFloat(customer.total_spent || 0),
          ordersCount: customer.orders_count || 0
        },
        create: {
          tenantId: tenant.id,
          shopifyId: customer.id.toString(),
          email: customer.email,
          firstName: customer.first_name,
          lastName: customer.last_name,
          totalSpent: parseFloat(customer.total_spent || 0),
          ordersCount: customer.orders_count || 0
        }
      });
    }

    // Sync products
    for (const product of products) {
      await prisma.product.upsert({
        where: {
          tenantId_shopifyId: {
            tenantId: tenant.id,
            shopifyId: product.id.toString()
          }
        },
        update: {
          title: product.title,
          price: parseFloat(product.variants?.[0]?.price || 0)
        },
        create: {
          tenantId: tenant.id,
          shopifyId: product.id.toString(),
          title: product.title,
          price: parseFloat(product.variants?.[0]?.price || 0)
        }
      });
    }

    // Sync orders
    for (const order of orders) {
      let customerId = null;
      if (order.customer?.id) {
        const customer = await prisma.customer.findUnique({
          where: {
            tenantId_shopifyId: {
              tenantId: tenant.id,
              shopifyId: order.customer.id.toString()
            }
          }
        });
        customerId = customer?.id;
      }

      const createdOrder = await prisma.order.upsert({
        where: {
          tenantId_shopifyId: {
            tenantId: tenant.id,
            shopifyId: order.id.toString()
          }
        },
        update: {
          customerId,
          totalPrice: parseFloat(order.total_price || 0),
          orderDate: new Date(order.created_at)
        },
        create: {
          tenantId: tenant.id,
          shopifyId: order.id.toString(),
          customerId,
          totalPrice: parseFloat(order.total_price || 0),
          orderDate: new Date(order.created_at)
        }
      });

      // Sync order items
      if (order.line_items) {
        for (const item of order.line_items) {
          const product = await prisma.product.findUnique({
            where: {
              tenantId_shopifyId: {
                tenantId: tenant.id,
                shopifyId: item.product_id.toString()
              }
            }
          });

          if (product) {
            await prisma.orderItem.upsert({
              where: {
                id: `${createdOrder.id}-${item.id}`
              },
              update: {
                quantity: item.quantity,
                price: parseFloat(item.price)
              },
              create: {
                id: `${createdOrder.id}-${item.id}`,
                orderId: createdOrder.id,
                productId: product.id,
                quantity: item.quantity,
                price: parseFloat(item.price)
              }
            });
          }
        }
      }
    }

    console.log(`Synced data for tenant: ${tenant.name}`);
  } catch (error) {
    console.error(`Error syncing tenant ${tenant.name}:`, error);
  }
}