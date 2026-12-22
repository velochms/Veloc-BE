import { Router, type RequestHandler } from "express";
import { loginLimiter } from "../../shared/middleware/rate-limit.js";
import { authController } from "./auth.controller.js";
import { authenticate, verifyOrigin } from "./auth.middleware.js";

export const authRouter = Router();

authRouter.post("/login", loginLimiter, authController.login);
/**
 * Logging out only clears the session cookie, so it works without a valid session (an expired
 * cookie, or one signed by another environment's secret, must still be removable).
 * ?everywhere=true revokes all sessions and does need a signed-in, same-origin request.
 */
const authIfEverywhere: RequestHandler = async (req, res, next) => {
  if (req.query.everywhere !== "true") return next();
  // authenticate throws (rejects) when signed out; Express 5 forwards that to the error handler.
  await authenticate(req, res, () => verifyOrigin(req, res, next));
};
authRouter.post("/logout", authIfEverywhere, authController.logout);
authRouter.get("/me", authenticate, authController.me);
authRouter.patch("/password", authenticate, verifyOrigin, authController.changePassword);
