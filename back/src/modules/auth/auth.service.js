import * as authRepository from './auth.repository.js';
import { generateToken } from '../../utils/jwt.js';
import { hashPassword, comparePassword } from '../../utils/password.js';
import { logActivity } from '../activityLogs/activityLogs.service.js';

export const register = async ({ username, email, password, fullName }) => {
  const existingUser = await authRepository.findByEmail(email);
  if (existingUser) {
    const err = new Error('Email already registered');
    err.statusCode = 409;
    throw err;
  }

  const existingUsername = await authRepository.findByUsername(username);
  if (existingUsername) {
    const err = new Error('Username already taken');
    err.statusCode = 409;
    throw err;
  }

  const hashedPassword = await hashPassword(password);
  const userId = await authRepository.createUser({
    username,
    email,
    password: hashedPassword,
    fullName
  });

  logActivity(userId, 'register', JSON.stringify({ username }));

  const token = generateToken({ id: userId, role: 'student' });

  return {
    token,
    user: { id: userId, username, email, fullName, role: 'student', avatar: null, bio: null, xp: 0, level: 1 },
  };
};

export const login = async ({ email, password }) => {
  const user = await authRepository.findByEmail(email);
  if (!user) {
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  const isMatch = await comparePassword(password, user.password);
  if (!isMatch) {
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  if (user.status === 'suspended' || (Number(user.isVerified) === 0 && user.otp)) {
    const message = user.status === 'suspended' ? 'Your account is suspended.' : 'Please verify your email before signing in.';
    throw Object.assign(new Error(message), { statusCode: 403 });
  }
  const token = generateToken({ id: user.id, role: user.role });
  const profile = await authRepository.findById(user.id);
  const authUser = profile || user;

  logActivity(user.id, 'login', null);

  return {
    token,
    user: {
      id: authUser.id,
      username: authUser.username,
      email: authUser.email,
      fullName: authUser.fullName,
      role: authUser.role,
      avatar: authUser.avatar,
      bio: authUser.bio,
      xp: authUser.xp,
      level: authUser.level,
      adminRoles: authUser.adminRoles || [],
    },
  };
};

export const getMe = async (userId) => {
  const user = await authRepository.findById(userId);
  if (!user) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }
  return user;
};

export const switchRole = async (userId) => {
  const user = await authRepository.findById(userId);
  if (!user) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }

  if (!['student', 'organizer'].includes(user.role) || user.adminRoles?.length) {
    throw Object.assign(new Error('Admin accounts cannot switch to a participant role.'), { statusCode: 403 });
  }
  const newRole = user.role === 'student' ? 'organizer' : 'student';
  await authRepository.updateRole(userId, newRole);

  const token = generateToken({ id: user.id, role: newRole });

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: newRole,
      avatar: user.avatar,
      bio: user.bio,
      xp: user.xp,
      level: user.level,
    },
  };
};
