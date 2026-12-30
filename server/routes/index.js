import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import * as users from '../controllers/userController.js';
import * as conversations from '../controllers/conversationController.js';
import * as messages from '../controllers/messageController.js';
import { requireAuth } from '../middleware/auth.js';
import { avatarUpload, rejectOperators } from '../middleware/security.js';
import { validate } from '../middleware/validate.js';
import { send } from '../utils/http.js';

export function createRouter(limit) {
  const router = Router();
  router.get('/health', (_req, res) => send(res, { status: 'ok' }));

  const authRouter = Router();
  authRouter.post('/register', limit.register, avatarUpload, rejectOperators, validate.register, auth.register);
  authRouter.post('/login', limit.login, validate.login, auth.login);
  authRouter.post('/logout', requireAuth, auth.logout);
  authRouter.get('/me', requireAuth, auth.me);
  router.use('/auth', authRouter);

  const userRouter = Router().use(requireAuth);
  userRouter.get('/', validate.userList, users.listUsers);
  userRouter.get('/search', validate.userList, users.listUsers);
  userRouter.put('/profile', avatarUpload, rejectOperators, validate.profile, users.updateProfile);
  userRouter.put('/password', limit.password, validate.password, users.changePassword);
  userRouter.get('/:id', validate.id('user'), users.getUser);
  router.use('/users', userRouter);

  const conversationRouter = Router().use(requireAuth);
  conversationRouter.post('/', validate.createConversation, conversations.create);
  conversationRouter.get('/', validate.conversationList, conversations.list);
  conversationRouter.get('/:id', validate.id('conversation'), conversations.get);
  conversationRouter.delete('/:id', validate.id('conversation'), conversations.remove);
  router.use('/conversations', conversationRouter);

  const messageRouter = Router().use(requireAuth);
  messageRouter.get('/:conversationId', validate.messageList, messages.list);
  messageRouter.post('/', validate.createMessage, messages.create);
  messageRouter.put('/:id/read', validate.id('message'), messages.read);
  messageRouter.delete('/:id', validate.id('message'), messages.remove);
  router.use('/messages', messageRouter);

  router.get('/avatars/:id', requireAuth, validate.id('image'), users.getAvatar);
  return router;
}
