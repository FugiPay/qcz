// Best guess of the real visitor address behind Render and Cloudflare
export const clientIp = (req) => String(req.get('true-client-ip') || req.get('cf-connecting-ip') || req.ip || 'unknown').trim();
