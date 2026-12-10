import * as authService from '../services/auth.service.js';

function sendAuthSuccess (res, data, message) {
  return res.json({
    status: 'success',
    success: true,
    message,
    data
  });
}

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.validated;
    const data = await authService.login({ email, password });
    return sendAuthSuccess(res, data, 'Login successful');
  } catch (error) {
    next(error);
  }
};

export const refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.validated;
    const data = await authService.refresh({ refreshToken });
    return sendAuthSuccess(res, data, 'Token refreshed');
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    const { refreshToken } = req.validated;
    const data = await authService.logout({ refreshToken });
    return sendAuthSuccess(res, data, 'Logout successful');
  } catch (error) {
    next(error);
  }
};
