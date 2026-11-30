const bcrypt = require('bcrypt');
const { User } = require('../models');
const { generateToken } = require('../utils/jwt');

const DUMMY_HASH = bcrypt.hashSync('timing-equalizer', 10);
const MAX_PASSWORD_BYTES = 72;

// Admin login with simple password check
const adminLogin = async (req, res) => {
  try {
    const { password } = req.body;

    if (!process.env.ADMIN_PASSWORD) {
      return res.status(503).json({ error: true, message: 'Admin login is not configured.' });
    }

    if (password === process.env.ADMIN_PASSWORD) {
      const token = generateToken({ role: 'admin', id: 'admin', email: 'admin' });
      res.status(200).json({
        error: false,
        message: 'Admin login successful.',
        data: {
          role: 'admin',
          token
        }
      });
    } else {
      res.status(401).json({ error: true, message: 'Invalid admin password.' });
    }
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ error: true, message: 'Error during admin login.' });
  }
};

// Member registration
const memberRegister = async (req, res) => {
  try {
    const [email, password, firstName, lastName, accessCode] = ['email', 'password', 'firstName', 'lastName', 'accessCode'].map(
      (key) => (typeof req.body[key] === 'string' ? req.body[key].trim() : '')
    );

    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({ 
        error: true, 
        message: 'Please provide email, password, firstName, and lastName.' 
      });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: true, message: 'Password must be at least 8 characters.' });
    }
    if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
      return res.status(400).json({ error: true, message: 'Password must be 72 characters or fewer.' });
    }

    if (!process.env.MEMBER_ACCESS_CODE || accessCode !== process.env.MEMBER_ACCESS_CODE) {
      return res.status(403).json({ 
        error: true, 
        message: 'Invalid access code.' 
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ 
        error: true, 
        message: 'User with this email already exists.' 
      });
    }

    // Create new user
    const user = new User({
      email: email.toLowerCase(),
      password, // Will be hashed by pre-save hook
      firstName,
      lastName,
      role: 'member'
    });

    await user.save();

    // Generate token
    const token = generateToken({
      id: user._id.toString(),
      email: user.email,
      role: user.role
    });

    res.status(201).json({
      error: false,
      message: 'Registration successful.',
      data: {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role
        },
        token
      }
    });
  } catch (error) {
    console.error('Member registration error:', error);
    
    // Handle duplicate email error
    if (error.code === 11000) {
      return res.status(400).json({ 
        error: true, 
        message: 'User with this email already exists.' 
      });
    }

    res.status(500).json({ 
      error: true, 
      message: 'Error during registration.' 
    });
  }
};

// Member login
const memberLogin = async (req, res) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ 
        error: true, 
        message: 'Please provide email and password.' 
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    const isValidPassword = user ? await user.validPassword(password) : await bcrypt.compare(password, DUMMY_HASH);
    if (!user || !isValidPassword) {
      return res.status(401).json({ 
        error: true, 
        message: 'Invalid email or password.' 
      });
    }

    if (!user.isActive) {
      return res.status(403).json({ 
        error: true, 
        message: 'Account is deactivated. Please contact support.' 
      });
    }

    // Generate token
    const token = generateToken({
      id: user._id.toString(),
      email: user.email,
      role: user.role
    });


    res.status(200).json({
      error: false,
      message: 'Login successful.',
      data: {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role
        },
        token
      }
    });
  } catch (error) {
    console.error('Member login error:', error);
    res.status(500).json({ 
      error: true, 
      message: 'Error during login.' 
    });
  }
};

// Get current user profile (works for both admin and members)
const getCurrentUser = async (req, res) => {
  try {
    // If admin (from admin login)
    if (req.user.role === 'admin' && req.user.id === 'admin') {
      return res.status(200).json({
        error: false,
        data: {
          role: 'admin',
          id: 'admin'
        }
      });
    }

    // If member, fetch from database
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ 
        error: true, 
        message: 'User not found.' 
      });
    }

    res.status(200).json({
      error: false,
      data: {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({ 
      error: true, 
      message: 'Error retrieving user profile.' 
    });
  }
};

// Legacy function name for backwards compatibility
const getAdminProfile = getCurrentUser;

module.exports = {
  adminLogin,
  memberRegister,
  memberLogin,
  getCurrentUser,
  getAdminProfile
};
