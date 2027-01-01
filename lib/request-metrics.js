export function createRequestMetrics() {
  const startedAt = Date.now();
  let requests = 0, errors = 0, totalMs = 0;
  return {
    middleware(req, res, next) {
      const start = performance.now();
      res.once("finish", () => {
        requests++;
        if (res.statusCode >= 500) errors++;
        totalMs += performance.now() - start;
      });
      next();
    },
    snapshot() {
      return { uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
        requests, serverErrors: errors, averageRequestMs: requests ? Math.round(totalMs / requests) : 0 };
    }
  };
}
