const express = require("express");
const {
  syncShopifyData,
  configureShopify,
  webhookHandler,
} = require("../controllers/shopifyController");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

router.post("/sync", authMiddleware, syncShopifyData);
router.post("/configure", authMiddleware, configureShopify);
router.post("/webhook", webhookHandler);

module.exports = router;
