export function resSuccess (res, data, message, status = 200) {
  console.log('Success res:', { status, data });
  return res.status(status).json({
    status: 'success',
    success: true,
    message,
    data,
  });
}

export function resError (res, status = 500, message, details) {
  const error = { message };
  if (message === error.message) delete error.message;

  if (details) error.details = details;

  return res.status(status).json({
    status: 'failed',
    success: false,
    message,
    error,
  });
}
