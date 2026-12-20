import express from "express";
import { executeCode } from "../controllers/executeController.js";
import { protect } from "../middleware/authMiddleware.js";
import { executeRateLimiter } from "../middleware/rateLimitMiddleware.js";

const router = express.Router();

router.post("/api/execute", protect, executeRateLimiter, executeCode);

export default router;
