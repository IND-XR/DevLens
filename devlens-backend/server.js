import "dotenv/config";
import express from "express";
import cors from "cors";
import analyzeRoute from "./routes/analyze.js";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors()); // frontend (alag port/domain) se request aane dena
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ status: "DevLens backend running" });
});

app.use("/api/analyze", analyzeRoute);

app.listen(PORT, () => {
  console.log(`DevLens backend chal raha hai: http://localhost:${PORT}`);
});
