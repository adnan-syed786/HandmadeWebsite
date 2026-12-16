const express = require("express");
const router = express.Router();
const User = require("../Models/User");
const { body, validationResult } = require("express-validator");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const fetchuser = require("../Middleware/fetchuser");
const { normalizeEmail, emailFilter } = require("../utils/email");

const { JWT_SECRET } = require('../config/auth');

// simple POST route
// route 1 //no login required "/api/auth/createuser"
router.post(
  "/createuser",
  [
    //use express validator 
    body("name", "Enter a valid name").isLength({ min: 3 }),
    body("email", "Enter a valid email").trim().isEmail().customSanitizer(normalizeEmail),
    body("phoneNumber", "Enter a valid phone number").isLength({ min: 10 }),
    body("address", "Enter a valid address").isLength({ min: 5 }),
    body("gender", "Select a valid gender").isIn([
      "male",
      "female",
    ]),
    body("city", "Enter a valid city").isLength({ min: 2 }),
    body("state", "Select a state").notEmpty(),
    body("zipCode", "Enter a valid ZIP code").isLength({ min: 5 }),
    body("country", "Enter a valid country").notEmpty(),
    body("password", "Password must be at least 5 characters").isLength({
      min: 5,
    }),
  ],
  async (req, res) => {
    // find the validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      // check whether the user with this email already exists
      let user = await User.findOne(emailFilter(req.body.email));
      if (user) {
        return res
          .status(400)
          .json({ error: "Sorry, a user with this email already exists" });
      }

      //create a sequre password
  const salt = await bcrypt.genSalt(10);
  const secPass = await bcrypt.hash(req.body.password, salt);

      // create new user
      user = await User.create({
        name: req.body.name,
        email: req.body.email,
        phoneNumber: req.body.phoneNumber,
        address: req.body.address,
        addressLine2: req.body.addressLine2 || "",
        city: req.body.city,
        state: req.body.state,
        zipCode: req.body.zipCode,
        country: req.body.country,
        gender: req.body.gender,
        password: secPass,
        // Public registration never grants administrator privileges.
        role: 'user',
      });

      //use jwt
      const data = {
        user: {
          id: user.id,
        },
      };
  const authToken = jwt.sign(data, JWT_SECRET);
  res.json({ authToken });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(400).json({ error: "Sorry, a user with this email already exists" });
      }
      console.error(err.message);
      res.status(500).send("Internal Server Error");
    }
  }
);
   
// Authenticate a user
// Route 2 // no login required "/api/auth/login"
router.post(
  "/login",
  [
    body("email", "Enter a valid email").trim().isEmail().customSanitizer(normalizeEmail),
    body("password", "Password can't be blank").exists(),
  ],
  async (req, res) => {
    // check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    try {
      // check if user exists
      let user = await User.findOne(emailFilter(email));
      if (!user) {
        return res.status(400).json({ error: "Invalid credentials" });
      }

      // compare password
  const passcompare = await bcrypt.compare(password, user.password);
      if (!passcompare) {
        return res
          .status(400)
          .json({ errors: "Please try to login with correct credentials" });
      }

      // generate JWT
      const data = {
        user: {
          id: user.id,
        },
      };
  const authToken = jwt.sign(data, JWT_SECRET);
  res.json({ authToken });
    } catch (error) {
      console.error(error.message);
      res.status(500).send("Internal Server Error");
    }
  }
)


//Route 3 get loginuser details post "/api/auth/getuser" .ogin required
//pass middlware
router.post(
  "/getuser",fetchuser,async (req, res) => {

try {
    const userId = req.user.id;
    const loggedInUser = await User.findById(userId).select("-password");
    if (!loggedInUser) return res.status(401).json({ error: "Account no longer exists" });
    res.send(loggedInUser);

} 
catch (error) {
  console.error(error.message);
      res.status(500).send("Internal Server Error");
   }
  })



module.exports = router;
