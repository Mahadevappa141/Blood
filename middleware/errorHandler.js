class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

const asyncHandler = (fn) => (req, res, next) => {
  try {
    const result = fn(req, res, next);
    if (result && typeof result.catch === 'function') {
      result.catch(next);
    }
  } catch (err) {
    next(err);
  }
};

function errorHandler(err, _req, res, _next) {
  const status = err.statusCode || 400;
  if (status >= 500) {
    console.error('[LifeLine Server Error]', err);
  }
  res.status(status).json({
    error: status >= 500 ? 'Internal server error. Please try again.' : err.message || 'Request failed.'
  });
}

module.exports = {
  AppError,
  asyncHandler,
  errorHandler
};
