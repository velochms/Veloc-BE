import { Router } from "express";
import { loginLimiter } from "../../shared/middleware/rate-limit.js";
import { authController } from "./auth.controller.js";
import { authenticate, verifyOrigin } from "./auth.middleware.js";

export const authRouter = Router();

authRouter.post("/login", loginLimiter, authController.login);
authRouter.post("/logout", authenticate, verifyOrigin, authController.logout);
authRouter.get("/me", authenticate, authController.me);
authRouter.patch("/password", authenticate, verifyOrigin, authController.changePassword);
