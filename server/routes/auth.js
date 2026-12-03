const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const User = require('../models/User');
const { authenticate, JWT_SECRET, setAuthCookie, clearAuthCookie } = require('../middleware/auth');

const router = express.Router();

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD,
    },
});

router.post('/register', async (req, res) => {
    const { username, password } = req.body;

    try {
        const existingUser = await User.findOne({ username });
        if (existingUser) {
            return res.status(400).json({ error: 'Username already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = new User({ username, password: hashedPassword });
        await newUser.save();

        res.status(201).json({ message: 'User registered successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to register user' });
    }
});

router.post('/login', async (req, res) => {
    const { username, password } = req.body;

    try {
        const user = await User.findOne({ username });
        if (!user) {
            return res.status(400).json({ error: 'Invalid username or password' });
        }

        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(400).json({ error: 'Invalid username or password' });
        }

        const token = jwt.sign({ _id: user._id }, JWT_SECRET, { expiresIn: '1h' });
        setAuthCookie(req, res, token);
        res.json({ token });
    } catch (err) {
        res.status(500).json({ error: 'Failed to login' });
    }
});

router.post('/logout', (req, res) => {
    clearAuthCookie(res);
    res.json({ message: 'Logged out' });
});

router.get('/user', authenticate, async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('-password');
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json(user);
    } catch (err) {
        console.error('Error fetching user data:', err);
        res.status(500).json({ error: 'Failed to fetch user data' });
    }
});

router.post('/feedback', async (req, res) => {
    try {
        const { feedback, email, Name } = req.body;
        const defaultEmail = process.env.FEEDBACK_EMAIL || process.env.EMAIL_USER;

        if (!feedback || feedback.trim() === '') {
            return res.status(400).json({ error: 'Feedback content is required' });
        }

        const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
        })[character]);

        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: defaultEmail,
            subject: 'HabitTracker Feedback',
            html: `
                <h2>New Feedback Received</h2>
                <p><strong>Feedback:</strong> ${escapeHtml(feedback)}</p>
                ${Name ? `<p><strong>User Name:</strong> ${escapeHtml(Name)}</p>` : '<p><strong>User Name:</strong> Not provided</p>'}
                ${email ? `<p><strong>User Email:</strong> ${escapeHtml(email)}</p>` : '<p><strong>User Email:</strong> Not provided</p>'}
                <p><strong>Timestamp:</strong> ${new Date().toLocaleString()}</p>
            `,
        };

        await transporter.sendMail(mailOptions);
        console.log('Feedback email sent successfully');

        res.status(200).json({ message: 'Feedback submitted successfully' });
    } catch (err) {
        console.error('Error submitting feedback:', err);
        res.status(500).json({ error: 'Failed to submit feedback' });
    }
});

module.exports = router;
