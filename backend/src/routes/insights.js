const express = require("express");
const {
  getOverview,
  getOrdersByDate,
  getTopCustomers,
} = require("../controllers/insightsController");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

router.get("/overview", authMiddleware, getOverview);
router.get("/orders-by-date", authMiddleware, getOrdersByDate);
router.get("/top-customers", authMiddleware, getTopCustomers);

module.exports = router;
