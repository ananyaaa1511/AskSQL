import rateLimit from "express-rate-limit";

// Login: 5 tries per 15 minutes
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: {
    success: false,
    message: "Too many login attempts. Try again after 15 minutes.",
  },
});

// Ask: 10 questions per minute
export const askLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: {
    success: false,
    message: "Too many questions. Please wait a minute.",
  },
});