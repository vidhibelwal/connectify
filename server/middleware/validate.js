import { body, param, query, validationResult } from 'express-validator';
import { ApiError } from '../utils/http.js';

function check(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const errors = {};
  for (const e of result.array({ onlyFirstError: true })) errors[e.path] ??= e.msg;
  next(new ApiError(400, Object.values(errors)[0], errors));
}

const rules = (...list) => [...list, check];

const text = (field, label) => body(field).isString().withMessage(`${label} is required.`).bail();
const name = () => text('name', 'Full name').trim().isLength({ min: 2, max: 50 }).withMessage('Full name must be 2-50 characters.');
const username = () =>
  text('username', 'Username')
    .trim()
    .toLowerCase()
    .matches(/^[a-z0-9_]{3,20}$/)
    .withMessage('Username must be 3-20 letters, numbers or underscores.');
const strongPassword = (field) =>
  text(field, 'Password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters.')
    .custom((v) => Buffer.byteLength(v) <= 72)
    .withMessage('Password is too long (72 bytes maximum).')
    .matches(/[a-z]/)
    .withMessage('Password needs a lowercase letter.')
    .matches(/[A-Z]/)
    .withMessage('Password needs an uppercase letter.')
    .matches(/\d/)
    .withMessage('Password needs a number.');
const matches = (field, other) =>
  text(field, 'Password confirmation')
    .custom((v, { req }) => v === req.body[other])
    .withMessage('Passwords do not match.');
const objectId = (chain, label) => chain.isMongoId().withMessage(`Invalid ${label} ID.`);
const paging = (max) => [
  query('page').optional().isInt({ min: 1, max: 10000 }).withMessage('Invalid page number.'),
  query('limit').optional().isInt({ min: 1, max }).withMessage(`Limit must be between 1 and ${max}.`),
];

export const validate = {
  register: rules(
    name(),
    username(),
    text('email', 'Email').trim().toLowerCase().isEmail().withMessage('Enter a valid email address.').isLength({ max: 254 }),
    strongPassword('password'),
    matches('confirmPassword', 'password'),
  ),
  login: rules(
    text('identifier', 'Email or username').trim().notEmpty().withMessage('Enter your email or username.').isLength({ max: 254 }),
    text('password', 'Password').notEmpty().withMessage('Enter your password.').isLength({ max: 200 }),
  ),
  profile: rules(
    name().optional(),
    username().optional(),
    body('bio').optional().isString().trim().isLength({ max: 160 }).withMessage('Bio can be up to 160 characters.'),
    body('removeAvatar').optional().isBoolean(),
  ),
  password: rules(
    text('currentPassword', 'Current password').notEmpty().withMessage('Enter your current password.'),
    strongPassword('newPassword'),
    matches('confirmPassword', 'newPassword'),
  ),
  id: (label) => rules(objectId(param('id'), label)),
  userList: rules(...paging(50), query('q').optional().isString().isLength({ max: 50 }).withMessage('Search is too long.')),
  conversationList: rules(...paging(100)),
  createConversation: rules(objectId(body('userId').isString().bail(), 'user')),
  messageList: rules(
    objectId(param('conversationId'), 'conversation'),
    query('before').optional().isMongoId().withMessage('Invalid cursor.'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100.'),
  ),
  createMessage: rules(objectId(body('conversationId').isString().bail(), 'conversation'), text('content', 'Message')),
};
