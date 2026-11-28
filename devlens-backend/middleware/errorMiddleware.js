export function errorMiddleware(err, req, res, next) {
  console.error(err);
  if (err.code === 11000) return res.status(409).json({ error: "Email or repository already exists" });
  res.status(err.statusCode || 500).json({
    error: err.statusCode ? err.message : "Something went wrong",
  });
}
