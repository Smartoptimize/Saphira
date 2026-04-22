import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import type { Request } from "express";

function keyByUserOrIp(req: Request): string {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return `u:${req.user!.id}`;
  }
  return `ip:${ipKeyGenerator(req.ip || "unknown")}`;
}

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many auth requests, please try again later." },
});

export const voiceLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: keyByUserOrIp,
  message: { error: "You're sending voice messages too quickly. Please wait a moment." },
});

export const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: keyByUserOrIp,
  message: { error: "You're sending chat messages too quickly. Please wait a moment." },
});

export const agoraLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: keyByUserOrIp,
  message: { error: "Too many voice session requests, please slow down." },
});

export const featureInterestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: keyByUserOrIp,
  message: { error: "Too many feature interest requests." },
});

export const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: keyByUserOrIp,
  message: { error: "Too many reports submitted." },
});

export const accountLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: keyByUserOrIp,
  message: { error: "Too many account operations, please try again later." },
});
