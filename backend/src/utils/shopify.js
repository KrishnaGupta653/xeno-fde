const axios = require('axios');

exports.fetchShopifyData = async (storeName, accessToken) => {
  const baseUrl = `https://${storeName}.myshopify.com/admin/api/2024-01`;
  
  const headers = {
    'X-Shopify-Access-Token': accessToken,
    'Content-Type': 'application/json'
  };

  try {
    const [customersRes, productsRes, ordersRes] = await Promise.all([
      axios.get(`${baseUrl}/customers.json`, { headers }),
      axios.get(`${baseUrl}/products.json`, { headers }),
      axios.get(`${baseUrl}/orders.json?status=any`, { headers })
    ]);

    return {
      customers: customersRes.data.customers || [],
      products: productsRes.data.products || [],
      orders: ordersRes.data.orders || []
    };
  } catch (error) {
    console.error('Error fetching Shopify data:', error.response?.data || error.message);
    throw new Error('Failed to fetch Shopify data');
  }
};