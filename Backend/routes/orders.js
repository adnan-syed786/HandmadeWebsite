const express = require("express");
const { body, validationResult } = require("express-validator");
const fetchuser = require("../Middleware/fetchuser");
const Order = require("../Models/Order");
const { createOrder, CheckoutError } = require("../services/createOrder");

const router = express.Router();

// POST /api/orders - cash-on-delivery checkout
router.post(
  "/",
  fetchuser,
  [
    body("products").isArray({ min: 1, max: 100 }),
    body("products.*.product").isMongoId(),
    body("products.*.quantity").custom(value => Number.isInteger(value) && value > 0 && value <= 10000),
    body("products.*.size").optional().isString().isLength({ max: 50 }),
    body("shippingAddress").isObject(),
    body("shippingAddress.name", "Enter your full name.").isString().trim().isLength({ min: 2, max: 100 }),
    body("shippingAddress.address", "Enter your house number and street.").isString().trim().isLength({ min: 5, max: 300 }),
    body("shippingAddress.city", "Enter your city.").isString().trim().isLength({ min: 2, max: 100 }),
    body("shippingAddress.zipCode", "Enter a valid 6-digit PIN code.").isString().trim().matches(/^[1-9]\d{5}$/),
    body("shippingAddress.phoneNumber", "Enter a valid mobile number.").isString().trim().matches(/^(?:\+?91[\s-]?)?[6-9]\d{9}$/),
    body("paymentMethod").optional().isIn(["cod"]),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { products, shippingAddress } = req.body;

    try {
      const order = await createOrder({
        userId: req.user.id,
        products,
        shippingAddress: {
          name: shippingAddress.name,
          address: shippingAddress.address,
          city: shippingAddress.city,
          zipCode: shippingAddress.zipCode,
          phoneNumber: shippingAddress.phoneNumber,
        },
      });

      res.status(201).json(order);
    } catch (err) {
      if (err instanceof CheckoutError) return res.status(err.status).json({ error: err.message });
      console.error(err);
      res.status(500).json({ error: "Internal Server Error" });
    }
  }
);

// GET /api/orders/my - current user's order history
router.get("/my", fetchuser, async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user.id })
      .populate("products.product", "name price imageUrl")
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

module.exports = router;
