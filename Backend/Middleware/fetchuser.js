const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require('../config/auth');

const fetchuser = (req, res, next) => {
  // JWT token se user nikalna aur req object me store karna
  const token = req.header('authToken');
  if (!token) {
    return res.status(401).send({ error: "Please authenticate using a valid token" });
  }

  try {
    const data = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof data.user?.id !== 'string' || !/^[a-f\d]{24}$/i.test(data.user.id)) {
      return res.status(401).json({ error: "Please authenticate using a valid token" });
    }
    // A token proves identity only. Administrator privileges are read from MongoDB.
    req.user = { id: data.user.id };
    next(); // ab next route/middleware ko control do
  } catch (error) {
    res.status(401).send({ error: "Please authenticate using a valid token" });
  }
};

module.exports = fetchuser;
