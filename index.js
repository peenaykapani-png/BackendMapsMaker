const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const userRoutes = require('./routes/user.route.js');
const photoRoutes = require('./routes/photo.route.js');
const cookieParser = require('cookie-parser');
const passport = require('passport');
const session = require('express-session');
const Image = require('./models/Image.model.js');

require('./auth/google.js');

dotenv.config();

const app = express();

// ------------------- Middlewares -------------------
app.use(cors({
  origin: process.env.FRONTEND_URL,
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true,
}));


app.set('trust proxy', 1);

app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  proxy: true,
  cookie: {
  secure: true,
  httpOnly: true,
  sameSite: 'none',
  maxAge: 24 * 60 * 60 * 1000
}
}));

app.use(passport.initialize());
app.use(passport.session());
app.use(express.json());
app.use(cookieParser());

// ------------------- Routes -------------------
app.use('/users', userRoutes);
app.use('/photos', photoRoutes);

// Root route
app.get('/', (req, res) => {
  res.send('<a href="/auth/google">Continue With Google</a>');
});

// Ignore favicon to prevent 502
app.get('/favicon.ico', (req, res) => res.sendStatus(204));

// Google Auth routes
app.get('/auth/google',
  passport.authenticate('google', {
    scope: ['profile', 'email', 'https://www.googleapis.com/auth/drive.readonly'],
    accessType: 'offline',
    prompt: 'consent'
  })
);

app.get('/gtoken',
  passport.authenticate('google', {
    failureRedirect: `${process.env.FRONTEND_URL}/home`,
    successRedirect: '/photos/sync-images',
  })
);

app.get('/logout', (req, res, next) => {
  req.logout(err => {
    if (err) return next(err);
    res.redirect('/');
  });
});

// Test API for images
app.get('/api/images', async (req, res) => {
  try {
    const images = await Image.find({ latitude: { $ne: null }, longitude: { $ne: null } });
    res.json(images);
  } catch (err) {
    console.error('Failed to fetch images:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ------------------- Start Server (Railway) -------------------

// ✅ Railway provides the PORT automatically
const PORT = process.env.PORT;
if (!PORT) {
  console.error('❌ No PORT defined. Railway provides PORT automatically.');
  process.exit(1);
}

// Start server only after DB is connected
connectDB()
  .then(() => {
    console.log('✅ MongoDB connected');
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  })
  .catch(err => {
    console.error('❌ MongoDB connection failed:', err.message);
  });

// Export for Vercel (optional)
module.exports = app;
comp index js code
