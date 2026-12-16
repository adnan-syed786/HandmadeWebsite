function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

// Case-insensitive lookup also supports accounts registered before normalization.
function emailFilter(value) {
  const escaped = normalizeEmail(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return { email: { $regex: `^${escaped}$`, $options: "i" } };
}

module.exports = { normalizeEmail, emailFilter };
