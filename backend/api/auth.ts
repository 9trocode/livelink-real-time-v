import { Router, Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { User, JWTPayload } from '../types.js';
import { createUser } from '../db.js';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'development-secret-key';

// Rate limiting (basic in-memory implementation)
const rateLimitMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 10;

function rateLimit(req: Request, res: Response, next: NextFunction) {
  const clientIP = req.ip || req.connection.remoteAddress || 'unknown';
  const now = Date.now();
  
  if (!rateLimitMap.has(clientIP)) {
    rateLimitMap.set(clientIP, []);
  }
  
  const requests = rateLimitMap.get(clientIP)!;
  
  // Remove old requests outside the window
  while (requests.length > 0 && requests[0] < now - RATE_LIMIT_WINDOW) {
    requests.shift();
  }
  
  if (requests.length >= RATE_LIMIT_MAX_REQUESTS) {
    return res.status(429).json({
      error: 'Too many requests',
      message: 'Rate limit exceeded. Please try again later.'
    });
  }
  
  requests.push(now);
  next();
}

// Middleware to verify JWT
export function verifyJWT(req: Request & { user?: User }, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Missing or invalid authorization header'
    });
  }
  
  const token = authHeader.substring(7);
  
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
    req.user = {
      id: decoded.id,
      displayName: decoded.displayName
    };
    next();
  } catch (error) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or expired token'
    });
  }
}

// POST /auth/guest - Create guest account and return JWT
router.post('/guest', rateLimit, (req: Request, res: Response) => {
  try {
    const { displayName } = req.body;
    
    if (!displayName || typeof displayName !== 'string' || displayName.trim().length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'displayName is required and must be a non-empty string'
      });
    }
    
    if (displayName.trim().length > 50) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'displayName must be 50 characters or less'
      });
    }
    
    const user: User = {
      id: crypto.randomUUID(),
      displayName: displayName.trim()
    };
    
    // Store user in database
    createUser(user);
    
    // Generate JWT token
    const token = jwt.sign(
      { id: user.id, displayName: user.displayName },
      JWT_SECRET,
      { expiresIn: '12h' }
    );
    
    res.status(201).json({
      token,
      user: {
        id: user.id,
        displayName: user.displayName
      }
    });
    
  } catch (error) {
    console.error('Error creating guest user:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to create guest account'
    });
  }
});

// GET /auth/verify - Verify JWT token (for frontend to check if token is still valid)
router.get('/verify', verifyJWT, (req: Request & { user?: User }, res: Response) => {
  res.json({
    valid: true,
    user: req.user
  });
});

export default router;