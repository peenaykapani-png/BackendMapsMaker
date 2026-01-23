// index.js
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const userRoutes = require('./routes/user.route.js');
const photoRoutes = require('./routes/photo.route.js');
const cookieParser = require('cookie-parser');
const passport = require('passport');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const Image = require('./models/Image.model.js');

require('./auth/google.js');

dotenv.config();

const app = express();

// ------------------- Middlewares -------------------

// CORS setup
app.use(cors({
  origin: process.env.FRONTEND_URL, // must include https://
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true,
}));

app.set('trust proxy', 1); // for secure cookies behind proxies

// Session setup using MongoStore (production-ready)
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  proxy: true,
  store: MongoStore.create({ mongoUrl: process.env.MONGO_URI }),
  cookie: {
    secure: process.env.NODE_ENV === 'production', // only HTTPS in prod
    httpOnly: true,
    sameSite: 'none', // cross-site cookies for frontend
    maxAge: 24 * 60 * 60 * 1000 // 1 day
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

// Ignore favicon
app.get('/favicon.ico', (req, res) => res.sendStatus(204));

// ------------------- Google Auth -------------------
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

// ------------------- Test API -------------------
app.get('/api/images', async (req, res) => {
  try {
    const images = await Image.find({ latitude: { $ne: null }, longitude: { $ne: null } });
    res.json(images);
  } catch (err) {
    console.error('Failed to fetch images:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ------------------- Start Server -------------------
const PORT = process.env.PORT || 8080; // fallback to 8080 if PORT not defined

connectDB()
  .then(() => {
    console.log('✅ MongoDB connected');
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  })
  .catch(err => {
    console.error('❌ MongoDB connection failed:', err.message);
    process.exit(1);
  });

module.exports = app;
