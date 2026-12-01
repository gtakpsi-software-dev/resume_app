const express = require('express');
const authRoutes = require('./authRoutes');
const resumeRoutes = require('./resumeRoutes');
const experienceRoutes = require('./experienceRoutes');
const alumniRoutes = require('./alumniRoutes');
const userRoutes = require('./userRoutes');
const publicRoutes = require('./publicRoutes');
const profileRoutes = require('./profileRoutes');
const photoRoutes = require('./photoRoutes');
const feedbackRoutes = require('./feedbackRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const starRoutes = require('./starRoutes');
const featureRoutes = require('./featureRoutes');
const bigRoutes = require('./bigRoutes');
const lineageRoutes = require('./lineageRoutes');
const jobRoutes = require('./jobRoutes');
const memberRoutes = require('./memberRoutes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/resumes', resumeRoutes);
router.use('/experiences', experienceRoutes);
router.use('/alumni', alumniRoutes);
router.use('/users', userRoutes);
router.use('/public', publicRoutes);
router.use('/profile', profileRoutes);
router.use('/photos', photoRoutes);
router.use('/feedback', feedbackRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/stars', starRoutes);
router.use('/features', featureRoutes);
router.use('/bigs', bigRoutes);
router.use('/lineage', lineageRoutes);
router.use('/jobs', jobRoutes);
router.use('/members', memberRoutes);

module.exports = router; 