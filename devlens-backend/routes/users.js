import express from "express";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(requireAuth);

router.get("/profile", (req, res) => res.json({ user: req.user }));
router.put("/profile", async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { name: String(req.body.name || "").trim() } },
      { new: true, runValidators: true }
    ).select("-password");
    res.json({ user });
  } catch (error) { next(error); }
});
router.put("/change-password", async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select("+password");
    if (!user || !(await user.comparePassword(req.body.currentPassword || ""))) {
      return res.status(401).json({ error: "Current password is incorrect" });
    }
    if (!req.body.newPassword || req.body.newPassword.length < 8) {
      return res.status(400).json({ error: "New password must be at least 8 characters" });
    }
    user.password = await bcrypt.hash(req.body.newPassword, 12);
    await user.save();
    res.json({ message: "Password updated" });
  } catch (error) { next(error); }
});
export default router;
