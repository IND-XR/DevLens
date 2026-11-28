import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { connectDatabase } from "./config/db.js";
import authRoutes from "./routes/auth.js";
import repositoryRoutes from "./routes/repositories.js";
import userRoutes from "./routes/users.js";
import { errorMiddleware } from "./middleware/errorMiddleware.js";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json());

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/repositories", repositoryRoutes);
app.use("/api/users", userRoutes);
app.use(errorMiddleware);

connectDatabase()
  .then(() => app.listen(PORT, () => console.log(`DevLens API listening on http://localhost:${PORT}`)))
  .catch((error) => { console.error("Unable to start server:", error.message); process.exit(1); });
