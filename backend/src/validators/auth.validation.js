import Joi from 'joi';

export const loginSchema = Joi.object({
  name: Joi.string().trim().min(1).max(100).required(),
  password: Joi.string().required()
});

export const refreshSchema = Joi.object({
  refreshToken: Joi.string().required()
});

export const logoutSchema = refreshSchema;
